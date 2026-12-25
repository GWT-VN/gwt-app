/** Mã nội bộ có ảnh chụp trong `public/wiki/may` — chép của `ANH_MAY` (test giữ hai bên khớp) để màn máy khỏi kéo cả kho bài Wiki. */
export const MA_CO_ANH = new Set([
  'CTD50NG', 'CTS10NW', 'CTS20NG', 'GPUN-4000XEN-G', 'GTEC-30A01-G', 'GTEF-30A01-G', 'GTEP-50A01-G', 'GTUN-5800EN-G', 'GTUN-8500XDS-G', 'GTUN-8600HP-G', 'WH30A',
])

/** Ảnh máy theo mã nội bộ; chưa có thì undefined (không mượn ảnh máy cùng tên khác màu). */
export const anhMay = (ma: string | null | undefined) => (ma && MA_CO_ANH.has(ma) ? `/wiki/may/${ma}.webp` : undefined)

/**
 * Ảnh cắt lớp thiết bị trong hệ lọc tổng (`public/thiet-bi`, cắt từ Drive GWT: "Bộ lớn (30A) - cắt lớp", "Bộ nhỏ (15A) - cắt lớp",
 * "SPM_GE-WH15A-ECO_Filter-3-PAC / PP"). Các ảnh cùng một tỉ lệ. UPF10 của hệ ECO nhìn theo lõi đang lắp.
 */
export function anhCatLop(ma: string | null, maLoi?: string | null) {
  const ten =
    maLoi?.match(/^LX-(PAC|PP)-/)?.[1].toLowerCase().replace(/^/, 'loi-') ??
    (/^GTEP-50/.test(ma ?? '') ? 'tien-loc' : ma?.match(/^GTE([FC])-(15|30)A/)?.slice(1).join('').replace(/^F(.+)$/, 'loc-$1a').replace(/^C(.+)$/, 'mem-$1a'))
  return ten && `/thiet-bi/${ten}.webp`
}
