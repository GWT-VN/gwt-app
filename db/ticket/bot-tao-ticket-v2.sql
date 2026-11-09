-- Bot ticket Discord — bot_tao_ticket BẢN 2 (09/11/2026, Hiệp duyệt). Áp SAU db/ticket/bot-tao-ticket.sql. DB app GWT (GWT-SalesTracking).
-- Nguồn: gwt-discord-bot db/ticket/bot-tao-ticket-v2.sql (test PGlite: shopee/ticket-tao-v2.test.mjs).
--
-- SỬA: mỗi mục có ngày trong tin Discord ("+ Ngày 17/10: …", "21/10: …") trước đây lưu created_at = LÚC GỬI TIN → dòng thời gian trên
-- app sai ngày. Bản 2: ghi_chu nhận thêm dạng { noi_dung, ngay: 'YYYY-MM-DD' | null } (vẫn nhận chuỗi như bản 1):
--  * có ngày → created_at = ngày đó 09:00 giờ VN (tin không ghi giờ); các mục cùng ngày cách nhau 1 mili giây để giữ thứ tự trong tin;
--  * không ngày → clock_timestamp() như cũ.
--  * So trùng: trùng chữ (như bản 1) HOẶC trùng dạng chuẩn hoá bot__chuan_ghi_chu (bỏ ngày đầu, hoa thường, khoảng trắng, dấu câu cuối).
--  * bot_tao_ticket_phien_ban() = 2 — bot chỉ gửi dạng { noi_dung, ngay } khi thấy hàm này; chưa áp → bot gửi chuỗi như cũ.
-- Chữ ký, cách tạo / cập nhật ticket, mã TK-YYMM-NNN, khoá advisory: GIỮ NGUYÊN bản 1. Không DELETE, không đổi bảng.
-- bot__chuan_ghi_chu: cùng định nghĩa với db/ticket/bot-dong-bo-cts20-v2.sql (create or replace y hệt — áp file nào trước cũng được).
-- Quyền: kho_bot_serial + service_role. anon / authenticated / public: không.
-- ÁP: Supabase SQL Editor GWT-SalesTracking → dán cả file → Run (chạy lại được). KIỂM: select bot_tao_ticket_phien_ban();  → 2
-- ROLLBACK: chạy lại db/ticket/bot-tao-ticket.sql (hàm về bản 1), rồi  drop function if exists public.bot_tao_ticket_phien_ban();
--   (bot không thấy hàm phiên bản → tự gửi chuỗi như cũ). Ghi chú đã lưu giữ nguyên.

create or replace function public.bot__chuan_ghi_chu(p text) returns text language sql immutable as $$
  select regexp_replace(
           btrim(regexp_replace(
             regexp_replace(lower(normalize(coalesce(p, ''), NFC)), '^\s*[+•-]?\s*(ngày\s+)?\d{1,2}/\d{1,2}(/\d{2,4})?\s*[:：–-]?\s*', ''),
             '\s+', ' ', 'g')),
           '[\s.,;:!?…]+$', '')
$$;

create or replace function public.bot_tao_ticket_phien_ban() returns int language sql immutable as $$ select 2 $$;

-- p = { discord_msg_id, link, customer_id?, serial?, source_serial?, ticket_type, description, ngay_tao (YYYY-MM-DD), nguoi_nhan_email?,
--       tac_gia, ghi_chu: [ text | { noi_dung, ngay: 'YYYY-MM-DD' | null } ] }  → { ticket_code, moi: bool, them_ghi_chu: n, co_khach, co_may }
create or replace function public.bot_tao_ticket(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_msg text := nullif(btrim(p->>'discord_msg_id'), ''); v_code text; v_ngay date := coalesce((p->>'ngay_tao')::date, (now() at time zone 'Asia/Ho_Chi_Minh')::date);
  v_prefix text; v_n int; v_serial text; v_khach uuid; v_cs uuid; v_moi boolean := false; v_them int := 0; g text; e jsonb; v_nd date;
begin
  if v_msg is null then raise exception 'bot_tao_ticket: thiếu discord_msg_id'; end if;
  select ticket_code into v_code from tickets where discord_msg_id = v_msg;
  v_serial := nullif(upper(btrim(p->>'serial')), '');
  if v_serial is not null and not exists (select 1 from installed_base where serial = v_serial) then v_serial := null; end if;
  v_khach := nullif(p->>'customer_id', '')::uuid;
  if v_khach is not null and not exists (select 1 from cs_customers where id = v_khach) then v_khach := null; end if;
  if v_code is null then
    perform pg_advisory_xact_lock(hashtext('bot_tao_ticket'));
    v_prefix := 'TK-' || to_char(v_ngay, 'YYMM') || '-';
    select coalesce(max(substring(ticket_code from length(v_prefix) + 1)::int), 0) + 1 into v_n
      from tickets where ticket_code like v_prefix || '%' and substring(ticket_code from length(v_prefix) + 1) ~ '^\d+$';
    v_code := v_prefix || lpad(v_n::text, 3, '0');
    select id into v_cs from staff where lower(email) = lower(coalesce(nullif(p->>'nguoi_nhan_email', ''), 'tk@gwt.vn')) limit 1;
    insert into tickets (ticket_code, serial, source_serial, customer_id, ticket_type, description, state, khan, last_note, cs_phu_trach, created_at, discord_msg_id)
    values (v_code, v_serial, nullif(upper(btrim(p->>'source_serial')), ''), v_khach, nullif(btrim(p->>'ticket_type'), ''), p->>'description', 'Open', false,
            'Bot tạo từ Discord: ' || coalesce(p->>'link', ''), v_cs, (v_ngay::text || ' 09:00:00+07')::timestamptz, v_msg);
    v_moi := true;
  else
    -- Tin sửa: gắn khách / máy nếu trước đó còn trống (CSKH vừa bổ sung trên app rồi sửa tin)
    update tickets set customer_id = coalesce(customer_id, v_khach), serial = coalesce(serial, v_serial), updated_at = now()
     where ticket_code = v_code and (customer_id is null or serial is null);
  end if;
  for e in select x from jsonb_array_elements(coalesce(p->'ghi_chu', '[]'::jsonb)) x loop
    if jsonb_typeof(e) = 'string' then g := e #>> '{}'; v_nd := null;                -- kiểu bản 1: chuỗi, thời điểm = lúc ghi
    else g := e->>'noi_dung'; v_nd := nullif(e->>'ngay', '')::date; end if;
    if btrim(coalesce(g, '')) <> ''
       and not exists (select 1 from ticket_note where ticket_code = v_code
                        and (noi_dung = g or public.bot__chuan_ghi_chu(noi_dung) = public.bot__chuan_ghi_chu(g))) then
      -- có ngày → 09:00 giờ VN ngày đó (+ v_them mili giây: các mục cùng ngày giữ thứ tự trong tin); không ngày → clock_timestamp()
      -- (mỗi ghi chú một thời điểm riêng → app xếp đúng thứ tự; now() giống nhau cả lệnh → đảo lộn, 05/11/2026)
      insert into ticket_note (ticket_code, noi_dung, tac_gia, created_at)
      values (v_code, g, coalesce(nullif(p->>'tac_gia', ''), 'bot Discord'),
              case when v_nd is not null then (v_nd::text || ' 09:00:00+07')::timestamptz + make_interval(secs => v_them / 1000.0) else clock_timestamp() end);
      v_them := v_them + 1;
    end if;
  end loop;
  return jsonb_build_object('ticket_code', v_code, 'moi', v_moi, 'them_ghi_chu', v_them,
    'co_khach', (select customer_id is not null from tickets where ticket_code = v_code), 'co_may', (select serial is not null from tickets where ticket_code = v_code));
end $$;

do $$
declare f text; r text;
begin
  foreach f in array array['public.bot_tao_ticket(jsonb)', 'public.bot_tao_ticket_phien_ban()', 'public.bot__chuan_ghi_chu(text)'] loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon', 'authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f, r); end if;
    end loop;
    if exists (select 1 from pg_roles where rolname = 'kho_bot_serial') then execute format('grant execute on function %s to kho_bot_serial', f); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;
