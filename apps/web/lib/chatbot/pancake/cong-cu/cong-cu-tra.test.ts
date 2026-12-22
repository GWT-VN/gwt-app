import { beforeEach, describe, expect, it, vi } from "vitest";

import { taoCongCuTra } from "./cong-cu-tra.ts";
import { quenMasterdata } from "./masterdata.ts";

// Client Masterdata giả: rpc cho truy hồi, schema(...).from(...) cho alias / view api / sales.
function sbGia(o: { rpc?: (n: string, a: Record<string, unknown>) => unknown; bang?: Record<string, unknown[]>; alias?: unknown[]; ton?: { data: unknown; error: unknown } }) {
  const limit = vi.fn(async () => o.ton ?? { data: [], error: null });
  const schema = vi.fn((s: string) => ({
    from: (ten: string) => ({
      select: () => ({
        in: async () => ({ data: o.bang?.[ten] ?? [], error: null }),
        limit,
        then: (res: (v: { data: unknown; error: null }) => void) => res({ data: o.alias ?? [], error: null }),
      }),
    }),
    _s: s,
  }));
  return { sb: { rpc: vi.fn(async (n: string, a: Record<string, unknown>) => o.rpc?.(n, a)), schema } as never, schema, limit };
}

const VEC = Array.from({ length: 1536 }, () => 0.1);
const chuaFetch = globalThis.fetch;

describe("taoCongCuTra", () => {
  beforeEach(() => { quenMasterdata(); globalThis.fetch = chuaFetch; });

  it("traMay máy ngừng bán (B04) kèm dòng LƯU Ý NGỪNG BÁN, vẫn có số liệu", async () => {
    const { sb } = sbGia({
      alias: [{ alias_norm: "B04", internal_code: "B04" }],
      bang: {
        chatbot_price: [{ internal_code: "B04", product_name: "GE B04", gia_ban: 16950000 }],
        chatbot_machine_filter: [], chatbot_warranty: [], chatbot_promotion: [],
      },
    });
    const r = await taoCongCuTra(sb).traMay("b04");
    expect(r.startsWith("LƯU Ý: máy B04 đã NGỪNG BÁN")).toBe(true);
    expect(r).toContain("16.950.000 đ");
  });

  it("traMay máy đang bán: không có dòng LƯU Ý", async () => {
    const { sb } = sbGia({
      alias: [{ alias_norm: "CTS20", internal_code: "CTS20NG" }],
      bang: { chatbot_price: [{ internal_code: "CTS20NG", product_name: "GE CTS20", gia_ban: 1000000 }], chatbot_machine_filter: [], chatbot_warranty: [], chatbot_promotion: [] },
    });
    expect(await taoCongCuTra(sb).traMay("CTS20")).not.toContain("NGỪNG BÁN");
  });

  it("bangGia: gom giá các máy đang bán của nhóm", async () => {
    const { sb } = sbGia({
      alias: [{ alias_norm: "CTS20", internal_code: "CTS20NG" }],
      bang: { chatbot_price: [{ internal_code: "CTS20NG", product_name: "GE CTS20", gia_ban: 20000000 }], chatbot_machine_filter: [], chatbot_warranty: [], chatbot_promotion: [] },
    });
    const r = await taoCongCuTra(sb).bangGia("de_ban");
    expect(r).toContain("BẢNG GIÁ NIÊM YẾT MASTERDATA");
    expect(r).toContain("20.000.000 đ");
  });

  it("bangGia lọc tổng: đủ 4 bộ cả bản ECO, kèm loại nhà phù hợp (chị Trang 2026-12-08)", async () => {
    const may = ["WH15A", "WH15AECO", "WH30A", "WH30AECO"];
    const { sb } = sbGia({
      alias: may.map((m) => ({ alias_norm: m, internal_code: m })),
      bang: { chatbot_price: may.map((m, i) => ({ internal_code: m, product_name: `GE ${m}`, gia_ban: (i + 1) * 100000000 })), chatbot_machine_filter: [], chatbot_warranty: [], chatbot_promotion: [] },
    });
    const r = await taoCongCuTra(sb).bangGia("loc_tong");
    expect(r).toContain("WH15A");
    expect(r).toContain("WH30A");
    expect(r).toContain("WH15AECO");
    expect(r).toContain("WH30AECO");
    // luật chọn cỡ chị Trang 2026-12-11: nhà mặt đất theo số người (4 → 15A), chung cư theo số phòng vệ sinh; luôn kèm ECO
    expect(r).toMatch(/Nhà mặt đất[^\n]*từ 4 người trở xuống → WH15A, WH15A ECO; từ 5 người trở lên → WH30A, WH30A ECO/);
    expect(r).toMatch(/Chung cư: 2 phòng vệ sinh trở xuống → WH15A, WH15A ECO; từ 3 phòng vệ sinh → báo khách nên dùng WH30A/);
    expect(r).toMatch(/Luôn giới thiệu kèm bản ECO/);
    expect(await taoCongCuTra(sb).bangGia("de_ban")).not.toContain("PHÙ HỢP");
  });

  it("timTaiLieu: cắt câu 300 ký tự, gọi match_chunks_hybrid, trả tối đa 6 đoạn", async () => {
    vi.stubEnv("OPENAI_API_KEY", "k");
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ data: [{ embedding: VEC, index: 0 }] }), { status: 200 })) as never;
    const rows = Array.from({ length: 8 }, (_u, i) => ({ chunk_id: `c${i}`, document_id: "d", document_title: `T${i}`, content: `nội dung ${i}`, metadata: {}, score: 1 }));
    const rpc = vi.fn(() => ({ data: rows, error: null }));
    const { sb } = sbGia({ rpc });
    const ra = await taoCongCuTra(sb).timTaiLieu("x".repeat(500));
    vi.unstubAllEnvs();
    expect(ra).toHaveLength(6);
    expect(ra[0]).toEqual({ tieuDe: "T0", noiDung: "nội dung 0" });
    const args = (rpc.mock.calls[0] as unknown as [string, Record<string, unknown>]);
    expect(args[0]).toBe("match_chunks_hybrid");
    expect(args[1].p_query_text).toBe("x".repeat(300));
  });

  it("tonKho đọc sales.shopee_stocks; đọc hỏng → ném TON_KHO_DOC", async () => {
    const m = sbGia({ ton: { data: [{ item_name: "Máy", model_name: null, item_sku: "CTS20NG", model_sku: null, item_status: "NORMAL", stock: 1, synced_at: new Date().toISOString() }], error: null } });
    const cc = taoCongCuTra(m.sb);
    expect(await cc.tonKho("CTS20")).toContain("CTS20 — còn hàng");
    expect(m.schema).toHaveBeenCalledWith("sales");
    m.limit.mockResolvedValueOnce({ data: null, error: { message: "x" } } as never);
    await expect(cc.tonKho("CTS20")).rejects.toThrow("TON_KHO_DOC");
  });
});

describe("traMay kèm thông số", () => {
  beforeEach(() => { quenMasterdata(); });
  it("đọc đoạn Kích thước của tài liệu masterdata_sync đúng mã, nối sau số liệu", async () => {
    const { sb } = sbGia({
      alias: [{ alias_norm: "WH15A", internal_code: "WH15A" }],
      bang: { chatbot_price: [{ internal_code: "WH15A", product_name: "GE WH15A", gia_ban: 179950000 }], chatbot_machine_filter: [], chatbot_warranty: [], chatbot_promotion: [] },
    });
    const bang: Record<string, unknown[]> = {
      documents: [{ id: "d1", title: "Hệ thống lọc nước GE WH15A (WH15A)" }, { id: "d2", title: "Hệ thống lọc nước GE WH30A (WH30A)" }],
      chunks: [{ document_id: "d1", content: "Kích thước máy (Sâu×Rộng×Cao): 550×650×950 mm.", metadata: { elementIds: ["p1-e8"], headingPath: ["WH15A", "Kích thước & khối lượng"] } }],
    };
    const loc: string[][] = [];
    (sb as { from?: unknown }).from = (ten: string) => ({
      select: () => {
        const q = {
          eq: () => q,
          in: async (_c: string, ids: string[]) => { loc.push(ids); return { data: bang[ten], error: null }; },
          then: (res: (v: unknown) => void) => res({ data: bang[ten], error: null }),
        };
        return q;
      },
    });
    const r = await taoCongCuTra(sb).traMay("WH15A");
    expect(r).toContain("179.950.000 đ");
    expect(r).toContain("- Kích thước & khối lượng: Kích thước máy (Sâu×Rộng×Cao): 550×650×950 mm.");
    expect(loc).toEqual([["d1"]]);
  });

  it("đọc thông số hỏng thì vẫn trả số liệu máy như cũ", async () => {
    const { sb } = sbGia({
      alias: [{ alias_norm: "WH15A", internal_code: "WH15A" }],
      bang: { chatbot_price: [{ internal_code: "WH15A", product_name: "GE WH15A", gia_ban: 179950000 }], chatbot_machine_filter: [], chatbot_warranty: [], chatbot_promotion: [] },
    });
    const r = await taoCongCuTra(sb).traMay("WH15A");
    expect(r).toContain("179.950.000 đ");
    expect(r).not.toContain("THÔNG SỐ");
  });
});

describe("traMay kèm bài đã duyệt từ kênh nạp Discord", () => {
  beforeEach(() => { quenMasterdata(); });
  const bai = (title: string, md: string, doc_type: string | null = "san_pham") => ({ title, doc_type, content_md: md });
  const CTS20 = bai("CTS20: Lưu lượng ra vòi theo mức nhiệt", [
    "> Nạp bởi Anh Dũng · duyệt bởi Chị Trang · 2026-12-22 · tin gốc https://discord.com/channels/1/2/3", "",
    "Mã máy: CTS20", "", "- 0,26 L/phút là tốc độ lọc của lõi.", "- Nguồn điện: 220 V", "",
    "| Mức | 25 °C | 85 °C |", "|---|---|---|", "| Ra vòi (L/phút) | 1,5 | 0,55 |", "",
    "Xem thêm https://discord.com/channels/1/2/9", "**Nguồn:** ảnh do anh Dũng gửi (22/12/2026)",
  ].join("\n"));

  // Client giả trả NGUYÊN mọi dòng, không áp bộ lọc: code phải tự chặn noi_bo dù câu truy vấn có hỏng. `loc` ghi bộ lọc đã gọi.
  function sbNap(ma: string, ten: string, kq: { data: unknown; error: unknown } | "nem") {
    const { sb } = sbGia({
      alias: [{ alias_norm: ten, internal_code: ma }],
      bang: { chatbot_price: [{ internal_code: ma, product_name: `GE ${ten}`, gia_ban: 20000000 }] },
    });
    const loc: unknown[][] = [];
    (sb as { from?: unknown }).from = (bang: string) => {
      if (bang === "knowledge_docs" && kq === "nem") throw new Error("mất mạng");
      const q: Record<string, unknown> = { then: (res: (v: unknown) => void) => res(bang === "knowledge_docs" ? kq : { data: [], error: null }) };
      for (const f of ["select", "eq", "neq", "is", "in", "order"]) q[f] = (...a: unknown[]) => { if (bang === "knowledge_docs") loc.push([f, ...a]); return q; };
      return q;
    };
    return { cc: taoCongCuTra(sb), loc };
  }
  const tra = (ma: string, ten: string, ds: unknown[], hoi = ten) => sbNap(ma, ten, { data: ds, error: null }).cc.traMay(hoi);

  it("bài đúng máy: tên ngắn CTS20 khớp mã CTS20NG, giữ số liệu và bảng", async () => {
    const r = await tra("CTS20NG", "CTS20", [CTS20]);
    expect(r).toContain("20.000.000 đ");
    expect(r).toContain("CTS20: Lưu lượng ra vòi theo mức nhiệt");
    expect(r).toContain("0,26 L/phút là tốc độ lọc của lõi");
    expect(r).toContain("| Ra vòi (L/phút) | 1,5 | 0,55 |");
  });

  it("máy có mã nội bộ khác hẳn tên bán (GN610 → GPUN-4000XEN-G) vẫn khớp theo tên khách hỏi", async () => {
    expect(await tra("GPUN-4000XEN-G", "GN610", [bai("B", "Mã máy: GN610\n\n- ý riêng")])).toContain("ý riêng");
  });

  it("bài máy khác không lẫn vào, kể cả mã gần giống (CTS2, WH15A ↔ WH15A ECO)", async () => {
    const r = await tra("CTS20NG", "CTS20", [bai("A", "Mã máy: CTS10\n\n- cts10"), bai("B", "Mã máy: CTS2\n\n- cts2"), bai("C", "Có nhắc CTS20, không có dòng mã")]);
    expect(r).not.toContain("BÀI ĐÃ DUYỆT");
    quenMasterdata();
    const WH = [bai("Thường", "Mã máy: WH15A\n\n- bản thường"), bai("Eco", "Mã máy: WH15A ECO\n\n- bản eco")];
    const thuong = await tra("WH15A", "WH15A", WH);
    expect(thuong).toContain("- bản thường");
    expect(thuong).not.toContain("- bản eco");
    quenMasterdata();
    const eco = await tra("WH15AECO", "WH15AECO", WH);
    expect(eco).toContain("- bản eco");
    expect(eco).not.toContain("- bản thường");
  });

  it("bài noi_bo (và bài thiếu loại) không bao giờ ra, câu truy vấn cũng lọc sẵn", async () => {
    const { cc, loc } = sbNap("CTS20NG", "CTS20", { data: [bai("Nội bộ", "Mã máy: CTS20\n\n- bí mật", "noi_bo"), bai("Thiếu", "Mã máy: CTS20\n\n- thiếu loại", null)], error: null });
    const r = await cc.traMay("CTS20");
    expect(r).toContain("20.000.000 đ");
    expect(r).not.toMatch(/bí mật|thiếu loại|BÀI ĐÃ DUYỆT/);
    expect(loc).toEqual(expect.arrayContaining([["eq", "source", "discord_nap"], ["is", "thay_boi", null], ["neq", "doc_type", "noi_bo"]]));
  });

  it("bỏ dòng người nạp/duyệt, dòng Nguồn, link Discord; giữ dòng Nguồn điện", async () => {
    const r = await tra("CTS20NG", "CTS20", [CTS20]);
    expect(r).not.toMatch(/Anh Dũng|anh Dũng|Chị Trang|Nạp bởi|discord|Nguồn:/);
    expect(r).toContain("Nguồn điện: 220 V");
  });

  it("đọc bài nạp hỏng (lỗi DB hoặc ném) → vẫn trả số liệu như cũ", async () => {
    for (const kq of [{ data: null, error: { message: "x" } }, "nem"] as const) {
      quenMasterdata();
      const r = await sbNap("CTS20NG", "CTS20", kq).cc.traMay("CTS20");
      expect(r).toContain("20.000.000 đ");
      expect(r).not.toContain("BÀI ĐÃ DUYỆT");
    }
  });
});
