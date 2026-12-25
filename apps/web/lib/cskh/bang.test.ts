import { afterEach, describe, expect, it, vi } from 'vitest'
import { cotCskh, dongCskh, tenCotCskh } from './bang'

afterEach(() => vi.unstubAllEnvs())

describe('bảng CSKH theo nguồn', () => {
  it('MD: bảng serial giữ tên cột ST khi đọc, ghi bằng tên MD', () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    expect(cotCskh('serial_registry', 'serial, ten_noi_bo, trang_thai')).toBe('serial, ten_noi_bo:name, trang_thai:status')
    expect(dongCskh('serial_su_dung', { serial: 'S', luc: '2026-12-25', den_trang_thai: 'mkt' })).toEqual({ serial: 'S', occurred_at: '2026-12-25', to_status: 'mkt' })
    expect(cotCskh('v_installed_base', 'serial, cho_serial')).toBe('serial, cho_serial')
  })
  it('ST: giữ nguyên tên', () => {
    vi.stubEnv('CSKH_NGUON', '')
    expect(cotCskh('ticket_note', 'id, noi_dung')).toBe('id, noi_dung')
    expect(tenCotCskh('ticket_muc', 'loai')).toBe('loai')
    expect(dongCskh('ticket_note', { noi_dung: 'x' })).toEqual({ noi_dung: 'x' })
  })
  it('MD: select có alias về tên ST, lọc và ghi bằng tên MD, cột trùng tên giữ nguyên', () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    expect(cotCskh('ticket_note', 'id, noi_dung, tac_gia, created_at')).toBe('id, noi_dung:body, tac_gia:source_author, created_at')
    expect(tenCotCskh('v_doanh_so_cskh', 'thang')).toBe('month')
    expect(dongCskh('ticket_note_tep', { note_id: 'n', loai: 'image/png', tao_boi: null }))
      .toEqual({ note_id: 'n', mime_type: 'image/png', created_by: null })
    expect(dongCskh('ticket_muc', { ticket_code: 'T', loai: 'doi_may', so_tien: null }))
      .toEqual({ ticket_code: 'T', kind: 'doi_may', amount: null })
  })
})
