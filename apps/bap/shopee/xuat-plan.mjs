#!/usr/bin/env node
// Xuất plan giá từ artifact "Bảng giá Shopee – Facebook" ra shopee/gia-plan.json. Hai bên đọc file này:
//   - bản tin đơn (khách trả / GWT thực nhận so với plan)
//   - scripts/xuat-khuyen-mai.py → du-lieu/khuyen-mai.md cho Bắp trả lời giá (CHỈ cột khách thấy)
// gia-plan.json KHÔNG nằm trong git: plan đổi thì đẩy thẳng file lên Mac mini, không cần git pull.
// Bot trên Mac mini KHÔNG đọc được artifact → mỗi lần plan trong artifact đổi, một phiên Claude (Windows) làm:
//   1. ArtifactData list collection "datasets" (lấy url /_blob/<id> của "machine-pricing" và "filter-pricing" + updated.at)
//   2. Artifact read path=<id> cho từng blob → 2 file JSON
//   3. node shopee/xuat-plan.mjs <machine.json> <filter.json> <yyyy-mm-dd của updated.at>
//   4. sh scripts/day-gia-len-mac.sh   (chép gia-plan.json lên Mac mini + xuất lại khuyen-mai.md ngay)
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const hang = (f) => { const j = JSON.parse(readFileSync(f, 'utf8')); return Array.isArray(j) ? j : j.rows || j.data || j.results }
const so = (x) => { const n = Number(x); if (!Number.isFinite(n) || n <= 0) throw new Error(`số không hợp lệ: ${x}`); return n }
const pct = (x) => { const n = Number(x); if (!Number.isFinite(n) || n < 0 || n >= 100) throw new Error(`% không hợp lệ: ${x}`); return n }
const TRANG_THAI = ['ok', 'change', 'pending', 'hold'] // artifact: đã khớp app / đang đổi / chưa cài / giữ mức đang cài
const tt = (x) => { if (!TRANG_THAI.includes(x)) throw new Error(`trạng thái lạ: ${x}`); return x }

export function dungPlan(may, loi, capNhat) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(capNhat)) throw new Error('ngày cập nhật phải dạng yyyy-mm-dd')
  return { nguon: 'artifact "Bảng giá Shopee – Facebook"', cap_nhat: capNhat,
    may: may.map((r) => ({ ma: r.machine, dip: r.occasion, khach: so(r.shop_customer), nhan: so(r.shop_revenue), nhan_aff: so(r.shop_revenue_aff),
      goc_shopee: so(r.shopee_base), giam: pct(r.shop_pct), hannah_giam: pct(r.hannah_pct), hannah_ct: r.hannah_label || '',
      hannah_khach: so(r.hannah_customer), fb_goc: so(r.fb_base), fb_giam: pct(r.fb_pct), fb_gia: so(r.fb_price),
      qua: r.gift_detail || '', trang_thai: tt(r.status), ghi_chu: r.note || '' })),
    loi: loi.map((r) => ({ may: r.machine, loi: r.filter, khach: so(r.customer_sees), nhan: so(r.shop_revenue),
      goc_shopee: so(r.shopee_base), giam: pct(r.shopee_pct), sau_km: so(r.price_after), fb_gia: so(r.fb_price),
      trang_thai: tt(r.status), ghi_chu: r.note || '' })) }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [fMay, fLoi, capNhat] = process.argv.slice(2)
  if (!fMay || !fLoi || !capNhat) { console.error('cách dùng: node shopee/xuat-plan.mjs <machine.json> <filter.json> <yyyy-mm-dd>'); process.exit(2) }
  const p = dungPlan(hang(fMay), hang(fLoi), capNhat)
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'gia-plan.json'), JSON.stringify(p, null, 1) + '\n')
  console.log(`gia-plan.json: ${p.may.length} dòng máy, ${p.loi.length} dòng lõi, cập nhật ${capNhat}`)
}
