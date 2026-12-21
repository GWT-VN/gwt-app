-- ĐỒNG BỘ Sheet lỗi CTS20 ↔ ticket — BẢN 3 (09/11/2026, Hiệp nhờ sửa ngày). Áp SAU bot-dong-bo-cts20.sql và bot-dong-bo-cts20-v2.sql.
-- Nguồn: gwt-discord-bot db/ticket/bot-dong-bo-cts20-v3.sql (test PGlite: shopee/ticket-cts20.test.mjs, phần "v3").
--
-- SỬA: ghi chú bot thêm vào ticket_note mang created_at = lúc ghi (09/11) dù nội dung bắt đầu bằng ngày ("07/10/2026: …") → dòng thời
-- gian trên app hiện việc tháng 10 thành 09/11. Bản 3:
--  * bot_dong_bo_cts20_ghi nhận ghi chú dạng { noi_dung, ngay: 'YYYY-MM-DD' | null } (vẫn nhận chuỗi như bản 2): có ngày → created_at
--    = ngày đó 09:00 giờ VN (không biết giờ), các mục cùng ngày cách nhau 1 mili giây để giữ thứ tự; không ngày → lúc ghi.
--    Vẫn so trùng theo bot__chuan_ghi_chu (bản 2). Phần nối / tạo ticket giữ nguyên bản 2.
--  * bot_dong_bo_cts20_phien_ban() = 3 — bot chỉ gửi ghi chú dạng đối tượng khi thấy 3.
--  * PHẦN SỬA MỘT LẦN ở cuối file (UPDATE, không xoá): ghi chú tac_gia 'Sheet CTS20' ghi ngày 09/11/2026 (giờ VN) mà nội dung bắt đầu
--    "dd/mm/yyyy:" → created_at = ngày đó 09:00 VN (giữ nguyên phần giây để không đảo thứ tự các mục cùng lượt). Ghi chú mà ngày đầu
--    chính là 09/11/2026 giữ nguyên. Chạy lại không đổi gì (đã sửa thì không còn mang ngày 09/11). Kết quả = số ghi chú vừa sửa.
-- Không DELETE, không đổi bảng.
-- QUYỀN: kho_bot_serial + service_role. anon / authenticated / public: không.
-- ÁP: Supabase SQL Editor GWT-SalesTracking → dán cả file → Run. KIỂM: select bot_dong_bo_cts20_phien_ban();  → 3
--     (ô kết quả cuối cùng "so_ghi_chu_sua" = số ghi chú vừa sửa ngày; lần đầu dự kiến 13).
-- ROLLBACK: chạy lại db/ticket/bot-dong-bo-cts20-v2.sql (hàm ghi + phiên bản về 2; bot tự quay lại gửi chuỗi). Phần sửa ngày không
--   lùi tự động — muốn lùi thì đặt lại created_at theo danh sách xuất ra trước khi chạy (xem câu SELECT kiểm trước ở dưới).

create or replace function public.bot_dong_bo_cts20_phien_ban() returns int language sql immutable as $$ select 3 $$;

-- p = { khoa, ticket_code?, serial, ticket_type, mau, tranh?, description, ngay_tao: YYYY-MM-DD,
--       ghi_chu: [ text | { noi_dung, ngay: 'YYYY-MM-DD' | null } ], tac_gia, cho_tao: bool }
--   → { ticket_code, moi, lien_ket: 'ma' | 'khoa' | 'serial' | 'tao', them_ghi_chu, phien_ban: 3 }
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
  e jsonb; v_nd date;
begin
  if v_khoa is null or v_khoa not like 'sheet-cts20:%' then raise exception 'bot_dong_bo_cts20_ghi: khoá phải bắt đầu sheet-cts20:'; end if;
  if v_serial is null or v_serial !~ '^[A-Z][0-9]{8}[A-Z0-9]{3}[0-9]{8}$' then raise exception 'bot_dong_bo_cts20_ghi: serial sai dạng'; end if;

  if v_ma is not null then
    select ticket_code into v_code from tickets where ticket_code = v_ma;
    if v_code is null then return jsonb_build_object('loi', 'khong_co_ma', 'ticket_code', v_ma, 'phien_ban', 3); end if;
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
    if not v_cho_tao or v_bao is null then return jsonb_build_object('loi', 'khong_tao', 'phien_ban', 3); end if;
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

  for e in select x from jsonb_array_elements(coalesce(p->'ghi_chu', '[]'::jsonb)) x loop
    if jsonb_typeof(e) = 'string' then g := e #>> '{}'; v_nd := null;                -- kiểu cũ (v2): chuỗi, thời điểm = lúc ghi
    else g := e->>'noi_dung'; v_nd := nullif(e->>'ngay', '')::date; end if;
    if coalesce(public.bot__chuan_ghi_chu(g), '') <> ''
       and not exists (select 1 from ticket_note where ticket_code = v_code and public.bot__chuan_ghi_chu(noi_dung) = public.bot__chuan_ghi_chu(g)) then
      -- có ngày → 09:00 giờ VN ngày đó (+ v_them mili giây để giữ thứ tự các mục cùng ngày); không ngày → lúc ghi
      insert into ticket_note (ticket_code, noi_dung, tac_gia, created_at)
      values (v_code, g, coalesce(nullif(p->>'tac_gia', ''), 'Sheet CTS20'),
              case when v_nd is not null then (v_nd::text || ' 09:00:00+07')::timestamptz + make_interval(secs => v_them / 1000.0) else clock_timestamp() end);
      v_them := v_them + 1;
    end if;
  end loop;
  if v_them > 0 and not v_moi then update tickets set updated_at = now() where ticket_code = v_code; end if;
  return jsonb_build_object('ticket_code', v_code, 'moi', v_moi, 'lien_ket', v_lien, 'them_ghi_chu', v_them, 'phien_ban', 3);
end $$;

do $$
declare f text; r text;
begin
  foreach f in array array['public.bot_dong_bo_cts20_ghi(jsonb)', 'public.bot_dong_bo_cts20_phien_ban()'] loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon', 'authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f, r); end if;
    end loop;
    if exists (select 1 from pg_roles where rolname = 'kho_bot_serial') then execute format('grant execute on function %s to kho_bot_serial', f); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;

-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- SỬA MỘT LẦN (09/11/2026) — chạy lại vô hại. Muốn xem trước (không đổi gì), chạy riêng câu SELECT này:
--   select ticket_code, created_at, left(noi_dung, 60) from ticket_note
--    where tac_gia = 'Sheet CTS20' and noi_dung ~ '^\d{2}/\d{2}/\d{4}:' and (created_at at time zone 'Asia/Ho_Chi_Minh')::date = date '2026-11-09'
--      and to_date(substring(noi_dung from 1 for 10), 'DD/MM/YYYY') <> date '2026-11-09';
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
with sua as (
  update public.ticket_note
     set created_at = (to_date(substring(noi_dung from 1 for 10), 'DD/MM/YYYY')::text || ' 09:00:00+07')::timestamptz
                      + (created_at - date_trunc('minute', created_at))
   where tac_gia = 'Sheet CTS20'
     and noi_dung ~ '^\d{2}/\d{2}/\d{4}:'
     and (created_at at time zone 'Asia/Ho_Chi_Minh')::date = date '2026-11-09'
     and to_date(substring(noi_dung from 1 for 10), 'DD/MM/YYYY') <> date '2026-11-09'
  returning 1)
select count(*) as so_ghi_chu_sua from sua;
