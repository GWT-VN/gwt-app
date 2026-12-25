'use server'

import { guiYeuCauThayDoi } from '@/app/actions'
import { cauTrungSdt } from '@/lib/cskh/khach'
import { bangCskh, moiKhach, tenCotCskh } from '@/lib/cskh/bang'
import { doQuyen } from '@/lib/nen-tang/kiem-quyen'
import { requireStaff } from '@/lib/nen-tang/phien'
import { chuanHoaSdt } from '@/lib/sdt'
import { locVeTinh, themDiaChiPhu, themSdtPhu } from '@/lib/khach-lien-he'

/**
 * Sửa RIÊNG SĐT chính của khách (chip SĐT dưới tên khách — CEO 02/12). Không dùng `updateCustomer`: hàm đó ghi CẢ hồ sơ
 * (trường không truyền thành null). Luật giữ y như `updateCustomer`: chặn trùng 9 số cuối với khách khác; số hợp lệ → hạ
 * cờ cần xin SĐT + xoá ghi chú lỗi, xoá trắng / sai định dạng → bật cờ; đi hàng chờ duyệt như mọi lần sửa khách.
 */
/** Trường chữ sửa một mình được (đều nằm trong COT_CHO_PHEP.cs_customers của `guiYeuCauThayDoi`). */
export type TruongChuKhach =
  | 'full_name' | 'address' | 'province' | 'notes'
  | 'ten_cty' | 'mst' | 'dia_chi_cty' | 'sdt_cty' | 'email_cty' | 'nguoi_dai_dien' | 'chuc_vu_dai_dien'

/**
 * Sửa MỘT trường chữ của khách (ô trống bảng khách gõ tại chỗ; thẻ Cá nhân · Doanh nghiệp sửa tại dòng — CEO 02/12). Đi
 * hàng chờ duyệt như mọi lần sửa khách.
 */
export async function suaTruongKhach(id: string, truong: TruongChuKhach, giaTri: string) {
  await requireStaff()
  await doQuyen('cs.khach.sua')
  if (truong === 'full_name' && !giaTri.trim()) return { ok: false as const, error: 'Tên khách không được trống.' }
  return guiYeuCauThayDoi({ doi_tuong: 'cs_customers', ban_ghi_id: id, loai: 'sua', payload: { [truong]: giaTri.trim() || null } })
}

/**
 * Đặt SĐT mặc định (ô tick "Mặc định" ở thẻ Cá nhân — CEO 02/12). Số mặc định = `primary_phone` của khách (bảng khách tổng
 * hiện số này); SĐT phụ nằm ở `customer_contacts`. Số mặc định CŨ ở lại thành SĐT phụ: chưa có dòng liên hệ nào mang số đó
 * thì thêm một dòng (không tên) — ghi NGAY, trước khi đổi số chính, để dù đổi số chính phải chờ duyệt cũng không mất số cũ.
 * Đổi số chính đi đúng đường `suaSdtChinh` (chặn trùng, hàng chờ duyệt).
 */
export async function datSdtMacDinh(id: string, sdt: string) {
  await requireStaff()
  await doQuyen('cs.khach.sua')
  const { data: kh } = await bangCskh('cs_customers').select('primary_phone, ma_kh').eq('id', id).maybeSingle()
  const cu = (kh as { primary_phone: string | null; ma_kh: string | null } | null)?.primary_phone?.trim()
  if (cu && cu !== sdt.trim()) {
    // ponytail: so khớp chuỗi đúng y — số lưu khác định dạng (dấu cách…) có thể đẻ thêm một dòng trùng; chuẩn hoá khi gặp thật.
    const { data: co } = await bangCskh('customer_contacts').select('id').or(locVeTinh(kh?.ma_kh ?? null, id)).eq('phone', cu).limit(1)
    if (!co?.length) {
      const r = await themSdtPhu({ customer_id: id, ma_kh: kh?.ma_kh, phone: cu, nguon: 'cskh' })
      if (!r.ok) return { ok: false as const, error: r.error }
    }
  }
  return suaSdtChinh(id, sdt)
}

/**
 * Đặt địa chỉ mặc định — y `datSdtMacDinh`: địa chỉ mặc định = `address` của khách; địa chỉ mặc định CŨ ở lại thành địa chỉ
 * phụ loại "Nhà" (giữ tỉnh) nếu chưa có dòng nào mang đúng chữ đó; rồi đổi `address` qua hàng chờ duyệt.
 */
export async function datDiaChiMacDinh(id: string, diaChi: string) {
  await requireStaff()
  await doQuyen('cs.khach.sua')
  const { data: kh } = await bangCskh('cs_customers').select('address, province, ma_kh').eq('id', id).maybeSingle()
  const k = kh as { address: string | null; province: string | null; ma_kh: string | null } | null
  const cu = k?.address?.trim()
  if (cu && cu !== diaChi.trim()) {
    const { data: co } = await bangCskh('customer_addresses').select('id').or(locVeTinh(k?.ma_kh ?? null, id)).eq(tenCotCskh('customer_addresses', 'dia_chi'), cu).limit(1)
    if (!co?.length) {
      const r = await themDiaChiPhu({ customer_id: id, ma_kh: k?.ma_kh, dia_chi: cu, loai: 'nha', tinh: k?.province, nguon: 'cskh' })
      if (!r.ok) return { ok: false as const, error: r.error }
    }
  }
  return guiYeuCauThayDoi({ doi_tuong: 'cs_customers', ban_ghi_id: id, loai: 'sua', payload: { address: diaChi.trim() || null } })
}

export async function suaSdtChinh(id: string, sdtRaw: string) {
  await requireStaff()
  await doQuyen('cs.khach.sua')
  const sdt = sdtRaw.trim() || null
  if (sdt) {
    const { cuoi9, hopLe } = chuanHoaSdt(sdt)
    if (hopLe) {
      const { data: trung } = await moiKhach()
        .select('id')
        .neq('trang_thai', 'da_xoa')
        .neq('id', id)
        .ilike('primary_phone', `%${cuoi9}`)
        .limit(1)
      if (trung && trung.length) return { ok: false as const, error: await cauTrungSdt((trung[0] as { id: string }).id) }
    }
  }
  const dung = !!sdt && /^0\d{9,10}$/.test(sdt)
  const payload: Record<string, unknown> = { primary_phone: sdt, needs_phone: !dung }
  if (dung) payload.notes = null
  return guiYeuCauThayDoi({ doi_tuong: 'cs_customers', ban_ghi_id: id, loai: 'sua', payload })
}
