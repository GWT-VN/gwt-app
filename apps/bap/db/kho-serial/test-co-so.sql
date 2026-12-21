-- CHỈ DÙNG CHO TEST (PGlite). Giả lập phần schema GWT-Masterdata mà tính năng kho serial đụng tới, dựng theo tài liệu
-- GWT-Admin-Portal (plan 2026-07-23 kho-hang-v2, 07-27 duyet-ma-2-cua, 07-28 vat-tu-lap-dat, 08-05 nguon-nhap-kenh-xuat).
-- KHÔNG áp file này lên DB thật. Đã đối chiếu 2026-11-02 với GWT-Masterdata baseline 20260813 + migration sau đó (wh_master
-- đủ cột kể cả nguon_nhap/kenh_xuat/test_batch/updated_at; catalog_item/installed_base/wh_alias khớp tên cột dùng ở đây).

-- public.set_updated_at() có sẵn trên live (migration 20260903095650).
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create table public.catalog_item (
  "Mã nội bộ" text primary key,
  "Tên ngắn gọn (đề xuất)" text,
  "Danh mục cấp 2" text
);

create table public.customers (id uuid primary key);

create table public.installed_base (
  serial text primary key,
  internal_code text,
  customer_id uuid references public.customers(id)
);

create table public.wh_master (
  id               bigserial primary key,
  warehouse        text not null check (warehouse in ('NX','HCM')),
  discord_msg_id   text not null,
  line_no          int  not null default 1,
  ngay             date not null,
  loai             text not null constraint wh_master_loai_chk check (loai in ('Nhập','Xuất','Điều chỉnh')),
  internal_code    text references public.catalog_item("Mã nội bộ"),
  raw_name         text not null,
  qty              numeric not null,
  counterparty     text,
  purpose          text,
  requester        text,
  condition_raw    text,
  condition_group  text,
  keeper           text not null,
  keeper_id        text,
  note             text,
  image_folder_url text,
  map_status       text not null default 'pending' check (map_status in ('auto','guess','pending')),
  match_kind       text,
  match_sim        real,
  suggest_code     text,
  suggest_name     text,
  review_status    text not null default 'need_review'
                   constraint wh_master_review_status_chk check (review_status in ('none','need_review','approved','rejected')),
  source_ts        timestamptz,
  created_at       timestamptz not null default now(),
  reviewed_by      text,
  reviewed_at      timestamptz,
  suggest_candidates jsonb,
  customer_id      uuid references public.customers(id),
  installed_serial text references public.installed_base(serial),
  thanh_pham_code  text references public.catalog_item("Mã nội bộ"),
  tinh_trang_tieu_hao text check (tinh_trang_tieu_hao in ('dung_het','backup')),
  don_gia          numeric,
  dntt_chung_tu    jsonb,
  nguon_nhap       text check (nguon_nhap in ('kim_giang','ncc')),
  kenh_xuat        text check (kenh_xuat in ('khach','noi_bo','hong')),
  test_batch       text,
  updated_at       timestamptz not null default now(),
  unique (discord_msg_id, line_no)
);

-- Thuộc tính vật tư kho v2 (đơn vị, tồn tối thiểu…) — có trên live (Portal "Định mức & BOM").
create table public.wh_item_meta (internal_code text primary key, don_vi text, ton_toi_thieu numeric, gia_tieu_chuan numeric, nhom text, active boolean default true);

create table public.wh_alias (
  id            bigserial primary key,
  raw_norm      text not null unique,
  internal_code text not null references public.catalog_item("Mã nội bộ"),
  source        text not null default 'seed',          -- khớp DB live (04/11/2026)
  created_by    text,
  raw_display   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Mô phỏng luồng duyệt kho v2 (approve_wh_movement đặt review_status='approved') để test trigger chặn tính đôi.
create or replace function public.test_duyet_v2(p_id bigint, p_code text) returns void
language sql as $$ update public.wh_master set internal_code = p_code, review_status = 'approved' where id = p_id $$;
