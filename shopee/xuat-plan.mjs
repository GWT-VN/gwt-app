#!/usr/bin/env node
// Xuất plan giá Shopee (khách trả / GWT thực nhận) từ artifact "Bảng giá Shopee – Facebook" ra shopee/gia-plan.json cho bản tin.
// Bot trên Mac mini KHÔNG đọc được artifact → mỗi lần plan trong artifact đổi, một phiên Claude (Windows) làm:
//   1. ArtifactData list collection "datasets" (lấy url /_blob/<id> của "machine-pricing" và "filter-pricing" + updated.at)
//   2. Artifact read path=<id> cho từng blob → 2 file JSON
//   3. node shopee/xuat-plan.mjs <machine.json> <filter.json> <yyyy-mm-dd của updated.at>  → commit + push, Mac mini git pull
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const hang = (f) => { const j = JSON.parse(readFileSync(f, 'utf8')); return Array.isArray(j) ? j : j.rows || j.data || j.results }
const so = (x) => { const n = Number(x); if (!Number.isFinite(n) || n <= 0) throw new Error(`số không hợp lệ: ${x}`); return n }

export function dungPlan(may, loi, capNhat) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(capNhat)) throw new Error('ngày cập nhật phải dạng yyyy-mm-dd')
  return { nguon: 'artifact "Bảng giá Shopee – Facebook" (cột Shop)', cap_nhat: capNhat,
    may: may.map((r) => ({ ma: r.machine, dip: r.occasion, khach: so(r.shop_customer), nhan: so(r.shop_revenue), nhan_aff: so(r.shop_revenue_aff) })),
    loi: loi.map((r) => ({ may: r.machine, loi: r.filter, khach: so(r.customer_sees), nhan: so(r.shop_revenue) })) }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [fMay, fLoi, capNhat] = process.argv.slice(2)
  if (!fMay || !fLoi || !capNhat) { console.error('cách dùng: node shopee/xuat-plan.mjs <machine.json> <filter.json> <yyyy-mm-dd>'); process.exit(2) }
  const p = dungPlan(hang(fMay), hang(fLoi), capNhat)
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'gia-plan.json'), JSON.stringify(p, null, 1) + '\n')
  console.log(`gia-plan.json: ${p.may.length} dòng máy, ${p.loi.length} dòng lõi, cập nhật ${capNhat}`)
}
