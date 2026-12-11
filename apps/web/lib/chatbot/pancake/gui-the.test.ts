// chép từ GWT-ERP tests/chatbot/pancake-gui-the.test.ts @4996009
import { describe, expect, it, vi } from "vitest";

import { dungMucGuiThe, gopChu, guiThe, type MucGui } from "./gui-the.ts";
import { tinCuaThe } from "./the-tra-loi.ts";
import { DAU_BOT } from "./loc.ts";
import { CHO_GIUA_TIN_MS } from "./gui-the.ts";

// Spec 2026-10-26 gửi thẻ §4.3: mỗi tin đã chọn = chữ (kết DAU_BOT) rồi ảnh; chuẩn bị đủ ảnh TRƯỚC, hỏng một ảnh thì không gửi gì.
const TEP = { ten: "a.jpg", kieu: "image/jpeg", du: new Uint8Array([1]) };
const deps = (o: Partial<Parameters<typeof guiThe>[1]> = {}) => {
  const vet: string[] = [];
  const d = {
    taiAnh: vi.fn(async () => TEP),
    taiLenAnh: vi.fn(async () => { vet.push("taiLen"); return `ct${vet.length}`; }),
    gui: vi.fn(async () => { vet.push("gui"); return `m${vet.length}`; }),
    guiAnh: vi.fn(async () => { vet.push("guiAnh"); return `m${vet.length}`; }),
    nghi: vi.fn(async (ms: number) => { vet.push(`nghi${ms}`); }),
    ...o,
  };
  return { d, vet };
};

describe("gửi một thẻ", () => {
  it("dungMucGuiThe: tin đã chọn → chữ (kết DAU_BOT) rồi ảnh của tin đó, nhãn ảnh nêu thẻ + số tin", () => {
    const [t] = tinCuaThe("hinhlapdat", [2]);
    expect(dungMucGuiThe("hinhlapdat", [2])).toEqual([
      { loai: "chu", chu: `${t.chu.trim()}${DAU_BOT}` },
      { loai: "anh", anh: t.anh, nhan: `${t.anh.length} ảnh — thẻ hinhlapdat tin 2` }, // số ảnh theo tệp xuất 2026-11-30 (7)
    ]);
    expect(dungMucGuiThe("CTS20playlist", [1]).map((m) => m.loai)).toEqual(["chu"]); // thẻ không ảnh → chỉ chữ
  });
  it("một ảnh không tải được → không gửi gì (kể cả chữ đứng trước), mã GUI_THE_ANH_HONG", async () => {
    const { d } = deps({ taiAnh: vi.fn(async (u: string) => (u.endsWith("x") ? null : TEP)) });
    const muc: MucGui[] = [{ loai: "chu", chu: "a" }, { loai: "anh", anh: ["u1", "u2x"], nhan: "2 ảnh" }];
    expect(await guiThe(muc, d, "c1")).toEqual({ daGui: [], ids: [], loi: "GUI_THE_ANH_HONG" });
    expect(d.gui).not.toHaveBeenCalled();
    expect(d.guiAnh).not.toHaveBeenCalled();
  });
  it("đẩy ảnh hỏng → không gửi gì, mã của lỗi đẩy ảnh", async () => {
    const { d } = deps({ taiLenAnh: vi.fn(async () => { throw new Error("GUI_ANH_HTTP_500"); }) });
    expect(await guiThe([{ loai: "chu", chu: "a" }, { loai: "anh", anh: ["u1"], nhan: "1 ảnh" }], d, "c1"))
      .toEqual({ daGui: [], ids: [], loi: "GUI_ANH_HTTP_500" });
    expect(d.gui).not.toHaveBeenCalled();
  });
  it("thành công: mọi ảnh đẩy lên trước (nghỉ 250 ms giữa các lần), rồi gửi theo thứ tự, nghỉ giữa các tin", async () => {
    const { d, vet } = deps();
    const muc: MucGui[] = [{ loai: "chu", chu: "a" }, { loai: "anh", anh: ["u1", "u2"], nhan: "2 ảnh" }, { loai: "chu", chu: "b" }];
    const kq = await guiThe(muc, d, "c1");
    expect(vet).toEqual(["taiLen", "nghi250", "taiLen", "gui", `nghi${CHO_GIUA_TIN_MS}`, "guiAnh", `nghi${CHO_GIUA_TIN_MS}`, "gui"]);
    expect(d.guiAnh).toHaveBeenCalledWith("c1", ["ct1", "ct3"]);
    expect(kq).toMatchObject({ daGui: muc, loi: null });
    expect(kq.ids).toHaveLength(3);
  });
  it("tin ảnh hỏng ở mục 2 → dừng, không gửi tiếp; daGui chỉ có mục 1", async () => {
    const { d } = deps({ guiAnh: vi.fn(async () => { throw new Error("GUI_KHACH_out_of_window"); }) });
    const muc: MucGui[] = [{ loai: "chu", chu: "a" }, { loai: "anh", anh: ["u1"], nhan: "1 ảnh" }, { loai: "chu", chu: "b" }];
    expect(await guiThe(muc, d, "c1")).toEqual({ daGui: [muc[0]], ids: ["m2"], loi: "GUI_KHACH_out_of_window" });
    expect(d.gui).toHaveBeenCalledTimes(1);
  });
  it("một tin > 30 ảnh → chặn ngay ở pha chuẩn bị: không đẩy ảnh, không gửi gì (review 2026-10-26)", async () => {
    const { d } = deps();
    const muc: MucGui[] = [{ loai: "chu", chu: "a" }, { loai: "anh", anh: Array.from({ length: 31 }, (_, i) => `u${i}`), nhan: "31 ảnh" }];
    expect(await guiThe(muc, d, "c1")).toEqual({ daGui: [], ids: [], loi: "GUI_ANH_QUA_30" });
    expect(d.taiLenAnh).not.toHaveBeenCalled();
    expect(d.gui).not.toHaveBeenCalled();
  });
});

describe("gopChu (chị Trang 2026-12-11: không nhiều bubble)", () => {
  const c = (chu: string): MucGui => ({ loai: "chu", chu: `${chu}${DAU_BOT}` });
  const a: MucGui = { loai: "anh", anh: ["u1"], nhan: "1 ảnh" };
  it("chữ liền nhau gom một tin, cách dòng trống, một dấu bot cuối; ảnh ngắt cụm", () => {
    expect(gopChu([c("Chào"), c("Em gửi"), a, c("Chốt 1"), c("Chốt 2")])).toEqual([c("Chào\n\nEm gửi"), a, c("Chốt 1\n\nChốt 2")]);
  });
  it("vượt trần tin Messenger → chia ở ranh giới đoạn", () => {
    const dai = "x".repeat(1000);
    expect(gopChu([c(dai), c(dai)])).toEqual([c(dai), c(dai)]);
  });
});
