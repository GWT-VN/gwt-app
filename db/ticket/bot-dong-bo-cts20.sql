-- ĐỒNG BỘ HAI CHIỀU Sheet "261026-CTS20 Updated Issues" (tab "Chi tiết máy") ↔ ticket CSKH trên app GWT (GWT-SalesTracking).
-- Nguồn: gwt-discord-bot db/ticket/bot-dong-bo-cts20.sql (test PGlite: shopee/ticket-cts20.test.mjs). Code bot: admin/ticket/sheet-cts20.mjs
-- (chạy trong vòng bot kho ~10 phút, bật bằng kenh/ticket-sheet-cts20.json). Hiệp duyệt 09/11/2026.
--
-- MỤC ĐÍCH
--  * bot_dong_bo_cts20_doc(p_tu, p_serials) — CHỈ ĐỌC: ticket máy CTS20 (installed_base / serial_registry internal_code CTS20…,
--    hoặc source_serial ghi CTS20, hoặc ticket bot tạo từ Sheet) tạo mới hay có ghi chú mới từ p_tu, kèm ghi chú + tên khách + ngày lắp;
--    và ticket theo danh sách serial (để bot nối dòng Sheet với ticket có sẵn).
--  * bot_dong_bo_cts20_ghi(p) — nối MỘT dòng Sheet với ticket: mã ticket ghi trên Sheet → ticket đó; chưa có → ticket bot đã tạo cho
--    dòng này (khoá 'sheet-cts20:<serial>:<ngày báo lỗi>' lưu ở tickets.discord_msg_id, CHỈ khi tạo mới); chưa có → ticket có sẵn của
--    serial đó (mọi trạng thái, ưu tiên Open, loại / mô tả khớp mẫu lỗi, mới nhất); không có → TẠO ticket (mã TK-YYMM-NNN theo ngày báo
--    lỗi, chung khoá advisory với bot_tao_ticket). Thêm ghi chú còn thiếu (so trùng theo nội dung). Gọi lại bao nhiêu lần cũng không nhân đôi.
--  * KHÔNG xoá gì (không DELETE), KHÔNG sửa mô tả / loại / trạng thái / khách của ticket có sẵn; ticket có sẵn chỉ được thêm ghi chú
--    (+ updated_at khi thêm). Không đổi cấu trúc bảng.
--
-- QUYỀN: chỉ kho_bot_serial (tài khoản DB app của bot) + service_role. anon / authenticated / public: không.
--
-- ÁP (anh Dũng / Hiệp, Supabase SQL Editor của GWT-SalesTracking): dán cả file → Run. Chạy lại được (create or replace).
-- KIỂM:  select bot_dong_bo_cts20_doc(now() - interval '7 days', array['F00000266V9400030093']);
-- ROLLBACK (gỡ hẳn — ticket / ghi chú bot đã tạo vẫn giữ, chỉ mất hai hàm):
--   drop function if exists public.bot_dong_bo_cts20_ghi(jsonb);
--   drop function if exists public.bot_dong_bo_cts20_doc(timestamptz, text[]);
--   (bot tự nhận ra hàm không còn → chỉ cập nhật Sheet; muốn tắt hẳn: kenh/ticket-sheet-cts20.json "bat": false)

create or replace function public.bot_dong_bo_cts20_doc(p_tu timestamptz, p_serials text[] default '{}')
returns jsonb language sql stable security definer set search_path = public as $$
  with t0 as (
    select t.ticket_code, t.serial, t.source_serial, t.ticket_type, t.state, t.description, t.created_at, t.customer_id, t.discord_msg_id,
           coalesce(t.serial, nullif(upper(btrim(t.source_serial)), '')) may
      from tickets t
  ),
  cts as (
    select t0.* from t0
     where exists (select 1 from installed_base b where b.serial = t0.may and b.internal_code ilike 'CTS20%')
        or exists (select 1 from serial_registry r where r.serial = t0.may and r.internal_code ilike 'CTS20%')
        or coalesce(t0.source_serial, '') ~* 'CTS-?20'
        or coalesce(t0.discord_msg_id, '') like 'sheet-cts20:%'
  ),
  doi as (
    select c.* from cts c
     where c.created_at >= coalesce(p_tu, '-infinity'::timestamptz)
        or exists (select 1 from ticket_note n where n.ticket_code = c.ticket_code and n.created_at >= coalesce(p_tu, '-infinity'::timestamptz))
  ),
  theo as (
    select t0.* from t0 where t0.may = any (select upper(btrim(x)) from unnest(coalesce(p_serials, '{}'::text[])) x)
  )
  select jsonb_build_object(
    'luc', now(),
    'doi', coalesce((
      select jsonb_agg(jsonb_build_object(
               'ticket_code', d.ticket_code, 'serial', d.may, 'ticket_type', d.ticket_type, 'state', d.state, 'description', d.description,
               'created_at', d.created_at, 'ten_khach', k.full_name, 'install_date', b.install_date,
               'ghi_chu', coalesce((select jsonb_agg(jsonb_build_object('noi_dung', n.noi_dung, 'created_at', n.created_at) order by n.created_at)
                                      from ticket_note n where n.ticket_code = d.ticket_code), '[]'::jsonb))
             order by d.created_at, d.ticket_code)
        from doi d
        left join installed_base b on b.serial = d.may
        left join cs_customers k on k.id = coalesce(d.customer_id, b.customer_id)), '[]'::jsonb),
    'theo_serial', coalesce((
      select jsonb_agg(jsonb_build_object('ticket_code', s.ticket_code, 'serial', s.may, 'ticket_type', s.ticket_type, 'state', s.state,
                                          'created_at', s.created_at) order by s.created_at)
        from theo s), '[]'::jsonb))
$$;

-- p = { khoa: 'sheet-cts20:<serial>:<YYYY-MM-DD>', ticket_code?: mã ghi trên Sheet, serial, ticket_type, mau: regex khớp loại lỗi
--       (vd 'rò|rỉ|chảy|leak'), tranh?: [mã đã nối với dòng khác], description, ngay_tao: YYYY-MM-DD, ghi_chu: [text], tac_gia }
--   → { ticket_code, moi: bool, lien_ket: 'ma' | 'khoa' | 'serial' | 'tao', them_ghi_chu: n }  hoặc  { loi: 'khong_co_ma', ticket_code }
create or replace function public.bot_dong_bo_cts20_ghi(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_khoa text := nullif(btrim(p->>'khoa'), '');
  v_ma text := nullif(upper(btrim(p->>'ticket_code')), '');
  v_serial text := nullif(upper(btrim(p->>'serial')), '');
  v_mau text := coalesce(nullif(p->>'mau', ''), 'rò|rỉ|chảy|leak');
  v_tranh text[] := coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(p->'tranh', '[]'::jsonb)) x), '{}');
  v_ngay date := coalesce(nullif(p->>'ngay_tao', '')::date, (now() at time zone 'Asia/Ho_Chi_Minh')::date);
  v_code text; v_lien text; v_moi boolean := false; v_them int := 0; v_prefix text; v_n int; v_cs uuid; v_khach uuid; v_gan text; g text;
begin
  if v_khoa is null or v_khoa not like 'sheet-cts20:%' then raise exception 'bot_dong_bo_cts20_ghi: khoá phải bắt đầu sheet-cts20:'; end if;
  if v_serial is null or v_serial !~ '^[A-Z][0-9]{8}[A-Z0-9]{3}[0-9]{8}$' then raise exception 'bot_dong_bo_cts20_ghi: serial sai dạng'; end if;

  if v_ma is not null then
    select ticket_code into v_code from tickets where ticket_code = v_ma;
    if v_code is null then return jsonb_build_object('loi', 'khong_co_ma', 'ticket_code', v_ma); end if;
    v_lien := 'ma';
  end if;
  if v_code is null then
    select ticket_code into v_code from tickets where discord_msg_id = v_khoa;
    if v_code is not null then v_lien := 'khoa'; end if;
  end if;
  if v_code is null then
    select t.ticket_code into v_code from tickets t
     where (t.serial = v_serial or upper(btrim(t.source_serial)) = v_serial)
       and (coalesce(t.ticket_type, '') ~* v_mau or coalesce(t.description, '') ~* v_mau)
       and coalesce(t.description, '') not like '[THỬ%'
       and t.ticket_code <> all (v_tranh)
     order by (t.state = 'Open') desc, (coalesce(t.ticket_type, '') ~* v_mau) desc, t.created_at desc
     limit 1;
    if v_code is not null then v_lien := 'serial'; end if;
  end if;
  if v_code is null then
    perform pg_advisory_xact_lock(hashtext('bot_tao_ticket'));      -- chung khoá với bot_tao_ticket: hai bot không cấp trùng số
    select ticket_code into v_code from tickets where discord_msg_id = v_khoa;   -- lượt song song vừa tạo
    if v_code is not null then v_lien := 'khoa';
    else
      v_prefix := 'TK-' || to_char(v_ngay, 'YYMM') || '-';
      select coalesce(max(substring(ticket_code from length(v_prefix) + 1)::int), 0) + 1 into v_n
        from tickets where ticket_code like v_prefix || '%' and substring(ticket_code from length(v_prefix) + 1) ~ '^\d+$';
      v_code := v_prefix || lpad(v_n::text, 3, '0');
      select serial, customer_id into v_gan, v_khach from installed_base where serial = v_serial;   -- khoá ngoại: chỉ gắn máy đã lắp
      select id into v_cs from staff where lower(email) = 'tk@gwt.vn' limit 1;
      insert into tickets (ticket_code, serial, source_serial, customer_id, ticket_type, description, state, khan, last_note, cs_phu_trach, created_at, discord_msg_id)
      values (v_code, v_gan, v_serial, v_khach, nullif(btrim(p->>'ticket_type'), ''), p->>'description', 'Open', false,
              'Bot tạo từ Sheet CTS20 (261026-CTS20 Updated Issues)', v_cs, (v_ngay::text || ' 09:00:00+07')::timestamptz, v_khoa);
      v_moi := true; v_lien := 'tao';
    end if;
  end if;

  for g in select jsonb_array_elements_text(coalesce(p->'ghi_chu', '[]'::jsonb)) loop
    if btrim(g) <> '' and not exists (select 1 from ticket_note where ticket_code = v_code and noi_dung = g) then
      insert into ticket_note (ticket_code, noi_dung, tac_gia, created_at)
      values (v_code, g, coalesce(nullif(p->>'tac_gia', ''), 'Sheet CTS20'), clock_timestamp());
      v_them := v_them + 1;
    end if;
  end loop;
  if v_them > 0 and not v_moi then update tickets set updated_at = now() where ticket_code = v_code; end if;
  return jsonb_build_object('ticket_code', v_code, 'moi', v_moi, 'lien_ket', v_lien, 'them_ghi_chu', v_them);
end $$;

do $$
declare f text; r text;
begin
  foreach f in array array['public.bot_dong_bo_cts20_doc(timestamptz, text[])', 'public.bot_dong_bo_cts20_ghi(jsonb)'] loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon', 'authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f, r); end if;
    end loop;
    if exists (select 1 from pg_roles where rolname = 'kho_bot_serial') then execute format('grant execute on function %s to kho_bot_serial', f); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;
