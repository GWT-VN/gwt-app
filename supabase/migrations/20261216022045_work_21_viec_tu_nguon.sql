-- work_21 — Việc ← nguồn (đề xuất menu 15/12, lát 2): mỗi ticket đang mở = một Việc; lõi tới hạn = một Việc.
-- Cách lùi nếu hỏng: chạy lại thân `work.sinh_viec_tu_erp` + `work.gan_link_tu_origin` của
-- 20261215100404_work_20_bao_tri_viec_con.sql; `update work.auto_rule set active = true where key = 'ticket_khong_nguoi'`;
-- `delete from work.auto_rule where key in ('ticket_mo','thay_loi_toi_han')`. Việc đã sinh (origin_ref 'ticket:%' / 'loi:%')
-- giữ hay xoá tay tuỳ CEO.
--
-- Vì sao: CEO chốt A (15/12) — "work mới là chỗ giữ các công việc cần làm như ticket"; ticket vẫn đi theo khách, nhưng
-- mỗi ticket đang mở có MỘT Việc ở khu Việc (hạn, nhắc, người nhận như mọi việc), đóng ticket → việc tự xong.
--
-- 1. Luật `ticket_mo` thay `ticket_khong_nguoi` (tắt, giữ dòng): mọi ticket Open sinh việc giao CS phụ trách (chưa có thì
--    người nhận mặc định của luật). Dùng LẠI origin_ref 'ticket:<mã>' → việc "Phân người cho ticket" cũ không bị đẻ trùng.
--    Mỗi lượt quét đồng bộ: ticket Done → việc done; Cancel → cancelled; ticket có CS phụ trách mới → thêm làm owner.
-- 2. Luật `thay_loi_toi_han`: lõi có hạn thay trong ±7 ngày, máy của khách KHÔNG có gói bảo trì đang chạy (khách có gói →
--    lõi thay ở đợt bảo trì, trang khách đã xếp lõi vào đợt). origin_ref 'loi:<serial>:<mã lõi>:<hạn>' — chu kỳ sau ra hạn
--    mới → việc mới. Lõi đã thay (hạn trong view đổi) → việc done.
-- 3. `gan_link_tu_origin` hiểu 'loi:' → liên kết khách của máy.
-- 4. `work_bang_team` trả thêm `origin_ref` → Bảng team có tab theo nguồn (Ticket · Kích hoạt BH · Bảo trì · Thay lõi).

-- ── 3 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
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

  elsif v_loai = 'loi' then
    select cc.id, cc.customer_code, cc.full_name into v_khach_id, v_khach_ma, v_khach_ten
    from public.installed_base ib join public.cs_customers cc on cc.id = ib.customer_id
    where ib.serial = split_part(v_ma, ':', 1);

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

-- ── 1 + 2: luật ────────────────────────────────────────────────────────────────────────────────────────────────────
insert into work.auto_rule(key, name, mo_ta, nguon, active, priority, team_key, han_ngay, max_moi_lan, cua_so_ngay)
values
  ('ticket_mo', 'Mỗi ticket đang mở là một việc',
   'tickets.state = Open. Sinh việc giao CS phụ trách (chưa có thì người nhận mặc định); ticket Done → việc xong, Cancel → huỷ.',
   'CSKH', true, 3, 'cskh', 3, 50, null),
  ('thay_loi_toi_han', 'Lõi tới hạn thay trong 7 ngày',
   'v_core_forecast.han_som trong ±7 ngày, khách không có gói bảo trì đang chạy (có gói thì thay ở đợt bảo trì). Lõi đã thay → việc xong.',
   'CSKH', true, 3, 'cskh', 0, 30, 7)
on conflict (key) do nothing;

update work.auto_rule set active = false where key = 'ticket_khong_nguoi';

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

    elsif r.key = 'ticket_mo' then
      for rec in
        select t.ticket_code, t.cs_phu_trach, t.khan,
               coalesce(nullif(btrim(t.ticket_type),''), 'Ticket') as loai,
               nullif(btrim(coalesce(c.full_name, t.source_customer, '')), '') as khach,
               nullif(btrim(t.description),'') as mo_ta
        from public.tickets t left join public.cs_customers c on c.id = t.customer_id
        where t.state = 'Open'
          and not exists (select 1 from work.task w
                          where w.origin = 'auto_erp' and w.origin_ref = 'ticket:'||t.ticket_code)
        order by t.created_at
        limit r.max_moi_lan
      loop
        v_id := work.tao_viec_auto('ticket:'||rec.ticket_code,
             rec.ticket_code || ' · ' || rec.loai || coalesce(' — ' || rec.khach, ''),
             left(rec.mo_ta, 500),
             r, now() + make_interval(days => r.han_ngay), coalesce(rec.cs_phu_trach, v_nguoi));
        if v_id is not null then
          n := n + 1;
          -- Ticket khẩn → việc ưu tiên Khẩn (1); còn lại theo ưu tiên của luật.
          if rec.khan then update work.task set priority = 1 where id = v_id; end if;
        end if;
      end loop;

      -- Đồng bộ: ticket đóng → việc xong / huỷ.
      update work.task w
         set status = case t.state when 'Done' then 'done' else 'cancelled' end, completed_at = now()
        from public.tickets t
       where w.origin = 'auto_erp' and w.origin_ref = 'ticket:'||t.ticket_code
         and t.state in ('Done','Cancel') and w.status not in ('done','cancelled');
      -- CS phụ trách mới gán sau khi việc đã sinh → thêm làm owner.
      insert into work.task_assignee(task_id, staff_id, role, assigned_by)
      select w.id, t.cs_phu_trach, 'owner', t.cs_phu_trach
        from work.task w join public.tickets t on w.origin_ref = 'ticket:'||t.ticket_code
       where w.origin = 'auto_erp' and t.state = 'Open' and t.cs_phu_trach is not null
         and w.status not in ('done','cancelled')
      on conflict (task_id, staff_id) do nothing;

    elsif r.key = 'thay_loi_toi_han' then
      for rec in
        select f.serial, f.filter_code, f.han_som,
               coalesce(nullif(btrim(f.filter_name),''), f.filter_code) as loi,
               nullif(btrim(coalesce(f.customer_name, '')), '') as khach, f.product_name
        from public.v_core_forecast f
        where f.customer_id is not null and f.han_som is not null
          and f.han_som between current_date - coalesce(r.cua_so_ngay, 7) and current_date + coalesce(r.cua_so_ngay, 7)
          and not exists (select 1 from public.maintenance_plan p
                          where p.customer_id = f.customer_id and p.trang_thai = 'dang_hoat_dong')
          and not exists (select 1 from work.task w where w.origin = 'auto_erp'
                          and w.origin_ref = 'loi:'||f.serial||':'||f.filter_code||':'||f.han_som::text)
        order by f.han_som
        limit r.max_moi_lan
      loop
        if work.tao_viec_auto('loi:'||rec.serial||':'||rec.filter_code||':'||rec.han_som::text,
             'Thay ' || rec.loi || coalesce(' — ' || rec.khach, ''),
             'Lõi ' || rec.loi || ' của ' || coalesce(rec.product_name, rec.serial) || ' (serial ' || rec.serial
               || ') tới hạn thay ' || to_char(rec.han_som,'DD/MM/YYYY') || '. Gọi khách hẹn lịch thay.',
             r, (rec.han_som::timestamptz + interval '17 hours'), v_nguoi) is not null
        then n := n + 1; end if;
      end loop;

      -- Đồng bộ: lõi đã thay (hạn trong view không còn là hạn của việc) → việc xong.
      update work.task w
         set status = 'done', completed_at = now()
       where w.origin = 'auto_erp' and w.origin_ref like 'loi:%' and w.status not in ('done','cancelled')
         and not exists (select 1 from public.v_core_forecast f
                         where w.origin_ref = 'loi:'||f.serial||':'||f.filter_code||':'||f.han_som::text);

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

-- ── 4 ── `create or replace` giữ ACL đã thu ở work_19 (chỉ service_role). ─────────────────────────────────────────
create or replace function public.work_bang_team(p_email text, p_team_id bigint default null::bigint, p_assignee uuid default null::uuid, p_status text default null::text, p_q text default null::text)
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
  with me as (select work.staff_theo_email(p_email) as id)
  select coalesce(jsonb_agg(to_jsonb(v) order by v.priority, v.due_at nulls last, v.id), '[]'::jsonb)
  from (
    select t.id, t.ref, t.title, t.status, t.priority, t.due_at, t.team_id,
           t.sort_order, t.origin_ref,
           greatest(
             t.updated_at,
             (select max(a.created_at) from work.activity a where a.task_id = t.id and a.actor_id is not null),
             (select max(c.created_at) from work.comment c where c.task_id = t.id)
           ) as touched_at,
           tm.name as team_name, tm.color as team_color,
           s.ten as creator_ten,
           (select count(*) from work.task c
             where c.parent_id = t.id and c.status <> 'cancelled') as sub_n,
           work.assignees_json(t.id) as assignees,
           work.link_json(t.id) as links
    from work.task t
    join me on true
    left join work.team tm on tm.id = t.team_id
    left join public.staff s on s.id = t.creator_id
    where t.id in (select task_id from work.visible_task_ids(me.id))
      and t.status <> 'cancelled'
      and (p_team_id  is null or t.team_id = p_team_id)
      and (p_status   is null or t.status  = p_status)
      and (p_assignee is null or exists (select 1 from work.task_assignee a
                                          where a.task_id = t.id and a.staff_id = p_assignee))
      and (coalesce(btrim(p_q),'') = ''
           or t.title ilike '%'||btrim(p_q)||'%' or t.ref ilike '%'||btrim(p_q)||'%')
  ) v
$function$;

-- Thu lại cho chắc (lib/work-guard.test.ts canh mọi file định nghĩa public.work_*).
revoke execute on function public.work_bang_team(text, bigint, uuid, text, text) from public, anon, authenticated;
grant execute on function public.work_bang_team(text, bigint, uuid, text, text) to service_role;

notify pgrst, 'reload schema';
