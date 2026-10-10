// Cài đặt đổi được qua Discord (Dũng 2026-10-10): mỗi cài đặt một file JSON nhỏ, đổi bằng luồng duyệt chung
// (de_xuat_sua_shop → Reply "xác nhận", duyet.mjs). Tính năng khai cài đặt bằng thaoTacCaiDat — không tự viết kiểm/ghi/so lại.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

// File chưa có → macDinh (bot chạy như trước khi có cài đặt). File hỏng / sai dạng → hong (mặc định = macDinh; cài đặt
// về quyền truyền giá trị chặt hơn để hỏng thì đóng lại chứ không mở ra).
export function caiDat(file, macDinh, hopLe = () => true, hong = macDinh) {
  return {
    doc: () => {
      let chu; try { chu = readFileSync(file, 'utf8') } catch { return macDinh }
      try { const v = JSON.parse(chu); if (hopLe(v)) return v } catch {}
      return hong
    },
    ghi: (v) => { mkdirSync(dirname(file), { recursive: true }); const tam = `${file}.tam`; writeFileSync(tam, JSON.stringify(v) + '\n'); renameSync(tam, file) },
  }
}

// loai: tên thao tác · cd: {doc, ghi} · doi(t, hienTai) → { loi } | { gia_tri } · ten(v): chữ hiển thị
// chi: Set id Discord DUY NHẤT được đề xuất + xác nhận (vd danh sách người sửa chỉ anh Dũng đổi) — duyet.mjs kiểm.
export function thaoTacCaiDat({ loai, cd, doi, ten, tieuDe, ghiChu = '', canhBao = () => [], chi = null }) {
  const o = {
    async [loai](t, ctx) { // ctx.tinYeuCau: tin Discord của người yêu cầu (chỉ có lúc đề xuất)
      const cu = cd.doc()
      const r = doi(t, cu, ctx); if (r.loi) return r
      return { moc: JSON.stringify(cu), mo_ta: `${tieuDe}: ${ten(cu)} → ${ten(r.gia_tri)}${ghiChu ? ` (${ghiChu})` : ''}`,
        canh_bao: canhBao(r.gia_tri, cu), chi, cai_dat: true,
        docMoc: async () => JSON.stringify(cd.doc()), chay: async () => { cd.ghi(r.gia_tri) },
        traLoi: () => `Đã đổi ✅ ${tieuDe}: ${ten(r.gia_tri)}` }
    },
  }
  o[loai].chi = chi // duyet kiểm người TRƯỚC khi chạy thao tác (lời từ chối nói đúng lý do: không có quyền)
  return o
}
