# Sửa lỗi kiểm luồng v2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hết 14 lỗi trong bảng kết quả kiểm luồng 24/12, trừ phần gốc của N4 (chuyển khu Việc) chỉ báo rõ cho người dùng.

**Architecture:** Sửa tại nguồn dùng chung: chốt `chanMd` cho action ghi máy, một class vị trí nút Lưu cho mọi bảng / danh sách, một hàm trạng thái khuyến mãi. Riêng N3 sửa ở Masterdata bằng một migration nới ràng buộc.

**Tech Stack:** Next.js 16, React, Tailwind, vitest + testing-library, Supabase (Postgres).

**Spec:** [2026-12-24-ket-qua-kiem-luong-v2.md](2026-12-24-ket-qua-kiem-luong-v2.md)

## Global Constraints

- APP = `gwt-worktrees/rework-v2.0.0/apps/web`, nhánh `rework/v2.0.0`. MD = `GWT-Masterdata-tuy-bien`, nhánh `feat/customization-truong-tuy-bien`.
- Không commit `app/tong-quan/*`. `git add` từng file, không `git add -A`, không `git stash`. Commit / push / đẩy Cloudflare / áp dữ liệu thật chỉ khi CEO ra lệnh; bước "Commit" chỉ chạy khi đã có lệnh đó.
- Quét PII trước commit: `PYTHONIOENCODING=utf-8 python tools/scripts/scan_pii_secrets.py <file>`.
- Không viết migration mới ở SalesTracking. Ở Masterdata: CI `db-reset` xanh đúng commit → CEO duyệt → mới áp.
- UI dùng component DS có sẵn (`Button`, `ConfirmDialog`, `Badge`, `thongBao`), không px / hex trần. Đo ở 1440 / 900 / 390, sáng + tối; lệch > 0,5px là lỗi.
- File CRLF: giữ nguyên kiểu xuống dòng. Không chạy prettier.
- Chế độ `st` (biến `CSKH_NGUON` trống) phải chạy y như cũ.
- Test chạy từ APP: `npx vitest run <đường dẫn>`.

## Review Focus

- Bảng ở 390px, cuộn ngang tới giữa: nút Lưu vẫn bấm được → Task 2.
- Khách Sales cũ có SĐT sai sẵn, sửa ô khác: vẫn lưu được → Task 5.
- Khuyến mãi không có ngày kết thúc, hoặc kết thúc đúng hôm nay: vẫn "Đang chạy" → Task 3.
- App chạy `st`: 5 thao tác máy vẫn ghi như cũ → Task 1.
- Kiểm kê với nguồn lạ: DB vẫn từ chối → Task 4.

---

### Task 1: Chốt 5 thao tác ghi máy ở chế độ Masterdata (N1)

**Files:**
- Modify: `app/may/chua-serial-actions.ts` (`kichHoatChuaSerial`, `boSungSerial`), `app/may/huy-lap-actions.ts` (`huyLapMay`, `suaNgayBaoHanhBo`), `app/actions.ts` (`capNhatDiaChiMay`), `components/KyThuatBang.tsx:83`
- Test: `app/may/chua-serial-actions.test.ts`, `app/may/huy-lap-actions.test.ts`, `app/actions.cskh-md.test.ts`

**Interfaces:** Consumes `chanMd(viec: string)` từ `lib/cskh/nguon.ts` (st → `null`, md → `{ ok: false, error }`).

- [ ] **Step 1: Test hỏng trước.** Mỗi action một ca `md` và một ca `st`:

```ts
it('md: chặn, không gọi DB', async () => {
  vi.stubEnv('CSKH_NGUON', 'md')
  expect(await kichHoatChuaSerial(vao)).toEqual({
    ok: false, error: 'Bản này đang dùng Masterdata: kích hoạt bảo hành tạm làm ở app cũ.' })
  expect(rpcGoi).toEqual([])
})
```

  Chữ `viec` lần lượt: `kích hoạt bảo hành` · `bổ sung serial` · `huỷ máy` · `sửa ngày bảo hành` · `cập nhật địa chỉ máy`. Ca `st` khẳng định RPC / update cũ vẫn được gọi. `afterEach(() => vi.unstubAllEnvs())`.
- [ ] **Step 2:** Chạy 3 file test → 5 ca `md` FAIL.
- [ ] **Step 3:** Thêm `const chan = chanMd('<viec>'); if (chan) return chan` ngay sau bước kiểm quyền của từng action.
- [ ] **Step 4:** `KyThuatBang.tsx:83`: khi `r2.ok` là false, nối ` Chưa cập nhật địa chỉ máy: ${r2.error}` vào `themMsg` (hiện đang nuốt lỗi).
- [ ] **Step 5:** Chạy lại 3 file → PASS. Bấm thật ở `/dang-ky-bh` (chưa có serial): thấy câu báo, `installed_base` ở ST không thêm dòng.
- [ ] **Step 6:** Commit `fix(cskh): chặn ghi máy vào SalesTracking khi đọc Masterdata`

### Task 2: Nút Lưu luôn trong vùng thấy (N2)

**Files:**
- Modify: `components/ui/luu-dong.tsx` (class của `span` khi không `lon`, và `viTriLuuDong`). `table.tsx`, `list-view.tsx` giữ nguyên chỗ dùng.
- Test: `components/ui/inline-edit.dom.test.tsx`

**Interfaces:** Produces `viTriLuuDong: string` (tên giữ nguyên) = lớp phủ cả dòng, không bắt chuột; `span[data-slot=luu-dong]` = cụm nút dính mép phải khung cuộn.

- [ ] **Step 1: Test hỏng trước** (jsdom không đo được vị trí nên khẳng định cấu trúc):

```tsx
const nut = document.querySelector('[data-slot=luu-dong]')!
expect(nut).toHaveClass('sticky', 'right-0', 'pointer-events-auto')
expect(nut.parentElement).toHaveClass('absolute', 'inset-x-0', 'pointer-events-none')
```

- [ ] **Step 2:** Chạy test → FAIL.
- [ ] **Step 3:** Đổi class (đã thử trực tiếp trên trang, bấm được ở cả ba vị trí cuộn):
  - `viTriLuuDong`: `absolute inset-0 z-[3] flex justify-end p-0 pointer-events-none border-none border-current`
  - `span` (không `lon`): `sticky right-0 pointer-events-auto flex h-full items-center gap-1 px-2 border-none border-current` + phần nền đang có trong `viTriLuuDong` (`bg-(--nen-mat,…) bg-[image:…]`) chuyển sang đây.
- [ ] **Step 4:** Chạy `npx vitest run components/ui` → PASS.
- [ ] **Step 5: Đo trong trình duyệt** ở Ticket, Khách hàng, Đơn hàng, Chính sách giá × (đóng / mở panel) × (cuộn đầu / giữa / cuối) × 1440 / 900 / 390: `elementFromPoint` giữa nút Lưu phải nằm trong `[data-slot=luu-dong]`; bấm ô khác trong dòng vẫn ăn; tâm nút lệch tâm dòng ≤ 0,5px. Kiểm cả nền sáng, tối và dòng đang chọn. Dán bảng số vào lời giao.
- [ ] **Step 6:** Commit `fix(ds): nút Huỷ/Lưu của dòng dính mép phải vùng thấy được`

### Task 3: Trạng thái khuyến mãi theo ngày (V1, V2)

**Files:**
- Modify: `app/sales/_ctkm.ts` (thêm hàm cạnh `conHieuLuc`), `app/sales/truong-sales.ts:63`, `app/sales/ctkm/actions.ts` (`danhSachCtkm` dòng `lay` của `tt`, `ketThucSom`), `app/sales/ctkm/BangCtkm.tsx` (`TrangThai`, `MAU_TT`), chỗ `BangCtkm` truyền `trangThai` cho `CtkmActions`
- Test: `app/sales/_ctkm.test.ts`

**Interfaces:** Produces `trangThaiCtkm(c: { trang_thai: string; tu_ngay: string; den_ngay: string | null }, homNay: string): 'nhap' | 'sap_chay' | 'ban_hanh' | 'het_han' | 'ket_thuc'`.

- [ ] **Step 1: Test hỏng trước**, `homNay = '2026-12-24'`:

```ts
const c = (o = {}) => ({ trang_thai: 'ban_hanh', tu_ngay: '2026-09-01', den_ngay: '2026-09-30', ...o })
expect(trangThaiCtkm(c(), homNay)).toBe('het_han')
expect(trangThaiCtkm(c({ den_ngay: null }), homNay)).toBe('ban_hanh')
expect(trangThaiCtkm(c({ den_ngay: '2026-12-24' }), homNay)).toBe('ban_hanh')
expect(trangThaiCtkm(c({ tu_ngay: '2027-01-01', den_ngay: null }), homNay)).toBe('sap_chay')
expect(trangThaiCtkm(c({ trang_thai: 'nhap' }), homNay)).toBe('nhap')
expect(trangThaiCtkm(c({ trang_thai: 'ket_thuc' }), homNay)).toBe('ket_thuc')
```

- [ ] **Step 2:** Chạy → FAIL (chưa có hàm).
- [ ] **Step 3:** Viết hàm. Nhãn thêm `sap_chay: 'Sắp chạy'`, `het_han: 'Hết hạn'`; màu `sap_chay` = `info`, `het_han` = `secondary`. Badge, bộ lọc `tt`, tab "Đang chạy" và menu thao tác đều dùng giá trị của hàm này; `homNay = ngayVNHomNay()`.
- [ ] **Step 4:** "Kết thúc sớm" chỉ hiện với `ban_hanh` và `sap_chay`. `ketThucSom` đọc dòng trước, trả `{ ok: false, error: 'Chương trình đã hết hạn, không cần kết thúc sớm.' }` khi `het_han`, không ghi gì; ngày ghi vào `den_ngay` lấy từ `ngayVNHomNay()`.
- [ ] **Step 5:** Chạy `npx vitest run app/sales` → PASS. Mở `/sales/ctkm`: 12 chương trình cũ hiện "Hết hạn", tab "Đang chạy" chỉ còn chương trình còn hiệu lực.
- [ ] **Step 6:** Commit `fix(sales): khuyến mãi quá ngày hiện Hết hạn, không cho kết thúc lại`

### Task 4: Kiểm kê kho ghi được (N3) — repo MD, cần CEO duyệt trước khi áp thật

**Files:**
- Create: `supabase/migrations/20261224100000_wh_kiemke_nguon_app.sql`
- Modify: `scripts/smoke_local.py` (thêm phép thử cạnh `wh_ghi_lai_tin`)

`wh_kiemke` là bảng đang có, ngoài phạm vi GWT-App được tự sửa. Thay đổi chỉ nới thêm một giá trị, không đụng 105 dòng cũ.

- [ ] **Step 1: Phép thử hỏng trước** trong `smoke_local.py`: `service_role` gọi `wh_kiem_ke` với `nguon='app'` và một mã có trong seed, số đếm lệch 1 → 200; `nguon='la'` → lỗi (≥ 400). Chạy trong giao dịch huỷ trên DB máy trước, thấy lỗi 23514 ở ca `app`. Không `db reset` DB máy (đang giữ bản chép sổ kho thật); chạy từ 0 để CI lo.
- [ ] **Step 2: Migration:**

```sql
-- App GWT gửi nguon='app' khi kiểm kê (hàm wh_kiem_ke), ràng buộc cũ chưa nhận → mọi lần ghi lệch đều hỏng.
-- Cách lùi: drop constraint rồi add lại với array['portal','sheet','supabase'] (chỉ khi chưa có dòng nguon='app').
alter table public.wh_kiemke drop constraint wh_kiemke_nguon_check;
alter table public.wh_kiemke add constraint wh_kiemke_nguon_check
  check (nguon = any (array['portal','sheet','supabase','app']));
```

- [ ] **Step 3:** Áp lên DB máy. Bấm thật ở `/kho/kiem-ke`: mã `BLCD` đếm lệch 1 → ghi được, Lịch sử sửa có dòng Kiểm kê nguồn App. Huỷ dòng điều chỉnh đó ở Nhật ký để trả sổ về cũ.
- [ ] **Step 4:** (có lệnh push) Commit `fix(kho): wh_kiemke nhận nguồn app`, push nhánh, CI `db-reset` xanh đúng commit.
- [ ] **Step 5:** (CEO duyệt) Áp lên Masterdata thật bằng `apply_migration`, kiểm sổ migration trùng số hiệu file, chạy `get_advisors`, cập nhật `docs/schema-description.md`.

### Task 5: Khách và đơn Sales — SĐT, thông báo (V3, B1)

**Files:**
- Modify: `lib/sdt.ts`, `app/sales/actions.ts` (`taoKhach`, `suaKhach`), `app/sales/CustomerForm.tsx`, `CustomerActions.tsx`, `OrderForm.tsx:425`, `OrderActions.tsx:25`
- Test: `lib/sdt.test.ts`, `app/sales/OrderForm.dom.test.tsx`

**Interfaces:** Produces `chanSdt(moi: string | null | undefined, cu?: string | null): string | null` — câu lỗi, hoặc `null` khi lưu được.

- [ ] **Step 1: Test hỏng trước:**

```ts
const LOI = 'Số điện thoại phải có 10 hoặc 11 số, bắt đầu bằng 0.'
expect(chanSdt('12345')).toBe(LOI)
expect(chanSdt('0900000001')).toBeNull()
expect(chanSdt('')).toBeNull()
expect(chanSdt('12345', '12345')).toBeNull()   // số cũ sai sẵn, sửa ô khác vẫn lưu
expect(chanSdt('1234', '12345')).toBe(LOI)
```

- [ ] **Step 2:** Chạy → FAIL. **Step 3:** Viết hàm trên `chuanHoaSdt().hopLe`.
- [ ] **Step 4:** `taoKhach` gọi `chanSdt(input.phone)`. `suaKhach` chỉ kiểm khách app (`isAppCustomer(code)`; khách Sheet khoá sẵn ô SĐT), đọc số đang lưu rồi gọi `chanSdt(input.phone, cu)`. Lỗi → `{ ok: false, error }`, form đã có chỗ hiện.
- [ ] **Step 5:** `CustomerForm` hiện `canhBaoSdt(phone)` dưới ô SĐT như `TaoKhachForm`. Thêm `thongBao.xong`: `Đã tạo khách <tên hoặc mã>` · `Đã xoá khách <mã>` · `Đã tạo đơn <mã>` · `Đã lưu đơn <mã>` · `Đã xoá đơn <mã>`.
- [ ] **Step 6:** `npx vitest run lib/sdt.test.ts app/sales` → PASS. Bấm thật: tạo khách `12345` bị chặn; tạo rồi xoá một đơn thấy đủ thông báo.
- [ ] **Step 7:** Commit `fix(sales): chặn SĐT sai khi tạo/sửa khách, báo kết quả sau khi lưu`

### Task 6: Trang khách — Xoá khách, bảo trì máy lẻ (V4, V5)

**Files:**
- Create: `components/khach/XoaKhach.tsx`
- Modify: `components/khach/SuaKhach.tsx` (`chan`), `components/khach/TabMay.tsx` (`LoiBaoTriMay`, `CotLoiMay`)
- Test: `components/khach/SuaKhach.dom.test.tsx`, `components/khach/TabMay.dom.test.tsx`

**Interfaces:** Consumes `xoaKhach(id: string, lyDo?: string)` từ `app/actions.ts` → `{ ok: true, applied: boolean } | { ok: false, error }`. Produces `<XoaKhach id ten />`.

- [ ] **Step 1: Test hỏng trước:**
  - `SuaKhach`: chân form có nút "Xoá khách"; bấm → hộp "Xoá khách <tên>?"; xác nhận → `xoaKhach` nhận đúng id. `demo` thì không có nút.
  - `TabMay`: máy `GTUN-8500XDS-G` + 1 lượt bảo trì → có khối "Bảo trì"; máy đó không có lượt nào → không có khối (giữ luật CEO 04/12); WH30A không có lượt → vẫn hiện "Chưa có lượt bảo trì".
- [ ] **Step 2:** Chạy 2 file → FAIL.
- [ ] **Step 3:** `XoaKhach` theo khuôn `app/sales/CustomerActions.tsx` (nút `destructive` + `ConfirmDialog`), đặt mép trái chân form như `ChanSuaKhachSales`. Mô tả: "Hồ sơ sẽ ẩn khỏi danh sách. Máy và ticket của khách vẫn giữ." `applied` → `thongBao.xong('Đã xoá khách <tên>')` + về `/khach-hang`; chưa → `thongBao.xong('Đã gửi yêu cầu xoá, chờ duyệt')` + đóng form.
- [ ] **Step 4:** `TabMay`: đổi điều kiện hai chỗ thành `(laHeLocTong(m) || baoTri.length > 0)`.
- [ ] **Step 5:** Chạy 2 file → PASS. Tạo khách thử rồi xoá bằng nút mới; soi chân form ở 1440 / 390, sáng / tối.
- [ ] **Step 6:** Commit `feat(khach): xoá khách ở trang v2, hiện lượt bảo trì của máy lẻ`

### Task 7: Chữ và mã thô (B2, B4, V6)

**Files:**
- Modify: `lib/lichBaoTri.ts`, `components/BangBaoTri.tsx:105`, `components/BaoTriQuanLy.tsx:202,364`, chỗ dựng tuỳ chọn lọc `goi` của `/bao-tri` và `/nuoc`, `boiCanhKhach` trong `app/actions.ts`, `components/ticket/TaoTicketPanel.tsx:258,268`, `app/dang-ky-bh/page.tsx:58`
- Test: `lib/lichBaoTri.test.ts`

**Interfaces:** Produces `nhanGoi(ma: string | null): string | null` — `tang_noi_bo` → `Tặng nội bộ`, `hop_dong` → `Hợp đồng`, mã lạ → giữ nguyên, `null` → `null`.

- [ ] **Step 1:** Test 4 giá trị trên → FAIL. **Step 2:** Viết hàm → PASS.
- [ ] **Step 3:** Dùng `nhanGoi` ở cột Gói, chữ trong `BaoTriQuanLy`, nhãn tuỳ chọn lọc (giá trị lọc vẫn là mã).
- [ ] **Step 4:** Danh sách bộ máy ở form tạo gói: `value` = `maMayNgan(máy)` (`lib/may/ten-ngan.ts`), nên DN810 lưu "DN810". Test: `macDinhTheoBoMay(maMayNgan(WH30A))` khác `null`. Gói cũ không đổi.
- [ ] **Step 5:** Đổi câu:
  - `TaoTicketPanel:258`: "Gõ serial nếu có, hoặc bỏ trống"
  - `TaoTicketPanel:268`: "Khách chưa có máy trong hệ thống. Chưa có serial thì bỏ trống; khi máy được đăng ký bảo hành cho khách, chọn máy ở đầu ticket."
  - `dang-ky-bh:58`: "khách mới tạo được ngay tại đây."
- [ ] **Step 6:** `npx vitest run lib app/bao-tri components/ticket` → PASS. Tạo gói thử cho máy DN810, tìm "DN810" ở `/bao-tri` ra gói đó, xoá gói thử.
- [ ] **Step 7:** Commit `fix(cskh): nhãn gói bảo trì, tên máy ngắn, câu hướng dẫn đúng thực tế`

### Task 8: Ngày hôm nay theo giờ Việt Nam (B3)

**Files:**
- Modify: 24 chỗ `new Date().toISOString().slice(0, 10)` trong `app/ components/ lib/` (tìm bằng lệnh ở Step 1), `homNayISO` trong `app/sales/gia/actions.ts:14`
- Create: `lib/ngay-hom-nay.test.ts`

**Interfaces:** Consumes `ngayVNHomNay(now?: Date): string` từ `lib/loi/ngayTicket.ts`.

- [ ] **Step 1: Test lưới hỏng trước:** quét mọi `.ts` / `.tsx` trong `app components lib` (trừ test), khẳng định không file nào khớp `/new Date\(\)\.toISOString\(\)\.slice\(0, ?10\)/`; kèm `ngayVNHomNay(new Date('2026-12-23T18:00:00Z')) === '2026-12-24'`. Chạy → FAIL, in ra danh sách file.
- [ ] **Step 2:** Thay hết bằng `ngayVNHomNay()`; `homNayISO` cũng gọi hàm này (trên Cloudflare giờ máy chủ là UTC).
- [ ] **Step 3:** Test lưới + `npx tsc --noEmit` → PASS.
- [ ] **Step 4:** Commit `fix: ngày mặc định theo giờ Việt Nam`

### Task 9: Khu Việc nói rõ phần chưa thấy được (N4, phần tạm)

**Files:**
- Modify: `app/work/actions.ts` (`timErp`), `app/work/tu-sinh/page.tsx`
- Test: `app/work/tim-erp.test.ts` (tạo)

- [ ] **Step 1: Test hỏng trước:** `md` + loại `ticket` hoặc `khach` + RPC trả `[]` → `{ ok: false, loi: 'Không thấy. Ticket và khách tạo ở bản mới chưa gắn được vào việc.' }`; `md` + `don` + `[]` → `{ ok: true, duLieu: [] }`; `st` + `[]` → `{ ok: true, duLieu: [] }`; `md` + có kết quả → trả kết quả.
- [ ] **Step 2:** FAIL → sửa `timErp` → PASS.
- [ ] **Step 3:** `/work/tu-sinh` ở `md`: thêm `Alert` DS đầu trang: "Việc tự sinh chỉ quét ticket và khách ở app cũ. Ticket tạo ở bản mới chưa tự thành việc."
- [ ] **Step 4:** Commit `fix(work): báo rõ ticket/khách bản mới chưa gắn được vào việc`

### Task 10: Nghiệm thu

- [ ] **Step 1:** Song song: `npx tsc --noEmit`, `npx vitest run --shard=1/2 --maxWorkers=25%`, `--shard=2/2 --maxWorkers=25%` → tất cả xanh.
- [ ] **Step 2:** Bấm lại đúng 14 lỗi trong spec trên máy, lập bảng "lỗi · trước · sau". Bấm nốt phần lần trước chưa thử: duyệt yêu cầu, tick vai trò nhân viên, nhập kho serial, Duyệt / Huỷ dòng ở Kho.
- [ ] **Step 3:** Dọn dữ liệu thử. Cập nhật spec (cột "đã sửa") và memory `kiem-luong-v2-24-12`.
- [ ] **Step 4:** Báo CEO; push + đẩy Cloudflare khi có lệnh.
