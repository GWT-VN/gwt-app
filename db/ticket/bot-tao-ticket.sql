-- Bot ticket CHẠY THẬT (duyệt 04/11/2026): tạo ticket + ghi chú từ tin Discord #chăm-sóc-khách-hàng. DB app GWT (GWT-SalesTracking).
-- Nguồn: gwt-discord-bot db/ticket/bot-tao-ticket.sql (test PGlite: shopee/ticket-tao.test.mjs).
-- Quyết định: chế độ LINH HOẠT — thiếu khách / máy trên app vẫn tạo ticket (customer_id / serial để trống, ghi rõ trong mô tả), bot
-- trả lời ⏳ nhắc CSKH bổ sung. Người phụ trách mặc định = chị Hiền (tk@gwt.vn) — ai nhắn cũng được.
--  * Mỗi tin Discord = MỘT ticket (tickets.discord_msg_id duy nhất) → tin sửa không tạo ticket mới, chỉ thêm ghi chú còn thiếu.
--  * Mã ticket như app: TK-YYMM-NNN theo NGÀY TẠO (ngày mục đầu trong tin); khoá advisory chống hai lượt cấp trùng số.
--  * serial chỉ gắn khi máy có trong installed_base (khoá ngoại); serial gõ trong tin luôn lưu ở source_serial.
-- Quyền: kho_bot_serial + service_role. anon/authenticated: không.

alter table public.tickets add column if not exists discord_msg_id text;
create unique index if not exists tickets_discord_msg_id_uq on public.tickets (discord_msg_id) where discord_msg_id is not null;
comment on column public.tickets.discord_msg_id is 'Tin Discord (#chăm-sóc-khách-hàng) mà bot tạo ticket này — mỗi tin một ticket.';

-- p = { discord_msg_id, link, customer_id?, serial?, source_serial?, ticket_type, description, ngay_tao (YYYY-MM-DD), nguoi_nhan_email?,
--       tac_gia, ghi_chu: [text] }  → { ticket_code, moi: bool, them_ghi_chu: n }
create or replace function public.bot_tao_ticket(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_msg text := nullif(btrim(p->>'discord_msg_id'), ''); v_code text; v_ngay date := coalesce((p->>'ngay_tao')::date, (now() at time zone 'Asia/Ho_Chi_Minh')::date);
  v_prefix text; v_n int; v_serial text; v_khach uuid; v_cs uuid; v_moi boolean := false; v_them int := 0; g text;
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
  for g in select jsonb_array_elements_text(coalesce(p->'ghi_chu', '[]')) loop
    if btrim(g) <> '' and not exists (select 1 from ticket_note where ticket_code = v_code and noi_dung = g) then
      -- clock_timestamp(): mỗi ghi chú một thời điểm riêng → app xếp đúng thứ tự trong tin (now() giống nhau cả lệnh → đảo lộn, 05/11/2026)
      insert into ticket_note (ticket_code, noi_dung, tac_gia, created_at) values (v_code, g, coalesce(nullif(p->>'tac_gia', ''), 'bot Discord'), clock_timestamp());
      v_them := v_them + 1;
    end if;
  end loop;
  return jsonb_build_object('ticket_code', v_code, 'moi', v_moi, 'them_ghi_chu', v_them,
    'co_khach', (select customer_id is not null from tickets where ticket_code = v_code), 'co_may', (select serial is not null from tickets where ticket_code = v_code));
end $$;

do $$
declare r text;
begin
  execute 'revoke all on function public.bot_tao_ticket(jsonb) from public';
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function public.bot_tao_ticket(jsonb) from %I', r); end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'kho_bot_serial') then execute 'grant execute on function public.bot_tao_ticket(jsonb) to kho_bot_serial'; end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then execute 'grant execute on function public.bot_tao_ticket(jsonb) to service_role'; end if;
end $$;
