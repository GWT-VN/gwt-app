import Anthropic from '@anthropic-ai/sdk'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { docHop, docTep, guiCau, KET_MS, LoiBap } from './hoi-thoai'
import { cauLoi, sachLink, traLoi } from './tra-loi'
import { docMotBai, timBai, type Bai } from './tri-thuc'

/** DB giả tối thiểu: bảng = mảng dòng, đủ các phép lib/bap gọi. */
type Dong = Record<string, unknown>
function dbGia(bang: Record<string, Dong[]>) {
  const from = (ten: string) => {
    const loc: ((d: Dong) => boolean)[] = []
    let them: Dong[] | null = null
    let sua: Dong | null = null
    let mot = false
    let nguoc = false
    const q: Record<string, unknown> = {}
    const noi = (f: (...a: never[]) => void) => (...a: never[]) => { f(...a); return q }
    Object.assign(q, {
      select: noi(() => {}), limit: noi(() => {}),
      order: noi((_c: string, o?: { ascending: boolean }) => { nguoc = o?.ascending === false }),
      eq: noi((c: string, v: unknown) => { if (!c.includes('.')) loc.push((d) => d[c] === v) }),
      neq: noi((c: string, v: unknown) => { loc.push((d) => d[c] !== v) }),
      is: noi((c: string, v: unknown) => { loc.push((d) => (d[c] ?? null) === v) }),
      not: noi((c: string) => { loc.push((d) => d[c] != null) }),
      in: noi((c: string, v: unknown[]) => { loc.push((d) => v.includes(d[c])) }),
      gt: noi((c: string, v: string) => { loc.push((d) => String(d[c]) > v) }),
      insert: noi((d: Dong | Dong[]) => { them = [d].flat() }),
      update: noi((d: Dong) => { sua = d }),
      maybeSingle: noi(() => { mot = true }), single: noi(() => { mot = true }),
      then: (ok: (r: unknown) => unknown) => {
        const now = new Date().toISOString()
        let ra: Dong[]
        if (them) {
          ra = them.map((d) => ({ id: crypto.randomUUID(), updated_at: now, files: [], error: null, ...d }))
          ;(bang[ten] ??= []).push(...ra)
        } else {
          ra = (bang[ten] ?? []).filter((d) => loc.every((f) => f(d)))
          if (sua) ra.forEach((d) => Object.assign(d, sua, { updated_at: now }))
          if (nguoc) ra = [...ra].reverse()
        }
        return Promise.resolve({ data: mot ? (ra[0] ?? null) : ra, error: null }).then(ok)
      },
    })
    return q
  }
  const db = { from, rpc: async () => ({ data: [], error: null }), schema: () => db }
  return db as never
}
const NV = [{ email: 'An@gwt.vn', full_name: 'An', active: true, roles: ['wiki_reader'] }, { email: 'binh@gwt.vn', full_name: 'Bình', active: true, roles: [] }]
const CUOC_BINH = '11111111-1111-4111-8111-111111111111'

describe('hội thoại', () => {
  it('không mở, không hỏi tiếp được cuộc của người khác; người ngoài danh sách bị từ chối', async () => {
    const bang = { staff: NV, conversations: [{ id: CUOC_BINH, title: 'riêng', staff_email: 'binh@gwt.vn' }], messages: [{ id: 'm', conversation_id: CUOC_BINH, role: 'user', content: 'bí mật', status: 'done' }] }
    const h = await docHop('an@gwt.vn', CUOC_BINH, dbGia(bang))
    expect(h).toMatchObject({ duocDung: true, id: null, tin: [], ds: [] })
    await expect(guiCau('an@gwt.vn', CUOC_BINH, 'xem', dbGia(bang))).rejects.toBeInstanceOf(LoiBap)
    expect(bang.messages).toHaveLength(1)
    expect((await docHop('la@gwt.vn', undefined, dbGia(bang))).duocDung).toBe(false)
    expect(await docTep('la@gwt.vn', CUOC_BINH, dbGia(bang))).toBeNull()
  })

  it('ghi câu hỏi + chỗ trả lời; đang trả lời thì chặn câu sau; quá hạn thì coi như bị ngắt', async () => {
    const bang: Record<string, Dong[]> = { staff: NV }
    const g = await guiCau('an@gwt.vn', null, '  CTS20 giá?  ', dbGia(bang))
    expect(bang.conversations[0]).toMatchObject({ staff_email: 'An@gwt.vn', title: 'CTS20 giá?' })
    expect(bang.messages.map((m) => [m.role, m.status, m.content])).toEqual([['user', 'done', 'CTS20 giá?'], ['assistant', 'answering', '']])
    await expect(guiCau('an@gwt.vn', g.cuoc, 'nữa', dbGia(bang))).rejects.toThrow('đang trả lời')
    bang.messages[1].updated_at = new Date(Date.now() - KET_MS - 1000).toISOString()
    expect((await docHop('an@gwt.vn', g.cuoc, dbGia(bang))).tin[1]).toMatchObject({ tt: 'error', loi: expect.stringContaining('ngắt giữa chừng') })
    await expect(guiCau('an@gwt.vn', g.cuoc, 'nữa', dbGia(bang))).resolves.toMatchObject({ cuoc: g.cuoc })
  })

  it('câu rỗng hoặc quá dài bị từ chối', async () => {
    await expect(guiCau('an@gwt.vn', null, '   ', dbGia({ staff: NV }))).rejects.toBeInstanceOf(LoiBap)
    await expect(guiCau('an@gwt.vn', null, 'a'.repeat(8001), dbGia({ staff: NV }))).rejects.toBeInstanceOf(LoiBap)
  })
})

/** Một lượt trả lời của API dạng SSE. */
function sse(khoi: ({ text: string } | { ten: string; input: object })[], stop: string) {
  const ev: object[] = [{ type: 'message_start', message: { id: 'msg', type: 'message', role: 'assistant', model: 'claude-sonnet-5-6', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 5, output_tokens: 1 } } }]
  khoi.forEach((k, index) => {
    ev.push('text' in k
      ? { type: 'content_block_start', index, content_block: { type: 'text', text: '', citations: null } }
      : { type: 'content_block_start', index, content_block: { type: 'tool_use', id: `t${index}`, name: k.ten, input: {} } })
    ev.push({ type: 'content_block_delta', index, delta: 'text' in k ? { type: 'text_delta', text: k.text } : { type: 'input_json_delta', partial_json: JSON.stringify(k.input) } })
    ev.push({ type: 'content_block_stop', index })
  })
  ev.push({ type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 9 } }, { type: 'message_stop' })
  return new Response(ev.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } })
}

describe('trả lời', () => {
  afterEach(() => vi.restoreAllMocks())
  const chuanBi = async (email: string) => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const bang: Record<string, Dong[]> = {
      staff: NV, product_master: [],
      knowledge_docs: [{ slug: 'wiki/clo-du', title: 'Clo dư', hang: 'A', content_md: 'Clo dư là lượng clo còn lại.', thay_boi: null }],
    }
    return { bang, g: await guiCau(email, null, 'clo dư là gì', dbGia(bang)) }
  }
  const chay = async (email: string, lan: (Response | (() => Response))[]) => {
    const { bang, g } = await chuanBi(email)
    const goi: { messages: { role: string; content: unknown }[]; [k: string]: unknown }[] = []
    const ai = new Anthropic({ apiKey: 'thu', maxRetries: 0, fetch: async (_u, o) => { goi.push(JSON.parse(String(o?.body))); const r = lan[goi.length - 1]; return typeof r === 'function' ? r() : r } })
    await traLoi({ email, ...g, trang: '/wiki/clo-du' }, dbGia(bang), ai)
    return { goi, tin: bang.messages[1] }
  }
  const TIM = () => sse([{ ten: 'tim_tri_thuc', input: { tu_khoa: 'clo du' } }], 'tool_use')

  it('gọi công cụ, đưa kết quả lại cho model, ghi câu trả lời xong', async () => {
    const { goi, tin } = await chay('an@gwt.vn', [TIM(), sse([{ text: 'Clo còn lại. (nguồn: wiki/clo-du)' }], 'end_turn')])
    expect(tin).toMatchObject({ status: 'done', content: 'Clo còn lại. (nguồn: wiki/clo-du)' })
    expect(goi).toHaveLength(2)
    expect(goi[0]).toMatchObject({ model: 'claude-sonnet-5-6', fallbacks: 'default' })
    expect(JSON.stringify(goi[0].messages)).toMatch(/An · .* · trang \/wiki\/clo-du/)
    expect(JSON.stringify(goi[1].messages.at(-1))).toContain('Clo dư là lượng clo còn lại')
  })

  it('mọi nhân viên đều được tra bài wiki (CEO 25/12), không cần vai wiki_reader', async () => {
    const { goi } = await chay('binh@gwt.vn', [TIM(), sse([{ text: 'Clo còn lại.' }], 'end_turn')])
    expect(JSON.stringify(goi[1].messages.at(-1))).toContain('Clo dư là lượng clo còn lại')
  })

  it('API lỗi, bị từ chối, hoặc rỗng → câu báo lỗi, không treo ở đang trả lời', async () => {
    const het = () => Response.json({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }, { status: 400 })
    expect((await chay('an@gwt.vn', [het])).tin).toMatchObject({ status: 'error', error: expect.stringContaining('hết credit') })
    expect((await chay('an@gwt.vn', [sse([{ text: 'nửa' }], 'refusal')])).tin).toMatchObject({ status: 'error', content: '' })
    expect((await chay('an@gwt.vn', [sse([], 'end_turn')])).tin).toMatchObject({ status: 'error' })
    expect(cauLoi(new Error('postgres://bi-mat'))).toBe('Bắp gặp lỗi. Hỏi lại giúp em.')
  })
})

describe('tri thức', () => {
  const ds: Bai[] = [
    { slug: 'wiki/a', title: 'Lõi PCF', hang: 'C', md: 'Thay lõi mỗi 6 tháng.' },
    { slug: 'san-pham/CTS20NG', title: 'CTS20', hang: null, md: 'Máy để bàn. Lõi PCF.' },
  ]
  it('tìm không dấu, đủ mọi từ, bài trúng tiêu đề đứng trước; đọc theo slug', () => {
    expect(timBai(ds, 'loi pcf').split('\n')[0]).toBe('• wiki/a — Lõi PCF (hạng C)')
    expect(timBai(ds, 'lõi inox')).toContain('Không thấy')
    expect(docMotBai(ds, '/wiki/a')).toContain('6 tháng')
    expect(docMotBai(ds, 'wiki/khong-co')).toContain('Không thấy bài')
  })
})

it('câu trả lời lưu xuống không còn ảnh, link ngoài (ERP đọc chung hội thoại và bấm được link)', () => {
  expect(sachLink('Xem [TK-1](/ticket/TK-1?a=1&b=2) nhé')).toBe('Xem [TK-1](/ticket/TK-1?a=1&b=2) nhé')
  const xau = ['![x](https://xau.example/?d=1)', '[a](https://xau.example)', '[a](//xau.example)', '[a](/\\xau.example)', '[a](/&#47;xau.example)', '[a](&#104;ttps://xau.example)',
    '<https://xau.example>', 'https://xau.example/a?b', 'www.xau.example/a', '[a][1]\n\n[1]: https://xau.example', '[a](https://xau.example/dang-viet-do']
  for (const x of xau) expect(sachLink(x), x).not.toMatch(/xau\.example/)
})
