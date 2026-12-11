/**
 * Luật lint `gwt/khong-mau-tho` — CẤM màu thô của bảng màu Tailwind (`bg-slate-500`, `text-amber-700`, `border-red-200`…)
 * trong chuỗi class. Màu phải đi qua token DS (`text-muted-foreground`, `bg-(--color-background-warning-soft)`, Badge color…)
 * để sáng/tối và đổi theme đúng một chỗ.
 * Học từ Cloudflare Kumo (lint `no-primitive-colors`, CEO 03/12 "làm hết theo gợi ý"): luật DS đã có từ lâu nhưng không
 * có máy kiểm → đo 03/12 còn ~600 chỗ màu thô trong 49 file.
 * Ratchet: file đang vi phạm nằm trong `mau-tho-ton-dong.json` (miễn TẠM, sửa dần khi đụng tới màn đó — sửa xong thì xoá
 * khỏi danh sách); file mới / file ngoài danh sách vi phạm = lỗi.
 */

const BANG_MAU =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const THUOC_TINH =
  'bg|text|border|border-[trblxy]|ring|ring-offset|outline|fill|stroke|from|via|to|divide|placeholder|decoration|shadow|accent|caret'

/** Khớp một class màu thô, kể cả có tiền tố biến thể (`hover:`, `dark:`…) và đuôi độ mờ (`/50`). */
export const MAU_THO = new RegExp(
  `(?:^|[\\s"'\`:!])(?:${THUOC_TINH})-(?:${BANG_MAU})-(?:50|[1-9]00|950)(?:\\/\\d{1,3})?(?=$|[\\s"'\`!\\]])`,
  'g',
)

/** Các class màu thô trong một chuỗi (bỏ ký tự đầu nếu là dấu phân cách). */
export function timMauTho(chuoi) {
  return [...chuoi.matchAll(MAU_THO)].map((m) => m[0].replace(/^[\s"'`:!]/, ''))
}

const luat = {
  meta: {
    type: 'problem',
    docs: { description: 'Cấm màu thô bảng màu Tailwind — dùng token DS' },
    messages: {
      mauTho:
        'Màu thô "{{ten}}" — dùng token DS (vd text-muted-foreground, bg-(--color-background-warning-soft), Badge color). Xem ds/NGUON.md.',
    },
    schema: [],
  },
  create(context) {
    const bao = (node, chuoi) => {
      for (const ten of new Set(timMauTho(chuoi))) context.report({ node, messageId: 'mauTho', data: { ten } })
    }
    return {
      Literal(node) {
        if (typeof node.value === 'string') bao(node, node.value)
      },
      TemplateElement(node) {
        bao(node, node.value.cooked ?? node.value.raw)
      },
    }
  },
}

const plugin = { rules: { "khong-mau-tho": luat } }
export default plugin
