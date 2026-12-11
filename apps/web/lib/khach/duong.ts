/** Trang KH = chỗ DUY NHẤT xem một ticket (CEO 30/11 "quy về 1 trang KH có đủ các tab"): tab Ticket, ticket đang xem mở sẵn.
 *  File thường (không 'use client') để cả server (redirect /ticket/[mã]) lẫn client gọi được. */
export const duongHoSoKhach = (id: string, ticket?: string) =>
  `/khach/${encodeURIComponent(id)}?tab=ticket${ticket ? `&ticket=${encodeURIComponent(ticket)}` : ''}`
