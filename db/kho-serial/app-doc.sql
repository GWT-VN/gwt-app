-- Hàm ĐỌC cho khu Kho của app GWT (GWT-VN/gwt-app, /kho) + role chỉ đọc kho_app_doc. Chạy SAU migration.sql.
-- App xem đúng dữ liệu bot Bắp ghi — cùng nguồn với Google Sheet theo dõi — và KHÔNG ghi gì.
-- CHỈ THÊM hàm + role; không đổi bảng. Cách lùi: drop function public.wh_ds_may(jsonb), public.wh_ds_giao_dich(jsonb),
--   public.wh_ds_kiem_ke(); revoke all ... from kho_app_doc; drop role kho_app_doc.
-- Login + mật khẩu của kho_app_doc bật NGOÀI repo (SQL Editor): alter role kho_app_doc login password '...';

-- Danh sách máy (mỗi máy một dòng, đủ trường như tab "Danh sách máy" — dùng lại wh__may_sheet). Mới cập nhật trước.
-- p: dia_diem, tinh_trang, trang_thai, so_huu, internal_code, tu_khoa (serial, bỏ dấu cách / hoa thường), gioi_han (≤500), bo_qua.
create or replace function public.wh_ds_may(p jsonb default '{}') returns jsonb
language sql stable security definer set search_path = public as $$
  with loc as (
    select m.id, m.updated_at from public.wh_may m
     where (nullif(p->>'dia_diem','') is null or m.dia_diem_ma = p->>'dia_diem')
       and (nullif(p->>'tinh_trang','') is null or m.tinh_trang = p->>'tinh_trang')
       and (nullif(p->>'trang_thai','') is null or m.trang_thai = p->>'trang_thai')
       and (nullif(p->>'so_huu','') is null or m.so_huu = p->>'so_huu')
       and (nullif(p->>'internal_code','') is null or m.internal_code = p->>'internal_code')
       and (nullif(public.wh__norm(p->>'tu_khoa'),'') is null or m.serial_norm like '%' || public.wh__norm(p->>'tu_khoa') || '%'))
  select jsonb_build_object('tong', (select count(*) from loc),
    'dong', coalesce((select jsonb_agg(public.wh__may_sheet(t.id) order by t.updated_at desc, t.id desc) from (
       select id, updated_at from loc order by updated_at desc, id desc
        limit least(greatest(coalesce((p->>'gioi_han')::int, 200), 1), 500) offset greatest(coalesce((p->>'bo_qua')::int, 0), 0)) t), '[]'))
$$;

-- Nhật ký phiếu kho (mới nhất trước), mỗi phiếu kèm từng máy. Bỏ phiếu quản trị (cấp quyền, cấu hình mã).
-- p: loai, tu_ngay, den_ngay (YYYY-MM-DD, theo ngày nghiệp vụ), tu_khoa (serial), gioi_han (≤200), bo_qua.
create or replace function public.wh_ds_giao_dich(p jsonb default '{}') returns jsonb
language sql stable security definer set search_path = public as $$
  with loc as (
    select g.* from public.wh_giao_dich g
     where g.loai not in ('cap_quyen','cau_hinh')
       and (nullif(p->>'loai','') is null or g.loai = p->>'loai')
       and (nullif(p->>'tu_ngay','') is null or g.ngay >= (p->>'tu_ngay')::date)
       and (nullif(p->>'den_ngay','') is null or g.ngay <= (p->>'den_ngay')::date)
       and (nullif(public.wh__norm(p->>'tu_khoa'),'') is null or exists (
             select 1 from public.wh_may_su_kien e where e.giao_dich_id = g.id
                and (public.wh__norm(e.sau->>'serial') like '%' || public.wh__norm(p->>'tu_khoa') || '%'
                  or public.wh__norm(e.truoc->>'serial') like '%' || public.wh__norm(p->>'tu_khoa') || '%'))))
  select jsonb_build_object('tong', (select count(*) from loc),
    'dong', coalesce((select jsonb_agg(jsonb_build_object(
        'ma', g.ma, 'loai', g.loai, 'muc_dich', g.muc_dich, 'ngay', to_char(g.ngay, 'YYYY-MM-DD'), 'ghi_nhan_luc', g.created_at,
        'tu', (select ten from public.wh_dia_diem where ma = g.tu_dia_diem), 'den', (select ten from public.wh_dia_diem where ma = g.den_dia_diem),
        'den_chi_tiet', g.den_chi_tiet, 'nguoi_giao', g.nguoi_giao, 'nguoi_nhan', g.nguoi_nhan, 'nguoi_phu_trach', g.nguoi_phu_trach,
        'de_xuat', coalesce(g.nguoi_de_xuat_ten, g.nguoi_de_xuat_id), 'xac_nhan', coalesce(g.nguoi_xac_nhan_ten, g.nguoi_xac_nhan_id),
        'nguon', g.nguon, 'ghi_chu', g.ghi_chu, 'ly_do', g.ly_do,
        'may', coalesce((select jsonb_agg(jsonb_build_object('serial', e.sau->>'serial', 'serial_truoc', e.truoc->>'serial',
                   'internal_code', e.sau->>'internal_code',
                   'ten_model', (select "Tên ngắn gọn (đề xuất)" from public.catalog_item where "Mã nội bộ" = e.sau->>'internal_code'),
                   'tinh_trang_truoc', e.truoc->>'tinh_trang', 'tinh_trang_sau', e.sau->>'tinh_trang', 'trang_thai_sau', e.sau->>'trang_thai',
                   'tu', (select ten from public.wh_dia_diem where ma = e.tu_dia_diem), 'den', (select ten from public.wh_dia_diem where ma = e.den_dia_diem))
                   order by e.thu_tu) from public.wh_may_su_kien e where e.giao_dich_id = g.id), '[]'))
        order by g.id desc)
      from (select * from loc order by id desc
             limit least(greatest(coalesce((p->>'gioi_han')::int, 50), 1), 200) offset greatest(coalesce((p->>'bo_qua')::int, 0), 0)) g), '[]'))
$$;

-- Các đợt kiểm kê (mới nhất trước) + số dòng có serial / số máy chưa serial đã đếm. Chi tiết đợt: wh_kiem_ke_doi_chieu(ma).
create or replace function public.wh_ds_kiem_ke() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('ma', d.ma, 'dia_diem', d.dia_diem_ma,
           'dia_diem_ten', (select ten from public.wh_dia_diem where ma = d.dia_diem_ma), 'trang_thai', d.trang_thai,
           'nguoi_tao', d.nguoi_tao, 'ghi_chu', d.ghi_chu, 'tao_luc', d.created_at, 'ap_luc', d.applied_at,
           'so_dong', (select count(*) from public.wh_kiem_ke_dong k where k.dot_id = d.id and not k.da_xoa),
           'so_khong_serial', (select coalesce(sum(so_luong), 0) from public.wh_kiem_ke_khong_serial s where s.dot_id = d.id))
           order by d.id desc), '[]')
    from public.wh_kiem_ke_dot d
$$;

-- ---------------------------------------------------------------- role chỉ đọc cho app
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'kho_app_doc') then create role kho_app_doc nologin noinherit; end if;
  if exists (select 1 from pg_roles where rolname = 'postgres')
     and not exists (select 1 from pg_auth_members where roleid = 'kho_app_doc'::regrole and member = 'postgres'::regrole and admin_option) then
    execute 'grant kho_app_doc to postgres with admin option';
  end if;
end $$;
alter role kho_app_doc set statement_timeout = '15s';
alter role kho_app_doc set default_transaction_read_only = on;

do $$ declare f text; r text;
begin
  -- Hàm mới: thu EXECUTE mặc định khỏi public/anon/authenticated (giống mọi hàm wh_*).
  foreach f in array array['public.wh_ds_may(jsonb)', 'public.wh_ds_giao_dich(jsonb)', 'public.wh_ds_kiem_ke()'] loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon','authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f, r); end if;
    end loop;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
  -- CHỈ hàm đọc (stable) cho app. Hàm ghi (wh_ghi_giao_dich, wh_kiem_ke_ghi, wh_kiem_ke_ap, wh_cap_quyen, wh_cau_hinh_ma_serial,
  -- wh_dong_bo_xong) KHÔNG cấp.
  foreach f in array array['public.wh_ds_may(jsonb)', 'public.wh_ds_giao_dich(jsonb)', 'public.wh_ds_kiem_ke()',
      'public.wh_tong_hop_sheet()', 'public.wh_ton_serial(jsonb)', 'public.wh_tra_serial(text)', 'public.wh_may_can_xu_ly(jsonb)',
      'public.wh_doi_chieu_so()', 'public.wh_dia_diem_ds()', 'public.wh_kiem_ke_doi_chieu(text)'] loop
    execute format('grant execute on function %s to kho_app_doc', f);
  end loop;
end $$;
