import { test } from 'node:test'
import assert from 'node:assert/strict'
import { yeuCau, VI_DU, CHON_KHO, CHON_TINH_TRANG, huongDan, TAB_HUONG_DAN } from './dinh-dang-sheet.mjs'
import { TAB, docNhapKiemKe } from '../../shopee/kho-sheet.mjs'

const metaTrong = () => ({ sheets: [TAB_HUONG_DAN, ...Object.values(TAB).map((t) => t.ten)].map((ten, i) => ({ properties: { title: ten, sheetId: 100 + i } })) })
const loai = (rs, k) => rs.filter((r) => Object.keys(r)[0] === k)

test('không bao giờ ghi GIÁ TRỊ vào dòng tiêu đề tab bot (bot dựa vào dòng 1 để đồng bộ)', () => {
  const rs = yeuCau(metaTrong())
  for (const r of loai(rs, 'updateCells')) {
    const fields = r.updateCells.fields
    const laTabHd = r.updateCells.range?.sheetId === 100 || r.updateCells.start?.sheetId === 100
    if (!laTabHd) assert.equal(fields, 'note', `chỉ được ghi chú lên tiêu đề, gặp fields=${fields}`)
  }
})

test('mỗi tab bot: tô tiêu đề, cố định dòng 1, có lọc + dòng xen màu', () => {
  const rs = yeuCau(metaTrong())
  for (const [i, t] of Object.values(TAB).entries()) {
    const id = 101 + i
    assert.ok(loai(rs, 'repeatCell').some((r) => r.repeatCell.range.sheetId === id && r.repeatCell.range.startRowIndex === 0 && r.repeatCell.range.endRowIndex === 1), `${t.ten}: tiêu đề`)
    assert.ok(loai(rs, 'updateSheetProperties').some((r) => r.updateSheetProperties.properties.sheetId === id && r.updateSheetProperties.properties.gridProperties?.frozenRowCount === 1), `${t.ten}: cố định`)
    assert.ok(loai(rs, 'setBasicFilter').some((r) => r.setBasicFilter.filter.range.sheetId === id), `${t.ten}: lọc`)
    assert.ok(loai(rs, 'addBanding').some((r) => r.addBanding.bandedRange.range.sheetId === id), `${t.ten}: xen màu`)
    assert.equal(loai(rs, 'updateDimensionProperties').filter((r) => r.updateDimensionProperties.range.sheetId === id && r.updateDimensionProperties.range.dimension === 'COLUMNS').length, t.cot.length, `${t.ten}: độ rộng đủ cột`)
  }
})

test('chạy lại không chồng: xoá xen màu / tô màu điều kiện / khoá cũ trước khi thêm', () => {
  const meta = metaTrong()
  meta.sheets[1].bandedRanges = [{ bandedRangeId: 7 }]
  meta.sheets[1].conditionalFormats = [{}, {}]
  meta.sheets[1].protectedRanges = [{ protectedRangeId: 9, description: 'kho-bot: chỉ xem' }, { protectedRangeId: 10, description: 'của người khác' }]
  const rs = yeuCau(meta)
  assert.deepEqual(loai(rs, 'deleteBanding').map((r) => r.deleteBanding.bandedRangeId), [7])
  assert.equal(loai(rs, 'deleteConditionalFormatRule').filter((r) => r.deleteConditionalFormatRule.sheetId === 101).length, 2)
  assert.deepEqual(loai(rs, 'deleteProtectedRange').map((r) => r.deleteProtectedRange.protectedRangeId), [9], 'chỉ xoá khoá do lệnh này tạo')
  const xoaCuoi = Math.max(...rs.map((r, i) => (/^delete/.test(Object.keys(r)[0]) ? i : -1)))
  const themDau = rs.findIndex((r) => ['addBanding', 'addConditionalFormatRule', 'addProtectedRange'].includes(Object.keys(r)[0]))
  assert.ok(xoaCuoi < themDau, 'xoá trước, thêm sau')
})

test('khoá chỉ CẢNH BÁO (bot vẫn ghi được); tab Nháp kiểm kê + Hướng dẫn không khoá', () => {
  const rs = loai(yeuCau(metaTrong()), 'addProtectedRange').map((r) => r.addProtectedRange.protectedRange)
  assert.ok(rs.length > 0 && rs.every((p) => p.warningOnly === true))
  const ids = rs.map((p) => p.range.sheetId)
  assert.ok(!ids.includes(100) && !ids.includes(101 + Object.keys(TAB).indexOf('nhap_kk')))
})

test('ô chọn sẵn ở Nháp kiểm kê đúng các chữ bot nạp được', async () => {
  const rows = CHON_KHO.flatMap((kho) => CHON_TINH_TRANG.map((tt, i) => ['D1', kho, `S-${kho}-${i}`, 'CTD50NG', tt, '', '']))
  for (const kho of CHON_KHO) {
    const r = await docNhapKiemKe({ dsTab: async () => [TAB.nhap_kk.ten], doc: async (rg) => (rg.endsWith('1:H1') ? [TAB.nhap_kk.cot] : rows.filter((x) => x[1] === kho)), taoTab: async () => {}, ghiNhieu: async () => {} }, 'D1')
    assert.deepEqual(r.loi, [], `kho ${kho}`)
    assert.equal(r.dong.length, CHON_TINH_TRANG.length)
  }
  const dv = loai(yeuCau(metaTrong()), 'setDataValidation').map((r) => r.setDataValidation.rule.condition.values.map((v) => v.userEnteredValue))
  assert.deepEqual(dv, [CHON_KHO, CHON_TINH_TRANG])
})

test('mẫu tin trong Hướng dẫn đúng khuôn kênh kho NX: dòng đầu "<ngày> kho xuất/nhập/nhận", mỗi món có số lượng', () => {
  const DAU = /^\d{1,2}\/\d{1,2}\s*[-:]?\s*kho\s+(xuất|nhập|nhận)$/i, DOAN = /^kho\s+(xuất|nhập|nhận)$/i
  for (const v of VI_DU) {
    const dong = v.tin.split('\n')
    assert.match(dong[0], DAU, v.tin)
    for (const l of dong.slice(1)) if (!DOAN.test(l)) assert.match(l, /(:\s*\d+)|(^\d+\s+\S)/, `dòng hàng phải có số lượng: ${l}`)
    assert.ok(huongDan().some((d) => d.includes(v.tin)), `tin mẫu có trong tab Hướng dẫn`)
  }
})

test('tab Hướng dẫn: đầu tiên, ghi nội dung, không khoá cột bot', () => {
  const rs = yeuCau(metaTrong())
  assert.ok(loai(rs, 'updateSheetProperties').some((r) => r.updateSheetProperties.properties.sheetId === 100 && r.updateSheetProperties.properties.index === 0))
  assert.ok(loai(rs, 'updateCells').some((r) => r.updateCells.start?.sheetId === 100 && r.updateCells.fields.includes('userEnteredValue')))
})
