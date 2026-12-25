import type { ComponentType } from 'react'
import { KhoiFlow, KhoiFlowHang } from '../_khoi/khoi-flow'
import { KhoiFlowAnh, KhoiFlowAnhHang } from '../_khoi/khoi-flow-anh'
import { KhoiInlineCopy, KhoiInlineCopyHang } from '../_khoi/khoi-inline-copy'
import { KhoiMeter, KhoiMeterHang } from '../_khoi/khoi-meter'
import { KhoiTagInput, KhoiTagInputHang } from '../_khoi/khoi-tag-input'

/**
 * Đăng ký khối học từ Cloudflare Kumo (CEO 03/12 "làm hết theo gợi ý"): InlineCopy · Meter · TagInput · Flow.
 * Học HÀNH VI, giao diện theo DS GWT. Chưa có trên artifact DS — xem "Chờ đồng bộ lên artifact" trong `ds/NGUON.md`.
 */
export const KHOI_KUMO: Record<string, ComponentType> = {
  InlineCopy: KhoiInlineCopy,
  Meter: KhoiMeter,
  TagInput: KhoiTagInput,
  Flow: KhoiFlow,
  FlowAnh: KhoiFlowAnh,
}
export const HANG_KUMO: Record<string, ComponentType> = {
  'inline-copy': KhoiInlineCopyHang,
  meter: KhoiMeterHang,
  'tag-input': KhoiTagInputHang,
  flow: KhoiFlowHang,
  'flow-anh': KhoiFlowAnhHang,
}
