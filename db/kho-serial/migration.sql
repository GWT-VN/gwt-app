-- Kho theo serial: hồ sơ máy + lịch sử di chuyển + kiểm kê, nối sổ số lượng kho v2 (wh_master).
-- Spec: gwt-discord-bot/docs/superpowers/specs/2026-11-02-kho-serial-design.md
-- Đích: GWT-Masterdata (qynpywysgltspmgnhhga). Chuyển file này vào GWT-Masterdata/supabase/migrations/<UTC ts>_wh_kho_serial.sql.
-- CHỈ THÊM bảng/hàm/trigger mới; không ALTER bảng masterdata gốc (catalog_item, installed_base, customers). Theo luật repo:
-- cột hệ thống + trigger updated_at, RLS bật (0 policy = service_role-only, khuôn sales.shopee_stocks), không xoá vật lý.
-- Bảng ở public prefix wh_ (nối module kho có sẵn: wh_master, wh_alias…), không mở schema riêng — anh Dũng duyệt điểm này.
-- Cách lùi: drop trigger wh_master_chan_tinh_doi on public.wh_master; drop function public.wh_* (của file này);
--           drop table wh_kiem_ke_khong_serial, wh_kiem_ke_dong, wh_kiem_ke_dot, wh_may_su_kien, wh_nhat_ky_sua, wh_giao_dich,
--           wh_may, wh_vai, wh_ma_serial, wh_dia_diem; drop role kho_serial_writer.
--           Dòng wh_master do luồng này ghi có discord_msg_id LIKE 'serial:%' (xoá được theo tiền tố đó nếu lùi hẳn).

-- ---------------------------------------------------------------- tiện ích
create or replace function public.wh__norm(s text) returns text
language sql immutable parallel safe as $$ select upper(regexp_replace(btrim(coalesce(s,'')), '\s+', '', 'g')) $$;

create or replace function public.wh__loi(p_ma text, p_chi_tiet text default '') returns void
language plpgsql as $$ begin raise exception using errcode = 'WHE01', message = p_ma, detail = coalesce(p_chi_tiet,''); end $$;

-- ---------------------------------------------------------------- bảng
create table if not exists public.wh_dia_diem (
  ma         text primary key,
  ten        text not null,
  loai       text not null check (loai in ('kho','trung_bay','kiem_dinh','quay_chup','bao_hanh','khach','nha_cung_cap','khong_ro','khac')),
  warehouse  text check (warehouse in ('NX','HCM')),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  check ((loai = 'kho') = (warehouse is not null))
);
create unique index if not exists wh_dia_diem_ten_uq on public.wh_dia_diem (lower(ten));
create unique index if not exists wh_dia_diem_warehouse_uq on public.wh_dia_diem (warehouse) where warehouse is not null;
comment on table public.wh_dia_diem is 'Địa điểm máy có thể ở. Chỉ loai=kho có warehouse (nối sổ số lượng wh_master).';

insert into public.wh_dia_diem (ma, ten, loai, warehouse) values
  ('KHO_NX', 'Kho Nguyễn Xiển', 'kho', 'NX'),
  ('KHO_HCM', 'Kho HCM', 'kho', 'HCM'),
  ('KHACH', 'Khách hàng', 'khach', null),
  ('NCC', 'Nhà cung cấp', 'nha_cung_cap', null),
  ('KHONG_TIM_THAY', 'Không tìm thấy (sau kiểm kê)', 'khong_ro', null)
on conflict (ma) do nothing;

create table if not exists public.wh_ma_serial (
  internal_code text primary key references public.catalog_item("Mã nội bộ"),
  che_do        text not null default 'chuan_bi' check (che_do in ('chuan_bi','bat_buoc','tat')),
  ghi_chu       text,
  cap_nhat_boi  text,
  cap_nhat_luc  timestamptz not null default now()
);
comment on table public.wh_ma_serial is 'Mã máy quản lý theo serial. chuan_bi = chỉ đăng ký/đối soát serial, sổ số lượng vẫn do luồng cũ (Portal/kho v2) ghi; bat_buoc = mọi biến động tồn của mã đi qua luồng serial, luồng cũ bị chặn. Rỗng = kho v2 chạy như cũ.';

create table if not exists public.wh_vai (
  discord_id   text primary key check (discord_id ~ '^\d{5,25}$'),
  ten          text not null,
  vai          text[] not null check (vai <@ array['kho','kiem_ke','quan_tri']::text[]),
  active       boolean not null default true,
  cap_nhat_luc timestamptz not null default now()
);
comment on table public.wh_vai is 'Quyền kho serial theo ID Discord. kho=ghi nhập/xuất/điều chuyển, kiem_ke=kiểm kê/sửa thực tế, quan_tri=mọi việc.';

create table if not exists public.wh_may (
  id                bigserial primary key,
  serial            text not null check (btrim(serial) <> ''),
  serial_norm       text generated always as (public.wh__norm(serial)) stored,
  internal_code     text not null references public.catalog_item("Mã nội bộ"),
  tinh_trang        text not null check (tinh_trang in ('moi','da_qua_su_dung','hong','da_tan_trang','chua_xac_nhan')),
  trang_thai        text not null check (trang_thai in ('san_sang','dang_su_dung','cho_kiem_tra','dang_bao_hanh','dang_bao_tri',
                                                         'dang_sua_chua','de_xuat_thanh_ly','da_thanh_ly')),
  so_huu            text not null check (so_huu in ('cong_ty','khach','da_thanh_ly')),
  dia_diem_ma       text not null references public.wh_dia_diem(ma),
  dia_diem_chi_tiet text,
  muc_dich_hien_tai text,
  phuong_an         text check (phuong_an in ('tiep_tuc','sua_chua','refurbish','thanh_ly')),
  installed_serial  text unique references public.installed_base(serial),
  nguon_khoi_tao    text not null check (nguon_khoi_tao in ('giao_dich','kiem_ke','dinh_danh')),
  ghi_chu           text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (serial_norm)
);
comment on table public.wh_may is 'Hồ sơ duy nhất mỗi máy (khoá id; sửa serial vẫn giữ lịch sử). Bốn trục tách riêng: tinh_trang, trang_thai, vị trí, mục đích.';

create table if not exists public.wh_giao_dich (
  id            bigserial primary key,
  ma            text not null unique,
  loai          text not null check (loai in ('nhap','xuat','dieu_chuyen','dinh_danh','thanh_ly','phuong_an','sua','kiem_ke','cap_quyen','cau_hinh')),
  muc_dich      text,
  ngay          date not null,
  tu_dia_diem   text references public.wh_dia_diem(ma),
  den_dia_diem  text references public.wh_dia_diem(ma),
  den_chi_tiet  text,
  nguoi_giao    text,
  nguoi_nhan    text,
  nguoi_phu_trach text,
  nguoi_de_xuat_id   text not null,
  nguoi_de_xuat_ten  text,
  nguoi_xac_nhan_id  text,
  nguoi_xac_nhan_ten text,
  xac_nhan_message_id text,
  nguon_channel_id   text,
  nguon_message_id   text,
  ly_do         text,
  nguon         text,
  ghi_chu       text,
  du_lieu       jsonb not null,
  ket_qua       jsonb,
  created_at    timestamptz not null default now()
);
comment on table public.wh_giao_dich is 'Mỗi lần ghi (phiếu). ma UNIQUE = khoá chống ghi đôi. ngay = ngày diễn ra nghiệp vụ; created_at = lúc ghi nhận. Nguồn = tin Discord (kênh, id, link, nội dung lúc đề xuất); sửa/xoá tin sau đó không đổi phiếu.';

create table if not exists public.wh_may_su_kien (
  id            bigserial primary key,
  giao_dich_id  bigint not null references public.wh_giao_dich(id),
  may_id        bigint not null references public.wh_may(id),
  thu_tu        int not null,
  loai          text not null,
  muc_dich      text,
  tu_dia_diem   text,
  den_dia_diem  text,
  truoc         jsonb,
  sau           jsonb not null,
  ghi_chu       text,
  created_at    timestamptz not null default now(),
  unique (giao_dich_id, may_id)
);
create index if not exists wh_may_su_kien_may_idx on public.wh_may_su_kien (may_id, id);
comment on table public.wh_may_su_kien is 'Lịch sử từng máy. truoc/sau = ảnh đủ trường máy; truoc null = máy mới có hồ sơ (không dựng lịch sử trước đó).';

create table if not exists public.wh_nhat_ky_sua (
  id           bigserial primary key,
  giao_dich_id bigint references public.wh_giao_dich(id),
  bang         text not null,
  khoa         text not null,
  truoc        jsonb,
  sau          jsonb,
  ly_do        text not null,
  nguoi_id     text not null,
  nguoi_ten    text,
  luc          timestamptz not null default now()
);

create table if not exists public.wh_kiem_ke_dot (
  id          bigserial primary key,
  ma          text not null unique,
  dia_diem_ma text not null references public.wh_dia_diem(ma),
  trang_thai  text not null default 'nhap' check (trang_thai in ('nhap','da_ap','huy')),
  nguoi_tao   text not null,
  ghi_chu     text,
  created_at  timestamptz not null default now(),
  applied_at  timestamptz,
  ket_qua     jsonb
);

create table if not exists public.wh_kiem_ke_dong (
  id            bigserial primary key,
  dot_id        bigint not null references public.wh_kiem_ke_dot(id),
  serial        text not null,
  serial_norm   text generated always as (public.wh__norm(serial)) stored,
  internal_code text not null references public.catalog_item("Mã nội bộ"),
  tinh_trang    text not null check (tinh_trang in ('moi','da_qua_su_dung','hong','da_tan_trang','chua_xac_nhan')),
  trang_thai    text check (trang_thai in ('san_sang','dang_su_dung','cho_kiem_tra','dang_bao_hanh','dang_bao_tri','dang_sua_chua','de_xuat_thanh_ly')),
  ghi_chu       text,
  nguoi         text not null,
  da_xoa        boolean not null default false,
  cap_nhat_luc  timestamptz not null default now(),
  unique (dot_id, serial_norm)
);

create table if not exists public.wh_kiem_ke_khong_serial (
  dot_id        bigint not null references public.wh_kiem_ke_dot(id),
  internal_code text not null references public.catalog_item("Mã nội bộ"),
  so_luong      int not null check (so_luong >= 0),
  ghi_chu       text,
  primary key (dot_id, internal_code)
);
comment on table public.wh_kiem_ke_khong_serial is 'Máy đếm được nhưng chưa có/chưa đọc được serial = chờ bổ sung serial.';

create table if not exists public.wh_cau_hinh (
  khoa     text primary key,
  gia_tri  jsonb not null,
  ghi_chu  text
);
insert into public.wh_cau_hinh values ('tu_xac_nhan', 'true', 'Người đề xuất có đủ vai được tự xác nhận phiếu của mình. false = phải người khác (đủ vai) xác nhận.')
on conflict (khoa) do nothing;

-- Hàng đợi đồng bộ Google Sheets (outbox): ghi CÙNG transaction với phiếu → khởi động lại không mất; Sheets lỗi thì còn 'cho'.
create table if not exists public.wh_dong_bo (
  id           bigserial primary key,
  giao_dich_id bigint not null unique references public.wh_giao_dich(id),
  trang_thai   text not null default 'cho' check (trang_thai in ('cho','xong')),
  so_lan       int not null default 0,
  loi          text,
  created_at   timestamptz not null default now(),
  xong_luc     timestamptz
);

alter table public.wh_cau_hinh enable row level security;
alter table public.wh_dong_bo enable row level security;
alter table public.wh_dia_diem enable row level security;
alter table public.wh_ma_serial enable row level security;
alter table public.wh_vai enable row level security;
alter table public.wh_may enable row level security;
alter table public.wh_giao_dich enable row level security;
alter table public.wh_may_su_kien enable row level security;
alter table public.wh_nhat_ky_sua enable row level security;
alter table public.wh_kiem_ke_dot enable row level security;
alter table public.wh_kiem_ke_dong enable row level security;
alter table public.wh_kiem_ke_khong_serial enable row level security;

-- Cột hệ thống (luật GWT-Masterdata 2026-09-03, CI smoke 7a): mọi bảng mới có created_at/updated_at + trigger set_updated_at.
do $$ declare t text;
begin
  foreach t in array array['wh_dia_diem','wh_ma_serial','wh_vai','wh_cau_hinh','wh_may','wh_giao_dich','wh_may_su_kien',
                           'wh_nhat_ky_sua','wh_dong_bo','wh_kiem_ke_dot','wh_kiem_ke_dong','wh_kiem_ke_khong_serial'] loop
    execute format('alter table public.%I add column if not exists created_at timestamptz not null default now()', t);
    execute format('alter table public.%I add column if not exists updated_at timestamptz not null default now()', t);
    execute format('drop trigger if exists %I on public.%I', 'trg_' || t || '_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', 'trg_' || t || '_updated_at', t);
  end loop;
end $$;

-- Quyền bảng tường minh (khuôn GWT-Masterdata, vd 20261023074949): default privileges của DB cấp ALL cho anon/authenticated
-- trên bảng mới → thu lại; chỉ service_role đọc/ghi thẳng. RLS bật, 0 policy (cố ý). Bot chỉ đi qua hàm security definer.
do $$ declare t text; r text;
begin
  foreach t in array array['wh_dia_diem','wh_ma_serial','wh_vai','wh_cau_hinh','wh_may','wh_giao_dich','wh_may_su_kien',
                           'wh_nhat_ky_sua','wh_dong_bo','wh_kiem_ke_dot','wh_kiem_ke_dong','wh_kiem_ke_khong_serial'] loop
    foreach r in array array['anon','authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on public.%I from %I', t, r); end if;
    end loop;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant all on public.%I to service_role', t); end if;
  end loop;
end $$;

-- ---------------------------------------------------------------- trigger chặn tính đôi
-- Mã ở chế độ BẮT BUỘC serial: dòng sổ số lượng 'approved' chỉ được đến từ luồng serial (một nghiệp vụ chỉ tính tồn một lần).
-- Mã 'chuan_bi' không bị chặn: luồng cũ vẫn ghi sổ, luồng serial không ghi sổ cho mã đó (xem wh__ghi_so).
create or replace function public.wh__chan_tinh_doi() returns trigger
language plpgsql as $$
begin
  if new.review_status = 'approved' and new.internal_code is not null
     and new.discord_msg_id not like 'serial:%'
     and exists (select 1 from public.wh_ma_serial s where s.internal_code = new.internal_code and s.che_do = 'bat_buoc') then
    perform public.wh__loi('MA_QUAN_LY_SERIAL',
      'Mã ' || new.internal_code || ' quản lý theo serial: ghi nhập/xuất/kiểm kê qua luồng serial (Bắp kênh kho), không qua duyệt/kiểm kê số lượng.');
  end if;
  return new;
end $$;
drop trigger if exists wh_master_chan_tinh_doi on public.wh_master;
create trigger wh_master_chan_tinh_doi before insert or update on public.wh_master
  for each row execute function public.wh__chan_tinh_doi();

-- ---------------------------------------------------------------- hàm nội bộ
create or replace function public.wh__co_vai(p_actor text, p_vai text) returns boolean
language sql stable as $$
  select exists (select 1 from public.wh_vai v where v.discord_id = p_actor and v.active
                  and (v.vai && string_to_array(p_vai, '|') or 'quan_tri' = any(v.vai)))
$$;

create or replace function public.wh__can_vai(p_actor text, p_vai text) returns void
language plpgsql as $$
begin
  if p_actor is null or not public.wh__co_vai(p_actor, p_vai) then
    perform public.wh__loi('KHONG_CO_QUYEN', 'Cần vai "' || p_vai || '" (hoặc quan_tri).');
  end if;
end $$;

create or replace function public.wh__la_serial(p_code text) returns boolean
language sql stable as $$ select exists (select 1 from public.wh_ma_serial where internal_code = p_code and che_do <> 'tat') $$;

create or replace function public.wh__bat_buoc(p_code text) returns boolean
language sql stable as $$ select exists (select 1 from public.wh_ma_serial where internal_code = p_code and che_do = 'bat_buoc') $$;

-- Quyền nằm ở NGƯỜI XÁC NHẬN (người đề xuất có thể là bất kỳ ai được gọi bot trong kênh). Bản xem trước chưa có người xác nhận → bỏ qua.
create or replace function public.wh__can_xac_nhan(p jsonb, p_vai text) returns void
language plpgsql as $$
begin
  if nullif(p->>'xac_nhan_id','') is null then return; end if;
  perform public.wh__can_vai(p->>'xac_nhan_id', p_vai);
  if p->>'xac_nhan_id' = p->>'actor_id'
     and not coalesce((select (gia_tri #>> '{}')::boolean from public.wh_cau_hinh where khoa = 'tu_xac_nhan'), false) then
    perform public.wh__loi('PHAI_NGUOI_KHAC_XAC_NHAN', 'Cấu hình không cho tự xác nhận phiếu của mình.');
  end if;
end $$;

create or replace function public.wh__can_nguoi_xac_nhan(p jsonb) returns void
language plpgsql as $$
begin
  if nullif(p->>'xac_nhan_id','') is null then perform public.wh__loi('THIEU_NGUOI_XAC_NHAN'); end if;
end $$;

create or replace function public.wh__anh(m public.wh_may) returns jsonb
language sql stable as $$ select to_jsonb(m) - 'created_at' - 'updated_at' - 'id' $$;

-- Khoá sổ số lượng của một máy: warehouse nếu máy thuộc công ty và đang ở địa điểm loại kho; null nếu không tính tồn.
create or replace function public.wh__kho_cua(p_so_huu text, p_dia_diem text) returns text
language sql stable as $$
  select case when p_so_huu = 'cong_ty' then (select warehouse from public.wh_dia_diem where ma = p_dia_diem) end
$$;

-- Địa điểm từ {ma} hoặc {ten, loai}; tạo mới địa điểm ngoài (không tạo kho). null khi p null.
create or replace function public.wh__dia_diem(p jsonb) returns text
language plpgsql as $$
declare v_ma text; v_loai text;
begin
  if p is null or p = 'null'::jsonb then return null; end if;
  if p ? 'ma' then
    select ma into v_ma from public.wh_dia_diem where ma = p->>'ma' and active;
    if v_ma is null then perform public.wh__loi('DIA_DIEM_KHONG_CO', coalesce(p->>'ma','')); end if;
    return v_ma;
  end if;
  if coalesce(btrim(p->>'ten'),'') = '' then perform public.wh__loi('THIEU_DIA_DIEM', 'Cần mã hoặc tên địa điểm.'); end if;
  select ma into v_ma from public.wh_dia_diem where lower(ten) = lower(btrim(p->>'ten'));
  if v_ma is not null then return v_ma; end if;
  v_loai := coalesce(p->>'loai','khac');
  if v_loai = 'kho' then perform public.wh__loi('KHONG_TAO_KHO', 'Kho mới do quản trị khai trong wh_dia_diem.'); end if;
  v_ma := 'DD_' || upper(left(regexp_replace(public.wh__norm(p->>'ten'), '[^A-Z0-9]', '', 'g'), 20)) || '_' || substr(md5(lower(btrim(p->>'ten'))),1,4);
  insert into public.wh_dia_diem (ma, ten, loai) values (v_ma, btrim(p->>'ten'), v_loai);
  return v_ma;
end $$;

-- Cộng dồn chênh lệch sổ số lượng: khoá "W|CODE" -> số.
create or replace function public.wh__cong(p_map jsonb, p_w text, p_code text, p_d numeric) returns jsonb
language sql immutable as $$
  select case when p_w is null or p_d = 0 then p_map
              else jsonb_set(p_map, array[p_w || '|' || p_code], to_jsonb(coalesce((p_map->>(p_w || '|' || p_code))::numeric, 0) + p_d)) end
$$;

-- Ghi dòng wh_master từ map chênh lệch. p_kieu: 'nx' (Nhập/Xuất) hoặc 'dc' (Điều chỉnh có dấu).
create or replace function public.wh__ghi_so(p_gd public.wh_giao_dich, p_map jsonb, p_kieu text, p_ghi_chu jsonb) returns jsonb
language plpgsql as $$
declare k text; v_d numeric; v_w text; v_code text; v_line int := 0; v_loai text; v_out jsonb := '[]'; v_kenh text;
begin
  for k in select key from jsonb_each(p_map) order by key loop
    v_d := (p_map->>k)::numeric;
    continue when v_d = 0;
    v_w := split_part(k, '|', 1); v_code := substr(k, length(v_w) + 2);
    -- mã đang 'chuan_bi': sổ số lượng vẫn do luồng cũ ghi → luồng serial không ghi (tránh tính hai lần)
    continue when public.wh__la_serial(v_code) and not public.wh__bat_buoc(v_code);
    v_line := v_line + 1;
    v_loai := case when p_kieu = 'dc' then 'Điều chỉnh' when v_d > 0 then 'Nhập' else 'Xuất' end;
    v_kenh := case when v_loai <> 'Xuất' then null
                   when p_gd.muc_dich in ('ban','tang') then 'khach'
                   when p_gd.loai = 'thanh_ly' then 'hong' else 'noi_bo' end;
    insert into public.wh_master (warehouse, discord_msg_id, line_no, ngay, loai, internal_code, raw_name, qty,
                                  counterparty, purpose, keeper, keeper_id, note, map_status, review_status, source_ts,
                                  nguon_nhap, kenh_xuat)
    values (v_w, 'serial:' || p_gd.ma, v_line, p_gd.ngay, v_loai, v_code,
            coalesce(p_ghi_chu->>v_code, v_code),
            case when p_kieu = 'dc' then v_d else abs(v_d) end,
            p_gd.du_lieu->>'doi_tac', coalesce(p_gd.muc_dich, p_gd.loai),
            coalesce(p_gd.nguoi_xac_nhan_ten, p_gd.nguoi_xac_nhan_id, p_gd.nguoi_de_xuat_ten, p_gd.nguoi_de_xuat_id),
            coalesce(p_gd.nguoi_xac_nhan_id, p_gd.nguoi_de_xuat_id),
            'Kho serial ' || p_gd.loai || ' ' || p_gd.ma, 'auto', 'approved', now(),
            case when v_loai = 'Nhập' and p_gd.du_lieu->>'nguon_nhap' in ('kim_giang','ncc') then p_gd.du_lieu->>'nguon_nhap' end,
            v_kenh);
    v_out := v_out || jsonb_build_object('warehouse', v_w, 'internal_code', v_code, 'loai', v_loai,
                                         'qty', case when p_kieu = 'dc' then v_d else abs(v_d) end);
  end loop;
  return v_out;
end $$;

create or replace function public.wh__su_kien(p_gd bigint, p_may bigint, p_thu_tu int, p_loai text, p_muc text,
                                              p_truoc jsonb, p_sau jsonb, p_ghi_chu text) returns void
language sql as $$
  insert into public.wh_may_su_kien (giao_dich_id, may_id, thu_tu, loai, muc_dich, tu_dia_diem, den_dia_diem, truoc, sau, ghi_chu)
  values (p_gd, p_may, p_thu_tu, p_loai, p_muc, p_truoc->>'dia_diem_ma', p_sau->>'dia_diem_ma', p_truoc, p_sau, p_ghi_chu)
$$;

create or replace function public.wh__ngay(p text) returns date
language plpgsql stable as $$
begin
  if p is null or p = '' then return (now() at time zone 'Asia/Ho_Chi_Minh')::date; end if;
  return p::date;
exception when others then perform public.wh__loi('NGAY_SAI', p); return null;
end $$;

-- ---------------------------------------------------------------- lõi giao dịch
create or replace function public.wh__thuc_hien(p jsonb) returns jsonb
language plpgsql as $$
declare
  v_loai text := p->>'loai';
  v_muc text := nullif(p->>'muc_dich','');
  v_actor text := p->>'actor_id';
  v_tu text; v_den text; v_gd public.wh_giao_dich;
  v_map jsonb := '{}'; v_ten_so jsonb := '{}'; v_may_out jsonb := '[]'; v_khong_serial jsonb := '[]'; v_canh_bao jsonb := '[]';
  it jsonb; s text; v_code text; v_sl int; v_m public.wh_may; v_truoc jsonb; v_sau jsonb; v_thu_tu int := 0;
  v_tinh text; v_trang text; v_so_huu text; v_den_m text; v_den_ct text; v_w_tu text; v_w_den text; v_so jsonb; v_ton numeric;
  v_doi jsonb; v_ly_do text; v_co boolean;
begin
  if coalesce(p->>'ma','') = '' then perform public.wh__loi('THIEU_MA_PHIEU'); end if;
  if v_loai not in ('nhap','xuat','dieu_chuyen','dinh_danh','thanh_ly','phuong_an','sua') then perform public.wh__loi('LOAI_SAI', coalesce(v_loai,'')); end if;
  if coalesce(v_actor,'') = '' then perform public.wh__loi('THIEU_NGUOI_DE_XUAT'); end if;
  perform public.wh__can_xac_nhan(p, case v_loai when 'thanh_ly' then 'quan_tri' when 'sua' then 'kiem_ke'
                                                 when 'dinh_danh' then 'kho|kiem_ke' when 'phuong_an' then 'kho|kiem_ke' else 'kho' end);
  if v_loai = 'nhap' and (v_muc is null or v_muc not in ('hang_moi','nhan_lai','thu_hoi','sau_sua_chua','khac')) then
    perform public.wh__loi('MUC_DICH_SAI', 'Nhập: hang_moi, nhan_lai, thu_hoi, sau_sua_chua, khac.'); end if;
  if v_loai = 'xuat' and (v_muc is null or v_muc not in ('ban','tang','trung_bay','quay_chup','test_nuoc','bao_hanh','bao_tri','sua_chua','khac')) then
    perform public.wh__loi('MUC_DICH_SAI', 'Xuất: ban, tang, trung_bay, quay_chup, test_nuoc, bao_hanh, bao_tri, sua_chua, khac.'); end if;
  if v_loai = 'dieu_chuyen' then v_muc := 'dieu_chuyen'; end if;
  if v_loai in ('thanh_ly','phuong_an','sua','dinh_danh') then v_muc := v_loai; end if;
  if v_loai = 'sua' then
    v_ly_do := nullif(btrim(p->'sua'->>'ly_do'),'');
    if v_ly_do is null then perform public.wh__loi('THIEU_LY_DO', 'Sửa dữ liệu phải có lý do.'); end if;
  end if;

  v_tu := public.wh__dia_diem(p->'tu');
  v_den := public.wh__dia_diem(p->'den');
  v_w_tu := (select warehouse from public.wh_dia_diem where ma = v_tu);
  v_w_den := (select warehouse from public.wh_dia_diem where ma = v_den);

  if v_loai in ('nhap','dinh_danh') and v_w_den is null then perform public.wh__loi('NHAP_PHAI_VE_KHO', 'Nơi đến của phiếu nhập / định danh phải là kho.'); end if;
  if v_loai in ('xuat','dieu_chuyen') and v_tu is null then perform public.wh__loi('THIEU_NOI_DI'); end if;
  if v_loai = 'dieu_chuyen' and (v_den is null or v_den = v_tu) then perform public.wh__loi('THIEU_NOI_DEN', 'Điều chuyển cần nơi đến khác nơi đi.'); end if;
  if v_loai = 'dieu_chuyen' and (select loai from public.wh_dia_diem where ma = v_den) in ('khach','nha_cung_cap','khong_ro') then
    perform public.wh__loi('DIEU_CHUYEN_SAI_DICH', 'Điều chuyển chỉ giữa kho/địa điểm công ty quản lý; giao khách dùng phiếu xuất.'); end if;
  if v_loai = 'xuat' and v_muc not in ('ban','tang','khac') and (v_den is null or v_w_den is not null) then
    perform public.wh__loi('XUAT_TAM_CAN_NOI_DEN_NGOAI_KHO', 'Xuất tạm cần nơi đến bên ngoài kho; chuyển sang kho khác dùng điều chuyển.'); end if;
  if v_loai = 'xuat' and v_muc = 'khac' and coalesce(p->>'so_huu_sau','') not in ('cong_ty','khach') then
    perform public.wh__loi('THIEU_SO_HUU_SAU', 'Xuất "khác": máy còn thuộc công ty (cong_ty) hay đã giao hẳn (khach)?'); end if;
  if v_loai = 'nhap' and v_muc = 'thu_hoi' and coalesce(p->>'so_huu_sau','') not in ('cong_ty','khach') then
    perform public.wh__loi('THIEU_SO_HUU_SAU', 'Thu hồi: máy về thuộc công ty (cong_ty) hay vẫn là máy của khách (khach)?'); end if;

  insert into public.wh_giao_dich (ma, loai, muc_dich, ngay, tu_dia_diem, den_dia_diem, den_chi_tiet, nguoi_giao, nguoi_nhan,
                                   nguoi_phu_trach, nguoi_de_xuat_id, nguoi_de_xuat_ten, nguoi_xac_nhan_id, nguoi_xac_nhan_ten,
                                   xac_nhan_message_id, nguon_channel_id, nguon_message_id, ly_do, nguon, ghi_chu, du_lieu)
  values (p->>'ma', v_loai, v_muc, public.wh__ngay(p->>'ngay'), v_tu, v_den, nullif(p->>'den_chi_tiet',''), p->>'nguoi_giao', p->>'nguoi_nhan',
          p->>'nguoi_phu_trach', v_actor, p->>'actor_ten', p->>'xac_nhan_id', p->>'xac_nhan_ten', p->>'xac_nhan_message_id',
          p->>'nguon_channel_id', p->>'nguon_message_id', coalesce(v_ly_do, p->>'ly_do'), p->>'nguon', p->>'ghi_chu', p)
  returning * into v_gd;
  insert into public.wh_dong_bo (giao_dich_id) values (v_gd.id);

  -- ---- sửa một máy
  if v_loai = 'sua' then
    s := p->'sua'->>'serial';
    select * into v_m from public.wh_may where serial_norm = public.wh__norm(s) for update;
    if not found then perform public.wh__loi('KHONG_THAY_SERIAL', coalesce(s,'')); end if;
    v_doi := coalesce(p->'sua'->'thay_doi', '{}');
    if v_doi ? 'installed_serial' then perform public.wh__can_xac_nhan(p, 'quan_tri'); end if;
    v_truoc := public.wh__anh(v_m);
    if v_doi ? 'serial' then
      if exists (select 1 from public.wh_may where serial_norm = public.wh__norm(v_doi->>'serial') and id <> v_m.id) then
        perform public.wh__loi('TRUNG_SERIAL', v_doi->>'serial'); end if;
      v_m.serial := btrim(v_doi->>'serial');
    end if;
    if v_doi ? 'internal_code' then
      if not exists (select 1 from public.catalog_item where "Mã nội bộ" = v_doi->>'internal_code') then
        perform public.wh__loi('MA_KHONG_CO', v_doi->>'internal_code'); end if;
      if not public.wh__la_serial(v_doi->>'internal_code') then perform public.wh__loi('MA_CHUA_BAT_SERIAL', v_doi->>'internal_code'); end if;
      v_m.internal_code := v_doi->>'internal_code';
    end if;
    if v_doi ? 'tinh_trang' then v_m.tinh_trang := v_doi->>'tinh_trang'; end if;
    if v_doi ? 'trang_thai' then v_m.trang_thai := v_doi->>'trang_thai'; end if;
    if v_doi ? 'so_huu' then perform public.wh__can_xac_nhan(p, 'quan_tri'); v_m.so_huu := v_doi->>'so_huu'; end if;
    if v_doi ? 'phuong_an' then v_m.phuong_an := nullif(v_doi->>'phuong_an',''); end if;
    if v_doi ? 'ghi_chu' then v_m.ghi_chu := v_doi->>'ghi_chu'; end if;
    if v_doi ? 'dia_diem' then v_m.dia_diem_ma := public.wh__dia_diem(v_doi->'dia_diem'); end if;
    if v_doi ? 'dia_diem_chi_tiet' then v_m.dia_diem_chi_tiet := v_doi->>'dia_diem_chi_tiet'; end if;
    if v_doi ? 'installed_serial' then
      if nullif(v_doi->>'installed_serial','') is not null and not exists (select 1 from public.installed_base where serial = v_doi->>'installed_serial') then
        perform public.wh__loi('INSTALLED_BASE_KHONG_CO', v_doi->>'installed_serial'); end if;
      v_m.installed_serial := nullif(v_doi->>'installed_serial','');
    end if;
    update public.wh_may set serial = v_m.serial, internal_code = v_m.internal_code, tinh_trang = v_m.tinh_trang,
           trang_thai = v_m.trang_thai, so_huu = v_m.so_huu, phuong_an = v_m.phuong_an, ghi_chu = v_m.ghi_chu,
           dia_diem_ma = v_m.dia_diem_ma, dia_diem_chi_tiet = v_m.dia_diem_chi_tiet, installed_serial = v_m.installed_serial,
           updated_at = now()
     where id = v_m.id returning * into v_m;
    v_sau := public.wh__anh(v_m);
    if v_sau = v_truoc then perform public.wh__loi('KHONG_CO_GI_THAY_DOI'); end if;
    perform public.wh__su_kien(v_gd.id, v_m.id, 1, 'sua', 'sua', v_truoc, v_sau, v_ly_do);
    v_map := public.wh__cong(v_map, public.wh__kho_cua(v_truoc->>'so_huu', v_truoc->>'dia_diem_ma'), v_truoc->>'internal_code', -1);
    v_map := public.wh__cong(v_map, public.wh__kho_cua(v_m.so_huu, v_m.dia_diem_ma), v_m.internal_code, 1);
    v_so := public.wh__ghi_so(v_gd, v_map, 'dc', jsonb_build_object(v_m.internal_code, 'Sửa serial ' || v_m.serial));
    v_may_out := jsonb_build_array(jsonb_build_object('serial', v_m.serial, 'truoc', v_truoc, 'sau', v_sau));
    update public.wh_giao_dich set ket_qua = jsonb_build_object('ma', v_gd.ma, 'loai', 'sua', 'may', v_may_out, 'so_luong_so', v_so, 'canh_bao', v_canh_bao)
     where id = v_gd.id returning * into v_gd;
    return v_gd.ket_qua;
  end if;

  if jsonb_typeof(p->'hang') <> 'array' or jsonb_array_length(p->'hang') = 0 then perform public.wh__loi('THIEU_HANG'); end if;

  for it in select * from jsonb_array_elements(p->'hang') loop
    v_code := it->>'internal_code';
    if not exists (select 1 from public.catalog_item where "Mã nội bộ" = v_code) then perform public.wh__loi('MA_KHONG_CO', coalesce(v_code,'')); end if;
    v_sl := (it->>'so_luong')::int;
    if v_sl is null or v_sl <= 0 then perform public.wh__loi('SO_LUONG_SAI', v_code); end if;

    -- ---- hàng KHÔNG quản lý serial: chỉ sổ số lượng
    if not public.wh__la_serial(v_code) then
      if jsonb_array_length(coalesce(it->'serials','[]')) > 0 then
        perform public.wh__loi('MA_CHUA_BAT_SERIAL', v_code || ' chưa bật quản lý serial — quản trị bật trước, hoặc bỏ serial.'); end if;
      if v_loai not in ('nhap','xuat','dieu_chuyen') then perform public.wh__loi('CHI_AP_DUNG_MAY_SERIAL', v_code); end if;
      if v_loai in ('xuat','dieu_chuyen') then
        if v_w_tu is null then perform public.wh__loi('XUAT_HANG_KHONG_SERIAL_PHAI_TU_KHO', v_code); end if;
        select coalesce(sum(case when loai = 'Xuất' then -qty else qty end), 0) into v_ton from public.wh_master
         where warehouse = v_w_tu and internal_code = v_code and review_status = 'approved';
        if v_ton < v_sl then v_canh_bao := v_canh_bao || to_jsonb(v_code || ': sổ ' || v_w_tu || ' còn ' || v_ton || ', xuất ' || v_sl); end if;
        v_map := public.wh__cong(v_map, v_w_tu, v_code, -v_sl);
      end if;
      if v_loai in ('nhap','dieu_chuyen') then v_map := public.wh__cong(v_map, v_w_den, v_code, v_sl); end if;
      v_khong_serial := v_khong_serial || jsonb_build_object('internal_code', v_code, 'so_luong', v_sl);
      continue;
    end if;

    -- ---- máy theo serial
    if not public.wh__bat_buoc(v_code) and v_loai <> 'dinh_danh' then
      perform public.wh__loi('MA_DANG_CHUAN_BI_SERIAL', v_code || ' chưa chuyển sang bắt buộc serial: nhập/xuất vẫn ghi ở luồng cũ (Portal); ở đây chỉ kiểm kê / định danh serial.'); end if;
    if jsonb_typeof(it->'serials') <> 'array' or jsonb_array_length(it->'serials') = 0 then
      perform public.wh__loi('THIEU_SERIAL', v_code || ' quản lý theo serial: cần danh sách serial.'); end if;
    if jsonb_array_length(it->'serials') <> v_sl then
      perform public.wh__loi('SO_LUONG_KHONG_KHOP_SERIAL', v_code || ': SL ' || v_sl || ' nhưng có ' || jsonb_array_length(it->'serials') || ' serial.'); end if;
    if (select count(distinct public.wh__norm(x)) from jsonb_array_elements_text(it->'serials') x) <> v_sl then
      perform public.wh__loi('SERIAL_LAP_TRONG_PHIEU', v_code); end if;

    for s in select * from jsonb_array_elements_text(it->'serials') loop
      v_thu_tu := v_thu_tu + 1;
      if public.wh__norm(s) = '' then perform public.wh__loi('SERIAL_RONG'); end if;
      select * into v_m from public.wh_may where serial_norm = public.wh__norm(s) for update;
      v_co := found;
      v_tinh := coalesce(nullif(it->>'tinh_trang',''), nullif(p->>'tinh_trang_sau',''));
      v_trang := nullif(p->>'trang_thai_sau','');

      if not v_co and v_loai = 'dinh_danh' then
        -- gắn serial cho máy ĐÃ nằm trong tồn sổ mà chưa có serial: không đổi tồn, chỉ khi kho còn máy chờ định danh
        if v_tinh is null then perform public.wh__loi('THIEU_TINH_TRANG', s); end if;
        if (select coalesce(sum(case when loai = 'Xuất' then -qty else qty end), 0) from public.wh_master
             where warehouse = v_w_den and internal_code = v_code and review_status = 'approved')
           - (select count(*) from public.wh_may m join public.wh_dia_diem dd on dd.ma = m.dia_diem_ma
               where m.internal_code = v_code and m.so_huu = 'cong_ty' and dd.warehouse = v_w_den) < 1 then
          perform public.wh__loi('KHONG_CON_MAY_CHO_DINH_DANH', v_code || ' ở ' || v_w_den || ': tồn sổ đã đủ serial — máy thừa thì kiểm kê, máy mới thì nhập hàng mới.'); end if;
        insert into public.wh_may (serial, internal_code, tinh_trang, trang_thai, so_huu, dia_diem_ma, nguon_khoi_tao, ghi_chu)
        values (btrim(s), v_code, v_tinh, coalesce(v_trang, case when v_tinh in ('moi','da_tan_trang') then 'san_sang' else 'cho_kiem_tra' end),
                'cong_ty', v_den, 'dinh_danh', it->>'ghi_chu')
        returning * into v_m;
        perform public.wh__su_kien(v_gd.id, v_m.id, v_thu_tu, 'dinh_danh', 'dinh_danh', null, public.wh__anh(v_m), it->>'ghi_chu');
        v_may_out := v_may_out || jsonb_build_object('serial', v_m.serial, 'internal_code', v_code, 'tu', null, 'den', v_m.dia_diem_ma,
                                                     'tinh_trang_truoc', null, 'tinh_trang_sau', v_m.tinh_trang, 'so_huu_sau', 'cong_ty', 'moi_tao', true);
        continue;
      end if;
      if v_co and v_loai = 'dinh_danh' then perform public.wh__loi('TRUNG_SERIAL', s); end if;

      if not v_co then
        -- máy chưa có hồ sơ: chỉ nhập hàng mới, hoặc thu hồi/khác có khai rõ "chưa có hồ sơ"
        if not (v_loai = 'nhap' and (v_muc = 'hang_moi' or (v_muc in ('thu_hoi','khac') and coalesce((it->>'chua_co_ho_so')::boolean, false)))) then
          perform public.wh__loi('KHONG_THAY_SERIAL', s); end if;
        if v_tinh is null then perform public.wh__loi('THIEU_TINH_TRANG', s || ': khai tình trạng thực tế khi nhập.'); end if;
        v_so_huu := case when v_muc = 'thu_hoi' then p->>'so_huu_sau' else 'cong_ty' end;
        insert into public.wh_may (serial, internal_code, tinh_trang, trang_thai, so_huu, dia_diem_ma, muc_dich_hien_tai, nguon_khoi_tao, ghi_chu)
        values (btrim(s), v_code, v_tinh,
                coalesce(v_trang, case when v_muc = 'hang_moi' and v_tinh in ('moi','da_tan_trang') then 'san_sang' else 'cho_kiem_tra' end),
                v_so_huu, v_den, v_muc, 'giao_dich', it->>'ghi_chu')
        returning * into v_m;
        v_sau := public.wh__anh(v_m);
        perform public.wh__su_kien(v_gd.id, v_m.id, v_thu_tu, v_loai, v_muc, null, v_sau, it->>'ghi_chu');
        v_map := public.wh__cong(v_map, public.wh__kho_cua(v_m.so_huu, v_m.dia_diem_ma), v_code, 1);
        v_ten_so := jsonb_set(v_ten_so, array[v_code], to_jsonb(coalesce(v_ten_so->>v_code || ', ', 'Serial: ') || v_m.serial));
        v_may_out := v_may_out || jsonb_build_object('serial', v_m.serial, 'internal_code', v_code, 'tu', null, 'den', v_m.dia_diem_ma,
                                                     'tinh_trang_truoc', null, 'tinh_trang_sau', v_m.tinh_trang, 'so_huu_sau', v_m.so_huu, 'moi_tao', true);
        continue;
      end if;

      if v_m.internal_code <> v_code then
        perform public.wh__loi('SERIAL_KHAC_MODEL', s || ' đang ghi là ' || v_m.internal_code || ', phiếu ghi ' || v_code || '. Sửa model trước (kiểm kê/quản trị).'); end if;
      if v_m.so_huu = 'da_thanh_ly' then perform public.wh__loi('MAY_DA_THANH_LY', s); end if;
      v_truoc := public.wh__anh(v_m);

      if v_loai = 'nhap' then
        if v_muc = 'hang_moi' then perform public.wh__loi('TRUNG_SERIAL', s || ' đã có hồ sơ — nhập lại máy cũ thì chọn nhận lại/thu hồi.'); end if;
        if public.wh__kho_cua(v_m.so_huu, v_m.dia_diem_ma) is not null then
          perform public.wh__loi('MAY_DANG_O_KHO', s || ' đang ở ' || v_m.dia_diem_ma || '.'); end if;
        if v_tu is not null and v_m.dia_diem_ma <> v_tu then
          perform public.wh__loi('MAY_KHONG_O_NOI_DI', s || ' đang ở ' || v_m.dia_diem_ma || ', không phải ' || v_tu || '.'); end if;
        if v_muc in ('nhan_lai','sau_sua_chua') and v_m.so_huu <> 'cong_ty' then
          perform public.wh__loi('MAY_CUA_KHACH', s || ' đang thuộc khách: dùng thu hồi.'); end if;
        if v_tinh is null then perform public.wh__loi('THIEU_TINH_TRANG', s || ': người nhận khai tình trạng thực tế (hoặc chua_xac_nhan).'); end if;
        v_m.so_huu := case when v_muc = 'thu_hoi' then p->>'so_huu_sau' when v_muc = 'khac' then coalesce(nullif(p->>'so_huu_sau',''), v_m.so_huu) else v_m.so_huu end;
        v_m.tinh_trang := v_tinh;
        v_m.trang_thai := coalesce(v_trang, 'cho_kiem_tra');
        v_m.dia_diem_ma := v_den; v_m.dia_diem_chi_tiet := null;
      else
        if v_m.so_huu <> 'cong_ty' then perform public.wh__loi('MAY_KHONG_THUOC_CONG_TY', s || ' (' || v_m.so_huu || ').'); end if;
        if v_m.dia_diem_ma <> v_tu then
          perform public.wh__loi('MAY_KHONG_O_NOI_DI', s || ' đang ở ' || v_m.dia_diem_ma || ', không phải ' || v_tu || '.'); end if;
        if v_tinh is not null then v_m.tinh_trang := v_tinh; end if;
        if v_loai = 'xuat' then
          v_den_m := coalesce(v_den, case when v_muc in ('ban','tang') then 'KHACH' end);
          if v_den_m is null then perform public.wh__loi('THIEU_NOI_DEN', s); end if;
          v_m.so_huu := case when v_muc in ('ban','tang') then 'khach' when v_muc = 'khac' then p->>'so_huu_sau' else 'cong_ty' end;
          v_m.trang_thai := coalesce(v_trang, case v_muc when 'bao_hanh' then 'dang_bao_hanh' when 'bao_tri' then 'dang_bao_tri'
                                                       when 'sua_chua' then 'dang_sua_chua' else 'dang_su_dung' end);
          v_m.dia_diem_ma := v_den_m; v_m.dia_diem_chi_tiet := nullif(p->>'den_chi_tiet','');
        elsif v_loai = 'dieu_chuyen' then
          v_m.dia_diem_ma := v_den; v_m.dia_diem_chi_tiet := nullif(p->>'den_chi_tiet','');
          if v_trang is not null then v_m.trang_thai := v_trang; end if;
        elsif v_loai = 'thanh_ly' then
          v_m.so_huu := 'da_thanh_ly'; v_m.trang_thai := 'da_thanh_ly'; v_m.phuong_an := 'thanh_ly';
          if v_den is not null then v_m.dia_diem_ma := v_den; v_m.dia_diem_chi_tiet := nullif(p->>'den_chi_tiet',''); end if;
        elsif v_loai = 'phuong_an' then
          if coalesce(p->>'phuong_an','') not in ('tiep_tuc','sua_chua','refurbish','thanh_ly') then
            perform public.wh__loi('PHUONG_AN_SAI', 'tiep_tuc, sua_chua, refurbish, thanh_ly.'); end if;
          v_m.phuong_an := p->>'phuong_an';
          if v_m.phuong_an = 'thanh_ly' then v_m.trang_thai := 'de_xuat_thanh_ly'; end if;
        end if;
      end if;
      if v_loai <> 'phuong_an' then v_m.muc_dich_hien_tai := v_muc; end if;

      update public.wh_may set so_huu = v_m.so_huu, tinh_trang = v_m.tinh_trang, trang_thai = v_m.trang_thai, dia_diem_ma = v_m.dia_diem_ma,
             dia_diem_chi_tiet = v_m.dia_diem_chi_tiet, muc_dich_hien_tai = v_m.muc_dich_hien_tai, phuong_an = v_m.phuong_an, updated_at = now()
       where id = v_m.id returning * into v_m;
      v_sau := public.wh__anh(v_m);
      perform public.wh__su_kien(v_gd.id, v_m.id, v_thu_tu, v_loai, v_muc, v_truoc, v_sau, coalesce(it->>'ghi_chu', p->>'ghi_chu'));
      v_map := public.wh__cong(v_map, public.wh__kho_cua(v_truoc->>'so_huu', v_truoc->>'dia_diem_ma'), v_code, -1);
      v_map := public.wh__cong(v_map, public.wh__kho_cua(v_m.so_huu, v_m.dia_diem_ma), v_code, 1);
      v_ten_so := jsonb_set(v_ten_so, array[v_code], to_jsonb(coalesce(v_ten_so->>v_code || ', ', 'Serial: ') || v_m.serial));
      v_may_out := v_may_out || jsonb_build_object('serial', v_m.serial, 'internal_code', v_code, 'tu', v_truoc->>'dia_diem_ma', 'den', v_m.dia_diem_ma,
                                                   'tinh_trang_truoc', v_truoc->>'tinh_trang', 'tinh_trang_sau', v_m.tinh_trang,
                                                   'trang_thai_sau', v_m.trang_thai, 'so_huu_sau', v_m.so_huu);
    end loop;
  end loop;

  v_so := public.wh__ghi_so(v_gd, v_map, 'nx', v_ten_so);
  update public.wh_giao_dich set ket_qua = jsonb_build_object('ma', v_gd.ma, 'loai', v_loai, 'muc_dich', v_muc, 'ngay', v_gd.ngay,
         'tu', v_tu, 'den', v_den, 'may', v_may_out, 'hang_khong_serial', v_khong_serial, 'so_luong_so', v_so, 'canh_bao', v_canh_bao)
   where id = v_gd.id returning * into v_gd;
  return v_gd.ket_qua;
end $$;

-- Cổng ghi: p_chi_kiem=true chạy y hệt rồi hoàn tác (bản xem trước = đúng cái sẽ ghi). Phiếu đã có -> trả kết quả cũ (da_co).
create or replace function public.wh_ghi_giao_dich(p jsonb, p_chi_kiem boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  select ket_qua into r from public.wh_giao_dich where ma = p->>'ma';
  if found then return r || jsonb_build_object('da_co', true); end if;
  if not p_chi_kiem then perform public.wh__can_nguoi_xac_nhan(p); end if;
  begin
    r := public.wh__thuc_hien(p);
    if p_chi_kiem then raise exception using errcode = 'WHD01', message = r::text; end if;
  exception when sqlstate 'WHD01' then
    return (sqlerrm)::jsonb || jsonb_build_object('xem_truoc', true);
  end;
  return r;
exception when unique_violation then
  select ket_qua into r from public.wh_giao_dich where ma = p->>'ma';
  if found then return r || jsonb_build_object('da_co', true); end if;
  raise;
end $$;

-- ---------------------------------------------------------------- quyền + cấu hình mã (quản trị)
create or replace function public.wh_cap_quyen(p jsonb, p_chi_kiem boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_gd public.wh_giao_dich; v_truoc jsonb; v_sau jsonb; r jsonb;
begin
  select ket_qua into r from public.wh_giao_dich where ma = p->>'ma';
  if found then return r || jsonb_build_object('da_co', true); end if;
  if not p_chi_kiem then perform public.wh__can_nguoi_xac_nhan(p); end if;
  perform public.wh__can_xac_nhan(p, 'quan_tri');
  if coalesce(btrim(p->>'ly_do'),'') = '' then perform public.wh__loi('THIEU_LY_DO'); end if;
  if (p->>'discord_id') !~ '^\d{5,25}$' then perform public.wh__loi('DISCORD_ID_SAI', coalesce(p->>'discord_id','')); end if;
  select to_jsonb(v) - 'cap_nhat_luc' into v_truoc from public.wh_vai v where discord_id = p->>'discord_id';
  v_sau := jsonb_build_object('discord_id', p->>'discord_id', 'ten', coalesce(p->>'ten', v_truoc->>'ten'),
                              'vai', coalesce(p->'vai', v_truoc->'vai', '[]'), 'active', coalesce((p->>'active')::boolean, true));
  r := jsonb_build_object('ma', p->>'ma', 'loai', 'cap_quyen', 'truoc', v_truoc, 'sau', v_sau);
  if p_chi_kiem then return r || jsonb_build_object('xem_truoc', true); end if;
  insert into public.wh_giao_dich (ma, loai, ngay, nguoi_de_xuat_id, nguoi_de_xuat_ten, nguoi_xac_nhan_id, nguoi_xac_nhan_ten,
                                   xac_nhan_message_id, nguon_channel_id, nguon_message_id, nguon, ly_do, du_lieu, ket_qua)
  values (p->>'ma', 'cap_quyen', public.wh__ngay(null), p->>'actor_id', p->>'actor_ten', p->>'xac_nhan_id', p->>'xac_nhan_ten',
          p->>'xac_nhan_message_id', p->>'nguon_channel_id', p->>'nguon_message_id', p->>'nguon', p->>'ly_do', p, r) returning * into v_gd;
  insert into public.wh_vai (discord_id, ten, vai, active)
  values (v_sau->>'discord_id', v_sau->>'ten', array(select jsonb_array_elements_text(v_sau->'vai')), (v_sau->>'active')::boolean)
  on conflict (discord_id) do update set ten = excluded.ten, vai = excluded.vai, active = excluded.active, cap_nhat_luc = now();
  insert into public.wh_nhat_ky_sua (giao_dich_id, bang, khoa, truoc, sau, ly_do, nguoi_id, nguoi_ten)
  values (v_gd.id, 'wh_vai', v_sau->>'discord_id', v_truoc, v_sau, p->>'ly_do', p->>'xac_nhan_id', p->>'xac_nhan_ten');
  return r;
end $$;

-- Đối soát một mã theo từng kho: tồn sổ (Portal) · máy có serial thuộc công ty ở kho · chờ định danh (= sổ − serial, nếu dương).
create or replace function public.wh__doi_soat_ma(p_code text) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('warehouse', w.warehouse, 'ton_so', t.ton, 'so_may_serial', t.so_may,
           'cho_dinh_danh', greatest(t.ton - t.so_may, 0), 'thua_serial', greatest(t.so_may - t.ton, 0)) order by w.warehouse), '[]')
    from (select distinct warehouse from public.wh_dia_diem where warehouse is not null) w
    cross join lateral (select
      coalesce((select sum(case when loai = 'Xuất' then -qty else qty end) from public.wh_master
                 where warehouse = w.warehouse and internal_code = p_code and review_status = 'approved'), 0) ton,
      (select count(*) from public.wh_may m join public.wh_dia_diem dd on dd.ma = m.dia_diem_ma
        where m.internal_code = p_code and m.so_huu = 'cong_ty' and dd.warehouse = w.warehouse) so_may) t
$$;

-- Bật/chuyển chế độ serial cho một mã (quản trị). chuan_bi: chỉ đăng ký/đối soát serial, KHÔNG chặn Portal.
-- bat_buoc: chỉ khi đã đối soát (không kho nào thừa serial so với sổ) và quản trị khẳng định luồng mới đã sẵn sàng.
-- tat: gỡ cấu hình, chỉ khi chưa có hồ sơ máy nào.
create or replace function public.wh_cau_hinh_ma_serial(p jsonb, p_chi_kiem boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_gd public.wh_giao_dich; v_truoc jsonb; v_sau jsonb; r jsonb; v_ds jsonb; v_che_do text := p->>'che_do';
begin
  select ket_qua into r from public.wh_giao_dich where ma = p->>'ma';
  if found then return r || jsonb_build_object('da_co', true); end if;
  if not p_chi_kiem then perform public.wh__can_nguoi_xac_nhan(p); end if;
  perform public.wh__can_xac_nhan(p, 'quan_tri');
  if coalesce(btrim(p->>'ly_do'),'') = '' then perform public.wh__loi('THIEU_LY_DO'); end if;
  if coalesce(v_che_do,'') not in ('chuan_bi','bat_buoc','tat') then perform public.wh__loi('CHE_DO_SAI', 'chuan_bi, bat_buoc, tat.'); end if;
  if not exists (select 1 from public.catalog_item where "Mã nội bộ" = p->>'internal_code') then
    perform public.wh__loi('MA_KHONG_CO', coalesce(p->>'internal_code','')); end if;
  select to_jsonb(s) - 'cap_nhat_luc' into v_truoc from public.wh_ma_serial s where internal_code = p->>'internal_code';
  v_ds := public.wh__doi_soat_ma(p->>'internal_code');
  if v_che_do = 'tat' and exists (select 1 from public.wh_may where internal_code = p->>'internal_code') then
    perform public.wh__loi('MA_DA_CO_MAY_SERIAL', 'Đã có hồ sơ máy theo serial cho mã này; không gỡ được.'); end if;
  if v_che_do = 'bat_buoc' then
    if not coalesce((p->>'da_san_sang')::boolean, false) then
      perform public.wh__loi('CHUA_XAC_NHAN_SAN_SANG', 'Quản trị xác nhận: danh mục mã đã duyệt, kênh kho đã chạy, người dùng đã được báo chuyển luồng.'); end if;
    if exists (select 1 from jsonb_array_elements(v_ds) x where (x->>'thua_serial')::numeric > 0) then
      perform public.wh__loi('DOI_SOAT_CHUA_XONG', 'Có kho nhiều máy serial hơn tồn sổ — kiểm kê/đối soát trước khi bắt buộc.'); end if;
  end if;
  v_sau := jsonb_build_object('internal_code', p->>'internal_code', 'che_do', v_che_do);
  r := jsonb_build_object('ma', p->>'ma', 'loai', 'cau_hinh', 'internal_code', p->>'internal_code', 'truoc', v_truoc, 'sau', v_sau, 'doi_soat', v_ds);
  if p_chi_kiem then return r || jsonb_build_object('xem_truoc', true); end if;
  insert into public.wh_giao_dich (ma, loai, ngay, nguoi_de_xuat_id, nguoi_de_xuat_ten, nguoi_xac_nhan_id, nguoi_xac_nhan_ten,
                                   xac_nhan_message_id, nguon_channel_id, nguon_message_id, nguon, ly_do, du_lieu, ket_qua)
  values (p->>'ma', 'cau_hinh', public.wh__ngay(null), p->>'actor_id', p->>'actor_ten', p->>'xac_nhan_id', p->>'xac_nhan_ten',
          p->>'xac_nhan_message_id', p->>'nguon_channel_id', p->>'nguon_message_id', p->>'nguon', p->>'ly_do', p, r) returning * into v_gd;
  -- 'tat' = tắt mềm (luật repo: không xoá vật lý bảng dùng chung); wh__la_serial bỏ qua dòng 'tat'.
  insert into public.wh_ma_serial (internal_code, che_do, ghi_chu, cap_nhat_boi) values (p->>'internal_code', v_che_do, p->>'ly_do', p->>'xac_nhan_id')
  on conflict (internal_code) do update set che_do = excluded.che_do, ghi_chu = excluded.ghi_chu, cap_nhat_boi = excluded.cap_nhat_boi, cap_nhat_luc = now();
  insert into public.wh_nhat_ky_sua (giao_dich_id, bang, khoa, truoc, sau, ly_do, nguoi_id, nguoi_ten)
  values (v_gd.id, 'wh_ma_serial', p->>'internal_code', v_truoc, v_sau, p->>'ly_do', p->>'xac_nhan_id', p->>'xac_nhan_ten');
  return r;
end $$;

-- ---------------------------------------------------------------- kiểm kê
create or replace function public.wh_kiem_ke_ghi(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_dot public.wh_kiem_ke_dot; d jsonb; v_kho text; n_dong int := 0; n_ks int := 0;
begin
  perform public.wh__can_vai(p->>'actor_id', 'kiem_ke');
  select * into v_dot from public.wh_kiem_ke_dot where ma = p->>'dot_ma' for update;
  if not found then
    v_kho := public.wh__dia_diem(p->'dia_diem');
    if v_kho is null or (select loai from public.wh_dia_diem where ma = v_kho) <> 'kho' then perform public.wh__loi('KIEM_KE_PHAI_LA_KHO'); end if;
    insert into public.wh_kiem_ke_dot (ma, dia_diem_ma, nguoi_tao, ghi_chu) values (p->>'dot_ma', v_kho, p->>'actor_id', p->>'ghi_chu')
    returning * into v_dot;
  end if;
  if v_dot.trang_thai <> 'nhap' then perform public.wh__loi('DOT_DA_DONG', v_dot.ma || ' ' || v_dot.trang_thai); end if;
  for d in select * from jsonb_array_elements(coalesce(p->'dong','[]')) loop
    if not public.wh__la_serial(d->>'internal_code') then perform public.wh__loi('MA_CHUA_BAT_SERIAL', coalesce(d->>'internal_code','')); end if;
    if public.wh__norm(d->>'serial') = '' then perform public.wh__loi('SERIAL_RONG'); end if;
    insert into public.wh_kiem_ke_dong (dot_id, serial, internal_code, tinh_trang, trang_thai, ghi_chu, nguoi)
    values (v_dot.id, btrim(d->>'serial'), d->>'internal_code', coalesce(nullif(d->>'tinh_trang',''), 'chua_xac_nhan'),
            nullif(d->>'trang_thai',''), d->>'ghi_chu', p->>'actor_id')
    on conflict (dot_id, serial_norm) do update set internal_code = excluded.internal_code,   -- giữ cách viết serial lần đầu
       tinh_trang = excluded.tinh_trang, trang_thai = excluded.trang_thai, ghi_chu = excluded.ghi_chu, nguoi = excluded.nguoi,
       da_xoa = false, cap_nhat_luc = now();
    n_dong := n_dong + 1;
  end loop;
  for d in select * from jsonb_array_elements(coalesce(p->'khong_serial','[]')) loop
    if not public.wh__la_serial(d->>'internal_code') then perform public.wh__loi('MA_CHUA_BAT_SERIAL', coalesce(d->>'internal_code','')); end if;
    insert into public.wh_kiem_ke_khong_serial (dot_id, internal_code, so_luong, ghi_chu) values (v_dot.id, d->>'internal_code', (d->>'so_luong')::int, d->>'ghi_chu')
    on conflict (dot_id, internal_code) do update set so_luong = excluded.so_luong, ghi_chu = excluded.ghi_chu;
    n_ks := n_ks + 1;
  end loop;
  for d in select * from jsonb_array_elements(coalesce(p->'xoa_serial','[]')) loop
    update public.wh_kiem_ke_dong set da_xoa = true, cap_nhat_luc = now() where dot_id = v_dot.id and serial_norm = public.wh__norm(d #>> '{}');
  end loop;
  return jsonb_build_object('dot_ma', v_dot.ma, 'dia_diem', v_dot.dia_diem_ma, 'da_ghi_dong', n_dong, 'da_ghi_khong_serial', n_ks,
    'tong_dong', (select count(*) from public.wh_kiem_ke_dong where dot_id = v_dot.id and not da_xoa));
end $$;

-- Đối chiếu đợt (chỉ đọc): từng dòng đếm so với hồ sơ, máy hệ thống có ở kho mà không đếm thấy, số lượng sổ vs đếm.
create or replace function public.wh__kiem_ke_doi_chieu(p_dot public.wh_kiem_ke_dot) returns jsonb
language plpgsql stable as $$
declare v_w text := (select warehouse from public.wh_dia_diem where ma = p_dot.dia_diem_ma); v_dong jsonb; v_thieu jsonb; v_sl jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('serial', d.serial, 'internal_code', d.internal_code, 'tinh_trang', d.tinh_trang,
           'ket_qua', case
              when m.id is null then 'moi'
              when m.so_huu <> 'cong_ty' then 'xung_dot_so_huu'
              else nullif(concat_ws(',',
                   case when m.internal_code <> d.internal_code then 'sai_model' end,
                   case when m.dia_diem_ma <> p_dot.dia_diem_ma then 'sai_vi_tri' end,
                   case when m.tinh_trang <> d.tinh_trang then 'sai_tinh_trang' end,
                   case when d.trang_thai is not null and m.trang_thai <> d.trang_thai then 'sai_trang_thai' end), '') end,
           'he_thong', case when m.id is not null then jsonb_build_object('internal_code', m.internal_code, 'dia_diem', m.dia_diem_ma,
                            'tinh_trang', m.tinh_trang, 'trang_thai', m.trang_thai, 'so_huu', m.so_huu) end) order by d.serial_norm), '[]')
    into v_dong
    from public.wh_kiem_ke_dong d left join public.wh_may m on m.serial_norm = d.serial_norm
   where d.dot_id = p_dot.id and not d.da_xoa;
  select coalesce(jsonb_agg(jsonb_build_object('serial', m.serial, 'internal_code', m.internal_code, 'tinh_trang', m.tinh_trang) order by m.serial_norm), '[]')
    into v_thieu
    from public.wh_may m
   where m.dia_diem_ma = p_dot.dia_diem_ma and m.so_huu = 'cong_ty'
     and not exists (select 1 from public.wh_kiem_ke_dong d where d.dot_id = p_dot.id and not d.da_xoa and d.serial_norm = m.serial_norm);
  with ma as (select internal_code from public.wh_kiem_ke_dong where dot_id = p_dot.id and not da_xoa
              union select internal_code from public.wh_kiem_ke_khong_serial where dot_id = p_dot.id)
  select coalesce(jsonb_agg(jsonb_build_object('internal_code', ma.internal_code,
           'ton_so', coalesce(so.ton, 0),
           'dem_serial', (select count(*) from public.wh_kiem_ke_dong d left join public.wh_may m on m.serial_norm = d.serial_norm
                           where d.dot_id = p_dot.id and not d.da_xoa and d.internal_code = ma.internal_code and coalesce(m.so_huu,'cong_ty') = 'cong_ty'),
           'dem_khong_serial', coalesce((select so_luong from public.wh_kiem_ke_khong_serial k where k.dot_id = p_dot.id and k.internal_code = ma.internal_code), 0))
           order by ma.internal_code), '[]')
    into v_sl
    from ma left join lateral (select sum(case when loai = 'Xuất' then -qty else qty end) ton from public.wh_master
                                where warehouse = v_w and internal_code = ma.internal_code and review_status = 'approved') so on true;
  -- dieu_chinh = (đếm có serial + đếm chưa serial) − tồn sổ. Sổ ĐÃ có số → đối soát (đủ máy thì 0, không cộng lại);
  -- sổ chưa từng có dòng nào cho mã ở kho này → khởi tạo số dư đầu kỳ. Mã 'chuan_bi': chỉ báo, sổ vẫn do luồng cũ ghi.
  select coalesce(jsonb_agg(x || jsonb_build_object(
           'dieu_chinh', (x->>'dem_serial')::numeric + (x->>'dem_khong_serial')::numeric - (x->>'ton_so')::numeric,
           'che_do', (select che_do from public.wh_ma_serial where internal_code = x->>'internal_code'),
           'kieu', case when exists (select 1 from public.wh_master where warehouse = v_w and internal_code = x->>'internal_code' and review_status = 'approved')
                        then 'doi_soat' else 'dau_ky' end,
           'ghi_so', public.wh__bat_buoc(x->>'internal_code'))), '[]')
    into v_sl from jsonb_array_elements(v_sl) x;
  return jsonb_build_object('dot_ma', p_dot.ma, 'dia_diem', p_dot.dia_diem_ma, 'trang_thai', p_dot.trang_thai,
                            'dong', v_dong, 'thieu', v_thieu, 'so_luong', v_sl);
end $$;

create or replace function public.wh_kiem_ke_doi_chieu(p_dot_ma text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_dot public.wh_kiem_ke_dot;
begin
  select * into v_dot from public.wh_kiem_ke_dot where ma = p_dot_ma;
  if not found then perform public.wh__loi('KHONG_THAY_DOT', coalesce(p_dot_ma,'')); end if;
  return public.wh__kiem_ke_doi_chieu(v_dot);
end $$;

create or replace function public.wh__kiem_ke_ap(p jsonb) returns jsonb
language plpgsql as $$
declare
  v_dot public.wh_kiem_ke_dot; v_dc jsonb; v_gd public.wh_giao_dich; v_w text; x jsonb; d public.wh_kiem_ke_dong;
  v_m public.wh_may; v_truoc jsonb; v_sau jsonb; v_map jsonb := '{}'; v_thu_tu int := 0; v_bo_qua jsonb := '[]'; v_so jsonb; k text; v_ten jsonb := '{}';
begin
  perform public.wh__can_xac_nhan(p, 'kiem_ke');
  if coalesce(btrim(p->>'ly_do'),'') = '' then perform public.wh__loi('THIEU_LY_DO'); end if;
  select * into v_dot from public.wh_kiem_ke_dot where ma = p->>'dot_ma' for update;
  if not found then perform public.wh__loi('KHONG_THAY_DOT', coalesce(p->>'dot_ma','')); end if;
  if v_dot.trang_thai <> 'nhap' then perform public.wh__loi('DOT_DA_DONG', v_dot.trang_thai); end if;
  v_w := (select warehouse from public.wh_dia_diem where ma = v_dot.dia_diem_ma);
  v_dc := public.wh__kiem_ke_doi_chieu(v_dot);

  insert into public.wh_giao_dich (ma, loai, muc_dich, ngay, den_dia_diem, nguoi_de_xuat_id, nguoi_de_xuat_ten, nguoi_xac_nhan_id,
                                   nguoi_xac_nhan_ten, xac_nhan_message_id, nguon_channel_id, nguon_message_id, nguon, ly_do, du_lieu)
  values ('KK-' || v_dot.ma, 'kiem_ke', 'kiem_ke', public.wh__ngay(p->>'ngay'), v_dot.dia_diem_ma, p->>'actor_id', p->>'actor_ten',
          p->>'xac_nhan_id', p->>'xac_nhan_ten', p->>'xac_nhan_message_id', p->>'nguon_channel_id', p->>'nguon_message_id', p->>'nguon', p->>'ly_do', p)
  returning * into v_gd;
  insert into public.wh_dong_bo (giao_dich_id) values (v_gd.id);

  for d in select * from public.wh_kiem_ke_dong where dot_id = v_dot.id and not da_xoa order by serial_norm loop
    v_thu_tu := v_thu_tu + 1;
    select * into v_m from public.wh_may where serial_norm = d.serial_norm for update;
    if not found then
      -- máy chưa có hồ sơ: tạo từ kiểm kê, KHÔNG dựng lịch sử trước đó (truoc = null)
      insert into public.wh_may (serial, internal_code, tinh_trang, trang_thai, so_huu, dia_diem_ma, nguon_khoi_tao, ghi_chu)
      values (d.serial, d.internal_code, d.tinh_trang,
              coalesce(d.trang_thai, case when d.tinh_trang in ('moi','da_tan_trang') then 'san_sang' else 'cho_kiem_tra' end),
              'cong_ty', v_dot.dia_diem_ma, 'kiem_ke', d.ghi_chu)
      returning * into v_m;
      perform public.wh__su_kien(v_gd.id, v_m.id, v_thu_tu, 'kiem_ke', 'khoi_tao', null, public.wh__anh(v_m), 'Kiểm kê ' || v_dot.ma);
    elsif v_m.so_huu <> 'cong_ty' then
      v_bo_qua := v_bo_qua || jsonb_build_object('serial', d.serial, 'ly_do', 'Máy đang ghi so_huu=' || v_m.so_huu || ' — quản trị xử lý bằng sửa dữ liệu.');
      continue;
    else
      v_truoc := public.wh__anh(v_m);
      update public.wh_may set internal_code = d.internal_code, tinh_trang = d.tinh_trang, trang_thai = coalesce(d.trang_thai, trang_thai),
             dia_diem_ma = v_dot.dia_diem_ma, dia_diem_chi_tiet = null, updated_at = now()
       where id = v_m.id returning * into v_m;
      v_sau := public.wh__anh(v_m);
      if v_sau <> v_truoc then
        perform public.wh__su_kien(v_gd.id, v_m.id, v_thu_tu, 'kiem_ke', 'dieu_chinh', v_truoc, v_sau, 'Kiểm kê ' || v_dot.ma);
        -- khoá sổ cũ của máy nằm ngoài phạm vi đếm (kho khác, hoặc mã cũ không có trong đợt): trừ theo từng máy.
        -- Khoá thuộc phạm vi đợt (kho của đợt + mã có trong đợt) đã tính bằng số đếm bên dưới.
        if not (public.wh__kho_cua(v_truoc->>'so_huu', v_truoc->>'dia_diem_ma') is not distinct from v_w
                and exists (select 1 from jsonb_array_elements(v_dc->'so_luong') y where y->>'internal_code' = v_truoc->>'internal_code')) then
          v_map := public.wh__cong(v_map, public.wh__kho_cua(v_truoc->>'so_huu', v_truoc->>'dia_diem_ma'), v_truoc->>'internal_code', -1);
        end if;
      end if;
    end if;
  end loop;

  if coalesce((p->>'danh_dau_thieu')::boolean, false) then
    for x in select * from jsonb_array_elements(v_dc->'thieu') loop
      v_thu_tu := v_thu_tu + 1;
      select * into v_m from public.wh_may where serial_norm = public.wh__norm(x->>'serial') for update;
      v_truoc := public.wh__anh(v_m);
      update public.wh_may set dia_diem_ma = 'KHONG_TIM_THAY', trang_thai = 'cho_kiem_tra', updated_at = now() where id = v_m.id returning * into v_m;
      perform public.wh__su_kien(v_gd.id, v_m.id, v_thu_tu, 'kiem_ke', 'khong_tim_thay', v_truoc, public.wh__anh(v_m), 'Kiểm kê ' || v_dot.ma || ': không đếm thấy');
      if not exists (select 1 from jsonb_array_elements(v_dc->'so_luong') y where y->>'internal_code' = v_m.internal_code) then
        v_map := public.wh__cong(v_map, v_w, v_m.internal_code, -1);
      end if;
    end loop;
  end if;

  -- kho của đợt: mỗi mã có trong đợt chỉnh sổ = (serial đếm + không serial đếm) − tồn sổ (lần đầu = số dư đầu kỳ)
  for x in select * from jsonb_array_elements(v_dc->'so_luong') loop
    v_map := public.wh__cong(v_map, v_w, x->>'internal_code', (x->>'dieu_chinh')::numeric);
    v_ten := jsonb_set(v_ten, array[x->>'internal_code'],
             to_jsonb('Kiểm kê ' || v_dot.ma || ': serial ' || (x->>'dem_serial') || ' + chưa serial ' || (x->>'dem_khong_serial')));
  end loop;
  v_so := public.wh__ghi_so(v_gd, v_map, 'dc', v_ten);

  update public.wh_kiem_ke_dot set trang_thai = 'da_ap', applied_at = now(),
         ket_qua = jsonb_build_object('ma', v_gd.ma, 'loai', 'kiem_ke', 'doi_chieu', v_dc, 'bo_qua', v_bo_qua, 'so_luong_so', v_so)
   where id = v_dot.id returning * into v_dot;
  update public.wh_giao_dich set ket_qua = v_dot.ket_qua where id = v_gd.id;
  return v_dot.ket_qua;
end $$;

create or replace function public.wh_kiem_ke_ap(p jsonb, p_chi_kiem boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  select ket_qua into r from public.wh_giao_dich where ma = 'KK-' || (p->>'dot_ma');
  if found then return r || jsonb_build_object('da_co', true); end if;
  if not p_chi_kiem then perform public.wh__can_nguoi_xac_nhan(p); end if;
  begin
    r := public.wh__kiem_ke_ap(p);
    if p_chi_kiem then raise exception using errcode = 'WHD01', message = r::text; end if;
  exception when sqlstate 'WHD01' then
    return (sqlerrm)::jsonb || jsonb_build_object('xem_truoc', true);
  end;
  return r;
exception when unique_violation then
  select ket_qua into r from public.wh_giao_dich where ma = 'KK-' || (p->>'dot_ma');
  if found then return r || jsonb_build_object('da_co', true); end if;
  raise;
end $$;

-- ---------------------------------------------------------------- tra cứu (chỉ đọc)
create or replace function public.wh_tra_serial(p_serial text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_m public.wh_may; v_ls jsonb; v_goi_y jsonb;
begin
  select * into v_m from public.wh_may where serial_norm = public.wh__norm(p_serial);
  if not found then  -- serial cũ đã sửa: tìm qua lịch sử
    select m.* into v_m from public.wh_may_su_kien e join public.wh_may m on m.id = e.may_id
     where public.wh__norm(e.truoc->>'serial') = public.wh__norm(p_serial) order by e.id desc limit 1;
  end if;
  if v_m.id is null then return jsonb_build_object('tim_thay', false, 'serial', p_serial); end if;
  select coalesce(jsonb_agg(jsonb_build_object('luc', e.created_at, 'ngay', g.ngay, 'phieu', g.ma, 'loai', e.loai, 'muc_dich', e.muc_dich,
           'tu', e.tu_dia_diem, 'den', e.den_dia_diem, 'tinh_trang_truoc', e.truoc->>'tinh_trang', 'tinh_trang_sau', e.sau->>'tinh_trang',
           'trang_thai_sau', e.sau->>'trang_thai', 'so_huu_sau', e.sau->>'so_huu', 'serial_truoc', e.truoc->>'serial', 'serial_sau', e.sau->>'serial',
           'de_xuat', coalesce(g.nguoi_de_xuat_ten, g.nguoi_de_xuat_id), 'xac_nhan', coalesce(g.nguoi_xac_nhan_ten, g.nguoi_xac_nhan_id),
           'nguoi_giao', g.nguoi_giao, 'nguoi_nhan', g.nguoi_nhan, 'nguoi_phu_trach', g.nguoi_phu_trach, 'nguon', g.nguon,
           'ghi_chu', coalesce(e.ghi_chu, g.ghi_chu), 'ly_do', g.ly_do) order by e.id), '[]')
    into v_ls from public.wh_may_su_kien e join public.wh_giao_dich g on g.id = e.giao_dich_id where e.may_id = v_m.id;
  select coalesce(jsonb_agg(jsonb_build_object('serial', i.serial, 'internal_code', i.internal_code)), '[]') into v_goi_y
    from public.installed_base i where v_m.installed_serial is null and public.wh__norm(i.serial) = v_m.serial_norm;
  return jsonb_build_object('tim_thay', true, 'may', public.wh__anh(v_m),
    'ten_model', (select "Tên ngắn gọn (đề xuất)" from public.catalog_item where "Mã nội bộ" = v_m.internal_code),
    'dia_diem_ten', (select ten from public.wh_dia_diem where ma = v_m.dia_diem_ma),
    'lich_su', v_ls, 'goi_y_installed_base', v_goi_y);
end $$;

-- Tồn theo model/địa điểm/tình trạng kèm danh sách serial. Mặc định máy thuộc công ty.
create or replace function public.wh_ton_serial(p jsonb default '{}') returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(r order by r->>'internal_code', r->>'dia_diem', r->>'tinh_trang'), '[]') from (
    select jsonb_build_object('internal_code', m.internal_code, 'ten', c."Tên ngắn gọn (đề xuất)", 'dia_diem', m.dia_diem_ma, 'dia_diem_ten', dd.ten,
             'loai_dia_diem', dd.loai, 'tinh_trang', m.tinh_trang, 'so_luong', count(*),
             'serials', jsonb_agg(m.serial order by m.serial_norm)) r
      from public.wh_may m join public.wh_dia_diem dd on dd.ma = m.dia_diem_ma
      left join public.catalog_item c on c."Mã nội bộ" = m.internal_code
     where m.so_huu = coalesce(nullif(p->>'so_huu',''), 'cong_ty')
       and (nullif(p->>'internal_code','') is null or m.internal_code = p->>'internal_code')
       and (nullif(p->>'dia_diem','') is null or m.dia_diem_ma = p->>'dia_diem')
       and (nullif(p->>'tinh_trang','') is null or m.tinh_trang = p->>'tinh_trang')
       and (not coalesce((p->>'chi_trong_kho')::boolean, false) or dd.loai = 'kho')
       and (not coalesce((p->>'chi_ngoai_kho')::boolean, false) or dd.loai <> 'kho')
     group by m.internal_code, c."Tên ngắn gọn (đề xuất)", m.dia_diem_ma, dd.ten, dd.loai, m.tinh_trang) t
$$;

-- Máy cần xử lý: cũ/hỏng/chưa xác nhận, chờ kiểm tra, đang bảo hành/bảo trì/sửa, có phương án. Không gồm máy đã thanh lý.
create or replace function public.wh_may_can_xu_ly(p jsonb default '{}') returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('serial', m.serial, 'internal_code', m.internal_code, 'tinh_trang', m.tinh_trang,
           'trang_thai', m.trang_thai, 'phuong_an', m.phuong_an, 'so_huu', m.so_huu, 'dia_diem', m.dia_diem_ma,
           'muc_dich_hien_tai', m.muc_dich_hien_tai, 'cap_nhat', m.updated_at) order by m.updated_at), '[]')
    from public.wh_may m
   where m.so_huu <> 'da_thanh_ly'
     and (m.tinh_trang in ('da_qua_su_dung','hong','chua_xac_nhan')
          or m.trang_thai in ('cho_kiem_tra','dang_bao_hanh','dang_bao_tri','dang_sua_chua','de_xuat_thanh_ly')
          or m.phuong_an is not null)
     and (nullif(p->>'tinh_trang','') is null or m.tinh_trang = p->>'tinh_trang')
     and (nullif(p->>'trang_thai','') is null or m.trang_thai = p->>'trang_thai')
     and (nullif(p->>'phuong_an','') is null or m.phuong_an = p->>'phuong_an')
$$;

-- Sổ số lượng vs danh sách serial (mã đã bật serial). chenh > 0: máy chờ bổ sung serial; < 0: thừa serial cần kiểm.
create or replace function public.wh_doi_chieu_so() returns jsonb
language sql stable security definer set search_path = public as $$
  with so as (
    select w.warehouse, s.internal_code,
           coalesce((select sum(case when loai = 'Xuất' then -qty else qty end) from public.wh_master
                      where warehouse = w.warehouse and internal_code = s.internal_code and review_status = 'approved'), 0) ton_so,
           (select count(*) from public.wh_may m join public.wh_dia_diem dd on dd.ma = m.dia_diem_ma
             where m.internal_code = s.internal_code and m.so_huu = 'cong_ty' and dd.warehouse = w.warehouse) so_may
      from public.wh_ma_serial s cross join (select distinct warehouse from public.wh_dia_diem where warehouse is not null) w
     where s.che_do <> 'tat')
  select coalesce(jsonb_agg(jsonb_build_object('warehouse', warehouse, 'internal_code', internal_code, 'ton_so', ton_so,
           'so_may_serial', so_may, 'chenh', ton_so - so_may, 'cho_dinh_danh', greatest(ton_so - so_may, 0),
           'che_do', (select che_do from public.wh_ma_serial where internal_code = so.internal_code)) order by warehouse, internal_code), '[]')
    from so where ton_so <> 0 or so_may <> 0
$$;

create or replace function public.wh_tim_ma(p_tu_khoa text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('ma', c."Mã nội bộ", 'ten', c."Tên ngắn gọn (đề xuất)", 'danh_muc', c."Danh mục cấp 2",
           'quan_ly_serial', public.wh__la_serial(c."Mã nội bộ"),
           'che_do_serial', (select nullif(che_do, 'tat') from public.wh_ma_serial where internal_code = c."Mã nội bộ"))), '[]')
    from (select * from public.catalog_item c
           where public.wh__norm(c."Mã nội bộ") like '%' || public.wh__norm(p_tu_khoa) || '%'
              or lower(c."Tên ngắn gọn (đề xuất)") like '%' || lower(btrim(p_tu_khoa)) || '%'
              or c."Mã nội bộ" in (select internal_code from public.wh_alias where raw_norm like '%' || lower(btrim(p_tu_khoa)) || '%')
           order by c."Mã nội bộ" limit 20) c
$$;

create or replace function public.wh_vai_cua(p_discord_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select to_jsonb(v) from public.wh_vai v where discord_id = p_discord_id), 'null'::jsonb)
$$;

create or replace function public.wh_dia_diem_ds() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('ma', ma, 'ten', ten, 'loai', loai) order by loai, ma), '[]') from public.wh_dia_diem where active
$$;

create or replace function public.wh_nhat_ky(p jsonb default '{}') returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('luc', created_at, 'ma', ma, 'loai', loai, 'muc_dich', muc_dich,
           'de_xuat', coalesce(nguoi_de_xuat_ten, nguoi_de_xuat_id), 'xac_nhan', coalesce(nguoi_xac_nhan_ten, nguoi_xac_nhan_id), 'nguon', nguon,
           'ly_do', ly_do, 'ket_qua', ket_qua) order by id desc), '[]')
    from (select * from public.wh_giao_dich
           where (nullif(p->>'loai','') is null or loai = p->>'loai')
           order by id desc limit least(coalesce((p->>'gioi_han')::int, 20), 100)) g
$$;

-- ---------------------------------------------------------------- đồng bộ Google Sheets (DB là nguồn; Sheet là bảng theo dõi)
-- Ảnh máy cho tab "Danh sách máy" (mỗi máy một dòng, khoá = id máy: sửa serial vẫn đúng dòng).
create or replace function public.wh__may_sheet(p_id bigint) returns jsonb
language sql stable as $$
  select jsonb_build_object('id', m.id, 'serial', m.serial, 'internal_code', m.internal_code, 'ten_model', c."Tên ngắn gọn (đề xuất)",
           'tinh_trang', m.tinh_trang, 'trang_thai', m.trang_thai, 'so_huu', m.so_huu, 'dia_diem', m.dia_diem_ma, 'dia_diem_ten', dd.ten,
           'trong_kho', dd.loai = 'kho', 'dia_diem_chi_tiet', m.dia_diem_chi_tiet, 'muc_dich_hien_tai', m.muc_dich_hien_tai,
           'phuong_an', m.phuong_an, 'ghi_chu', m.ghi_chu, 'installed_serial', m.installed_serial,
           'ma_gd_gan_nhat', (select g.ma from public.wh_may_su_kien e join public.wh_giao_dich g on g.id = e.giao_dich_id
                               where e.may_id = m.id order by e.id desc limit 1),
           'nguoi_phu_trach', (select g.nguoi_phu_trach from public.wh_may_su_kien e join public.wh_giao_dich g on g.id = e.giao_dich_id
                               where e.may_id = m.id and g.nguoi_phu_trach is not null order by e.id desc limit 1),
           'cap_nhat', to_char(m.updated_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI'))
    from public.wh_may m join public.wh_dia_diem dd on dd.ma = m.dia_diem_ma
    left join public.catalog_item c on c."Mã nội bộ" = m.internal_code
   where m.id = p_id
$$;

-- Tác vụ chờ đồng bộ, theo thứ tự ghi. Mỗi tác vụ đủ dữ liệu cho mọi tab (dòng giao dịch khoá "<mã>#<n>").
create or replace function public.wh_dong_bo_cho(p jsonb default '{}') returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x->>'id')::bigint), '[]') from (
    select jsonb_build_object(
      'id', b.id, 'so_lan', b.so_lan, 'loi', b.loi,
      'giao_dich', jsonb_build_object('ma', g.ma, 'loai', g.loai, 'muc_dich', g.muc_dich, 'ngay', to_char(g.ngay, 'DD/MM/YYYY'),
         'ghi_nhan_luc', to_char(g.created_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI'),
         'tu', (select ten from public.wh_dia_diem where ma = g.tu_dia_diem), 'den', (select ten from public.wh_dia_diem where ma = g.den_dia_diem),
         'den_chi_tiet', g.den_chi_tiet, 'nguoi_giao', g.nguoi_giao, 'nguoi_nhan', g.nguoi_nhan,
         'nguoi_phu_trach', g.nguoi_phu_trach, 'de_xuat', coalesce(g.nguoi_de_xuat_ten, g.nguoi_de_xuat_id),
         'xac_nhan', coalesce(g.nguoi_xac_nhan_ten, g.nguoi_xac_nhan_id), 'nguon', g.nguon, 'ghi_chu', g.ghi_chu, 'ly_do', g.ly_do),
      'dong', coalesce((select jsonb_agg(jsonb_build_object('ma_dong', g.ma || '#' || e.thu_tu, 'internal_code', e.sau->>'internal_code',
                 'ten_model', (select "Tên ngắn gọn (đề xuất)" from public.catalog_item where "Mã nội bộ" = e.sau->>'internal_code'),
                 'so_luong', 1, 'serial', e.sau->>'serial', 'muc_dich', e.muc_dich,
                 'tu', (select ten from public.wh_dia_diem where ma = e.tu_dia_diem), 'den', (select ten from public.wh_dia_diem where ma = e.den_dia_diem),
                 'tinh_trang_truoc', e.truoc->>'tinh_trang', 'tinh_trang_sau', e.sau->>'tinh_trang', 'trang_thai_sau', e.sau->>'trang_thai',
                 'ghi_chu', e.ghi_chu) order by e.thu_tu)
                 from public.wh_may_su_kien e where e.giao_dich_id = g.id), '[]')
             || coalesce((select jsonb_agg(jsonb_build_object('ma_dong', g.ma || '#H' || h.n, 'internal_code', h.x->>'internal_code',
                 'ten_model', (select "Tên ngắn gọn (đề xuất)" from public.catalog_item where "Mã nội bộ" = h.x->>'internal_code'),
                 'so_luong', (h.x->>'so_luong')::int, 'serial', null, 'muc_dich', g.muc_dich,
                 'tu', (select ten from public.wh_dia_diem where ma = g.tu_dia_diem), 'den', (select ten from public.wh_dia_diem where ma = g.den_dia_diem)) order by h.n)
                 from jsonb_array_elements(g.ket_qua->'hang_khong_serial') with ordinality h(x, n)), '[]'),
      'may', coalesce((select jsonb_agg(public.wh__may_sheet(e.may_id) order by e.thu_tu) from public.wh_may_su_kien e where e.giao_dich_id = g.id), '[]'),
      'kiem_ke', case when g.loai = 'kiem_ke' then jsonb_build_object('dot_ma', g.ket_qua->'doi_chieu'->>'dot_ma',
                   'kho', g.ket_qua->'doi_chieu'->>'dia_diem', 'so_luong', g.ket_qua->'doi_chieu'->'so_luong',
                   'thieu', g.ket_qua->'doi_chieu'->'thieu', 'ly_do', g.ly_do) end) x
      from public.wh_dong_bo b join public.wh_giao_dich g on g.id = b.giao_dich_id
     where b.trang_thai = 'cho' order by b.id limit greatest(least(coalesce((p->>'gioi_han')::int, 50), 200), 1)) t
$$;

-- Đánh dấu kết quả đồng bộ: ids xong, hoặc ghi lỗi (tăng số lần) để thử lại.
create or replace function public.wh_dong_bo_xong(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_ids bigint[] := array(select (jsonb_array_elements_text(coalesce(p->'ids','[]')))::bigint);
begin
  if nullif(p->>'loi','') is null then
    update public.wh_dong_bo set trang_thai = 'xong', xong_luc = now(), loi = null, so_lan = so_lan + 1 where id = any(v_ids) and trang_thai = 'cho';
  else
    update public.wh_dong_bo set so_lan = so_lan + 1, loi = left(p->>'loi', 500) where id = any(v_ids) and trang_thai = 'cho';
  end if;
  return jsonb_build_object('con_cho', (select count(*) from public.wh_dong_bo where trang_thai = 'cho'));
end $$;

-- Hai tab tổng hợp (bot quản lý, dựng lại từ DB mỗi lượt): tồn theo model/địa điểm/tình trạng (+ máy chờ định danh), máy cần xử lý.
create or replace function public.wh_tong_hop_sheet() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ton', public.wh_ton_serial('{}') || coalesce((select jsonb_agg(jsonb_build_object('internal_code', x->>'internal_code',
              'ten', (select "Tên ngắn gọn (đề xuất)" from public.catalog_item where "Mã nội bộ" = x->>'internal_code'),
              'dia_diem', (select ma from public.wh_dia_diem where warehouse = x->>'warehouse'),
              'dia_diem_ten', (select ten from public.wh_dia_diem where warehouse = x->>'warehouse'), 'loai_dia_diem', 'kho',
              'tinh_trang', 'chua_dinh_danh', 'so_luong', (x->>'cho_dinh_danh')::int, 'serials', '[]'::jsonb))
              from jsonb_array_elements(public.wh_doi_chieu_so()) x where (x->>'cho_dinh_danh')::int > 0), '[]'),
    'doi_soat', public.wh_doi_chieu_so(),
    'can_xu_ly', coalesce((select jsonb_agg(public.wh__may_sheet((select id from public.wh_may where serial = y->>'serial')))
              from jsonb_array_elements(public.wh_may_can_xu_ly('{}')) y), '[]'))
$$;

-- ---------------------------------------------------------------- quyền DB
-- Role ghi của Bắp kênh kho: CHỈ EXECUTE hàm cổng wh_* (khuôn shopee_stock_writer / bap_doc / assistant_worker).
-- Login + mật khẩu bật NGOÀI repo (SQL Editor, xem gwt-discord-bot/db/kho-serial/README.md).
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'kho_serial_writer') then create role kho_serial_writer nologin noinherit; end if;
  -- postgres cần ADMIN để bật login trên live (apply_migration có thể chạy bằng supabase_admin) + SET để smoke đóng vai được.
  if exists (select 1 from pg_roles where rolname = 'postgres')
     and not exists (select 1 from pg_auth_members where roleid = 'kho_serial_writer'::regrole and member = 'postgres'::regrole and admin_option) then
    execute 'grant kho_serial_writer to postgres with admin option';
  end if;
end $$;
alter role kho_serial_writer set statement_timeout = '20s';
-- Mọi hàm của tính năng: thu EXECUTE khỏi public + anon/authenticated (Supabase cấp mặc định cho hàm mới).
-- Chỉ hàm cổng (wh_xxx, không phải wh__xxx nội bộ) cấp cho kho_serial_writer; service_role giữ quyền mặc định.
do $$ declare f record; r text;
begin
  for f in select p.oid::regprocedure::text sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'wh\_%' loop
    execute format('revoke all on function %s from public', f.sig);
    foreach r in array array['anon','authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f.sig, r); end if;
    end loop;
    if f.proname not like 'wh\_\_%' then execute format('grant execute on function %s to kho_serial_writer', f.sig); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop;
end $$;
