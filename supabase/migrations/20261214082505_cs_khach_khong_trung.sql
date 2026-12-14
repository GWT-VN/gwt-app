-- Cặp hồ sơ khách ĐÃ XÁC NHẬN KHÔNG TRÙNG — hai người khác nhau dù trùng tên (CEO 14/12/2026 "action để tách ra 2 KH").
-- Cách lùi nếu hỏng: drop table if exists public.cs_khach_khong_trung;  (bảng mới, chỉ màn Gộp khách trùng đọc)
--
-- Màn /khach/gop dò cặp nghi trùng theo TÊN (lib/nghiTrung.ts). Hai người khác nhau trùng tên thì cặp đó nằm mãi trong
-- danh sách — bảng này ghi cặp CS đã bấm "Không phải trùng" để không gợi ý lại. Khoá (khach_a, khach_b) với a < b: mỗi cặp
-- một dòng bất kể thứ tự. Xoá khách → dòng tự đi theo. Chỉ service_role đụng (server action đã kiểm quyền `cs.khach.sua`);
-- RLS bật, 0 policy = cố ý (khuôn customer_thong_tin_khac 03/12). Đợt 2 (GWT-App → Masterdata) mang bảng này sang cùng.

create table if not exists public.cs_khach_khong_trung (
  khach_a    uuid not null references public.cs_customers(id) on delete cascade,
  khach_b    uuid not null references public.cs_customers(id) on delete cascade,
  nguoi      text,
  created_at timestamptz not null default now(),
  primary key (khach_a, khach_b),
  check (khach_a < khach_b)
);

comment on table public.cs_khach_khong_trung is
  'Cặp hồ sơ khách CS đã xác nhận KHÔNG trùng (hai người khác nhau) — màn Gộp khách trùng bỏ qua cặp này (CEO 14/12/2026).';
comment on column public.cs_khach_khong_trung.nguoi is 'Email người bấm "Không phải trùng".';

alter table public.cs_khach_khong_trung enable row level security;
revoke all on table public.cs_khach_khong_trung from public, anon, authenticated;
grant select, insert, update, delete on table public.cs_khach_khong_trung to service_role;
