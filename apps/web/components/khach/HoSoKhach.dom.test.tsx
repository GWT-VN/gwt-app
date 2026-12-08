// @vitest-environment jsdom
import type { ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi, afterEach } from "vitest";
import type { Ticket } from "@/app/actions";
import type { DongLoiMay } from "@/lib/khach/thong-ke-loi";
import { duongHoSoKhach, HoSoKhach, type GhiChuKH, type MayHoSo } from "./HoSoKhach";
import type { KenhKhach } from "./NguonKhach";
import { DsRoot } from "@/components/ui/ds-root";

const { replace, sp } = vi.hoisted(() => ({
  replace: vi.fn(),
  sp: { v: "tab=ticket&ticket=T1", macDinh: false },
}));
// M5 "Máy & ticket" là bản mặc định từ 07/12; các test viết cho bản cũ (tab Ticket + tab Máy riêng) chạy với
// `variant=hien-tai` khi URL chưa chọn phương án. `sp.macDinh = true` = soi đúng bản mặc định (URL không variant).
afterEach(() => {
  sp.macDinh = false;
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }),
  usePathname: () => "/khach/K1",
  useSearchParams: () => {
    const u = new URLSearchParams(sp.v);
    if (!sp.macDinh && !u.has("variant")) u.set("variant", "hien-tai");
    return u;
  },
}));
// Phần thân lần lỗi kéo server action — test này chỉ soi khung hồ sơ.
vi.mock("@/app/ticket/_danh-sach/ds-f", () => ({ TT: [], laKhan: (t: { khan?: boolean; state?: string }) => !!t.khan && t.state === "Open" }));
const { ganKenh } = vi.hoisted(() => ({
  ganKenh: vi.fn(async () => ({ ok: true as const })),
}));
vi.mock("@/app/actions", () => ({ ganKenh }));
// Tiêu đề panel ticket sửa loại lỗi (xem-nhanh-f → sua-ticket → loi-actions, server-only) — chặn khỏi môi trường DOM.
vi.mock("@/app/ticket/loi-actions", () => ({}));
// Ô trạng thái dùng chung (TrangThaiTicket) chỉ đọc ở hồ sơ khách — chặn đường lưu (server action) khỏi môi trường DOM.
vi.mock("@/app/ticket/_danh-sach/luu-ticket", () => ({
  luuTicket: vi.fn(),
  luuTrangThai: vi.fn(),
}));
vi.mock("@/components/ticket/HopDongTicket", () => ({
  useHopDong: () => ({ moHop: vi.fn(), hop: null }),
}));
vi.mock("@/app/ticket/_danh-sach/the-lan", () => ({ DsTheLan: () => null }));
const { lanProps } = vi.hoisted(() => ({
  lanProps: [] as { t: { ticket_code: string }; serial?: string }[],
}));
vi.mock("@/app/ticket/_danh-sach/the-tab", () => ({
  LanLoiThat: (p: { t: { ticket_code: string }; serial?: string }) => (
    lanProps.push(p),
    null
  ),
  NhatKyThat: () => null,
  VatTuThat: () => null,
  TicketKhacThat: () => null,
  ViecDaGan: () => null,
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
    chiTiet?: { ma: string; node: ReactNode };
    ghiChu?: GhiChuKH[];
    sdt?: string;
    diaChi?: string;
    demo?: boolean;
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
        chiTiet={p.chiTiet}
        ghiChu={p.ghiChu}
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

test("không ?variant → bản mặc định M5: tab Máy gộp vào \"Máy & ticket\" (CEO 07/12)", () => {
  sp.v = "tab=ticket";
  sp.macDinh = true;
  mo();
  const tabs = screen.getAllByRole("tab").map((x) => x.textContent);
  expect(tabs).toContain("Máy & ticket");
  expect(tabs).not.toContain("Máy");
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

test("ba tab cố định; tab Ticket = một thẻ cho mỗi máy, không còn module Máy & lỗi / Ticket riêng", () => {
  const { container } = mo();
  const tabs = screen.getByRole("tablist", { name: "Phần hồ sơ khách" });
  expect(
    within(tabs)
      .getAllByRole("tab")
      .map((t) => t.textContent),
  ).toEqual([
    "Tổng quan",
    "Ticket",
    "Máy",
    "Đơn hàng",
    "Insight",
  ]);
  expect(
    within(tabs)
      .getByRole("tab", { name: "Ticket" })
      .getAttribute("aria-selected"),
  ).toBe("true");
  const the = container.querySelectorAll('[data-module="may-ticket"]');
  expect(the).toHaveLength(2);
  expect(theMay(container, "S1").textContent).toContain("CTS20");
  // Đầu thẻ: tên + serial (nút gập), BH + số ticket ở thaoTac; chip lỗi nằm ở THÂN (Lỗi đã báo).
  const dau = theMay(container, "S1").querySelector("button")!;
  expect(dau.textContent).toBe("CTS20 S1");
  expect(theMay(container, "S1").firstElementChild!.textContent).toContain(
    "2 ticket",
  );
  expect(theMay(container, "S1").firstElementChild!.textContent).not.toContain(
    "E3",
  );
  expect(theMay(container, "S1").querySelector("dl")!.textContent).toContain(
    "Lỗi đã báo",
  );
  expect(theMay(container, "S1").querySelector("dl")!.textContent).toContain(
    "E3 ×2",
  );
  // Dòng ticket trong thẻ máy không lặp tên máy.
  expect(
    theMay(container, "S1").querySelector('[data-ticket="T1"] button')!
      .textContent,
  ).not.toContain("CTS20");
  expect(theMay(container, "S2").textContent).toContain("GN610");
  expect(theMay(container, "S2").textContent).toContain("Chưa kích hoạt");
  expect(container.querySelector('[data-module="may-loi"]')).toBeNull();
  expect(container.querySelector('[data-module="ticket"]')).toBeNull();
  // Không có ticket không máy → không có thẻ "Chưa rõ máy".
  expect(
    container.querySelector('[data-module="may-ticket"][data-may=""]'),
  ).toBeNull();
  // Không còn ô chọn thứ tự xem cũ.
  expect(screen.queryByRole("button", { name: /trước/ })).toBeNull();
});

test("?ticket= của máy thứ 2 → thẻ máy 2 mở, máy 1 đóng, ticket đó mở", () => {
  sp.v = "tab=ticket&ticket=T3";
  const { container } = mo({
    tickets: [
      ticket("T1", "2026-11-20T02:00:00Z"),
      ticket("T3", "2026-11-01T02:00:00Z"),
    ],
    dongLoi: [dong("T1", "2026-11-20"), dong("T3", "2026-11-01", "S2")],
  });
  expect(theMay(container, "S2").getAttribute("data-state")).toBe("open");
  expect(theMay(container, "S1").getAttribute("data-state")).toBe("closed");
  expect(
    theMay(container, "S2")
      .querySelector('[data-ticket="T3"]')!
      .getAttribute("data-state"),
  ).toBe("open");
  sp.v = "tab=ticket&ticket=T1";
});

test("không ?ticket → thẻ máy đầu mở, ticket mới nhất của nó mở", () => {
  sp.v = "tab=ticket";
  const { container } = mo();
  expect(theMay(container, "S1").getAttribute("data-state")).toBe("open");
  expect(theMay(container, "S2").getAttribute("data-state")).toBe("closed");
  expect(
    theMay(container, "S1")
      .querySelector('[data-ticket="T2"]')!
      .getAttribute("data-state"),
  ).toBe("open");
  expect(
    theMay(container, "S1")
      .querySelector('[data-ticket="T1"]')!
      .getAttribute("data-state"),
  ).toBe("closed");
  sp.v = "tab=ticket&ticket=T1";
});

test('ticket báo 2 máy có ở cả hai thẻ; ticket không máy → thẻ "Chưa rõ máy" cuối', () => {
  const { container } = mo({
    tickets: [
      ticket("T1", "2026-11-01T02:00:00Z"),
      ticket("T9", "2026-11-25T02:00:00Z"),
    ],
    dongLoi: [dong("T1", "2026-11-01"), dong("T1", "2026-11-01", "S2")],
  });
  // Thẻ gập không render thân → bấm đầu thẻ để mở.
  const moThe = (el: Element) =>
    el.getAttribute("data-state") === "closed" &&
    fireEvent.click(el.querySelector("button")!);
  const the = [...container.querySelectorAll('[data-module="may-ticket"]')];
  the.forEach(moThe);
  expect(
    theMay(container, "S1").querySelector('[data-ticket="T1"]'),
  ).toBeTruthy();
  expect(
    theMay(container, "S2").querySelector('[data-ticket="T1"]'),
  ).toBeTruthy();
  const chuaRo = the.at(-1)!;
  expect(chuaRo.getAttribute("data-may")).toBe("");
  expect(chuaRo.textContent).toContain("Chưa rõ máy");
  expect(chuaRo.querySelector('[data-ticket="T9"]')).toBeTruthy();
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
  sp.macDinh = true; // Tổng quan giống nhau mọi phương án — soi URL thật (không variant chèn thêm)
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
  expect(replace).toHaveBeenLastCalledWith("/khach/K1?tab=thong-tin&ticket=T1", { scroll: false });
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

test("Sản phẩm đã mua = DS Table vẻ thường (khuôn tab Đơn hàng) chỉ mã máy + serial (CEO 03/12)", () => {
  sp.v = "tab=may";
  try {
    const { container } = mo({ may: [MAY[0], MAY[1]] });
    const bang = container.querySelector('[data-module="may"]')!;
    expect(bang.querySelector("table")!.getAttribute("data-variant")).toBe("thuong");
    expect([...bang.querySelectorAll("th")].map((x) => x.textContent)).toEqual(["Máy", "Serial", "Mở chi tiết"]);
    expect(bang.querySelectorAll("tr[data-may]")).toHaveLength(2);
  } finally {
    sp.v = "tab=ticket&ticket=T1";
  }
});

test("tab Máy gồm máy + Bảo trì định kỳ + Lõi lọc; link cũ ?tab=bao-tri mở tab Máy (CEO 03/12)", () => {
  try {
    sp.v = "tab=bao-tri";
    const c = mo().container;
    expect(
      screen.getByRole("tab", { name: "Máy" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(c.querySelector('[data-module="may"]')).toBeTruthy();
    expect(c.querySelector('[data-module="baotri"]')).toBeTruthy();
    // Thẻ thông tin KH chỉ ở tab Tổng quan (CEO 03/12).
    expect(c.querySelector('[data-module="ho-so"]')).toBeNull();
    // Lõi lọc = dữ liệu lõi của tab Insight (`chanDung.loi`); không truyền → không đọc được (≠ rỗng). Chi tiết: TabMay.dom.test.
    expect(
      c.querySelector('[data-module="loi-loc"]')!.textContent,
    ).toContain("Chưa đọc được lịch lõi");
  } finally {
    sp.v = "tab=ticket&ticket=T1";
  }
});

test("duongHoSoKhach → tab Ticket, ticket đang xem", () => {
  expect(duongHoSoKhach("K 1", "T1")).toBe("/khach/K%201?tab=ticket&ticket=T1");
  expect(duongHoSoKhach("K1")).toBe("/khach/K1?tab=ticket");
});

test('ticket có cả dòng lỗi có máy lẫn không máy → có ở thẻ máy và thẻ "Chưa rõ máy" (chip lỗi không máy)', () => {
  const { container } = mo({
    tickets: [ticket("T1", "2026-11-01T02:00:00Z")],
    dongLoi: [
      dong("T1", "2026-11-01"),
      {
        ...dong("T1", "2026-11-01", null),
        loi_code: "CHUA_PHAN_LOAI",
        loi_ten: null,
      },
    ],
  });
  const chuaRo = container.querySelector(
    '[data-module="may-ticket"][data-may=""]',
  )!;
  expect(chuaRo.textContent).toContain("Chưa rõ máy");
  fireEvent.click(chuaRo.querySelector("button")!);
  expect(chuaRo.querySelector('[data-ticket="T1"]')).toBeTruthy();
  expect(chuaRo.querySelector("dl")!.textContent).toContain(
    "Chưa phân loại ×1",
  );
  expect(
    theMay(container, "S1").querySelector('[data-ticket="T1"]'),
  ).toBeTruthy();
});

test('ticket đang mở → chi tiết ĐỦ do server dựng (chiTiet đúng mã); chưa tới → khung chờ, KHÔNG gọi LanLoiThat (action làm treo chuyển trang)', () => {
  sp.v = 'tab=ticket&ticket=T3'
  lanProps.length = 0
  const tk = [ticket('T1', '2026-11-20T02:00:00Z'), ticket('T3', '2026-11-01T02:00:00Z')]
  const dl = [dong('T1', '2026-11-20'), dong('T3', '2026-11-01', 'S2')]
  const { container, unmount } = mo({ tickets: tk, dongLoi: dl, chiTiet: { ma: 'T3', node: <p>CHI TIẾT T3</p> } })
  expect(container.querySelector('[data-ticket="T3"]')!.textContent).toContain('CHI TIẾT T3')
  unmount()
  sp.v = 'tab=ticket&ticket=T1'
  const c2 = mo({ tickets: tk, dongLoi: dl, chiTiet: { ma: 'T3', node: <p>CHI TIẾT T3</p> } }).container
  expect(c2.querySelector('[data-ticket="T1"] [aria-busy="true"]')).toBeTruthy()
  expect(c2.textContent).not.toContain('CHI TIẾT T3')
  expect(lanProps).toEqual([])
})

test('máy chờ serial: đầu thẻ tên + nhãn "Chờ serial" (không hiện mã tạm); thân có Serial "Chưa có · mã tạm"; máy thường không nhãn', () => {
  sp.v = "tab=ticket";
  const may = [MAY[0], { ...MAY[1], serial: "TAM202611001", cho_serial: true }];
  const { container, unmount } = mo({ may });
  const tam = theMay(container, "TAM202611001");
  fireEvent.click(tam.querySelector("button")!);
  const dau = tam.querySelector("button")!;
  expect(dau.textContent).toContain("GN610");
  expect(dau.textContent).toContain("Chờ serial");
  expect(dau.textContent).not.toContain("TAM202611001");
  const dl = tam.querySelector("dl")!.textContent;
  expect(dl).toContain("Serial");
  expect(dl).toContain("Chưa có");
  expect(dl).toContain("mã tạm TAM202611001");
  expect(theMay(container, "S1").textContent).not.toContain("Chờ serial");
  expect(
    theMay(container, "S1").querySelector("dl")!.textContent,
  ).not.toContain("mã tạm");
  unmount();
  // Sản phẩm đã mua: ô serial của máy chờ serial = nhãn + mã tạm; máy thường chỉ serial.
  sp.v = "tab=may";
  const bang = mo({ may }).container.querySelector('[data-module="may"]')!;
  expect(bang.textContent).toContain("Chờ serial");
  // Mã tạm không hiện chữ ở danh sách — nằm ở title của nhãn (CEO 03/12 "mã máy + Serial là đủ").
  expect(bang.querySelector('[title="mã tạm TAM202611001"]')).not.toBeNull();
  expect(bang.textContent!.match(/Chờ serial/g)).toHaveLength(1);
  sp.v = "tab=ticket&ticket=T1";
});

test('Sản phẩm đã mua: ô Serial có serial đầy đủ; máy chờ serial = nhãn, mã tạm ở title', () => {
  sp.v = "tab=may";
  try {
    const dai = "F00000214AW1N00040039";
    const { container } = mo({
      may: [
        { ...MAY[0], serial: dai },
        { ...MAY[1], serial: "TAM202611001", cho_serial: true },
      ],
    });
    const dong = [...container.querySelectorAll('[data-module="may"] tr[data-may]')];
    expect(dong[0].textContent).toContain(dai);
    expect(dong[1].querySelector('[title="mã tạm TAM202611001"]')).not.toBeNull();
  } finally {
    sp.v = "tab=ticket&ticket=T1";
  }
});

test('đầu thẻ máy: mã máy NGẮN "CTS20" (maMayNgan, như bảng ticket), tên đủ ở title — cả máy chờ serial', () => {
  const ten = "Máy lọc nước GE CTS20";
  const may = [
    { ...MAY[0], product_name: ten, internal_code: "GPUN-CTS20" },
    { ...MAY[1], serial: "TAM1", product_name: ten, cho_serial: true },
  ];
  const { container } = mo({ may });
  for (const serial of ["S1", "TAM1"]) {
    const dau = theMay(container, serial).querySelector("button")!;
    expect(dau.textContent).toMatch(/^CTS20/);
    expect(dau.textContent).not.toContain(ten);
    expect(dau.querySelector(`[title="${ten}"]`)!.textContent).toBe("CTS20");
  }
});

test('Ruling T1.5-b: dòng ticket ở thẻ "Chưa rõ máy" + "Sản phẩm đã mua" cũng hiện mã ngắn "CTS20", tên đủ ở title', () => {
  const ten = "Máy lọc nước GE CTS20";
  const t9 = {
    ...ticket("T9", "2026-11-25T02:00:00Z"),
    product_name: ten,
    internal_code: "GPUN-CTS20",
  } as Ticket;
  const { container, unmount } = mo({
    tickets: [ticket("T1", "2026-11-01T02:00:00Z"), t9],
    dongLoi: [dong("T1", "2026-11-01")],
  });
  const chuaRo = container.querySelector(
    '[data-module="may-ticket"][data-may=""]',
  )!;
  if (chuaRo.getAttribute("data-state") === "closed")
    fireEvent.click(chuaRo.querySelector("button")!);
  const dongT9 = chuaRo.querySelector('[data-ticket="T9"] button')!;
  expect(dongT9.textContent).toContain("CTS20");
  expect(dongT9.textContent).not.toContain(ten);
  expect(dongT9.querySelector(`[title="${ten}"]`)!.textContent).toBe("CTS20");
  unmount();
  sp.v = "tab=may";
  try {
    const bang = mo({
      may: [{ ...MAY[0], product_name: ten, internal_code: "GPUN-CTS20" }],
    }).container.querySelector('[data-module="may"]')!;
    expect(bang.textContent).not.toContain(ten);
    expect(bang.querySelector(`[title="${ten}"]`)!.textContent).toBe("CTS20");
  } finally {
    sp.v = "tab=ticket&ticket=T1";
  }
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
