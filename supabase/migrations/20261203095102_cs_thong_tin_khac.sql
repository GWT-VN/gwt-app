-- Thông tin khác của khách — cặp NHÃN + NỘI DUNG tự đặt, mỗi khách một bộ riêng (03/12/2026).
-- Cách lùi nếu hỏng: drop table if exists public.customer_thong_tin_khac;  (bảng mới, không bảng nào khác đọc)
--
-- CEO 03/12: panel "Chỉnh sửa thông tin" khách chia Liên hệ / Địa chỉ / Thông tin khác; Thông tin khác = "2 trường label và
-- value tự thêm tự do" (vd "Ngày sinh · 15/06/1985"), chọn "Bảng riêng mỗi khách" — KHÔNG phải trường tuỳ biến (định nghĩa
-- chung do quản lý đặt, kế hoạch 30/11).
--
-- Chép đúng khuôn hai bảng vệ tinh đã chạy (`customer_contacts`, `customer_addresses`): khoá chính thức `ma_kh` (khách chỉ
-- có bên Sales cũng ghi được — migration 20260822130000), `customer_id` di sản nullable; chỉ service_role đụng (app ghi qua
-- server action đã kiểm quyền `cs.khach.sua`); RLS bật, 0 policy = cố ý.
-- Đợt 2 (GWT-App → Masterdata) mang bảng này sang cùng hai bảng vệ tinh kia.

create table if not exists public.customer_thong_tin_khac (
  id          uuid primary key default gen_random_uuid(),
  ma_kh       text not null,
  customer_id uuid references public.cs_customers(id) on delete cascade,
  nhan        text not null check (length(btrim(nhan)) > 0),
  noi_dung    text not null default '',
  thu_tu      int  not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists ix_customer_thong_tin_khac_ma_kh on public.customer_thong_tin_khac (ma_kh);
create index if not exists ix_customer_thong_tin_khac_customer on public.customer_thong_tin_khac (customer_id);

comment on table public.customer_thong_tin_khac is
  'Thông tin khác của khách: cặp nhãn + nội dung tự đặt (CEO 03/12/2026). Đọc theo ma_kh (+ customer_id di sản) như customer_addresses.';
comment on column public.customer_thong_tin_khac.ma_kh is 'KHOÁ CHÍNH THỨC — xem chú thích customer_contacts.ma_kh.';
comment on column public.customer_thong_tin_khac.customer_id is 'DI SẢN — chỉ có với hồ sơ CS, như customer_addresses.customer_id.';
comment on column public.customer_thong_tin_khac.thu_tu is 'Thứ tự hiện trên thẻ (0 trước).';

alter table public.customer_thong_tin_khac enable row level security;
revoke all on table public.customer_thong_tin_khac from public, anon, authenticated;
grant select, insert, update, delete on table public.customer_thong_tin_khac to service_role;
