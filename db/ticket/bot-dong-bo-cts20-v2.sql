-- ĐỒNG BỘ Sheet lỗi CTS20 ↔ ticket — BẢN 2 (09/11/2026, sau lượt chạy thật đầu tiên). Áp SAU db/ticket/bot-dong-bo-cts20.sql.
-- Nguồn: gwt-discord-bot db/ticket/bot-dong-bo-cts20-v2.sql (test PGlite: shopee/ticket-cts20.test.mjs, phần "v2").
--
-- SỬA HAI LỖI CỦA BẢN 1
--  1. Ticket trùng: bản 1 chỉ nối ticket có sẵn khi loại / mô tả có chữ rò / chảy → bỏ sót GWT-260033 (Done, "Yêu cầu bảo hành") và
--     GWT-260049 (Open, "Khác") nên tạo thêm TK-2606-001 / TK-2607-002. Bản 2: ticket CÙNG SERIAL có ngày tạo (giờ VN) trong ±7 ngày của
--     "Ngày báo lỗi" trên Sheet = cùng ca, MỌI loại / trạng thái. Chọn: đúng ngày trước, rồi Open, rồi mới nhất; mẫu loại lỗi chỉ phân
--     định khi vẫn hoà. Chỉ TẠO khi không có ticket nào của serial đó trong ±7 ngày VÀ bot gửi cho_tao = true (bot chỉ gửi khi đã thấy
--     bản 2 — hàm bot_dong_bo_cts20_phien_ban()).
--  2. Ghi chú trùng vòng lặp: ghi chú app → Sheet "dd/mm: …" → về lại app "dd/mm/yyyy: …" không khớp chữ gốc nên bị thêm lần nữa.
--     Bản 2 so trùng theo dạng chuẩn hoá bot__chuan_ghi_chu (bỏ ngày đầu "dd/mm", "dd/mm/yyyy", "Ngày dd/mm[/yyyy]", chữ thường, NFC,
--     gộp khoảng trắng, bỏ dấu câu cuối) — bot (JS) cũng lọc như vậy trước khi gửi.
--  Không DELETE, không đổi bảng; ticket có sẵn vẫn chỉ được thêm ghi chú (+ updated_at). Ticket / ghi chú trùng đã lỡ tạo: dọn tay
--  (danh sách trong báo cáo sửa chữa), file này không xoá gì.
--
-- QUYỀN: kho_bot_serial + service_role. anon / authenticated / public: không.
-- ÁP: Supabase SQL Editor GWT-SalesTracking → dán cả file → Run (chạy lại được). KIỂM: select bot_dong_bo_cts20_phien_ban();  → 2
-- ROLLBACK về bản 1: chạy lại db/ticket/bot-dong-bo-cts20.sql (thay hàm ghi / đọc như cũ), rồi
--   drop function if exists public.bot_dong_bo_cts20_phien_ban(); drop function if exists public.bot__chuan_ghi_chu(text);
--   (không có hàm phiên bản → bot tự KHÔNG tạo ticket mới, chỉ đồng bộ dòng đã có mã.)

create or replace function public.bot__chuan_ghi_chu(p text) returns text language sql immutable as $$
  select regexp_replace(
           btrim(regexp_replace(
             regexp_replace(lower(normalize(coalesce(p, ''), NFC)), '^\s*[+•-]?\s*(ngày\s+)?\d{1,2}/\d{1,2}(/\d{2,4})?\s*[:：–-]?\s*', ''),
             '\s+', ' ', 'g')),
           '[\s.,;:!?…]+$', '')
$$;

create or replace function public.bot_dong_bo_cts20_phien_ban() returns int language sql immutable as $$ select 2 $$;

-- Đọc: như bản 1, thêm tac_gia của ghi chú + discord_msg_id của ticket (để báo cáo / dọn trùng).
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
    'luc', now(), 'phien_ban', 2,
    'doi', coalesce((
      select jsonb_agg(jsonb_build_object(
               'ticket_code', d.ticket_code, 'serial', d.may, 'ticket_type', d.ticket_type, 'state', d.state, 'description', d.description,
               'created_at', d.created_at, 'ten_khach', k.full_name, 'install_date', b.install_date, 'discord_msg_id', d.discord_msg_id,
               'ghi_chu', coalesce((select jsonb_agg(jsonb_build_object('noi_dung', n.noi_dung, 'created_at', n.created_at, 'tac_gia', n.tac_gia) order by n.created_at)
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

-- p = { khoa, ticket_code?, serial, ticket_type, mau, tranh?, description, ngay_tao: YYYY-MM-DD, ghi_chu: [text], tac_gia, cho_tao: bool }
--   → { ticket_code, moi, lien_ket: 'ma' | 'khoa' | 'serial' | 'tao', them_ghi_chu, phien_ban: 2 }
--   | { loi: 'khong_co_ma', ticket_code, phien_ban } | { loi: 'khong_tao', phien_ban } (cần tạo nhưng không có cho_tao)
create or replace function public.bot_dong_bo_cts20_ghi(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_khoa text := nullif(btrim(p->>'khoa'), '');
  v_ma text := nullif(upper(btrim(p->>'ticket_code')), '');
  v_serial text := nullif(upper(btrim(p->>'serial')), '');
  v_mau text := coalesce(nullif(p->>'mau', ''), 'rò|rỉ|chảy|leak');
  v_tranh text[] := coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(p->'tranh', '[]'::jsonb)) x), '{}');
  v_bao date := nullif(p->>'ngay_tao', '')::date;
  v_ngay date := coalesce(v_bao, (now() at time zone 'Asia/Ho_Chi_Minh')::date);
  v_cho_tao boolean := coalesce((p->>'cho_tao')::boolean, false);
  v_code text; v_lien text; v_moi boolean := false; v_them int := 0; v_prefix text; v_n int; v_cs uuid; v_khach uuid; v_gan text; g text;
begin
  if v_khoa is null or v_khoa not like 'sheet-cts20:%' then raise exception 'bot_dong_bo_cts20_ghi: khoá phải bắt đầu sheet-cts20:'; end if;
  if v_serial is null or v_serial !~ '^[A-Z][0-9]{8}[A-Z0-9]{3}[0-9]{8}$' then raise exception 'bot_dong_bo_cts20_ghi: serial sai dạng'; end if;

  if v_ma is not null then
    select ticket_code into v_code from tickets where ticket_code = v_ma;
    if v_code is null then return jsonb_build_object('loi', 'khong_co_ma', 'ticket_code', v_ma, 'phien_ban', 2); end if;
    v_lien := 'ma';
  end if;
  if v_code is null then
    select ticket_code into v_code from tickets where discord_msg_id = v_khoa;
    if v_code is not null then v_lien := 'khoa'; end if;
  end if;
  if v_code is null and v_bao is not null then
    -- cùng serial, ngày tạo (giờ VN) trong ±7 ngày của ngày báo lỗi = cùng ca — mọi loại, mọi trạng thái
    select t.ticket_code into v_code from tickets t
     where (t.serial = v_serial or upper(btrim(t.source_serial)) = v_serial)
       and abs((t.created_at at time zone 'Asia/Ho_Chi_Minh')::date - v_bao) <= 7
       and coalesce(t.description, '') not like '[THỬ%'
       and t.ticket_code <> all (v_tranh)
     order by ((t.created_at at time zone 'Asia/Ho_Chi_Minh')::date = v_bao) desc, (t.state = 'Open') desc, t.created_at desc,
              (coalesce(t.ticket_type, '') ~* v_mau or coalesce(t.description, '') ~* v_mau) desc
     limit 1;
    if v_code is not null then v_lien := 'serial'; end if;
  end if;
  if v_code is null then
    if not v_cho_tao or v_bao is null then return jsonb_build_object('loi', 'khong_tao', 'phien_ban', 2); end if;
    perform pg_advisory_xact_lock(hashtext('bot_tao_ticket'));      -- chung khoá với bot_tao_ticket
    select ticket_code into v_code from tickets where discord_msg_id = v_khoa;
    if v_code is not null then v_lien := 'khoa';
    else
      v_prefix := 'TK-' || to_char(v_ngay, 'YYMM') || '-';
      select coalesce(max(substring(ticket_code from length(v_prefix) + 1)::int), 0) + 1 into v_n
        from tickets where ticket_code like v_prefix || '%' and substring(ticket_code from length(v_prefix) + 1) ~ '^\d+$';
      v_code := v_prefix || lpad(v_n::text, 3, '0');
      select serial, customer_id into v_gan, v_khach from installed_base where serial = v_serial;
      select id into v_cs from staff where lower(email) = 'tk@gwt.vn' limit 1;
      insert into tickets (ticket_code, serial, source_serial, customer_id, ticket_type, description, state, khan, last_note, cs_phu_trach, created_at, discord_msg_id)
      values (v_code, v_gan, v_serial, v_khach, nullif(btrim(p->>'ticket_type'), ''), p->>'description', 'Open', false,
              'Bot tạo từ Sheet CTS20 (261026-CTS20 Updated Issues)', v_cs, (v_ngay::text || ' 09:00:00+07')::timestamptz, v_khoa);
      v_moi := true; v_lien := 'tao';
    end if;
  end if;

  for g in select jsonb_array_elements_text(coalesce(p->'ghi_chu', '[]'::jsonb)) loop
    if public.bot__chuan_ghi_chu(g) <> ''
       and not exists (select 1 from ticket_note where ticket_code = v_code and public.bot__chuan_ghi_chu(noi_dung) = public.bot__chuan_ghi_chu(g)) then
      insert into ticket_note (ticket_code, noi_dung, tac_gia, created_at)
      values (v_code, g, coalesce(nullif(p->>'tac_gia', ''), 'Sheet CTS20'), clock_timestamp());
      v_them := v_them + 1;
    end if;
  end loop;
  if v_them > 0 and not v_moi then update tickets set updated_at = now() where ticket_code = v_code; end if;
  return jsonb_build_object('ticket_code', v_code, 'moi', v_moi, 'lien_ket', v_lien, 'them_ghi_chu', v_them, 'phien_ban', 2);
end $$;

do $$
declare f text; r text;
begin
  foreach f in array array['public.bot_dong_bo_cts20_doc(timestamptz, text[])', 'public.bot_dong_bo_cts20_ghi(jsonb)',
                           'public.bot_dong_bo_cts20_phien_ban()', 'public.bot__chuan_ghi_chu(text)'] loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon', 'authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f, r); end if;
    end loop;
    if exists (select 1 from pg_roles where rolname = 'kho_bot_serial') then execute format('grant execute on function %s to kho_bot_serial', f); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;
