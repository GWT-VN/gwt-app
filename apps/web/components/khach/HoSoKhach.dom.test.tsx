// @vitest-environment jsdom
import type { ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import type { Ticket } from "@/app/actions";
import type { DongLoiMay } from "@/lib/khach/thong-ke-loi";
import { duongHoSoKhach, HoSoKhach, type MayHoSo } from "./HoSoKhach";
import type { KenhKhach } from "./NguonKhach";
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
vi.mock("@/app/ticket/_danh-sach/ds-f", () => ({ TT: [] }));
const { ganKenh } = vi.hoisted(() => ({
  ganKenh: vi.fn(async () => ({ ok: true as const })),
}));
vi.mock("@/app/actions", () => ({ ganKenh }));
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
  } = {},
) {
  return render(
    <DsRoot>
      <HoSoKhach
        demo={false}
        khach={{
          id: "K1",
          ten: "Khách thử",
          sdt: null,
          tinh: "Hà Nội",
          diaChi: null,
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
      />
    </DsRoot>,
  );
}
const theMay = (c: HTMLElement, serial: string) =>
  c.querySelector(`[data-module="may-ticket"][data-may="${serial}"]`)!;

test('đầu trang: đường dẫn "Khách hàng / <mã KH>" (chưa có trang trước → /khach-hang), không lặp dòng meta tỉnh · mã', () => {
  const { container } = mo({ maKh: "KH-2603-0053" });
  const nav = screen.getByRole("navigation", { name: "Đường dẫn" });
  expect(
    within(nav).getByRole("link", { name: "Khách hàng" }).getAttribute("href"),
  ).toBe("/khach-hang");
  expect(
    within(nav).getByText("KH-2603-0053").closest('[aria-current="page"]'),
  ).not.toBeNull();
  expect(
    container.querySelector('[data-slot="page-header"]')!.textContent,
  ).not.toContain("Hà Nội");
  mo();
  expect(
    screen.getAllByRole("navigation", { name: "Đường dẫn" })[1].textContent,
  ).toContain("Khách thử");
});

test("không ?tab → mở tab Thông tin (tab đầu, CEO 30/11)", () => {
  sp.v = "";
  mo();
  const tabs = screen.getByRole("tablist", { name: "Phần hồ sơ khách" });
  expect(
    within(tabs)
      .getByRole("tab", { name: "Thông tin" })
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
  ).toEqual(["Thông tin", "Bảo trì & lõi", "Ticket"]);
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

test("cột phải = nhóm thuộc tính (mọi tab): chỉ trường có dữ liệu, trường trống gập sau nút (học CRM, CEO 30/11)", () => {
  const { container, unmount } = mo();
  const cot = container.querySelector('[data-module="khach"]')!;
  expect(cot.className).toContain("min-[1200px]:col-start-2");
  const nhom = [...cot.querySelectorAll('[data-slot="the-gap"]')].map((x) =>
    x.getAttribute("data-module"),
  );
  expect(nhom).toEqual(["tt-lien-he", "tt-ban-hang", "tt-kenh", "tt-ca-nhan"]);
  // Kênh: một nguồn, không liệt kê từng nền tảng (CEO 30/11).
  fireEvent.click(
    within(
      cot.querySelector('[data-module="tt-kenh"]') as HTMLElement,
    ).getByRole("button", { name: /Hiện \d+ trường trống/ }),
  );
  expect(cot.querySelector('[data-module="tt-kenh"]')!.textContent).not.toMatch(
    /Facebook|Zalo|Shopee/,
  );
  const lienHe = cot.querySelector('[data-module="tt-lien-he"]')!;
  expect(lienHe.textContent).toContain("Hà Nội");
  expect(lienHe.textContent).not.toContain("Email");
  fireEvent.click(
    within(lienHe as HTMLElement).getByRole("button", {
      name: "Hiện 4 trường trống",
    }),
  );
  expect(lienHe.textContent).toContain("Email");
  expect(
    within(lienHe as HTMLElement)
      .getByRole("button", { name: "Ẩn trường trống" })
      .getAttribute("aria-expanded"),
  ).toBe("true");
  unmount();
  sp.v = "tab=thong-tin";
  const r = mo();
  const khoi = [
    ...r.container.querySelectorAll('[role="tabpanel"] [data-slot="the-gap"]'),
  ].map((x) => x.getAttribute("data-module"));
  expect(khoi).toEqual([
    "sap-toi",
    "ticket-gan-day",
    "may",
    "don-hang",
    "hoat-dong",
  ]);
  expect(
    r.container.querySelector('[data-module="diem-nhanh"]')!.textContent,
  ).toContain("Ticket đang mở");
  // Hoạt động gộp mới → cũ: T2 (20/11) trước T1 (01/11).
  const hd = r.container.querySelector(
    '[data-module="hoat-dong"]',
  )!.textContent!;
  expect(hd.indexOf("T2")).toBeLessThan(hd.indexOf("T1"));
  sp.v = "tab=ticket&ticket=T1";
});

test("Tổng quan: bấm ticket gần đây → sang tab Ticket, đúng ticket đó", () => {
  sp.v = "tab=thong-tin";
  replace.mockClear();
  const { container } = mo();
  fireEvent.click(
    within(
      container.querySelector('[data-module="ticket-gan-day"]') as HTMLElement,
    ).getByText("T1"),
  );
  expect(replace).toHaveBeenLastCalledWith("/khach/K1?tab=ticket&ticket=T1", {
    scroll: false,
  });
  expect(
    screen.getByRole("tab", { name: "Ticket" }).getAttribute("aria-selected"),
  ).toBe("true");
  expect(
    container.querySelector('[data-ticket="T1"]')!.getAttribute("data-state"),
  ).toBe("open");
  sp.v = "tab=ticket&ticket=T1";
});

test('Sản phẩm đã mua: máy có ảnh → <img alt=""> 32px bo radius-md; không ảnh → ô icon', () => {
  sp.v = "tab=thong-tin";
  const { container } = mo({
    may: [{ ...MAY[0], image_url: "https://anh.test/cts20.png" }, MAY[1]],
  });
  const bang = container.querySelector('[data-module="may"]')!;
  const anh = bang.querySelectorAll("img");
  expect(anh).toHaveLength(1);
  expect(anh[0].getAttribute("src")).toBe("https://anh.test/cts20.png");
  expect(anh[0].getAttribute("alt")).toBe("");
  expect(anh[0].className).toContain("size-8");
  expect(anh[0].className).toContain("rounded-(--radius-md)");
  expect(anh[0].className).toContain("object-cover");
  // Máy không ảnh giữ ô icon (span aria-hidden chứa svg).
  expect(bang.querySelectorAll('span[aria-hidden="true"] > svg')).toHaveLength(
    1,
  );
  sp.v = "tab=ticket&ticket=T1";
});

test("tab Bảo trì & lõi: Bảo trì + Lõi lọc chưa nối dữ liệu", () => {
  sp.v = "tab=bao-tri";
  const { container } = mo();
  expect(container.querySelector('[data-module="baotri"]')).toBeTruthy();
  expect(
    container.querySelector('[data-module="loi-loc"]')!.textContent,
  ).toContain("Chưa nối dữ liệu lõi");
  sp.v = "tab=ticket&ticket=T1";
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
  sp.v = "tab=thong-tin";
  const bang = mo({ may }).container.querySelector('[data-module="may"]')!;
  expect(bang.textContent).toContain("Chờ serial");
  expect(bang.textContent).toContain("TAM202611001");
  expect(bang.textContent!.match(/Chờ serial/g)).toHaveLength(1);
  sp.v = "tab=ticket&ticket=T1";
});

test('Sản phẩm đã mua: ô serial cắt "…" (truncate) + title = serial đầy đủ, cả mã tạm của máy chờ serial', () => {
  sp.v = "tab=thong-tin";
  const dai = "F00000214AW1N00040039";
  const { container } = mo({
    may: [
      { ...MAY[0], serial: dai },
      { ...MAY[1], serial: "TAM202611001", cho_serial: true },
    ],
  });
  const o = [
    ...container.querySelectorAll(
      '[data-module="may"] [data-cot="serial"] [title]',
    ),
  ];
  expect(o.map((x) => x.getAttribute("title"))).toEqual([dai, "TAM202611001"]);
  for (const x of o) expect(x.className).toContain("truncate");
  sp.v = "tab=ticket&ticket=T1";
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
  sp.v = "tab=thong-tin";
  try {
    const bang = mo({
      may: [{ ...MAY[0], product_name: ten, internal_code: "GPUN-CTS20" }],
    }).container.querySelector('[data-module="may"]')!;
    expect(bang.textContent).not.toContain(ten);
    expect(bang.querySelector(`[title="${ten}"]`)!.textContent).toBe("CTS20");
    // Mã nội bộ vẫn ở dòng dưới.
    expect(bang.textContent).toContain("GPUN-CTS20");
  } finally {
    sp.v = "tab=ticket&ticket=T1";
  }
});

test('Kênh bán hàng: dropdown (luôn hiện kể cả trống), kênh tự nhận ghi "· tự nhận"; chọn → ganKenh(khách, id)', async () => {
  sp.v = "tab=thong-tin";
  const ds = [
    { id: 1, channel_l1: "Ecom", channel_l2: "Shopee" },
    { id: 2, channel_l1: "Đại lý", channel_l2: "Hume" },
  ];
  const { container, unmount } = mo({ kenh: { ds, id: 1, tuDong: true } });
  const kenh = container.querySelector(
    '[data-module="tt-kenh"]',
  ) as HTMLElement;
  const o = within(kenh).getByRole("button", { name: /Sửa Kênh bán hàng/ });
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
  }).container.querySelector('[data-module="tt-kenh"]') as HTMLElement;
  expect(
    within(trong).getByRole("button", { name: /Sửa Kênh bán hàng/ })
      .textContent,
  ).toContain("Chưa có");
});
