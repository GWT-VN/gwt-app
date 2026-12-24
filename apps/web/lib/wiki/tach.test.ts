import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { slugTieuDe } from '@/components/marketing/Markdown'
import { ANH_MAY, SAN_PHAM, TAI_LIEU } from './data/san-pham'
import { doiSoPhan, type SanPham } from './kieu'
import { gomMay, TRANH, tranh } from './may'
import { bangMa, chuThuong, donBai, tachHoiDap } from './tach'

const ush10 = SAN_PHAM.find((s) => s.ma === 'ush10') as SanPham
const coTep = (src: string) => existsSync(`public${src}`)

test('tiêu đề viết hoa cả dòng → chữ thường, giữ viết tắt và mã; dòng thường không đổi', () => {
  expect(chuThuong('## 1. NGÀY ĐẦU TIÊN — SAU KHI LẮP XONG')).toBe('## 1. Ngày đầu tiên — sau khi lắp xong')
  expect(chuThuong('## 6. KẾT NỐI ỨNG DỤNG G+ LIFE')).toBe('## 6. Kết nối ứng dụng G+ Life')
  expect(chuThuong('## 2. 🔴 N1 — CẢNH BÁO AN TOÀN ĐIỆN & CHÁY NỔ')).toBe('## 2. 🔴 N1 — cảnh báo an toàn điện & cháy nổ')
  expect(chuThuong('### 2.1 Lấy nước nhiệt độ phòng')).toBe('### 2.1 Lấy nước nhiệt độ phòng')
})

test('hỏi đáp USH10: đủ 40 câu, neo cũ còn đúng, mục không có câu hỏi không bị rơi', () => {
  const nhom = tachHoiDap(doiSoPhan(ush10, 'hoi-dap'), slugTieuDe)
  const cau = nhom.flatMap((n) => n.cau)
  expect(cau.filter((c) => /^q\d+-/.test(c.neo))).toHaveLength(40)
  expect(nhom[0]).toMatchObject({ ten: 'Đọc trước' })
  expect(nhom.at(-1)!.ten).toBe('Tra nhanh')
  expect(nhom.map((n) => n.ten)).toContain('Nước nóng')
  expect(cau.some((c) => c.hoi.startsWith('Bảng cấm nói'))).toBe(true)
  expect(new Set(cau.map((c) => c.neo)).size).toBe(cau.length)
  // Bỏ mã nguồn cuối dòng nhưng không được nuốt dòng trống giữa "Ngắn" và "Đầy đủ".
  expect(cau.find((c) => c.neo.startsWith('q2-'))!.md).toMatch(/\n\n\*\*② Đầy đủ/)
})

test('mã trên vòi: chia đúng ba mức xử lý, không đưa mã cấm hướng dẫn', () => {
  const ma = Object.fromEntries(bangMa(ush10).map((m) => [m.ma, m.loai]))
  expect(ma).toMatchObject({ C1: 'thuong', EL: 'thuong', E4: 'tu-xu-ly', E7: 'ky-thuat', E8: 'ky-thuat' })
  expect(ma.SC).toBeUndefined()
})

test('bài tài liệu: bỏ tên bài, khối cảnh báo và mục lục thô, giữ nội dung', () => {
  const bai = TAI_LIEU.find((k) => k.khu === 'kien-thuc-nen')!.bai
  for (const b of bai) {
    const md = donBai(b.noiDung, slugTieuDe)
    expect(md, b.slug).not.toMatch(/^# |Hạng D — tài liệu nền/m)
    expect(md.length, b.slug).toBeGreaterThan(b.noiDung.length * 0.6 - 700)
  }
  expect(donBai('# A\n\nMục một\n\nMục hai\n\nCâu mở đầu.\n\n## Mục một\n\nx\n\n## 2. Mục hai\n\ny', slugTieuDe))
    .toBe('Câu mở đầu.\n\n## Mục một\n\nx\n\n## 2. Mục hai\n\ny')
})

test('ô số ở Tổng quan khớp dữ kiện 🟢 trong hồ sơ', () => {
  for (const n of ush10.noiBat!) {
    const f = ush10.facts.find((x) => x.ma === n.ma)!
    expect(f.congBo, n.ma).toBe('🟢')
    expect(f.giaTri, n.ma).toContain(String(n.so).replace('.', ','))
  }
})

test('mọi hình có tệp thật và nằm dưới tiêu đề có thật', () => {
  for (const sp of SAN_PHAM) {
    const neo = (phan: string) => new Set([...doiSoPhan(sp, phan).matchAll(/^#{1,6}\s+(.+?)\s*$/gm)].map((m) => slugTieuDe(m[1])))
    for (const h of sp.hinh ?? []) {
      expect(coTep(h.src), h.src).toBe(true)
      expect(neo(h.phan).has(h.sau), `${h.phan}#${h.sau}`).toBe(true)
    }
    for (const l of sp.loiTat ?? []) {
      const [, phan, sau] = l.den.match(/^phan\/([^#]+)#(.+)$/)!
      expect(coTep(l.src), l.src).toBe(true)
      expect(neo(phan).has(sau), l.den).toBe(true)
    }
  }
  for (const k of Object.keys(TRANH)) expect(coTep(tranh(k)!), k).toBe(true)
  for (const m of ANH_MAY) expect(coTep(`/wiki/may/${m}.webp`), m).toBe(true)
})

test('thư viện máy: gộp màu, có hồ sơ lên đầu, catalog lỗi vẫn còn máy có hồ sơ', () => {
  const d = (ma: string, ten: string, cap3: string) => ({ ma, ten, cap3 })
  const sp = [{ ma: 'ush10', ten: 'Máy lọc nước GE USH10', maNoiBo: 'U' }]
  const ra = gomMay([d('Z', 'Máy Z', 'La'), d('B', 'Máy C (màu đen)', 'Countertop'), d('W', 'Máy C (màu trắng)', 'Countertop'), d('U', 'Máy lọc nước GE USH10', 'Undersink')], sp, ['W'])
  expect(ra).toEqual([
    { ma: 'U', ten: 'Máy lọc nước GE USH10', mau: [], loai: 'am-tu', anh: undefined, href: '/wiki/san-pham/ush10' },
    { ma: 'B', ten: 'Máy C', mau: ['đen', 'trắng'], loai: 'de-ban', anh: '/wiki/may/W.webp', href: undefined },
    { ma: 'Z', ten: 'Máy Z', mau: [], loai: 'khac', anh: undefined, href: undefined },
  ])
  expect(gomMay([], sp, []).map((m) => m.href)).toEqual(['/wiki/san-pham/ush10'])
})
