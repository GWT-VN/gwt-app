-- work_20 — Lượt bảo trì = VIỆC CON của một việc "Bảo trì định kỳ" theo GÓI (CEO 15/12).
-- Cách lùi nếu hỏng: chạy lại thân `work.sinh_viec_tu_erp` + `work.gan_link_tu_origin` của
-- 20260822052441_work_08_chip_treo.sql / work_15 (bản trước file này), `drop function work.viec_cha_bao_tri(uuid, work.auto_rule, uuid)`,
-- `drop function public.work_viec_luot_bao_tri(text, uuid[])`; việc cha đã sinh (origin_ref 'plan:%') xoá tay nếu cần
-- (`update work.task set parent_id = null where parent_id in (…)` trước).
--
-- Vì sao: luật tự sinh `bao_tri_toi_han` đang đẻ MỘT VIỆC LẺ cho mỗi lượt tới hạn — một gói 8 lượt thành 8 việc rời
-- nhau ở khu Việc. CEO 15/12: "nó là subtask của một việc bảo trì định kỳ nằm trong gói", và "sinh dần để tránh rối":
-- việc cha theo gói sinh khi lượt ĐẦU TIÊN vào cửa sổ 7 ngày; mỗi lượt vẫn chỉ sinh việc con khi còn 7 ngày tới hạn.
-- Bảo trì định kỳ KHÔNG phải ticket (ticket = báo lỗi cần bảo hành).
--
-- Gồm:
-- 1. `gan_link_tu_origin` hiểu 'plan:<id>' → liên kết `cs_maintenance` (maintenance_plan_id) + khách của gói.
-- 2. `work.viec_cha_bao_tri(plan, rule, người)` — lấy / tạo việc cha của gói (idempotent theo origin_ref 'plan:<id>').
-- 3. `sinh_viec_tu_erp` — nhánh bao_tri_toi_han gắn việc con vào việc cha.
-- 4. Dữ liệu: việc lượt bảo trì ĐÃ sinh trước đây (mồ côi) gắn vào việc cha của gói.
-- 5. RPC `public.work_viec_luot_bao_tri` — trang khách hiện link việc ở từng đợt (chỉ việc người xem thấy được).

-- ── 1 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function work.gan_link_tu_origin(p_task_id bigint, p_origin_ref text)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_loai text; v_ma text; v_khach_id uuid; v_khach_ma text; v_khach_ten text; v_tk_ten text; v_bo_may text;
begin
  if p_origin_ref is null then return; end if;
  v_loai := split_part(p_origin_ref, ':', 1);
  v_ma   := substr(p_origin_ref, length(v_loai) + 2);
  if v_ma = '' then return; end if;

  if v_loai = 'ticket' then
    select nullif(btrim(coalesce(t.ticket_type,'')),'') into v_tk_ten
    from public.tickets t where t.ticket_code = v_ma;
    insert into work.task_link(task_id, link_type, ticket_code, nhan_luc_gan)
    values (p_task_id, 'ticket', v_ma, v_tk_ten) on conflict do nothing;

    select cc.id, cc.customer_code, cc.full_name into v_khach_id, v_khach_ma, v_khach_ten
    from public.tickets t join public.cs_customers cc on cc.id = t.customer_id
    where t.ticket_code = v_ma;

  elsif v_loai = 'serial' then
    select cc.id, cc.customer_code, cc.full_name into v_khach_id, v_khach_ma, v_khach_ten
    from public.installed_base ib join public.cs_customers cc on cc.id = ib.customer_id
    where ib.serial = v_ma;

  elsif v_loai = 'visit' then
    select cc.id, cc.customer_code, cc.full_name into v_khach_id, v_khach_ma, v_khach_ten
    from public.maintenance_visit mv
    join public.maintenance_plan mp on mp.id = mv.plan_id
    join public.cs_customers cc on cc.id = mp.customer_id
    where mv.id = v_ma::uuid;

  elsif v_loai = 'plan' then
    select mp.bo_may into v_bo_may from public.maintenance_plan mp where mp.id = v_ma::uuid;
    insert into work.task_link(task_id, link_type, maintenance_plan_id, nhan_luc_gan)
    values (p_task_id, 'cs_maintenance', v_ma::uuid, coalesce(v_bo_may, 'Gói bảo trì')) on conflict do nothing;

    select cc.id, cc.customer_code, cc.full_name into v_khach_id, v_khach_ma, v_khach_ten
    from public.maintenance_plan mp join public.cs_customers cc on cc.id = mp.customer_id
    where mp.id = v_ma::uuid;
  end if;

  if v_khach_id is not null then
    insert into work.task_link(task_id, link_type, customer_code, customer_id, nhan_luc_gan)
    values (p_task_id, 'khach', v_khach_ma, v_khach_id, v_khach_ten) on conflict do nothing;
  end if;
exception when others then
  return;
end $function$;

-- ── 2 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function work.viec_cha_bao_tri(p_plan uuid, p_rule work.auto_rule, p_nguoi uuid)
 returns bigint
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_id bigint; v_khach text; v_bo_may text; v_tong int; v_chu_ky int;
begin
  if p_plan is null then return null; end if;
  select t.id into v_id from work.task t
  where t.origin = 'auto_erp' and t.origin_ref = 'plan:'||p_plan::text;
  if v_id is not null then return v_id; end if;

  select coalesce(cc.full_name, mp.ten_kd, mp.source_customer_name, '—'), mp.bo_may, mp.tong_lan, mp.chu_ky_thang
    into v_khach, v_bo_may, v_tong, v_chu_ky
  from public.maintenance_plan mp left join public.cs_customers cc on cc.id = mp.customer_id
  where mp.id = p_plan;
  if not found then return null; end if;

  -- Không hạn: việc cha theo cả gói; hạn nằm ở từng việc con (lượt).
  return work.tao_viec_auto('plan:'||p_plan::text,
    'Bảo trì định kỳ — ' || v_khach || coalesce(' · ' || v_bo_may, ''),
    'Gói bảo trì' || coalesce(' ' || v_tong || ' lượt', '') || coalesce(', ' || v_chu_ky || ' tháng/lượt', '')
      || '. Mỗi lượt là một việc con, sinh khi lượt còn 7 ngày tới hạn.',
    p_rule, null, p_nguoi);
end $function$;

-- ── 3 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function work.sinh_viec_tu_erp()
 returns table(luat text, da_tao integer)
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare r work.auto_rule; n int; v_nguoi uuid; rec record; v_id bigint;
begin
  -- Công tắc chung. Tắt thì về ngay, không quét gì, không đụng last_run_at.
  -- Đồng bộ team_member vẫn chạy: đó là chuyện phân quyền, không phải sinh việc,
  -- và tắt nó đi thì đổi vai trò nhân sự sẽ không có hiệu lực — bẫy khác.
  perform work.dong_bo_team_member();
  if not exists (select 1 from work.cai_dat where khoa = 'tu_sinh_bat' and bat) then
    return;
  end if;

  for r in select * from work.auto_rule where active order by key loop
    n := 0;
    v_nguoi := coalesce(r.nguoi_nhan, work.nguoi_nhan_mac_dinh());

    if r.key = 'bh_cho_kich_hoat' then
      for rec in
        select ib.serial, coalesce(c.full_name, ib.install_address, '—') as khach
        from public.installed_base ib
        left join public.warranty w on w.serial = ib.serial
        left join public.cs_customers c on c.id = ib.customer_id
        where ib.status = 'active' and (w.serial is null or not w.activated)
          and (r.cua_so_ngay is null or ib.install_date is null
               or ib.install_date >= current_date - r.cua_so_ngay)
          and not exists (select 1 from work.task t
                          where t.origin = 'auto_erp' and t.origin_ref = 'serial:'||ib.serial)
        order by ib.install_date desc nulls last
        limit r.max_moi_lan
      loop
        if work.tao_viec_auto('serial:'||rec.serial,
             'Kích hoạt bảo hành — ' || rec.serial,
             'Máy đã lắp cho ' || rec.khach || ' nhưng bảo hành chưa kích hoạt. Vào /dang-ky-bh để kích hoạt.',
             r, now() + make_interval(days => r.han_ngay), v_nguoi) is not null
        then n := n + 1; end if;
      end loop;

    elsif r.key = 'ticket_khong_nguoi' then
      for rec in
        select t.ticket_code, coalesce(nullif(btrim(t.description),''), t.ticket_type, 'không có mô tả') as mo_ta
        from public.tickets t
        where t.state = 'Open' and t.cs_phu_trach is null
          and t.created_at < now() - make_interval(hours => coalesce(r.nguong_gio, 4))
          and not exists (select 1 from work.task w
                          where w.origin = 'auto_erp' and w.origin_ref = 'ticket:'||t.ticket_code)
        order by t.created_at
        limit r.max_moi_lan
      loop
        if work.tao_viec_auto('ticket:'||rec.ticket_code,
             'Phân người cho ticket ' || rec.ticket_code,
             'Ticket mở quá ' || coalesce(r.nguong_gio,4) || ' giờ chưa ai nhận: ' || left(rec.mo_ta, 200),
             r, now() + make_interval(days => r.han_ngay), v_nguoi) is not null
        then n := n + 1; end if;
      end loop;

    elsif r.key = 'bao_tri_toi_han' then
      for rec in
        select mv.id, mv.plan_id, mv.lan_thu, mv.due_date,
               coalesce(p.ten_kd, p.source_customer_name, mv.ten_task, '—') as khach
        from public.maintenance_visit mv
        left join public.maintenance_plan p on p.id = mv.plan_id
        where mv.completed_at is null
          and mv.due_date between current_date - coalesce(r.cua_so_ngay, 7)
                              and current_date + coalesce(r.cua_so_ngay, 7)
          and not exists (select 1 from work.task w
                          where w.origin = 'auto_erp' and w.origin_ref = 'visit:'||mv.id::text)
        order by mv.due_date
        limit r.max_moi_lan
      loop
        v_id := work.tao_viec_auto('visit:'||rec.id::text,
             'Gọi khách đặt lịch bảo trì lượt ' || coalesce(rec.lan_thu::text,'?') || ' — ' || rec.khach,
             'Lượt bảo trì tới hạn ' || to_char(rec.due_date,'DD/MM/YYYY') || '. Gọi khách chốt ngày rồi gán kỹ thuật.',
             r, (rec.due_date::timestamptz + interval '17 hours'), v_nguoi);
        if v_id is not null then
          n := n + 1;
          -- Việc con của việc "Bảo trì định kỳ" theo gói (sinh cha ở lượt đầu tiên vào cửa sổ).
          update work.task set parent_id = work.viec_cha_bao_tri(rec.plan_id, r, v_nguoi) where id = v_id;
        end if;
      end loop;
    end if;

    update work.auto_rule set last_run_at = now(), last_created = n where key = r.key;
    luat := r.key; da_tao := n; return next;
  end loop;
end $function$;

update work.auto_rule
   set mo_ta = 'maintenance_visit chưa completed_at, due_date trong cửa sổ ±7 ngày. Sinh việc gọi khách đặt lịch — '
            || 'việc con của việc "Bảo trì định kỳ" theo gói (việc cha sinh ở lượt đầu tiên).'
 where key = 'bao_tri_toi_han';

-- ── 4 ── Việc lượt bảo trì đã sinh trước đây (việc lẻ) → gắn vào việc cha của gói ─────────────────────────────────────
do $$
declare r work.auto_rule; rec record;
begin
  select * into r from work.auto_rule where key = 'bao_tri_toi_han';
  if r.key is null then return; end if;
  for rec in
    select t.id, mv.plan_id
    from work.task t
    join public.maintenance_visit mv on t.origin_ref = 'visit:'||mv.id::text
    where t.origin = 'auto_erp' and t.parent_id is null
  loop
    update work.task
       set parent_id = work.viec_cha_bao_tri(rec.plan_id, r, coalesce(r.nguoi_nhan, work.nguoi_nhan_mac_dinh()))
     where id = rec.id;
  end loop;
end $$;

-- ── 5 ── Việc của từng lượt cho trang khách ───────────────────────────────────────────────────────────────────────
create or replace function public.work_viec_luot_bao_tri(p_email text, p_visit_ids uuid[])
 returns table(visit_id uuid, task_id bigint, ref text, status text)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select substr(t.origin_ref, 7)::uuid, t.id, t.ref, t.status
  from work.task t
  where t.origin = 'auto_erp'
    and t.origin_ref = any (select 'visit:'||v::text from unnest(p_visit_ids) v)
    and t.id in (select task_id from work.visible_task_ids(work.staff_theo_email(p_email)))
$function$;

-- Hàm public.work_* MỚI nhận lại grant mặc định của Supabase → tự thu (work_19, lib/work-guard.test.ts canh).
revoke execute on function public.work_viec_luot_bao_tri(text, uuid[]) from public, anon, authenticated;
grant execute on function public.work_viec_luot_bao_tri(text, uuid[]) to service_role;

notify pgrst, 'reload schema';
