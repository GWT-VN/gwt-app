-- Đợt 3 kho NX (duyệt 04/11/2026): SỬA HAI CHIỀU app ↔ Google Sheet + LỊCH SỬ SỬA.
-- Nguồn: gwt-discord-bot db/kho-serial/sua-hai-chieu.sql (test PGlite: shopee/kho-sua-hai-chieu.test.mjs) → migration GWT-Masterdata
-- chép NGUYÊN VĂN file này.
--
-- Nguyên tắc: DB (wh_master) vẫn là NGUỒN DUY NHẤT. App và Sheet cùng ghi qua ĐÚNG các hàm dưới đây; Sheet dựng lại từ DB mỗi 5 phút,
-- app đọc DB trực tiếp → hai nơi không lệch. Mọi lần sửa ghi vào wh_nhat_ky_sua (bang='wh_master'): hành động, nguồn
-- (discord / sheet / app / portal / bot), người (email), trước → sau, lý do.
--  * Sửa tay một dòng (ngày, loại, mã, SL, lý do, ghi chú) → dòng bị KHOÁ (sua_tay_luc): bot đọc lại tin Discord bị sửa sẽ KHÔNG
--    ghi đè dòng này, chỉ báo ⚠️.
--  * Huỷ = review_status 'rejected' + ghi chú (không xoá vật lý — luật Masterdata).
--  * Duyệt / bỏ qua dòng chờ, kiểm kê: như luồng cũ (approve_wh_movement / reject / apply_kiemke) nhưng CÓ lịch sử + người.
--  * Ai được gọi: service_role (bot đọc Sheet) + kho_app_doc (app; app tự kiểm quyền kho.so.sua trước khi gọi, giao dịch
--    phải mở READ WRITE vì role mặc định read-only). anon/authenticated: không.
-- Cách lùi: drop function public.wh_sua_dong, wh_huy_dong, wh_duyet_dong, wh_bo_qua_dong, wh_kiem_ke, wh_app_lich_su_sua,
--           wh_app_danh_muc, wh__lich_su, wh__kiem_nguon; alter table wh_master drop column sua_tay_luc, drop column sua_tay_boi;
--           alter table wh_nhat_ky_sua drop column nguon, drop column hanh_dong. (wh_app_nhat_ky: chạy lại bản trong app-doc.sql.)

alter table public.wh_master add column if not exists sua_tay_luc timestamptz;
alter table public.wh_master add column if not exists sua_tay_boi text;
comment on column public.wh_master.sua_tay_luc is 'Lúc dòng này được SỬA TAY (app / Sheet). Khác null = khoá: bot không ghi đè khi tin Discord gốc bị sửa.';
alter table public.wh_nhat_ky_sua add column if not exists nguon text;
alter table public.wh_nhat_ky_sua add column if not exists hanh_dong text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'wh_nhat_ky_sua_nguon_ck') then
    alter table public.wh_nhat_ky_sua add constraint wh_nhat_ky_sua_nguon_ck check (nguon is null or nguon in ('discord','sheet','app','portal','bot'));
  end if;
end $$;
create index if not exists wh_nhat_ky_sua_bang_luc_idx on public.wh_nhat_ky_sua (bang, luc desc);

create or replace function public.wh__kiem_nguon(p jsonb) returns void language plpgsql as $$
begin
  if coalesce(p->>'nguon','') not in ('sheet','app','portal','bot') then raise exception 'Thiếu / sai nguồn sửa (sheet | app | portal | bot)'; end if;
  if coalesce(btrim(p->>'nguoi'),'') = '' then raise exception 'Thiếu người sửa'; end if;
end $$;

create or replace function public.wh__lich_su(p_id bigint, p_hanh_dong text, p_truoc jsonb, p_sau jsonb, p jsonb) returns void
language sql as $$
  insert into public.wh_nhat_ky_sua (bang, khoa, truoc, sau, ly_do, nguoi_id, nguoi_ten, nguon, hanh_dong, luc)
  values ('wh_master', p_id::text, p_truoc, p_sau, coalesce(nullif(btrim(p->>'ly_do'),''), p_hanh_dong), btrim(p->>'nguoi'), btrim(p->>'nguoi'),
          p->>'nguon', p_hanh_dong, now())
$$;

-- Sửa một dòng sổ. p = { id, nguon, nguoi, ly_do?, sua: { ngay?, loai?, internal_code?, qty?, purpose?, note? } }.
-- Chỉ ghi các trường THẬT SỰ đổi. Gán mã cho dòng đang chờ duyệt = duyệt luôn. Trả { doi: số trường đổi, id }.
create or replace function public.wh_sua_dong(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r public.wh_master; s jsonb := coalesce(p->'sua', '{}'); tr jsonb := '{}'; sa jsonb := '{}';
  v_ngay date; v_loai text; v_ma text; v_qty numeric; v_ly text; v_note text;
begin
  perform public.wh__kiem_nguon(p);
  select * into r from public.wh_master where id = (p->>'id')::bigint for update;
  if not found then raise exception 'Dòng sổ #% không tồn tại', p->>'id'; end if;
  if r.review_status = 'rejected' then raise exception 'Dòng #% đã huỷ / bỏ qua — không sửa được', r.id; end if;
  v_ngay := r.ngay; v_loai := r.loai; v_ma := r.internal_code; v_qty := r.qty; v_ly := r.purpose; v_note := r.note;
  if s ? 'ngay' then v_ngay := (s->>'ngay')::date; end if;
  if s ? 'loai' then
    v_loai := s->>'loai';
    if v_loai not in ('Nhập','Xuất','Điều chỉnh') then raise exception 'Loại phải là Nhập / Xuất / Điều chỉnh (nhận "%")', v_loai; end if;
  end if;
  if s ? 'internal_code' then
    v_ma := nullif(upper(btrim(s->>'internal_code')), '');
    if v_ma is null then raise exception 'Mã không được để trống (muốn bỏ dòng thì Huỷ)'; end if;
    if not exists (select 1 from public.catalog_item c where c."Mã nội bộ" = v_ma) then raise exception 'Mã % không có trong danh mục', v_ma; end if;
  end if;
  if s ? 'qty' then
    v_qty := (s->>'qty')::numeric;
    if v_qty = 0 or (v_loai in ('Nhập','Xuất') and v_qty < 0) then raise exception 'Số lượng không hợp lệ (%)', s->>'qty'; end if;
  end if;
  if s ? 'purpose' then v_ly := nullif(btrim(s->>'purpose'), ''); end if;
  if s ? 'note' then v_note := nullif(btrim(s->>'note'), ''); end if;

  if v_ngay is distinct from r.ngay then tr := tr || jsonb_build_object('ngay', r.ngay); sa := sa || jsonb_build_object('ngay', v_ngay); end if;
  if v_loai is distinct from r.loai then tr := tr || jsonb_build_object('loai', r.loai); sa := sa || jsonb_build_object('loai', v_loai); end if;
  if v_ma is distinct from r.internal_code then tr := tr || jsonb_build_object('internal_code', r.internal_code); sa := sa || jsonb_build_object('internal_code', v_ma); end if;
  if v_qty is distinct from r.qty then tr := tr || jsonb_build_object('qty', r.qty); sa := sa || jsonb_build_object('qty', v_qty); end if;
  if v_ly is distinct from r.purpose then tr := tr || jsonb_build_object('purpose', r.purpose); sa := sa || jsonb_build_object('purpose', v_ly); end if;
  if v_note is distinct from r.note then tr := tr || jsonb_build_object('note', r.note); sa := sa || jsonb_build_object('note', v_note); end if;
  if sa = '{}' then return jsonb_build_object('doi', 0, 'id', r.id); end if;

  update public.wh_master set ngay = v_ngay, loai = v_loai, internal_code = v_ma, qty = v_qty, purpose = v_ly, note = v_note,
         review_status = case when v_ma is not null and review_status = 'need_review' then 'approved' else review_status end,
         reviewed_by   = case when v_ma is not null and review_status = 'need_review' then btrim(p->>'nguoi') else reviewed_by end,
         reviewed_at   = case when v_ma is not null and review_status = 'need_review' then now() else reviewed_at end,
         sua_tay_luc = now(), sua_tay_boi = btrim(p->>'nguoi')
   where id = r.id;
  perform public.wh__lich_su(r.id, 'sua', tr, sa, p);
  return jsonb_build_object('doi', (select count(*) from jsonb_object_keys(sa)), 'id', r.id);
end $$;

-- Huỷ một dòng (ghi sai / trùng). p = { id, nguon, nguoi, ly_do }. Không xoá: rejected + ghi chú + khoá.
create or replace function public.wh_huy_dong(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.wh_master;
begin
  perform public.wh__kiem_nguon(p);
  if coalesce(btrim(p->>'ly_do'),'') = '' then raise exception 'Huỷ dòng cần ghi lý do'; end if;
  select * into r from public.wh_master where id = (p->>'id')::bigint for update;
  if not found then raise exception 'Dòng sổ #% không tồn tại', p->>'id'; end if;
  if r.review_status = 'rejected' then raise exception 'Dòng #% đã huỷ / bỏ qua rồi', r.id; end if;
  update public.wh_master set review_status = 'rejected', reviewed_by = btrim(p->>'nguoi'), reviewed_at = now(),
         note = btrim(coalesce(note || ' · ', '') || 'huỷ: ' || btrim(p->>'ly_do')), sua_tay_luc = now(), sua_tay_boi = btrim(p->>'nguoi')
   where id = r.id;
  perform public.wh__lich_su(r.id, 'huy', jsonb_build_object('trang_thai', r.review_status), jsonb_build_object('trang_thai', 'rejected'), p);
  return jsonb_build_object('id', r.id);
end $$;

-- Duyệt dòng chờ (gán mã). p = { id, ma, nguon, nguoi, raw_norm? } — có raw_norm thì bot NHỚ tên đó (wh_alias) cho lần sau.
create or replace function public.wh_duyet_dong(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.wh_master; v_ma text := nullif(upper(btrim(p->>'ma')), '');
begin
  perform public.wh__kiem_nguon(p);
  if v_ma is null or not exists (select 1 from public.catalog_item c where c."Mã nội bộ" = v_ma) then raise exception 'Mã % không có trong danh mục', coalesce(v_ma, '(trống)'); end if;
  select * into r from public.wh_master where id = (p->>'id')::bigint for update;
  if not found then raise exception 'Dòng sổ #% không tồn tại', p->>'id'; end if;
  if r.review_status <> 'need_review' then raise exception 'Dòng #% không ở trạng thái chờ duyệt', r.id; end if;
  update public.wh_master set internal_code = v_ma, review_status = 'approved', reviewed_by = btrim(p->>'nguoi'), reviewed_at = now() where id = r.id;
  if coalesce(btrim(p->>'raw_norm'), '') <> '' then
    insert into public.wh_alias (raw_norm, internal_code, source, created_by) values (btrim(p->>'raw_norm'), v_ma, 'review', btrim(p->>'nguoi'))
    on conflict (raw_norm) do update set internal_code = excluded.internal_code, created_by = excluded.created_by;
  end if;
  perform public.wh__lich_su(r.id, 'duyet', jsonb_build_object('internal_code', r.internal_code, 'trang_thai', r.review_status),
                             jsonb_build_object('internal_code', v_ma, 'trang_thai', 'approved', 'nho_ten', coalesce(p->>'raw_norm','')), p);
  return jsonb_build_object('id', r.id, 'ma', v_ma);
end $$;

-- Bỏ qua dòng chờ (không phải hàng kho). p = { id, nguon, nguoi, ly_do? }.
create or replace function public.wh_bo_qua_dong(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.wh_master;
begin
  perform public.wh__kiem_nguon(p);
  select * into r from public.wh_master where id = (p->>'id')::bigint for update;
  if not found then raise exception 'Dòng sổ #% không tồn tại', p->>'id'; end if;
  if r.review_status <> 'need_review' then raise exception 'Dòng #% không ở trạng thái chờ duyệt', r.id; end if;
  update public.wh_master set review_status = 'rejected', reviewed_by = btrim(p->>'nguoi'), reviewed_at = now(),
         note = btrim(coalesce(note || ' · ', '') || 'BỎ QUA (không phải hàng kho)' || coalesce(': ' || nullif(btrim(p->>'ly_do'),''), ''))
   where id = r.id;
  perform public.wh__lich_su(r.id, 'bo_qua', jsonb_build_object('trang_thai', 'need_review'), jsonb_build_object('trang_thai', 'rejected'), p);
  return jsonb_build_object('id', r.id);
end $$;

-- Kiểm kê: p = { kho?, nguon, nguoi, items: [{internal_code, so_dem}] }. Tồn hệ thống = tổng dòng ĐÃ DUYỆT (như trang Tồn kho của
-- app — wh__qty_dau); chênh ≠ 0 → dòng "Điều chỉnh" đã duyệt, ngày hôm nay (giờ VN). Trả [{internal_code, ton_truoc, so_dem, chenh, id}].
create or replace function public.wh_kiem_ke(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  e jsonb; v_kho text := coalesce(nullif(p->>'kho',''), 'NX'); v_ma text; v_dem numeric; v_ton numeric; v_id bigint; ra jsonb := '[]';
  v_ngay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  perform public.wh__kiem_nguon(p);
  for e in select * from jsonb_array_elements(coalesce(p->'items', '[]')) loop
    v_ma := upper(btrim(e->>'internal_code')); v_dem := (e->>'so_dem')::numeric;
    if v_dem is null or v_dem < 0 then raise exception 'Số đếm của % không hợp lệ', v_ma; end if;
    if not exists (select 1 from public.catalog_item c where c."Mã nội bộ" = v_ma) then raise exception 'Mã % không có trong danh mục', v_ma; end if;
    select coalesce(sum(public.wh__qty_dau(m.loai, m.qty)), 0) into v_ton from public.wh_master m
     where m.warehouse = v_kho and m.internal_code = v_ma and m.review_status = 'approved';
    v_id := null;
    if v_dem - v_ton <> 0 then
      insert into public.wh_master (warehouse, discord_msg_id, line_no, ngay, loai, internal_code, raw_name, qty, keeper, map_status, review_status, reviewed_by, reviewed_at, note)
      values (v_kho, 'kiemke:' || gen_random_uuid()::text, 1, v_ngay, 'Điều chỉnh', v_ma,
              coalesce((select c."Tên ngắn gọn (đề xuất)" from public.catalog_item c where c."Mã nội bộ" = v_ma), v_ma), v_dem - v_ton,
              btrim(p->>'nguoi'), 'auto', 'approved', btrim(p->>'nguoi'), now(), 'Kiểm kê (' || (p->>'nguon') || '): đếm ' || v_dem || ', sổ ' || v_ton)
      returning id into v_id;
    end if;
    if to_regclass('public.wh_kiemke') is not null then        -- giữ lịch sử kiểm kê của Portal
      execute 'insert into public.wh_kiemke (warehouse, internal_code, so_dem, ton_truoc, nguon, nguoi, ngay, applied_at) values ($1,$2,$3,$4,$5,$6,$7,now())'
        using v_kho, v_ma, v_dem, v_ton, p->>'nguon', btrim(p->>'nguoi'), v_ngay;
    end if;
    perform public.wh__lich_su(coalesce(v_id, 0), 'kiem_ke', jsonb_build_object('internal_code', v_ma, 'ton', v_ton),
                               jsonb_build_object('internal_code', v_ma, 'so_dem', v_dem, 'chenh', v_dem - v_ton), p);
    ra := ra || jsonb_build_object('internal_code', v_ma, 'ton_truoc', v_ton, 'so_dem', v_dem, 'chenh', v_dem - v_ton, 'id', v_id);
  end loop;
  return ra;
end $$;

-- Lịch sử sửa (mới nhất trước). p = { nguon?, hanh_dong?, tu_ngay?, gioi_han?, bo_qua? }.
create or replace function public.wh_app_lich_su_sua(p jsonb default '{}') returns jsonb
language sql stable security definer set search_path = public as $$
  with loc as (
    select l.*, m.internal_code ma_dong, m.raw_name, m.loai, m.ngay ngay_dong, m.discord_msg_id
      from public.wh_nhat_ky_sua l left join public.wh_master m on l.khoa ~ '^[0-9]+$' and m.id = l.khoa::bigint
     where l.bang = 'wh_master'
       and (nullif(p->>'nguon','') is null or l.nguon = p->>'nguon')
       and (nullif(p->>'hanh_dong','') is null or l.hanh_dong = p->>'hanh_dong')
       and (nullif(p->>'tu_ngay','') is null or l.luc >= (p->>'tu_ngay')::date))
  select jsonb_build_object('tong', (select count(*) from loc),
    'dong', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'luc', x.luc, 'dong_id', nullif(x.khoa, '0'), 'hanh_dong', x.hanh_dong, 'nguon', x.nguon,
        'nguoi', x.nguoi_ten, 'ly_do', x.ly_do, 'truoc', x.truoc, 'sau', x.sau, 'internal_code', coalesce(x.ma_dong, x.sau->>'internal_code'),
        'raw_name', x.raw_name, 'loai', x.loai, 'ngay', to_char(x.ngay_dong, 'YYYY-MM-DD'), 'discord_msg_id', x.discord_msg_id) order by x.luc desc, x.id desc)
      from (select * from loc order by luc desc, id desc
             limit least(greatest(coalesce((p->>'gioi_han')::int, 100), 1), 500) offset greatest(coalesce((p->>'bo_qua')::int, 0), 0)) x), '[]'))
$$;

-- Danh mục mã cho ô chọn mã trên app.
create or replace function public.wh_app_danh_muc() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('ma', c."Mã nội bộ", 'ten', c."Tên ngắn gọn (đề xuất)") order by c."Tên ngắn gọn (đề xuất)"), '[]')
    from public.catalog_item c where c."Mã nội bộ" is not null
$$;

-- Nhật ký cho app: như bản app-doc.sql + cờ sửa tay (sua_tay_luc / sua_tay_boi).
create or replace function public.wh_app_nhat_ky(p jsonb default '{}') returns jsonb
language sql stable security definer set search_path = public as $$
  with loc as (
    select m.*, c."Tên ngắn gọn (đề xuất)" ten from public.wh_master m left join public.catalog_item c on c."Mã nội bộ" = m.internal_code
     where m.warehouse = coalesce(nullif(p->>'kho',''), 'NX')
       and (nullif(p->>'loai','') is null or m.loai = p->>'loai')
       and (nullif(p->>'trang_thai','') is null or m.review_status = p->>'trang_thai')
       and (nullif(p->>'ma','') is null or m.internal_code = p->>'ma')
       and (nullif(p->>'tu_ngay','') is null or m.ngay >= (p->>'tu_ngay')::date)
       and (nullif(p->>'den_ngay','') is null or m.ngay <= (p->>'den_ngay')::date)
       and (nullif(btrim(p->>'tu_khoa'),'') is null or m.raw_name ilike '%' || btrim(p->>'tu_khoa') || '%'
            or m.internal_code ilike '%' || btrim(p->>'tu_khoa') || '%' or c."Tên ngắn gọn (đề xuất)" ilike '%' || btrim(p->>'tu_khoa') || '%'))
  select jsonb_build_object('tong', (select count(*) from loc),
    'dong', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'ngay', to_char(x.ngay, 'YYYY-MM-DD'), 'loai', x.loai, 'internal_code', x.internal_code,
        'ten', x.ten, 'raw_name', x.raw_name, 'qty', x.qty, 'purpose', x.purpose, 'note', x.note, 'keeper', x.keeper,
        'trang_thai', x.review_status, 'discord_msg_id', x.discord_msg_id, 'ghi_luc', x.created_at,
        'sua_tay_luc', x.sua_tay_luc, 'sua_tay_boi', x.sua_tay_boi) order by x.ngay desc, x.id desc)
      from (select * from loc order by ngay desc, id desc
             limit least(greatest(coalesce((p->>'gioi_han')::int, 100), 1), 200) offset greatest(coalesce((p->>'bo_qua')::int, 0), 0)) x), '[]'))
$$;

do $$
declare f text; r text;
begin
  foreach f in array array['public.wh_sua_dong(jsonb)', 'public.wh_huy_dong(jsonb)', 'public.wh_duyet_dong(jsonb)', 'public.wh_bo_qua_dong(jsonb)',
                           'public.wh_kiem_ke(jsonb)', 'public.wh_app_lich_su_sua(jsonb)', 'public.wh_app_danh_muc()', 'public.wh_app_nhat_ky(jsonb)'] loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon','authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f, r); end if;
    end loop;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
    if exists (select 1 from pg_roles where rolname = 'kho_app_doc') then execute format('grant execute on function %s to kho_app_doc', f); end if;
  end loop;
  -- hàm nội bộ: không ai gọi trực tiếp
  foreach f in array array['public.wh__kiem_nguon(jsonb)', 'public.wh__lich_su(bigint,text,jsonb,jsonb,jsonb)'] loop
    execute format('revoke all on function %s from public', f);
  end loop;
end $$;
