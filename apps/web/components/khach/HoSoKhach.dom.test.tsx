// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { CustomerInput } from "@/app/sales/_types";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import type { Ticket } from "@/app/actions";
import type { DongLoiMay } from "@/lib/khach/thong-ke-loi";
import { duongHoSoKhach, HoSoKhach, type GhiChuKH, type MayHoSo } from "./HoSoKhach";
import type { KenhKhach } from "./NguonKhach";
import type { QuyenMay } from "./ThaoTacMay";
import { DsRoot } from "@/components/ui/ds-root";

const { replace, sp } = vi.hoisted(() => ({
  replace: vi.fn(),
  sp: { v: "tab=ticket&ticket=T1" },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }),
  usePathname: () => "/khach/K1",
  useSearchParams: () => new URLSearchParams(sp.v),
}));
// Phần thân lần lỗi kéo server action — test này chỉ soi khung hồ sơ.
vi.mock("@/app/ticket/_danh-sach/ds-f", () => ({ TT: [], laKhan: (t: { khan?: boolean; state?: string }) => !!t.khan && t.state === "Open" }));
const { ganKenh } = vi.hoisted(() => ({
  ganKenh: vi.fn(async () => ({ ok: true as const })),
}));
vi.mock("@/app/actions", () => ({
  ganKenh,
  daiLyCuaMay: vi.fn(async () => ({ dai_ly_ten: "Đại lý A", dai_ly_don: null })),
  lichSuSerial: vi.fn(async () => ({ trang_thai: null, su_kien: [] })),
}));
// Tiêu đề panel ticket sửa loại lỗi (xem-nhanh-f → sua-ticket → loi-actions, server-only) — chặn khỏi môi trường DOM.
vi.mock("@/app/ticket/loi-actions", () => ({}));
vi.mock("@/app/may/huy-lap-actions", () => ({
  docThongTinLap: vi.fn(async () => ({ la_bo: false, bo_cha: null, con: [], install_date: null, huy_duoc: true })),
}));
vi.mock("@/app/may/chua-serial-actions", () => ({}));
// Ô trạng thái dùng chung (TrangThaiTicket) chỉ đọc ở hồ sơ khách — chặn đường lưu (server action) khỏi môi trường DOM.
vi.mock("@/app/ticket/_danh-sach/luu-ticket", () => ({
  luuTicket: vi.fn(),
  luuTrangThai: vi.fn(),
}));
vi.mock("@/components/ticket/HopDongTicket", () => ({
  useHopDong: () => ({ moHop: vi.fn(), hop: null }),
}));
vi.mock("@/app/ticket/_danh-sach/the-lan", () => ({ DsTheLan: () => null }));
vi.mock("@/app/ticket/_danh-sach/the-tab", () => ({
  LanLoiThat: () => null,
  NhatKyThat: () => null,
  VatTuThat: () => null,
  TicketKhacThat: () => null,
}));

const ticket = (
  ticket_code: string,
  created_at: string,
  serial: string | null = null,
) =>
  ({
    ticket_code,
    state: "Open",
    created_at,
    product_name: "CTS20",
    serial,
  }) as Ticket;
const dong = (
  ticket_code: string,
  ngay: string,
  serial: string | null = "S1",
): DongLoiMay => ({
  ticket_code,
  state: "Open",
  serial,
  internal_code: "CTS20",
  product_name: "CTS20",
  loi_code: "E3",
  loi_ten: "Báo lỗi E3",
  ngay,
});
const MAY = [
  {
    serial: "S1",
    product_name: "CTS20",
    internal_code: "CTS20",
    warranty_activated: true,
    warranty_full_end: null,
  },
  {
    serial: "S2",
    product_name: "GN610",
    internal_code: "GN610",
    warranty_activated: false,
    warranty_full_end: null,
  },
];

function mo(
  p: {
    tickets?: Ticket[];
    dongLoi?: DongLoiMay[];
    may?: MayHoSo[];
    maKh?: string;
    kenh?: KenhKhach;
    ghiChu?: GhiChuKH[];
    sdt?: string;
    diaChi?: string;
    demo?: boolean;
    quyenMay?: QuyenMay;
  } = {},
) {
  return render(
    <DsRoot>
      <HoSoKhach
        demo={p.demo ?? false}
        khach={{
          id: "K1",
          ten: "Khách thử",
          sdt: p.sdt ?? null,
          tinh: "Hà Nội",
          diaChi: p.diaChi ?? null,
          nguon: null,
          maKh: p.maKh ?? null,
          maSales: null,
          phuTrach: null,
        }}
        may={p.may ?? MAY}
        tickets={
          p.tickets ?? [
            ticket("T1", "2026-11-01T02:00:00Z"),
            ticket("T2", "2026-11-20T02:00:00Z"),
          ]
        }
        dongLoi={
          p.dongLoi ?? [dong("T1", "2026-11-01"), dong("T2", "2026-11-20")]
        }
        baoTri={[]}
        kenh={p.kenh}
        ghiChu={p.ghiChu}
        quyenMay={p.quyenMay}
      />
    </DsRoot>,
  );
}
const theMay = (c: HTMLElement, serial: string) =>
  c.querySelector(`[data-module="may-ticket"][data-may="${serial}"]`)!;

test('đầu trang: viên "← Khách hàng" (chưa có trang trước → /khach-hang), mã KH chữ trơn trên tên; không dòng địa chỉ (CEO 02/12)', () => {
  const { container } = mo({ maKh: "KH-2603-0053" });
  const nav = screen.getByRole("navigation", { name: "Đường dẫn" });
  const ve = within(nav).getByRole("link", { name: "Khách hàng" });
  expect(ve.getAttribute("href")).toBe("/khach-hang");
  // Mũi tên "về" (CEO 02/12); không còn mục mã KH trong viên.
  expect(ve.querySelector("svg")).not.toBeNull();
  expect(within(nav).queryByText("KH-2603-0053")).toBeNull();
  const ma = screen.getByRole("navigation", { name: "Bản ghi" });
  expect(within(ma).getByText("KH-2603-0053").closest('[aria-current="page"]')).not.toBeNull();
  expect(within(ma).queryByRole("button")).toBeNull();
  // Đầu trang chỉ mã KH + tên (CEO 02/12): không dòng địa chỉ dưới tên — địa chỉ ở thẻ Cá nhân.
  expect(container.querySelector('[data-slot="page-header"] + p')).toBeNull();
  // Thẻ thông tin KH (cột phải, mọi tab — CEO 03/12) có nhãn ẩn "Địa chỉ:"; ngoài thẻ đó không có dòng địa chỉ.
  expect(screen.queryAllByText(/^Địa chỉ:/).filter((x) => !x.closest('[data-module="ho-so"]'))).toHaveLength(0);
});

test('tab "Máy & ticket" (M5, CEO 07/12): tab Máy gộp vào — ?tab=may / bao-tri rơi về đây; pill một máy → thẻ máy + thẻ từng ticket, bấm → panel', () => {
  for (const v of ["tab=may", "tab=bao-tri", "tab=ticket"]) {
    sp.v = v;
    replace.mockClear();
    const { container, unmount } = mo({
      tickets: [ticket("T1", "2026-11-01T02:00:00Z", "S1"), ticket("T9", "2026-11-25T02:00:00Z")],
      dongLoi: [dong("T1", "2026-11-01")],
    });
    const trang = screen.getByRole("tablist", { name: "Phần hồ sơ khách" });
    expect(within(trang).getAllByRole("tab").map((x) => x.textContent)).toEqual(["Tổng quan", "Máy & ticket", "Đơn hàng", "Insight"]);
    expect(within(trang).getByRole("tab", { name: "Máy & ticket" }).getAttribute("aria-selected")).toBe("true");
    const pill = screen.getByRole("tablist", { name: "Máy của khách" });
    expect(within(pill).getAllByRole("tab").map((x) => x.textContent)).toEqual(["CTS20 1", "GN610", "Chưa rõ máy 1"]); // số = ticket của máy; ticket không máy → pill cuối
    // Pill đầu (S1) đang chọn: thẻ máy + thẻ ticket của máy; chưa có ?ticket= → không mở panel.
    expect(theMay(container, "S1").textContent).toContain("CTS20");
    const the = container.querySelector('[data-module="ticket-may"] [data-ticket="T1"]') as HTMLElement;
    expect(the).toBeTruthy();
    expect(container.querySelector('[data-slot="xem-nhanh-phu"]')).toBeNull();
    fireEvent.click(the.querySelector("button[data-mo]") as HTMLElement);
    expect(location.pathname + location.search).toBe("/khach/K1?tab=ticket&ticket=T1"); // history.replaceState — không dựng lại trang
    expect(container.querySelector('[data-slot="xem-nhanh-phu"]')).toBeTruthy();
    unmount();
  }
  sp.v = "tab=ticket&ticket=T1";
});

test('Hệ bundle (CEO 15/12 "WH30A gồm 3 sản phẩm"): thiết bị trong hệ không thành pill riêng, ticket của thiết bị gộp vào pill hệ', () => {
  sp.v = "tab=ticket";
  const may = [
    { serial: "B1", product_name: "WH30A", internal_code: "WH30A", warranty_activated: true, warranty_full_end: null },
    { serial: "C1", product_name: "GTEF", internal_code: "GTEF-30A01-G", warranty_activated: true, warranty_full_end: null, parent_serial: "B1" },
    { serial: "C2", product_name: "GTEC", internal_code: "GTEC-30A01-G", warranty_activated: true, warranty_full_end: null, parent_serial: "B1" },
    MAY[1],
  ];
  const { container } = mo({ may, tickets: [ticket("T1", "2026-11-01T02:00:00Z", "C1")], dongLoi: [] });
  const pill = screen.getByRole("tablist", { name: "Máy của khách" });
  expect(within(pill).getAllByRole("tab").map((x) => x.textContent)).toEqual(["WH30A 1", "GN610"]);
  expect(theMay(container, "B1")).toBeTruthy();
  expect(theMay(container, "C1")).toBeNull();
  expect(container.querySelector('[data-module="ticket-may"] [data-ticket="T1"]')).toBeTruthy();
  sp.v = "tab=ticket&ticket=T1";
});

test('?may=<serial> (bấm thẻ máy ở panel Xem nhanh khách, CEO 08/12) → tab "Máy & ticket" chọn sẵn pill máy đó, không mở ticket', () => {
  sp.v = "tab=ticket&may=S2";
  const { container } = mo({
    tickets: [ticket("T1", "2026-11-01T02:00:00Z", "S1"), ticket("T9", "2026-11-25T02:00:00Z")],
    dongLoi: [dong("T1", "2026-11-01")],
  });
  const pill = screen.getByRole("tablist", { name: "Máy của khách" });
  expect(within(pill).getByRole("tab", { name: /GN610/ }).getAttribute("aria-selected")).toBe("true");
  expect(theMay(container, "S2").textContent).toContain("GN610");
  expect(container.querySelector('[data-slot="xem-nhanh-phu"]')).toBeNull();
  sp.v = "tab=ticket&ticket=T1";
});

test("thẻ máy trang khách (CEO 08/12): lưới thuộc tính hiện hết + ô thẻ thao tác theo quyền; nút Huỷ máy hiện sẵn đầu thẻ; không quyền → chỉ đọc", async () => {
  sp.v = "tab=ticket&may=S2";
  const user = userEvent.setup();
  const q: QuyenMay = { kichHoat: true, lichKT: true, lapThuDoi: false, suaKhach: false, khoSerial: false, thayLoi: true };
  const { container, unmount } = mo({ quyenMay: q });
  const the = theMay(container, "S2") as HTMLElement;
  for (const nhan of ["Mã nội bộ", "Nhóm", "Hết BH linh kiện", "Ghi chú"]) expect(within(the).getByText(nhan)).toBeTruthy();
  const chip = within(the).getByRole("group", { name: /Thao tác máy/ });
  expect(within(chip).getByRole("button", { name: /Bảo hành/ })).toBeTruthy();
  expect(await within(chip).findByRole("button", { name: /Đại lý A/ })).toBeTruthy();
  expect(within(chip).getByRole("button", { name: /Lịch thay lõi/ })).toBeTruthy();
  await user.click(await within(the).findByRole("button", { name: /^Huỷ máy .*\(nhập nhầm\)$/ }));
  expect(await screen.findByRole("alertdialog")).toBeTruthy();
  await user.keyboard("{Escape}");
  unmount();
  const { container: c2 } = mo();
  expect(within(theMay(c2, "S2") as HTMLElement).queryByRole("group", { name: /Thao tác máy/ })).toBeNull();
  sp.v = "tab=ticket&ticket=T1";
});

test("không ?tab → mở tab Thông tin (tab đầu, CEO 30/11)", () => {
  sp.v = "";
  mo();
  const tabs = screen.getByRole("tablist", { name: "Phần hồ sơ khách" });
  expect(
    within(tabs)
      .getByRole("tab", { name: "Tổng quan" })
      .getAttribute("aria-selected"),
  ).toBe("true");
  sp.v = "tab=ticket&ticket=T1";
});

test("thuộc tính khách dưới tên = hàng chip kiểu Linear (CEO 02/12): CSKH tự suy + lượt bán + Mã Sales; bỏ Thẻ / Hẹn liên hệ", async () => {
  const { container, unmount } = mo();
  const tt = container.querySelector('[data-module="khach"]')!;
  expect(tt.querySelector("dt")).toBeNull();
  // Đứng TRƯỚC dải tab.
  const tabs = screen.getByRole("tablist", { name: "Phần hồ sơ khách" });
  expect(tt.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const ten = () => within(tt as HTMLElement).getAllByRole("button").map((b) => b.textContent);
  // Có máy → CSKH (tự suy, nhãn chỉ đọc); chưa có lượt bán mở → chip "＋ Bán thêm" (CEO 02/12, lượt bán như deal CRM).
  expect(ten()).toEqual([
    "Bán thêm: Bán thêmchưa có",
    "Nguồn khách: Nguồn kháchchưa có",
    "Mã Sales: Mã Saleschưa có",
  ]);
  expect(within(tt as HTMLElement).getByLabelText(/Loại khách: CSKH/)).toBeTruthy();
  const user = userEvent.setup();
  // Mở lượt bán mới → "Bán lần 3: Mới" (2 máy) + hiện Sales phụ trách; đổi trạng thái; chốt không mua → về "＋ Bán thêm".
  await user.click(within(tt as HTMLElement).getByRole("button", { name: /^Bán thêm/ }));
  expect(ten().slice(0, 3)).toEqual(["Bán lần 3: Mới", "Sales phụ trách: Sales phụ tráchchưa có", "Nguồn khách: Nguồn kháchchưa có"]);
  await user.click(within(tt as HTMLElement).getByRole("button", { name: /^Lượt bán/ }));
  await user.click(await screen.findByRole("menuitemradio", { name: "Đã gửi báo giá" }));
  expect(ten()[0]).toBe("Bán lần 3: Đã gửi báo giá");
  await user.click(within(tt as HTMLElement).getByRole("button", { name: /^Lượt bán/ }));
  await user.click(await screen.findByRole("menuitem", { name: "Đóng: không mua" }));
  expect(ten()[0]).toBe("Bán thêm: Bán thêmchưa có");
  // Không chip SĐT ở hàng thuộc tính (CEO 02/12 "bỏ luôn phần SĐT").
  expect(within(tt as HTMLElement).queryByRole("button", { name: /^SĐT/ })).toBeNull();
  unmount();
  sp.v = "tab=thong-tin";
  const r = mo();
  const khoi = [
    ...r.container.querySelectorAll('[role="tabpanel"] [data-slot="the-gap"]'),
  ].map((x) => x.getAttribute("data-module"));
  expect(khoi).toEqual(["ticket-gan-day", "nhat-ky"]); // Tổng quan = Ticket + Nhật ký (CEO 03/12)
  // Thẻ thông tin KH ở cột phải NGOÀI nội dung tab — chỉ tab Tổng quan (CEO 03/12).
  const hs = r.container.querySelector('[data-module="ho-so"]')!;
  expect(hs.closest('[role="tabpanel"]')).toBeNull();
  // Bỏ 4 thẻ số (CEO 02/12).
  expect(r.container.querySelector('[data-module="diem-nhanh"]')).toBeNull();
  // Hoạt động ở tab Nhật ký (CEO 02/12 bố cục Thông tin theo app cũ) — tổng quan không lặp.
  expect(r.container.querySelector('[data-module="hoat-dong"]')).toBeNull();
  sp.v = "tab=ticket&ticket=T1";
});

test("Tổng quan: bấm ticket gần đây → panel Xem nhanh phủ (giữ tab), mở toàn màn được", () => {
  sp.v = "tab=thong-tin";
  replace.mockClear();
  const { container } = mo();
  const the = container.querySelector('[data-module="ticket-gan-day"] [data-ticket="T1"]') as HTMLElement;
  // Khuôn thẻ (CEO 04/12): "Lỗi · máy" ── trạng thái · ô icon đầu thẻ · nhỏ "mã · avatar CS · ngày · giờ"; chỉ MỘT chip (trạng thái).
  expect(the.textContent).not.toMatch(/^T1/);
  expect(the.textContent).toContain("T1");
  expect(the.querySelector('[data-slot="item-media"][data-variant="icon"] svg')).toBeTruthy(); // ô icon ticket đầu thẻ (CEO 04/12)
  expect(screen.queryByRole("button", { name: /Xem tất cả/ })).toBeNull();
  expect(the.querySelectorAll('[data-slot="badge"]')).toHaveLength(1);
  // Không truyền suaTicket → chip chỉ đọc, không ô sửa CS. Thẻ là khung; vùng mở ticket = nút ở tiêu đề (CEO 04/12).
  expect(the.querySelector('[aria-label^="Sửa người phụ trách"]')).toBeNull();
  // CEO 04/12 "hành vi giống bấm Chỉnh sửa": bấm thẻ → ?ticket= (GIỮ tab Tổng quan) → panel Xem nhanh PHỦ có nút mở toàn màn.
  fireEvent.click(the.querySelector("button[data-mo]") as HTMLElement);
  expect(location.pathname + location.search).toBe("/khach/K1?tab=thong-tin&ticket=T1");
  // Tab trang đứng trước; panel có bộ tab riêng của ticket (cũng có "Tổng quan" — cùng khuôn Xem nhanh /ticket, CEO 07/12).
  expect(screen.getAllByRole("tab", { name: "Tổng quan" })[0].getAttribute("aria-selected")).toBe("true");
  expect(container.querySelector('[data-slot="xem-nhanh-phu"]')).toBeTruthy();
  const panel = container.querySelector('[data-slot="xem-nhanh"]')!;
  // Hàng tab ĐẦU của panel (thẻ Thông tin khách trong Tổng quan có segment riêng "Cá nhân · Công ty").
  const hangTab = panel.querySelector('[role="tablist"]')!;
  expect([...hangTab.querySelectorAll('[role="tab"]')].map((x) => x.textContent)).toEqual(["Lần lỗi", "Nhật ký", "Vật tư", "Ticket khác"]); // trong hồ sơ khách: không tab Tổng quan (CEO 07/12)
  expect(screen.getByRole("button", { name: "Mở toàn màn T1" })).toBeTruthy();
  expect(the.hasAttribute("data-xem")).toBe(true);
  sp.v = "tab=ticket&ticket=T1";
});

test("duongHoSoKhach → tab Ticket, ticket đang xem", () => {
  expect(duongHoSoKhach("K 1", "T1")).toBe("/khach/K%201?tab=ticket&ticket=T1");
  expect(duongHoSoKhach("K1")).toBe("/khach/K1?tab=ticket");
});

test('Kênh bán hàng: chip (luôn hiện kể cả trống), kênh tự nhận ghi "· tự nhận"; chọn → ganKenh(khách, id)', async () => {
  sp.v = "tab=may";
  const ds = [
    { id: 1, channel_l1: "Ecom", channel_l2: "Shopee" },
    { id: 2, channel_l1: "Đại lý", channel_l2: "Hume" },
  ];
  const { container, unmount } = mo({ kenh: { ds, id: 1, tuDong: true } });
  const kenh = container.querySelector(
    '[data-module="khach"]',
  ) as HTMLElement;
  const o = within(kenh).getByRole("button", { name: /^Kênh bán hàng/ });
  expect(o.textContent).toContain("Ecom · Shopee · tự nhận");
  const user = userEvent.setup();
  await user.click(o);
  await screen.findByRole("combobox");
  await user.keyboard("hume");
  await vi.waitFor(() =>
    expect(screen.getAllByRole("option").map((m) => m.textContent)).toEqual([
      "Đại lý · Hume",
    ]),
  );
  await user.keyboard("{Enter}");
  await vi.waitFor(() => expect(ganKenh).toHaveBeenCalledWith("K1", 2));
  unmount();
  const trong = mo({
    kenh: { ds, id: null, tuDong: false },
  }).container.querySelector('[data-module="khach"]') as HTMLElement;
  expect(
    within(trong).getByRole("button", { name: /^Kênh bán hàng/ })
      .textContent,
  ).toContain("chưa có");
});

test("Nhật ký (ở Tổng quan; link cũ ?tab=nhat-ky rơi về đây) = phương án B (bỏ segment lọc 03/12), nhóm tháng mới → cũ; nút Thêm nhật ký mở ô viết", async () => {
  sp.v = "tab=nhat-ky";
  try {
    mo({
      tickets: [],
      may: [],
      ghiChu: [
        { id: "a", nguon: "pancake", ai: "Pancake", luc: "2024-11-25T02:00:00Z", noiDung: "Khách để lại SĐT" },
        { id: "b", nguon: "ai", ai: "Trợ lý AI", luc: "2025-11-25T10:00:00Z", tuDau: "14 tin", noiDung: "Hỏi máy âm tủ" },
        { id: "c", nguon: "tay", ai: "CSKH", luc: "2026-11-25T03:00:00Z", noiDung: "Đã gọi lại" },
        { id: "d", nguon: "tay", ai: "CSKH", luc: "2026-11-26T03:00:00Z", noiDung: "Hẹn lắp" },
      ],
    });
    const ds = screen.getByRole("list", { name: "Nhật ký" });
    const muc = () => [...ds.querySelectorAll('[data-slot="timeline-item"]')].map((li) => li.textContent?.match(/Hỏi máy âm tủ|Đã gọi lại|Hẹn lắp|Khách để lại SĐT|Khách hẹn thứ Hai/)?.[0]);
    // Hiện đủ, mới → cũ; nhóm theo tháng (chi tiết ghim: NhatKyKhach.dom.test).
    expect(muc()).toEqual(["Hẹn lắp", "Đã gọi lại", "Hỏi máy âm tủ", "Khách để lại SĐT"]);
    expect([...ds.querySelectorAll('[data-slot="timeline-day"]')].map((x) => x.textContent)).toEqual(["Tháng 11/2026", "Tháng 11/2025", "Tháng 11/2024"]);
    expect(screen.queryByRole("tablist", { name: "Lọc theo loại" })).toBeNull(); // bỏ segment (CEO 03/12)
    // Ô viết ẩn tới khi bấm "Thêm nhật ký".
    expect(screen.queryByRole("textbox", { name: "Viết ghi chú" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Thêm nhật ký" }));
    const o = screen.getByRole("textbox", { name: "Viết ghi chú" });
    expect(document.activeElement).toBe(o);
    await userEvent.type(o, "Khách hẹn thứ Hai");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    expect(muc()[0]).toBe("Khách hẹn thứ Hai");
    expect(screen.queryByRole("textbox", { name: "Viết ghi chú" })).toBeNull();
  } finally {
    sp.v = "tab=ticket&ticket=T1";
  }
});

test("Nhật ký ở Tổng quan: Thời điểm = hai ô hiện sẵn (ngày · giờ), gửi xong để trống lại (CEO 03/12)", async () => {
  sp.v = "tab=thong-tin";
  try {
    mo({});
    await userEvent.click(screen.getByRole("button", { name: "Thêm nhật ký" }));
    const ngay = screen.getByRole("button", { name: /Ngày của ghi chú/ });
    expect(ngay.textContent).toContain("dd/mm/yyyy");
    expect(screen.queryByText("Thời điểm")).toBeNull();
    expect(screen.queryByText(/Bản thử/)).toBeNull();
    const gio = screen.getByRole("combobox", { name: "Giờ của ghi chú" }) as HTMLInputElement;
    await userEvent.type(gio, "9:30{Enter}");
    expect(gio.value).toBe("09:30");
    await userEvent.type(screen.getByRole("textbox", { name: "Viết ghi chú" }), "Gọi lại");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    // Gửi xong ô viết gập; mở lại → hai ô thời điểm trống lại.
    await userEvent.click(screen.getByRole("button", { name: "Thêm nhật ký" }));
    expect((screen.getByRole("combobox", { name: "Giờ của ghi chú" }) as HTMLInputElement).value).toBe("");
  } finally {
    sp.v = "tab=ticket&ticket=T1";
  }
});

test('thẻ Thông tin: sửa nhanh chỉ giá trị đang có — không dòng "Thêm", nhãn Chính chỉ xem; nút "Chỉnh sửa" đầu thẻ (CEO 03/12)', () => {
  sp.v = "tab=thong-tin";
  try {
    mo({ sdt: "0900000001", diaChi: "Số 1 Hàng Bông" });
    const the = document.querySelector('[data-module="ho-so"]') as HTMLElement;
    expect(within(the).queryByText(/^Thêm /)).toBeNull();
    expect(within(the).queryByRole("button", { name: /Loại địa chỉ/ })).toBeNull();
    expect(within(the).getByText("Chính")).toBeTruthy();
    expect(within(the).getByRole("button", { name: "Chỉnh sửa" })).toBeTruthy();
    expect(within(the).getAllByRole("tab").map((t) => t.textContent)).toEqual(["Cá nhân", "Công ty"]);
  } finally {
    sp.v = "tab=ticket&ticket=T1";
  }
});

test("tab Insight (cuối, CEO 03/12 'Nối 9 ô P1'): khách thật → bento TÍNH từ dữ liệu trang, không nhãn nguồn, Về khách trống", () => {
  sp.v = "tab=insight";
  mo();
  const tab = screen.getByRole("tab", { name: "Insight" });
  expect(tab.getAttribute("aria-selected")).toBe("true");
  const pn = screen.getByRole("tabpanel");
  const o = (id: string) => within(pn.querySelector<HTMLElement>(`[data-o="${id}"]`)!);
  // 2 máy · 1 chưa kích hoạt BH; 2 ticket mở cùng lỗi E3 trên S1 = lỗi lặp; khách không SĐT.
  expect(o("may").getByText("2")).toBeTruthy();
  expect(o("may").getByText("1 máy chưa kích hoạt BH")).toBeTruthy();
  expect(o("can-chu-y").getByText(/^2 ticket đang mở · cũ nhất/)).toBeTruthy();
  expect(o("can-chu-y").getByText("Lỗi lặp: Báo lỗi E3 · CTS20 (2 lần)")).toBeTruthy();
  expect(o("can-chu-y").getByText("Thiếu số điện thoại")).toBeTruthy();
  expect(o("loi-loc").getByText("Chưa đọc được lịch lõi")).toBeTruthy();
  expect(o("ve-khach").getByText("Chưa ghi điều gì về khách")).toBeTruthy();
  expect(pn.querySelector("[data-nguon]")).toBeNull();
  sp.v = "tab=ticket&ticket=T1";
});

test("tab Insight khách demo: 9 ô P1 + Về khách, chỉ đánh dấu cái AI suy ra; thêm / sửa / xoá insight", async () => {
  sp.v = "tab=insight";
  mo({ demo: true });
  const pn = screen.getByRole("tabpanel");
  const luoi = within(pn).getByRole("region", { name: "Chân dung khách" });
  expect([...luoi.querySelectorAll("[data-o]")].map((o) => o.getAttribute("data-o"))).toEqual([
    "khach-la-ai",
    "can-chu-y",
    "giai-doan",
    "may",
    "loi-loc",
    "mua-hang",
    "bao-tri",
    "lien-he",
    "co-hoi",
    "ve-khach",
  ]);
  // Nhãn "AI suy ra" chỉ ở điều mẫu do AI đề xuất trong Về khách.
  expect([...luoi.querySelectorAll("[data-nguon]")].map((x) => x.closest("[data-o]")!.getAttribute("data-o"))).toEqual(["ve-khach"]);

  const ds = () => within(pn).getByRole("list", { name: "Về khách" });
  expect(within(ds()).getAllByRole("listitem")).toHaveLength(3);
  fireEvent.click(within(pn).getByRole("button", { name: "Thêm" }));
  const o = within(ds()).getByRole("textbox", { name: "Điều mới về khách" });
  fireEvent.change(o, { target: { value: "Thích được báo giá qua Zalo." } });
  fireEvent.keyDown(o, { key: "Enter" });
  expect(within(ds()).getByText("Thích được báo giá qua Zalo.")).toBeTruthy();
  expect(within(ds()).getAllByRole("listitem")).toHaveLength(4);
  // Chỉ AI suy ra mới có nhãn nguồn: insight người nhập không mang nhãn; ô Ticket (dữ liệu thật) không có "Từ ticket".
  const moi = within(ds()).getByText("Thích được báo giá qua Zalo.").closest("li")!;
  expect(moi.querySelector("[data-nguon]")).toBeNull();
  expect(within(luoi).queryByText("Từ ticket")).toBeNull();

  // Esc = huỷ.
  fireEvent.click(within(pn).getByRole("button", { name: "Thêm" }));
  const o2 = within(ds()).getByRole("textbox", { name: "Điều mới về khách" });
  fireEvent.change(o2, { target: { value: "bỏ" } });
  fireEvent.keyDown(o2, { key: "Escape" });
  expect(within(ds()).queryByText("bỏ")).toBeNull();

  fireEvent.click(within(ds()).getByRole("button", { name: /^Xoá "Bếp dùng nước giếng/ }));
  expect(within(ds()).getAllByRole("listitem")).toHaveLength(3);

  // Sửa tại dòng: bấm chữ → ô sửa → lưu.
  await userEvent.click(within(ds()).getByText(/^Sắp mở chi nhánh 2/));
  const sua = within(ds()).getByRole("textbox");
  await userEvent.clear(sua);
  await userEvent.type(sua, "Mở chi nhánh 2 tháng 3.");
  await userEvent.click(within(ds()).getByRole("button", { name: "Lưu" }));
  expect(await within(ds()).findByText("Mở chi nhánh 2 tháng 3.")).toBeTruthy();
  sp.v = "tab=ticket&ticket=T1";
});

test("khách chỉ có bên Sales: cùng trang khách, ô chỉ xem, sửa ở panel chung; máy & ticket nói rõ chưa có hồ sơ CSKH", () => {
  sp.v = "tab=don";
  render(
    <DsRoot>
      <HoSoKhach
        demo={false}
        khach={{ id: "KH00045", ten: "Khách Sales", sdt: "0900000001", tinh: null, diaChi: null, nguon: null, maKh: null, maSales: "KH00045", phuTrach: null }}
        may={[]}
        tickets={[]}
        baoTri={[]}
        donHang={{ kieu: "co", ds: [] }}
        sales={{ coCskh: false, taoCskh: true, kenh: "KOL", sua: { initial: { name: "Khách Sales", phone: "0900000001" } as CustomerInput, kenh: [], nhanVien: [], khoaSheet: true } }}
      />
    </DsRoot>,
  );
  // ?tab=don (link cũ) → tab Đơn hàng.
  expect(screen.getByRole("tab", { name: "Đơn hàng" }).getAttribute("aria-selected")).toBe("true");
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Tổng quan" }));
  expect(screen.getByText("0900000001").closest("button")).toBeNull();
  // Sửa ở CÙNG panel "Chỉnh sửa thông tin" với khách CSKH; ô Sheet giữ thì khoá, ô của app thì mở.
  fireEvent.click(screen.getByRole("button", { name: "Chỉnh sửa" }));
  expect((screen.getByLabelText("SĐT") as HTMLInputElement).disabled).toBe(true);
  expect((screen.getByLabelText("Email") as HTMLInputElement).disabled).toBe(false);
  expect(screen.queryByRole("button", { name: "Xoá khách" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Huỷ" }));
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Máy & ticket" }));
  expect(screen.getByText("Khách này mới có bên Sales. Giao máy xong khách tự có hồ sơ CSKH.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Tạo hồ sơ CSKH" })).toBeTruthy();
});
