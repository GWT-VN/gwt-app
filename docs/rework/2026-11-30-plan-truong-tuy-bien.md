# Trạng thái, cột tự thêm, view kiểu Notion — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ticket có trạng thái chi tiết theo nghiệp vụ (đổi tên / thêm được), cột tự thêm có chọn loại, view bảng / kanban riêng hoặc chung — cấu hình bởi người có quyền khu, không cần lập trình.

**Architecture:** Cấu hình sống ở schema mới `customization` trên Masterdata (option, định nghĩa cột, nhật ký); giá trị của ticket nằm ở bảng 1–1 `customization.ticket_extras` (không thêm cột bảng đang có). Mọi ghi đi qua RPC `security definer` chỉ cấp `service_role`; app gọi từ server action qua `mdClient()`. `tickets.state` giữ nguyên cho bot/báo cáo; trạng thái hiệu lực tính lúc đọc nên bot cũ ghi thẳng `state` vẫn không lệch.

**Tech Stack:** Postgres 17 / Supabase (MD `qynpy…`; ST `bwzmq…` chỉ cho `bang_view`), Next.js 16 + React 19 (`apps/web`), vitest/jsdom, Python 3 (`smoke_local.py`, script gợi ý), CI `db-reset` của MD.

**Spec:** `docs/rework/2026-11-30-thiet-ke-truong-tuy-bien.md` (18 quyết định, grilling 30/11). Nền: `docs/rework/2026-11-30-nghien-cuu-notion-tuy-bien.md`.

Repo:
- **MD** = `GWT-Masterdata`, worktree mới cắt từ nhánh đợt 1 (`82c634c`, cần `customer_care.issue_reports`); đợt 1 đã merge thì cắt từ `main`.
- **APP** = `gwt-app` worktree `rework-v2.0.0`, file ở `apps/web/`.

**Điều kiện trước:** đợt 1 có trên MD đang dùng (local đủ cho dev); với `CSKH_NGUON=md`, danh sách + chi tiết ticket đọc `public.tickets` MD qua `cskhDb()`. Task 1 bước 1 kiểm điều này; chưa có thì dừng, báo — không vá tạm trên ST (quyết định 16).

## Global Constraints

- MD chỉ BỔ SUNG: schema `customization` mới; **không** ALTER / DROP / RENAME / thêm trigger lên object đang có (`public.tickets`, `customer_care.*`). Cần gì thêm cho ticket → `customization.ticket_extras`.
- Migration MD: tên = giờ UTC, dòng đầu `-- Rollback: …`; bảng tự đủ 5 lớp: create · RLS bật, 0 policy · `grant` tường minh cho `service_role` · không `anon`, không `authenticated` · view `security_invoker = true`. Schema mới: `grant usage` + `alter default privileges` + thêm `customization` vào `[api] schemas` của `supabase/config.toml`.
- Mỗi task MD: `scripts/smoke_local.py` thêm phép thử của task; CI `db-reset` xanh trên đúng commit. **Không áp live, không push, không merge** — chỉ khi CEO ra lệnh trong phiên.
- Tên bảng / cột / RPC tiếng Anh snake_case; chữ hiển thị tiếng Việt. Nhóm trạng thái đúng 3 giá trị `Open` · `Done` · `Cancel`.
- 10 loại cột: `text` · `number` · `select` · `multi_select` · `date` · `person` · `checkbox` · `url` · `phone` · `email`.
- 10 màu option (Notion): `default` · `gray` · `brown` · `orange` · `yellow` · `green` · `blue` · `purple` · `pink` · `red`; ánh xạ sang token DS ở một chỗ (`lib/tuy-bien/mau.ts`).
- Quyền cấu hình: `cs.bang.cau_hinh`, mức mặc định `TCS`; admin luôn có. Điền giá trị / đổi trạng thái: `cs.ticket.tao_sua`.
- UI dựng từ DS (`TieuDeCot`, `ThemCot`, `OSuaTrangThai`, `InlineEdit`, `KanbanBoard`, `Dialog`, `Badge`, `OChonGoiY` khi > 10 mục). Icon Phosphor regular 16px. Số đếm căn trái, chỉ tiền căn phải.
- `CSKH_NGUON` ≠ `md` → màn ticket chạy y như hôm nay (TT cứng 3 giá trị), không gọi MD.
- APP: không `git add -A` / `git stash` / `pkill`; dev cổng 3401; không PII trong commit / seed / test.

## Rulings (em tự quyết khi viết plan — đổi được trước khi làm)

1. Schema MD tên `customization` (cấu hình dùng chung nhiều khu, không thuộc riêng `customer_care`).
2. **Không trigger lên `public.tickets`.** Trạng thái hiệu lực = `trang_thai_id` nếu nhóm của nó = `tickets.state`, không thì option mặc định của nhóm `tickets.state` — tính trong view `customization.v_ticket_status`. Bot cũ ghi thẳng `state` vẫn ra đúng nhóm.
3. View lưu ở `public.bang_view` ST như hôm nay + MỘT cột mới `cau_hinh jsonb` (migration ST ở `db/cs/migrations`); chuyển về MD cùng lúc chuyển `bang_view`, không làm ở plan này.
4. Quyền chỉ khai `cs.bang.cau_hinh` bây giờ; `sales.` / `kho.` thêm khi khu đó có bảng dùng tuỳ biến (YAGNI).
5. Agent (quyết định 15) không có task: agent chưa có; khi xây sẽ gọi đúng các action ở đây.

## Review Focus

1. Option đang được ticket dùng bị ẩn → ticket vẫn hiện tên + "(đã ẩn)", ô chọn không cho chọn mới. → test Task 3.
2. Kéo thẻ sang cột Done khi còn lần lỗi chưa có xử lý → hộp hỏi; bấm Huỷ thì thẻ về cột cũ, `state` không đổi. → test Task 2 + Task 4.
3. Hai người ghi hai cột khác nhau của cùng ticket cùng lúc → cả hai giá trị còn. → test Task 5 (SQL song song).
4. Bot ghi thẳng `tickets.state = 'Done'` khi `trang_thai_id` đang là "Chờ khách" → màn hiện "Đã sửa xong", báo cáo đúng. → test Task 1.
5. `CSKH_NGUON` trống / sai → không lỗi, không gọi MD, màn như cũ. → test Task 1.

---

### Task 1: Trạng thái chi tiết đọc + đổi được (MD → APP)

Demo: bảng ticket hiện "Chờ kỹ thuật"; đổi sang "Chờ khách" ngay ở ô Trạng thái, F5 vẫn còn.

**Files:**
- MD Create: `supabase/migrations/<UTC>_customization_ticket_status.sql`
- MD Modify: `supabase/config.toml` (`[api] schemas` thêm `customization`), `scripts/smoke_local.py`, `scripts/gen_seed.py` (nếu seed ticket cần `ticket_extras`)
- APP Create: `apps/web/app/ticket/trang-thai-actions.ts`, `apps/web/lib/tuy-bien/trang-thai.ts`, `apps/web/lib/tuy-bien/mau.ts`
- APP Modify: `apps/web/app/ticket/_danh-sach/ds-f.tsx` (TT cứng → option khi md), `apps/web/app/ticket/_danh-sach/sua-ticket.ts`, `apps/web/app/ticket/page.tsx` (nạp option)
- Test: `apps/web/lib/tuy-bien/trang-thai.test.ts`, `apps/web/app/ticket/trang-thai-actions.test.ts`

**Interfaces:**
- Produces (MD):
  - `customization.field_options(id uuid pk, field_id uuid null, table_name text, field_key text, status_group text null check in ('Open','Done','Cancel'), label text check (length 1..60), color text check in 10 màu, sort_order int, is_default bool, stale_days int null, hidden_at timestamptz null, created_by text, created_at, updated_at)`; unique partial: một `is_default` mỗi (`table_name`,`field_key`,`status_group`) khi `hidden_at is null`.
  - `customization.ticket_extras(ticket_code text pk → public.tickets on update cascade, status_option_id uuid → field_options, status_since timestamptz, field_values jsonb not null default '{}', updated_at)`
  - `customization.field_audit(id bigserial, table_name, row_key text, field_key text, old_value jsonb, new_value jsonb, changed_by text, changed_at timestamptz default now())`
  - view `customization.v_ticket_status(ticket_code, state, option_id, label, color, status_group, status_since, stale_days)` theo Ruling 2.
  - RPC `customization.set_ticket_status(p_ticket text, p_option uuid, p_by text) returns jsonb` — đổi `ticket_extras`, `status_since = now()` khi option đổi, `public.tickets.state` = nhóm option khi khác (dòng thuộc GWT-App, luật MD mục 2), ghi `field_audit` (`field_key='trang_thai'`). Option ẩn / sai bảng → lỗi `P0001 'Trạng thái không dùng được'`. Vào nhóm `Done` thì Task 2 thêm kiểm.
  - Seed (trong migration, `table_name='tickets'`, `field_key='trang_thai'`):

    | status_group | label | color | is_default | stale_days |
    |---|---|---|---|---|
    | Open | Mới tiếp nhận | gray | ✓ | 14 |
    | Open | CSKH đang xử lý | blue | | 14 |
    | Open | Chờ kỹ thuật | orange | | 14 |
    | Open | Máy tại trung tâm BH | purple | | 14 |
    | Open | Chờ linh kiện / hãng | yellow | | 14 |
    | Open | Chờ khách | pink | | 14 |
    | Open | Theo dõi sau sửa | brown | | 7 |
    | Done | Đã sửa xong | green | ✓ | |
    | Done | Đã đổi máy | green | | |
    | Done | Đã hướng dẫn (không phải lỗi) | default | | |
    | Cancel | Đã huỷ | gray | ✓ | |
    | Cancel | Trùng ticket | gray | | |
    | Cancel | Khách không phản hồi | gray | | |

- Produces (APP):
  - `type OptionTT = { id: string; nhan: string; mau: MauOption; nhom: 'Open' | 'Done' | 'Cancel'; macDinh: boolean; nguongNgay: number | null; an: boolean }`
  - `dsTrangThai(): Promise<OptionTT[]>` (server action, `cs.ticket.xem`); `doiTrangThai(ma: string, optionId: string): Promise<KQ>` (`cs.ticket.tao_sua`)
  - `trangThaiHieuLuc(state: Ticket['state'], optionId: string | null, ds: OptionTT[]): OptionTT` — bản JS của Ruling 2 (dùng khi dữ liệu Demo / chưa nạp view)
  - `mauBadge(m: MauOption): BadgeColor` ở `lib/tuy-bien/mau.ts`

- [ ] **Step 1: Kiểm điều kiện trước.** Chạy dev với `CSKH_NGUON=md` trỏ MD local, mở `/ticket`: danh sách đọc từ MD. Không đúng → dừng, báo controller.
- [ ] **Step 2: Smoke MD (viết trước, phải FAIL):** trong `smoke_local.py` khối `customization`:
  - đếm option seed = 13, mỗi nhóm đúng 1 mặc định;
  - `set_ticket_status(ticket Open, 'Chờ khách')` → `v_ticket_status.label = 'Chờ khách'`, `tickets.state = 'Open'`, 1 dòng `field_audit`;
  - sau đó `update public.tickets set state='Done'` trực tiếp (giả bot) → `v_ticket_status.label = 'Đã sửa xong'`, `status_group='Done'` (Review Focus 4);
  - option ẩn → `P0001`; `anon` và `authenticated` gọi RPC / đọc bảng → `42501`.
- [ ] **Step 3: Viết migration** (5 lớp + seed + view + RPC). `npx supabase db reset` + smoke local ALL OK.
- [ ] **Step 4: Commit MD** `feat(db): customization — trạng thái ticket kiểu Notion (option + ticket_extras + set_ticket_status)`; push nhánh chỉ khi CEO bảo; nếu được push → `gh run watch` CI `db-reset` xanh.
- [ ] **Step 5: Test APP (FAIL trước):**

```ts
test('trangThaiHieuLuc: option lệch nhóm state → mặc định của nhóm state', () => {
  const ds = [o('a', 'Chờ khách', 'Open'), o('d', 'Đã sửa xong', 'Done', true), o('m', 'Mới tiếp nhận', 'Open', true)]
  expect(trangThaiHieuLuc('Done', 'a', ds).nhan).toBe('Đã sửa xong')
  expect(trangThaiHieuLuc('Open', 'a', ds).nhan).toBe('Chờ khách')
  expect(trangThaiHieuLuc('Open', null, ds).nhan).toBe('Mới tiếp nhận')
})
test('CSKH_NGUON trống → dsTrangThai trả 3 trạng thái cũ, không gọi mdClient', async () => {
  vi.stubEnv('CSKH_NGUON', '')
  expect((await dsTrangThai()).map((x) => x.nhan)).toEqual(['Đang mở', 'Đã xong', 'Đã huỷ'])
  expect(mdClient).not.toHaveBeenCalled()
})
```

- [ ] **Step 6: Viết** `lib/tuy-bien/trang-thai.ts`, `mau.ts`, `trang-thai-actions.ts`; `ds-f.tsx`: md → cột Trạng thái hiện `Badge` theo `mauBadge`, `OSuaTrangThai` liệt kê option chưa ẩn chia 3 nhóm, lưu bằng `doiTrangThai`; st → giữ TT cũ. `doiTrangThai` khi nhóm đổi (Open ↔ Done/Cancel) chạy ĐÚNG các việc phụ mà `updateTicket(ma, { state })` đang chạy hôm nay (nhật ký `ghiAudit`, báo bot, làm mới trang) — đọc `updateTicket` trong `app/actions.ts` và gọi lại phần đó, không viết lại; đổi trong cùng nhóm chỉ ghi `field_audit` (quyết định 7).
- [ ] **Step 7: Kiểm:** `npx vitest run lib/tuy-bien app/ticket` + `npx tsc --noEmit` sạch; mở `localhost:3401/ticket` (md) đổi trạng thái, F5 còn; chụp sáng + tối 1440.
- [ ] **Step 8: Commit APP** `feat(ticket): trạng thái chi tiết kiểu Notion khi CSKH_NGUON=md`.

### Task 2: Đóng ticket bắt buộc xử lý + gợi ý đóng (MD → APP)

Demo: chọn "Đã sửa xong" khi lần 2 chưa ghi xử lý → hộp hỏi xử lý lần 2; ghi xong thì đóng. Ticket có mọi lần "đã xử lý" → dải gợi ý "Mọi lần lỗi đã xử lý — đóng ticket?".

**Files:**
- MD Create: `supabase/migrations/<UTC>_customization_close_rule.sql` (`create or replace` RPC của Task 1 — file mới, không sửa file cũ)
- APP Create: `apps/web/components/ticket/HopDongTicket.tsx`
- APP Modify: `apps/web/app/ticket/trang-thai-actions.ts`, `apps/web/app/ticket/[code]` trang chi tiết (dải gợi ý), `ds-f.tsx` (mở hộp khi chọn option nhóm Done)
- Test: `apps/web/components/ticket/HopDongTicket.dom.test.tsx`, smoke MD

**Interfaces:**
- Consumes: `set_ticket_status`, `doiTrangThai`, `OptionTT` (Task 1); `customer_care.issue_reports(handling, status)`; `suaLanLoiMd` (`app/ticket/lan-loi-md-actions.ts`).
- Produces:
  - `set_ticket_status(..., p_close_reports boolean default false)` — vào nhóm `Done`: còn `issue_reports` của ticket có `handling` trống (bỏ `status='khong_loi'`) → `P0001 'Còn lần lỗi chưa ghi xử lý: <report_no,…>'`; `p_close_reports=true` → các lần `cho_xu_ly`/`dang_xu_ly` thành `da_xu_ly` trong cùng giao dịch. Vào nhóm `Cancel`: không kiểm.
  - `doiTrangThai(ma: string, optionId: string, tuyChon?: { dongLan?: boolean }): Promise<KQ>` — thêm tham số `dongLan` → `p_close_reports`.
  - `lanThieuXuLy(ma: string): Promise<{ id: string; lan: number; khachBao: string | null }[]>`
  - `goiYDong(lan: { status: TrangThaiLanMd }[], state: Ticket['state']): boolean` — `true` khi `state='Open'`, có ≥1 lần và mọi lần `da_xu_ly` / `khong_loi`.
  - `<HopDongTicket ma option lanThieu onXong onHuy />` — một ô "Cách xử lý" bắt buộc cho mỗi lần thiếu + ô tick "Đóng luôn các lần lỗi còn mở" (mặc định tick).

- [ ] **Step 1: Smoke MD (FAIL trước):** vào Done khi còn lần thiếu `handling` → `P0001` và `state` không đổi; ghi `handling` rồi gọi lại với `p_close_reports=true` → `state='Done'`, mọi lần `da_xu_ly`; vào `Cancel` khi còn lần thiếu → được.
- [ ] **Step 2: Migration + reset + smoke ALL OK; commit MD** `feat(db): customization — đóng ticket phải có xử lý mọi lần lỗi`.
- [ ] **Step 3: Test DOM (FAIL trước):** `HopDongTicket` với 2 lần thiếu → nút "Đóng ticket" disabled tới khi cả 2 ô có chữ; bấm Huỷ → `onHuy` gọi, không gọi action (Review Focus 2); `goiYDong([{status:'da_xu_ly'},{status:'khong_loi'}],'Open') === true`, `goiYDong([], 'Open') === false`.
- [ ] **Step 4: Viết** hộp + action + dải gợi ý (DS `Alert` + `Button`); chọn option nhóm Done ở ô / Xem nhanh → có lần thiếu thì mở hộp, không thì đóng thẳng.
- [ ] **Step 5: Kiểm** vitest + tsc; thao tác thật trên 3401 cả hai đường (thiếu / đủ xử lý); ảnh sáng + tối.
- [ ] **Step 6: Commit APP** `feat(ticket): đóng ticket bắt buộc ghi xử lý, gợi ý đóng khi mọi lần đã xử lý`.

### Task 3: Người có quyền sửa danh mục trạng thái (MD → APP)

Demo: tài khoản TCS mở menu cột Trạng thái → "Sửa trạng thái": đổi tên "Chờ khách" → "Chờ khách phản hồi", mọi ticket theo ngay; ẩn "Trùng ticket"; tài khoản `sales` không thấy mục này.

**Files:**
- MD Create: `supabase/migrations/<UTC>_customization_option_admin.sql`
- APP Modify: `apps/web/lib/nen-tang/quyen.ts` (+ `quyen.test.ts`), `apps/web/app/ticket/trang-thai-actions.ts`
- APP Create: `apps/web/components/tuy-bien/SuaTrangThai.tsx`
- Test: `apps/web/components/tuy-bien/SuaTrangThai.dom.test.tsx`, smoke MD

**Interfaces:**
- Consumes: `field_options`, `OptionTT`, `dsTrangThai` (Task 1).
- Produces:
  - RPC `customization.upsert_option(p_id uuid null, p_table text, p_field text, p_group text, p_label text, p_color text, p_sort int, p_default bool, p_stale_days int, p_by text) returns uuid` — đặt mặc định thì bỏ mặc định cũ cùng nhóm; nhóm không đổi được sang giá trị ngoài 3 nhóm; ghi `field_audit` (`field_key='option:<id>'`).
  - RPC `customization.hide_option(p_id uuid, p_by text)` — ẩn mặc định duy nhất của nhóm → `P0001 'Chọn trạng thái mặc định khác trước'`. Không có hàm xoá cứng.
  - Quyền `'cs.bang.cau_hinh': { nhom: 'cau_hinh', nhan: 'Cấu hình bảng CSKH: trạng thái, cột, view chung', mucMacDinh: 'TCS' }`.
  - Action `luuOption(input)`, `anOption(id)` — kiểm `cs.bang.cau_hinh`.
  - `<SuaTrangThai ds onDoi />` — popover 3 nhóm; mỗi dòng: tên sửa tại chỗ (≤ 60 ký tự), 10 ô màu, "Đặt mặc định", "Chuyển nhóm", "Ngưỡng ngày" (chỉ nhóm Open), "Ẩn"; nút "+ Thêm" mỗi nhóm.
  - Ô chọn trạng thái: option `an` không có trong danh sách chọn; ticket đang dùng option ẩn hiện `"<nhãn> (đã ẩn)"` (Review Focus 1).

- [ ] **Step 1: Smoke MD (FAIL trước):** đổi nhãn → `v_ticket_status.label` mới cho ticket đang dùng; đặt mặc định mới → nhóm vẫn đúng 1 mặc định; ẩn mặc định duy nhất → `P0001`; ẩn option đang dùng → `v_ticket_status` vẫn trả nhãn đó, cột `hidden_at` không null.
- [ ] **Step 2: Migration + reset + smoke; commit MD** `feat(db): customization — sửa danh mục trạng thái (upsert_option, hide_option)`.
- [ ] **Step 3: Test APP (FAIL trước):** `quyen.test.ts`: `MAC_DINH.TCS` chứa `cs.bang.cau_hinh`, `MAC_DINH.CS` không; DOM: `SuaTrangThai` đổi tên + Enter gọi `luuOption` với `label` mới; ô chọn không có option ẩn; ticket dùng option ẩn hiện "(đã ẩn)".
- [ ] **Step 4: Viết** quyền, action, popover; mục "Sửa trạng thái" trong menu `TieuDeCot` cột Trạng thái chỉ khi có quyền.
- [ ] **Step 5: Kiểm** vitest + tsc; 3401 với `dev.admin` (có quyền) và `dev.sales` (không thấy mục); ảnh sáng + tối, đo popover không bị hàng dưới đè (`elementFromPoint`).
- [ ] **Step 6: Commit APP** `feat(ticket): sửa danh mục trạng thái cho người có quyền cấu hình bảng`.

### Task 4: View lưu bố cục + kanban "Điều phối" + nhãn "Nằm N ngày" (ST bang_view → APP)

Demo: màn Ticket mở ở view "Tất cả" (bảng); chọn view "Điều phối" → kanban 7 cột nhóm Open; kéo thẻ đổi trạng thái; thẻ nằm quá ngưỡng có nhãn đỏ "Nằm 15 ngày".

**Files:**
- APP Create: `db/cs/migrations/<số kế>_bang_view_cau_hinh.sql` (ST: `alter table public.bang_view add column cau_hinh jsonb not null default '{}'` + seed 2 view chung `bang='ticket_tab'`)
- APP Modify: `apps/web/app/actions.ts` (`BangView`, `listBangView`, `luuBangView` đọc / ghi `cau_hinh`), `apps/web/lib/tab-view.ts` (nếu cần khoá), `ds-f.tsx` (bố cục theo view, cột kanban từ option)
- APP Create: `apps/web/lib/tuy-bien/nam-ngay.ts`
- Test: `apps/web/lib/tuy-bien/nam-ngay.test.ts`, `apps/web/app/ticket/_danh-sach/kanban-trang-thai.dom.test.tsx`

**Interfaces:**
- Consumes: `OptionTT`, `doiTrangThai`, `HopDongTicket` (Task 1–2); `KanbanBoard` DS.
- Produces:
  - `type CauHinhView = { boCuc?: 'bang' | 'kanban'; nhomTheo?: string; anNhom?: string[]; thuTuNhom?: string[]; macDinh?: boolean }` — thêm vào `BangView`.
  - Seed ST: `{ ten: 'Tất cả', chu: 'chung', cau_hinh: { boCuc: 'bang', macDinh: true } }`, `{ ten: 'Điều phối', chu: 'chung', cau_hinh: { boCuc: 'kanban', nhomTheo: 'trang_thai', anNhom: [<mọi option Done/Cancel>] } }` — `anNhom` theo nhóm: lưu `['nhom:Done','nhom:Cancel']`.
  - `soNgayNam(statusSince: string, homNay: string): number`; `quaNguong(o: OptionTT, soNgay: number): boolean` (`nguongNgay` null → false).

- [ ] **Step 1: Test (FAIL trước):** `soNgayNam('2026-11-15T03:00:00Z','2026-11-30') === 15`; `quaNguong({nguongNgay:14},15) === true`, `quaNguong({nguongNgay:null},99) === false`; DOM: view kanban có đúng 7 cột theo `sort_order`, thẻ 15 ngày ở "Chờ khách" có `[data-slot="nam-ngay"]` chữ "Nằm 15 ngày"; kéo thẻ sang cột khác gọi `doiTrangThai(ma, idCotMoi)`; mở trang không có view riêng → view "Tất cả" (bảng).
- [ ] **Step 2: Migration ST** — làm theo `CLAUDE.md` gwt-app (local trước; đối chiếu prod trước merge). Ghi 1 dòng Changelog `SYSTEM.md` nếu `bang_view` được coi là dùng chung.
- [ ] **Step 3: Viết** `nam-ngay.ts`, đọc / ghi `cau_hinh`, kanban cột = option chưa ẩn của nhóm không bị `anNhom`, thẻ hiện nhãn đỏ (`Badge color="danger"`). Kéo sang cột không có (Done đã ẩn) không xảy ra; Done hiện thì kéo vào → `HopDongTicket` (Review Focus 2: Huỷ → thẻ về chỗ).
- [ ] **Step 4: Kiểm** vitest + tsc; 3401 kéo thật bằng chuột; ảnh kanban sáng + tối 1440 / 900; đo tâm dọc nhãn "Nằm N ngày" so với dòng (≤ 0,5px).
- [ ] **Step 5: Commit APP** `feat(ticket): view lưu bố cục, kanban Điều phối theo trạng thái, nhãn Nằm N ngày`.

### Task 5: Cột tự thêm — loại đơn (MD → APP)

Demo: TCS bấm "+" → "Cột mới…", tên "Mã đơn hãng", loại Text → cột hiện ở view đang mở + "Tất cả"; gõ giá trị trong ô, Xem nhanh, Excel đều có; lọc "chứa".

Loại ở task này: `text` · `number` · `date` · `person` · `checkbox` · `url` · `phone` · `email`.

**Files:**
- MD Create: `supabase/migrations/<UTC>_customization_fields.sql`
- APP Create: `apps/web/app/ticket/truong-actions.ts`, `apps/web/lib/tuy-bien/kieu-truong.ts`, `apps/web/components/tuy-bien/TaoCot.tsx`, `apps/web/components/tuy-bien/OGiaTri.tsx`
- APP Modify: `ds-f.tsx`, `xem-nhanh-f.tsx`, trang chi tiết ticket (`app/ticket/[code]`: khối cột tự thêm + khối "Lịch sử thay đổi"), đường xuất Excel của ticket, `loc-db.ts` (lọc cột `f:`)
- Test: `apps/web/lib/tuy-bien/kieu-truong.test.ts`, `apps/web/components/tuy-bien/TaoCot.dom.test.tsx`, smoke MD (gồm phép thử song song)

**Interfaces:**
- Consumes: `ticket_extras.field_values`, `field_audit` (Task 1); quyền `cs.bang.cau_hinh` (Task 3); `CauHinhView` (Task 4).
- Produces:
  - `customization.field_defs(id uuid pk, table_name text, label text check length 1..60, kind text check in 10 loại, config jsonb not null default '{}', sort_order int, hidden_at timestamptz null, created_by, created_at, updated_by, updated_at)`; unique (`table_name`, lower(`label`)) khi chưa ẩn.
  - `customization.check_value(p_field uuid, p_value jsonb) returns jsonb` — trả giá trị đã chuẩn hoá hoặc `P0001 '<Tên cột>: <lý do>'`. Luật: `number` = số JSON (`config.dang` in `so`/`tien`/`phan_tram`); `date` = chuỗi `YYYY-MM-DD` hợp lệ; `person` = id có trong `public.staff`; `checkbox` = boolean; `url` = `^https?://\S+$`; `email` = `^[^@\s]+@[^@\s]+\.[^@\s]+$`; `phone` = chỉ số sau khi bỏ khoảng trắng / dấu chấm / gạch, 9–11 chữ số; `text` ≤ 2000 ký tự; `null` = xoá giá trị.
  - Trigger `before insert or update on customization.ticket_extras` — chạy `check_value` cho từng khoá trong `field_values` (chặn đường ghi khác; bảng mới nên được phép).
  - RPC `customization.set_field_value(p_ticket text, p_field uuid, p_value jsonb, p_by text)` — `insert … on conflict do update set field_values = jsonb_set(…)` từng khoá (hoặc `field_values - key` khi null); ghi `field_audit`.
  - RPC `customization.upsert_field(p_id uuid null, p_table text, p_label text, p_kind text, p_config jsonb, p_by text) returns uuid` — tạo / đổi tên; đổi `kind` KHÔNG qua hàm này (Task 7).
  - RPC `customization.hide_field(p_id uuid, p_by text)`.
  - GIN index trên `ticket_extras.field_values`.
  - APP: `type KieuTruong = 'text'|'number'|'select'|'multi_select'|'date'|'person'|'checkbox'|'url'|'phone'|'email'`; `type TruongTuy = { id: string; ten: string; kieu: KieuTruong; cauHinh: Record<string, unknown> }`; `dsTruong(bang: 'tickets'): Promise<TruongTuy[]>`; `ghiTruong(ma, fieldId, giaTri): Promise<KQ>`; `taoTruong({ ten, kieu, cauHinh })`; `anTruong(id)`; cột bảng id `f:<uuid>`; `kiemGiaTri(kieu, v)` JS (cùng luật, báo lỗi sớm trên ô); `lichSuTruong(ma): Promise<{ cot: string; cu: unknown; moi: unknown; ai: string; luc: string }[]>` đọc `field_audit` (mới trước, 50 dòng) → khối "Lịch sử thay đổi" ở trang chi tiết bằng DS `ListView`.
  - Tạo cột mới → thêm `f:<id>` vào `cot[]` của view đang mở (nếu là view của người tạo, hoặc người tạo có quyền với view chung) và view chung mặc định "Tất cả"; view khác không đổi (quyết định 13).

- [ ] **Step 1: Smoke MD (FAIL trước):** mỗi loại một giá trị hợp lệ ghi được, một giá trị sai → `P0001` có tên cột; `update ticket_extras set field_values = '{"<id>": "abc"}'` trực tiếp cho cột number → trigger chặn; **song song** (2 kết nối `psql` cùng lúc) ghi 2 cột khác nhau của cùng ticket → cả 2 khoá còn (Review Focus 3); mỗi lần ghi có 1 dòng `field_audit` cũ → mới.
- [ ] **Step 2: Migration + reset + smoke; commit MD** `feat(db): customization — cột tự thêm (field_defs, set_field_value, kiểm kiểu)`.
- [ ] **Step 3: Test APP (FAIL trước):** `kiemGiaTri('phone','0912.345.678')` ok, `kiemGiaTri('url','abc')` lỗi; DOM `TaoCot`: 10 loại có icon, chọn "Text" + tên → gọi `taoTruong`; người không quyền không thấy "Cột mới…"; ô `OGiaTri` kiểu `date` dùng ô ngày DS, `person` dùng ô chọn có gõ tìm.
- [ ] **Step 4: Viết** action, `TaoCot` (mục trong `ThemCot`), `OGiaTri` (dựa `InlineEdit`), cột `f:` trong bảng, Xem nhanh, Excel (tên cột = `label`), lọc: text "chứa", number / date khoảng, person / checkbox bằng.
- [ ] **Step 5: Kiểm** vitest + tsc; 3401 tạo cột từng loại, ghi, F5, xuất Excel mở xem cột; ảnh sáng + tối; mép chữ đầu cột ↔ ô ≤ 0,5px.
- [ ] **Step 6: Commit APP** `feat(ticket): thêm cột tự chọn loại (8 loại đơn)`.

### Task 6: Cột Select / Multi-select (MD → APP)

Demo: tạo cột "Kênh báo" kiểu Select, thêm option ngay trong ô; đổi tên option ở menu cột → mọi ô theo.

**Files:**
- MD Create: `supabase/migrations/<UTC>_customization_select.sql` (`create or replace check_value` thêm 2 loại)
- APP Modify: `truong-actions.ts`, `OGiaTri.tsx`, `SuaTrangThai.tsx` → tách phần danh sách option dùng chung thành `components/tuy-bien/DsOption.tsx`
- Test: smoke MD, `apps/web/components/tuy-bien/DsOption.dom.test.tsx`

**Interfaces:**
- Consumes: `field_options` (option của cột: `field_id` = id cột, `field_key` = `'f:' || field_id`, `status_group` null; `upsert_option` nhận `p_field = 'f:<id>'` và tự điền `field_id`), `upsert_option`, `hide_option` (Task 3), `set_field_value` (Task 5).
- Produces: `check_value` cho `select` = một uuid option chưa ẩn của đúng cột; `multi_select` = mảng uuid như vậy, không trùng; hiển thị option ẩn đang dùng = "(đã ẩn)".

- [ ] **Step 1: Smoke MD (FAIL trước):** option của cột khác → `P0001`; option ẩn → không ghi mới được nhưng giá trị cũ vẫn đọc ra; multi-select trùng id → `P0001`.
- [ ] **Step 2: Migration + smoke; commit MD.**
- [ ] **Step 3: Test DOM (FAIL trước):** `DsOption` dùng chung cho trạng thái (có nhóm) và select (không nhóm); gõ tên chưa có trong ô → "＋ Tạo «tên»" (chỉ người có quyền); > 10 option → ô gõ tìm.
- [ ] **Step 4: Viết; kiểm vitest + tsc + 3401 + ảnh; commit APP** `feat(ticket): cột Select / Multi-select`.

### Task 7: Đổi tên / đổi loại / ẩn cột có xem trước (MD → APP)

Demo: đổi cột "Số lần gọi" Text → Number: hộp báo "40 ô · 37 chuyển được · 3 không" kèm danh sách; xác nhận → đổi; 3 ô không chuyển được giữ trong nhật ký.

**Files:**
- MD Create: `supabase/migrations/<UTC>_customization_change_kind.sql`
- APP Create: `apps/web/components/tuy-bien/DoiLoaiCot.tsx`
- APP Modify: `truong-actions.ts`, menu `TieuDeCot` cột `f:` (Đổi tên · Đổi loại · Ẩn cột · Sửa option)
- Test: smoke MD, `apps/web/components/tuy-bien/DoiLoaiCot.dom.test.tsx`

**Interfaces:**
- Produces:
  - `customization.preview_kind_change(p_field uuid, p_kind text) returns table(row_key text, old_value jsonb, new_value jsonb, ok boolean)` — không ghi gì.
  - `customization.apply_kind_change(p_field uuid, p_kind text, p_by text) returns jsonb {doi, bo}` — ô `ok` ghi giá trị mới, ô không chuyển được bị xoá khỏi `field_values`; MỌI ô cũ ghi `field_audit` (`field_key='kind_change:<id>'`) để lùi; đổi `field_defs.kind`.
  - Bảng chuyển: `text→select|multi_select` tạo option từ chữ (bỏ trùng, cắt khoảng trắng); `select→multi_select` bọc mảng; `multi_select→select` lấy phần tử đầu (còn lại = không chuyển được); `number→text`, `date→text`, `checkbox→text` thành chữ; `text→number` ô parse được (dấu phẩy thập phân VN chấp nhận); cặp khác = đi qua text.
  - APP: `xemDoiLoai(fieldId, kieu)`, `doiLoai(fieldId, kieu)`, `doiTenTruong(fieldId, ten)`.

- [ ] **Step 1: Smoke MD (FAIL trước):** text {"12","1,5","abc"} → number: preview 2 ok 1 không; apply → `field_values` còn 12 và 1.5, ô "abc" mất khỏi `field_values` nhưng có trong `field_audit`; preview không đổi dữ liệu (đếm trước = sau).
- [ ] **Step 2: Migration + smoke; commit MD.**
- [ ] **Step 3: Test DOM (FAIL trước):** `DoiLoaiCot` hiện "40 ô · 37 chuyển được · 3 không" + danh sách 3 ô; nút "Đổi loại" chỉ bật sau khi tick "Tôi hiểu 3 ô sẽ bị bỏ (vẫn xem lại được trong nhật ký)".
- [ ] **Step 4: Viết; kiểm vitest + tsc + 3401 + ảnh; commit APP** `feat(ticket): đổi tên / đổi loại / ẩn cột tự thêm có xem trước`.

### Task 8: View phẳng cho bot / báo cáo / Sheet (MD)

Demo: `select * from api.tickets_mo_rong` ra một cột cho mỗi cột tự thêm, tên tiếng Việt, select hiện nhãn.

**Files:**
- MD Create: `supabase/migrations/<UTC>_customization_flat_view.sql`
- MD Modify: các RPC `upsert_field`, `hide_field`, `apply_kind_change` (bản `create or replace` trong file này) gọi `customization.rebuild_flat_view()` cuối giao dịch; `scripts/smoke_local.py`

**Interfaces:**
- Produces: `customization.rebuild_flat_view()` (`security definer`, chỉ `service_role`) — `create or replace view api.tickets_mo_rong with (security_invoker = true)` gồm `ticket_code`, `state`, `trang_thai` (nhãn từ `v_ticket_status`), rồi mỗi cột chưa ẩn một cột tên `label` (quote_ident; trùng tên sau khi bỏ dấu → thêm hậu tố `_2`); select / multi-select ra nhãn (multi nối bằng `, `); quyền view như `api.cskh_read` (điểm danh: ai đang đọc `api.*`).

- [ ] **Step 1: Smoke (FAIL trước):** tạo 2 cột → view có 2 cột đúng tên; đổi tên → tên cột view đổi; ẩn → cột biến mất; `anon` đọc → `42501`.
- [ ] **Step 2: Migration + reset + smoke; commit MD** `feat(db): api.tickets_mo_rong — view phẳng cột tự thêm cho bot / báo cáo`.

### Task 9: View riêng / view chung (APP)

Demo: nhân viên CS đổi lọc trên "Tất cả" → hiện "Lưu thành view của tôi"; TCS thấy thêm "Lưu cho cả team".

**Files:**
- APP Modify: `apps/web/app/actions.ts` (`luuBangView` kiểm `cs.bang.cau_hinh` khi `chu='chung'`), thanh view trong `ds-f.tsx` / `DataViewToolbar`
- Test: `apps/web/app/ticket/_danh-sach/luu-view.dom.test.tsx`, test action

**Interfaces:**
- Consumes: `BangView` + `CauHinhView` (Task 4), quyền (Task 3).
- Produces: `luuBangView({ ..., chu: 'chung' })` không có `cs.bang.cau_hinh` → `{ ok:false, error: KHONG_DU_QUYEN }`; view đang mở là view chung và đã đổi lọc / sắp / cột → thanh hiện nút "Lưu thành view của tôi" (+ "Lưu cho cả team" khi có quyền); chưa lưu thì rời trang mất thay đổi (như Notion).

- [ ] **Step 1: Test (FAIL trước):** action từ chối view chung khi thiếu quyền; DOM: đổi lọc trên view chung → nút hiện; người không quyền không thấy "Lưu cho cả team".
- [ ] **Step 2: Viết; kiểm vitest + tsc + 3401 với `dev.admin` và một tài khoản CS thường; commit APP** `feat(ticket): lưu view riêng, view chung chỉ người có quyền`.

### Task 10: Danh sách gợi ý trạng thái cho ticket đang mở (script, không commit dữ liệu)

Demo: file `data/goi-y-trang-thai-<ngày>.csv` (ticket · trạng thái gợi ý · câu căn cứ) để CSKH duyệt; dòng được duyệt áp bằng `set_ticket_status`.

**Files:**
- MD Create: `scripts/goi_y_trang_thai.py`, `scripts/test_goi_y_trang_thai.py`

**Interfaces:**
- Produces: `goi_y(ghi_chu: str, xu_ly: str) -> tuple[str, str] | None` — trả (nhãn option, đoạn căn cứ ≤ 120 ký tự) theo từ khoá: hẹn / kỹ thuật qua → "Chờ kỹ thuật"; mang máy về / trung tâm bảo hành / gửi hãng → "Máy tại trung tâm BH"; chờ hãng / chưa thay main / cần thay <linh kiện> → "Chờ linh kiện / hãng"; gọi bận / khách chưa / chọn phương án → "Chờ khách"; đã thay … hoạt động bình thường / đã trả máy → "Theo dõi sau sửa"; không khớp → None (= "Mới tiếp nhận"). Thứ tự luật = thứ tự trên, khớp đầu tiên thắng. CLI: `--nguon md|st --ra data/…csv`; cột thứ 4 `duyet` để trống cho CSKH điền `x`; `--ap <file>` áp các dòng có `x`.

- [ ] **Step 1: Test (FAIL trước)** với chuỗi giả (không PII): `"Hẹn kỹ thuật qua kiểm tra lại"` → Chờ kỹ thuật; `"Chưa thay main"` → Chờ linh kiện / hãng; `"Đã gọi nhưng đang báo bận"` → Chờ khách; `""` → None.
- [ ] **Step 2: Viết; chạy trên MD local (dữ liệu đã che) ra CSV; commit script** `feat(scripts): gợi ý trạng thái cho ticket đang mở (CSKH duyệt)`. File CSV ở `data/` — gitignore, không commit.
- [ ] **Step 3:** Chạy trên dữ liệu thật chỉ khi CEO cho áp live; gửi file cho CSKH duyệt.

---

## Bổ sung 30/11 — học hành vi Intercom (CEO "Ok build thử đi xem sao", đề xuất §14 `docs/rework/2026-11-30-rea-intercom-luong-cskh.md`)

Thứ tự chạy: **Task 11 → Task 12**; điểm 2 (cờ theo từng trường) gộp vào **Task 5** (sửa Interfaces bên dưới), chạy khi tới Task 5.

**Sửa Task 5 (cờ theo trường, học Intercom):** `customization.field_defs` thêm 4 cột `show_on_create bool default false`,
`required_on_create bool default false`, `required_on_close bool default false`, `customer_visible bool default false`.
`set_ticket_status` vào nhóm `Done` → ngoài luật lần lỗi (Task 2) còn chặn khi một cột `required_on_close` chưa có giá trị:
`P0001 'Còn trường bắt buộc khi đóng: <tên cột,…>'`; hộp đóng (`HopDongTicket`) hiện thêm các ô đó. Vào `Cancel` không kiểm.
APP `TruongTuy` thêm `{ hienKhiTao, batBuocKhiTao, batBuocKhiDong, khachThay }`; form tạo ticket hiện cột `hienKhiTao`.

### Task 11: Trạng thái có "tên khách thấy" + cờ báo khách (MD → APP)

Demo: mở ô Trạng thái của một ticket → mỗi lựa chọn có dòng phụ mờ "Khách thấy: Đang chờ linh kiện"; F5 vẫn đúng.

**Files:**
- MD Create: `supabase/migrations/<UTC>_customization_status_customer_label.sql` (file MỚI; `alter table customization.field_options add column …` — bảng của plan này, chưa áp live)
- MD Modify: `scripts/smoke_local.py`
- APP Modify: `apps/web/lib/tuy-bien/trang-thai.ts` (`OptionTT`), `apps/web/app/ticket/trang-thai-actions.ts` (`dsTrangThai` đọc 2 cột), ô chọn trạng thái (`components/ticket/TrangThaiTicket.tsx` / `OSuaTrangThai`)
- Test: `apps/web/lib/tuy-bien/trang-thai.test.ts`, `apps/web/components/ticket/TrangThaiTicket.dom.test.tsx`

**Interfaces:**
- Produces (MD): `customization.field_options` thêm `customer_label text null check (length(customer_label) between 1 and 80)`, `notify_customer bool not null default false`. Seed (update theo `label`, chỉ `table_name='tickets' and field_key='trang_thai'`):

  | label | customer_label |
  |---|---|
  | Mới tiếp nhận | Đã tiếp nhận yêu cầu |
  | CSKH đang xử lý | Đang xử lý |
  | Chờ kỹ thuật | Đang sắp xếp kỹ thuật viên |
  | Máy tại trung tâm BH | Máy đang bảo hành tại trung tâm |
  | Chờ linh kiện / hãng | Đang chờ linh kiện |
  | Chờ khách | Chờ anh/chị phản hồi |
  | Theo dõi sau sửa | Đang theo dõi sau sửa |
  | Đã sửa xong | Đã sửa xong |
  | Đã đổi máy | Đã đổi máy mới |
  | Đã hướng dẫn (không phải lỗi) | Đã hướng dẫn sử dụng |
  | Đã huỷ | Đã huỷ yêu cầu |
  | Trùng ticket | Đã gộp với yêu cầu khác |
  | Khách không phản hồi | Đã đóng do chưa nhận được phản hồi |

  `notify_customer` để `false` hết (chưa có kênh gửi — ZNS sau). `v_ticket_status` KHÔNG đổi.
- Produces (APP): `OptionTT` thêm `khachThay: string | null`, `baoKhach: boolean`; ST (CSKH_NGUON ≠ md) → `null` / `false`.
  Ô chọn trạng thái: dưới tên mỗi lựa chọn một dòng phụ 12px màu muted "Khách thấy: <customer_label>" (không có → không dòng phụ). Task 3 (`SuaTrangThai`) sau này thêm ô sửa 2 trường này.

- [ ] **Step 1: Smoke MD (FAIL trước):** 13 option đều có `customer_label`; `notify_customer` = false; nhãn > 80 ký tự → lỗi check.
- [ ] **Step 2: Migration + `npx supabase db reset` + smoke ALL OK; commit MD** `feat(db): customization — tên trạng thái khách thấy + cờ báo khách`.
- [ ] **Step 3: Test APP (FAIL trước):** `dsTrangThai` (md mock) trả `khachThay`; DOM: mở ô trạng thái → thấy "Khách thấy: Đang chờ linh kiện" dưới "Chờ linh kiện / hãng"; ST → không có dòng phụ.
- [ ] **Step 4: Viết; kiểm vitest + tsc; 3401 (md) mở ô trạng thái ở bảng ticket + Xem nhanh; ảnh sáng 1440 + 390; đo dòng phụ căn mép chữ tên ≤ 0,5px.**
- [ ] **Step 5: Commit APP** `feat(ticket): trạng thái hiện tên khách thấy`.

### Task 12: Dòng thời gian lần lỗi thật — mỗi sự kiện một mốc (MD → APP)

Demo: Xem nhanh / chi tiết ticket / hồ sơ khách tab Ticket: các lần lỗi hiện theo phương án A đã duyệt (prototype `/prototype/dong-thoi-gian-loi?variant=a`, commit 15e6dea): trục = TỪNG LẦN, mới nhất trên cùng (5→1), nhãn "Lần N" không ngày; dưới mỗi lần các mốc "người · việc · ngày giờ" (khách khác nội bộ), cũ→mới trong lần; ô thêm mốc ở đầu lần mới nhất; "Bắt đầu lần mới"; lần cũ gập. KHÔNG còn trạng thái nhỏ từng lần (CEO 30/11 "chỉ trạng thái chung của ticket").

**Files:**
- MD Create: `supabase/migrations/<UTC>_customer_care_report_entries.sql` (BẢNG MỚI trong `customer_care` — schema ngoại lệ GWT-App, chỉ bổ sung; không ALTER `issue_reports`)
- MD Modify: `scripts/smoke_local.py`; `create or replace customization.set_ticket_status` (file mới) để luật đóng tính cả mốc xử lý
- APP Create: `apps/web/components/ticket/DongThoiGianLoi.tsx` (+ `.dom.test.tsx`), `apps/web/lib/loi/moc.ts` (luật thuần + test)
- APP Modify: `apps/web/app/ticket/lan-loi-md-actions.ts` (đọc/ghi mốc), `apps/web/app/ticket/_danh-sach/the-tab.tsx` (`LanLoiThat` dùng DongThoiGianLoi khi md; ST giữ DsTheLan), chỗ đang gọi `DsTheLan` ở trang chi tiết ticket
- Prototype `app/prototype/dong-thoi-gian-loi/` giữ nguyên (vứt sau khi CEO duyệt bản thật)

**Interfaces:**
- Produces (MD):
  - `customer_care.report_entries(id uuid pk default gen_random_uuid(), report_id uuid not null → customer_care.issue_reports(id) on delete cascade, ticket_code text not null, kind text not null check in ('khach_bao','xu_ly','viec'), actor_role text not null check in ('khach','cskh','kt'), actor_staff_id uuid null → public.staff(id), content text not null check (length 1..4000), happened_at timestamptz not null, done_at timestamptz null, created_by text not null, created_at timestamptz default now(), updated_at timestamptz default now())`; 5 lớp (RLS bật 0 policy, grant `service_role`, không anon/authenticated); index (`report_id`, `happened_at`).
  - RPC `customer_care.add_report_entry(p_report uuid, p_kind text, p_role text, p_staff uuid, p_content text, p_at timestamptz, p_by text) returns uuid`; `customer_care.complete_report_task(p_entry uuid, p_by text)` (đặt `done_at = now()`, chỉ `kind='viec'`); `customer_care.update_report_entry(p_entry uuid, p_content text, p_at timestamptz, p_by text)`.
  - Dữ liệu cũ KHÔNG chuyển: lần lỗi có `customer_said` / `handling` mà chưa có mốc → app hiện 2 mốc "gộp" (khách báo · xử lý) như prototype, nhãn "Dữ liệu cũ".
  - `set_ticket_status` vào `Done`: một lần lỗi coi là đã xử lý khi `handling` không trống HOẶC có ≥ 1 mốc `xu_ly` (hoặc `viec` đã xong); giữ ngoại lệ `khong_loi` của Ruling T2-d.
- Produces (APP): `type MocLoi = { id: string; lan: number; reportId: string; kieu: 'khach_bao'|'xu_ly'|'viec'|'gop_khach'|'gop_xu_ly'; vai: 'khach'|'cskh'|'kt'; nguoi: string | null; noiDung: string; luc: string; xongLuc: string | null }`; `docMoc(ma): Promise<KQ<{ lan: {id: string; so: number}[]; moc: MocLoi[] }>>`; `themMoc(input)`, `xongViec(id)`, `suaMoc(id, p)`; luật thuần `mocCuaLan`, `viecMo`, `lyDoChuaDong` chuyển từ prototype sang `lib/loi/moc.ts` (có test). Dựng bằng DS `TimelineItem` (`nhom`, `color: 'info'` cho mốc khách) như prototype — không vẽ tay.

- [ ] **Step 1: Smoke MD (FAIL trước):** thêm mốc vào lần → đọc ra đúng thứ tự; `complete_report_task` trên mốc không phải `viec` → `P0001`; lần không có `handling` nhưng có mốc `xu_ly` → `set_ticket_status` sang Done được; lần không có gì → vẫn `P0001`; anon/authenticated → `42501`.
- [ ] **Step 2: Migration + reset + smoke ALL OK; commit MD** `feat(db): customer_care — mốc dòng thời gian lần lỗi (report_entries)`.
- [ ] **Step 3: Test APP (FAIL trước):** `lib/loi/moc.test.ts` (thứ tự lần 5→1, mốc cũ→mới trong lần, Việc tiếp chưa xong không vào dòng, dữ liệu cũ → 2 mốc gộp); DOM `DongThoiGianLoi`: lần mới nhất mở, lần cũ gập + "Hiện N lần cũ hơn"; nhãn "Lần N" không ngày; thêm mốc gọi `themMoc`; KHÔNG có badge trạng thái từng lần.
- [ ] **Step 4: Viết; gắn vào Xem nhanh tab lần lỗi, trang chi tiết ticket, hồ sơ khách (LanLoiThat).**
- [ ] **Step 5: Kiểm** vitest + tsc; 3401 (md) trên KH-2607-0216 và một ticket nhiều lần: thêm mốc, tick Việc tiếp, Bắt đầu lần mới, F5; đóng ticket khi lần chỉ có mốc xử lý → đóng được; ảnh sáng + tối 1440 + 390; tâm chấm trục ↔ dòng chữ ≤ 0,5px.
- [ ] **Step 6: Commit APP** `feat(ticket): dòng thời gian lần lỗi — mỗi sự kiện một mốc`.
