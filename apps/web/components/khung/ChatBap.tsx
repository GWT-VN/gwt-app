'use client'

/**
 * Ruột thẻ Bắp (nút tròn góc phải dưới của KhungApp) và trang chủ Wiki: hỏi trợ lý nội bộ. Máy chủ gọi Claude rồi ghi chữ dần vào Masterdata
 * (lib/bap), khung hỏi lại mỗi giây khi còn câu chưa xong. Đóng khung giữa chừng không mất câu: mở lại là
 * hội thoại gần nhất.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import { CaretDown, DownloadSimple, NotePencil } from '@phosphor-icons/react/ssr'
import { Md } from '@/app/ds/_khung/md'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import { Composer } from '@/components/ui/composer'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Message, MessageContent } from '@/components/ui/message'
import {
  MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport,
} from '@/components/ui/message-scroller'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'
import type { HopBap, TinBap } from '@/lib/bap/hoi-thoai'

const HOI_LAI_MS = 1000
const GOI_Y = ['CTS20 thay lõi bao lâu một lần?', 'Tháng này đang có khuyến mại gì?', 'WH30A bảo hành mấy năm?']
const LOI_CHUNG = 'Không kết nối được Bắp. Thử lại sau ít phút.'

async function goi(url: string, gui?: object): Promise<HopBap> {
  const r = await fetch(url, gui && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(gui) }).catch(() => null)
  const d = (await r?.json().catch(() => null)) as (HopBap & { loi?: string }) | null
  if (!r?.ok || !d) throw new Error(d?.loi ?? LOI_CHUNG)
  return d
}
const chuLoi = (e: unknown) => (e instanceof Error ? e.message : LOI_CHUNG)
const dangCho = (t: TinBap) => t.tt === 'queued' || t.tt === 'answering'

function Tin({ t }: { t: TinBap }) {
  if (t.minh)
    return (
      <Message align="end">
        <MessageContent>
          <Bubble><BubbleContent className="whitespace-pre-wrap">{t.chu}</BubbleContent></Bubble>
        </MessageContent>
      </Message>
    )
  return (
    <Message>
      <MessageContent>
        {t.chu && (
          <Bubble variant="ghost">
            <BubbleContent className="w-full border-0 [&>div>:first-child]:mt-0 [&>div>:last-child]:mb-0"><Md md={t.chu} nho noiBo /></BubbleContent>
          </Bubble>
        )}
        {dangCho(t) && (
          <span className="flex items-center gap-2 text-muted-foreground"><Spinner />{t.tt === 'queued' ? 'Đang chờ Bắp' : t.chu ? 'Bắp đang viết' : 'Bắp đang tìm'}</span>
        )}
        {t.tt === 'error' && <Alert color="danger"><AlertDescription>{t.loi ?? 'Bắp gặp lỗi. Hỏi lại giúp em.'}</AlertDescription></Alert>}
        {t.tep.map((f) => (
          <Button key={f.id} asChild variant="outline" size="sm" className="self-start">
            <a href={`/bap/tep/${f.id}`} download><DownloadSimple aria-hidden="true" />Tải {f.ten}</a>
          </Button>
        ))}
      </MessageContent>
    </Message>
  )
}

/** Gợi ý ở trang chủ Wiki: mỗi câu kèm ảnh máy đang hỏi (`public/wiki/may/<mã nội bộ>.webp`). */
const GOI_Y_MAY = [
  { ma: 'GTUN-8600HP-G', hoi: 'USH10 báo lỗi E4 thì xử lý thế nào?' },
  { ma: 'CTS20NG', hoi: 'CTS20 thay lõi bao lâu một lần?' },
  { ma: 'CTD50NG', hoi: 'CTD50 khác CTS10 ở điểm nào?' },
  { ma: 'WH30A', hoi: 'WH30A bảo hành mấy năm?' },
]

/**
 * `phai` có → dạng CẢ TRANG (trang chủ app và Wiki, CEO 22/12 "home là phần agent hỏi đáp luôn"): thanh trên luôn hiện với `phai` ở bên
 * phải, mở ra là cuộc mới với ô hỏi giữa trang, hội thoại nằm trong cột 768. Không có → thẻ nổi, mở lại cuộc gần nhất.
 * `nha` = trang chủ app: lời chào thay tiêu đề, câu gợi ý ngắn, `duoi` (việc cần chú ý) luôn hiện khi chưa vào cuộc nào, kể cả lúc Bắp lỗi.
 */
export function ChatBap({ phai, nha }: { phai?: ReactNode; nha?: { chao: string; goiY: string[]; dau?: ReactNode; duoi: ReactNode } }) {
  const rong = phai !== undefined
  const dau = rong ? '/bap?id=' : '/bap'
  const [hop, setHop] = useState<HopBap | null>(null)
  const [loi, setLoi] = useState('')
  // Chỉ nhận kết quả của lần gọi MỚI NHẤT: đổi cuộc giữa lúc đang hỏi lại thì câu trả lời cũ về sau bị bỏ.
  const luot = useRef(0)
  const nap = useCallback(async (viec: Promise<HopBap>) => {
    const l = ++luot.current
    try {
      const h = await viec
      if (l !== luot.current) return
      setHop(h)
      setLoi('')
    } catch (e) {
      if (l === luot.current) setLoi(chuLoi(e))
      throw e
    }
  }, [])
  const mo = (id: string | null) => void nap(goi(`/bap?id=${id ?? ''}`)).catch(() => {})
  // Máy chủ nhận câu hỏi mất một nhịp: khoá ngay lúc bấm, không thì bấm hai lần thành hai cuộc, hai lượt trả lời.
  const [dangGui, setDangGui] = useState(false)
  const gui = (chu: string) => {
    setDangGui(true)
    return nap(goi('/bap', { id: hop?.id ?? null, chu, trang: location.pathname })).finally(() => setDangGui(false))
  }

  useEffect(() => {
    void nap(goi(dau)).catch(() => {})
    const l = luot
    return () => { l.current++ }
  }, [nap, dau])

  const cho = !!hop?.tin.some(dangCho)
  // Lỗi mạng giữa chừng (`loi`) cũng hẹn lần sau; `hop` đổi mỗi lần về nên effect tự nối nhịp.
  useEffect(() => {
    if (!cho || !hop?.id) return
    const h = setInterval(() => void nap(goi(`/bap?id=${hop.id}`)).catch(() => {}), HOI_LAI_MS)
    return () => clearInterval(h)
  }, [cho, hop?.id, nap])

  const oHoi = hop && (
    <div className="flex flex-col gap-2">
      {hop.chuaBat && <Alert color="warning"><AlertDescription>Bắp chưa trả lời được vì máy chủ thiếu khoá Claude API. Báo quản trị.</AlertDescription></Alert>}
      <Composer
        key={hop.id ?? 'moi'} enterGui autoFocus tep={false} aria-label="Câu hỏi cho Bắp" placeholder={hop.chuaBat ? 'Bắp chưa bật' : 'Hỏi Bắp'}
        disabled={hop.chuaBat} dangGui={cho || dangGui} loi={loi || undefined} onGui={gui}
      />
    </div>
  )
  const hoi = (g: string) => void gui(g).catch(() => {})

  let than: ReactNode
  if (nha && !hop?.tin.length)
    than = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-16">
        <div className="m-auto flex w-full max-w-3xl flex-col gap-8">
          {nha.dau}
          <h1 className="m-0 text-center text-balance [font:var(--text-heading-lg)]">{nha.chao}</h1>
          {hop?.duocDung || (!hop && !loi) ? (
            <div className="flex flex-col gap-3">
              {oHoi || <Skeleton className="h-21 rounded-2xl" />}
              <div className="flex flex-wrap justify-center gap-2">
                {nha.goiY.map((g) => <Button key={g} variant="outline" size="sm" disabled={!hop || hop.chuaBat || cho || dangGui} onClick={() => hoi(g)}>{g}</Button>)}
              </div>
            </div>
          ) : hop ? (
            <EmptyState size="sm" tieuDe="Tài khoản chưa dùng được Bắp" moTa="Email này chưa có trong danh sách nhân viên Masterdata. Báo quản trị thêm giúp." />
          ) : (
            <EmptyState kieu="loi" size="sm" tieuDe="Chưa mở được Bắp" moTa={loi}>
              <Button size="sm" onClick={() => void nap(goi(dau)).catch(() => {})}>Thử lại</Button>
            </EmptyState>
          )}
          {nha.duoi}
        </div>
      </div>
    )
  else if (!hop)
    than = loi ? (
      <EmptyState kieu="loi" size="sm" tieuDe="Chưa mở được Bắp" moTa={loi}>
        <Button size="sm" onClick={() => void nap(goi(dau)).catch(() => {})}>Thử lại</Button>
      </EmptyState>
    ) : (
      <div className="grid flex-1 place-content-center"><Spinner /></div>
    )
  else if (!hop.duocDung)
    than = <EmptyState size="sm" tieuDe="Tài khoản chưa dùng được Bắp" moTa="Email này chưa có trong danh sách nhân viên Masterdata. Báo quản trị thêm giúp." />
  else if (hop.tin.length === 0)
    than = rong ? (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-16">
        <div className="m-auto flex w-full max-w-3xl flex-col gap-6">
          <div className="flex flex-col gap-1 text-center">
            <h1 className="m-0 [font:var(--text-heading-lg)]">Hỏi Bắp</h1>
            <p className="m-0 text-muted-foreground">Máy, giá, khuyến mại, tồn Shopee và nội dung wiki.</p>
          </div>
          {oHoi}
          <ItemGroup className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {GOI_Y_MAY.map((g) => (
              <Item key={g.ma} asChild variant="outline" size="sm" className="p-2 pr-4 disabled:pointer-events-none disabled:text-muted-foreground">
                <button type="button" disabled={hop.chuaBat || dangGui} onClick={() => hoi(g.hoi)}>
                  <ItemMedia variant="image" className="size-16"><Image src={`/wiki/may/${g.ma}.webp`} alt="" width={64} height={64} unoptimized /></ItemMedia>
                  <ItemContent><ItemTitle>{g.hoi}</ItemTitle></ItemContent>
                </button>
              </Item>
            ))}
          </ItemGroup>
        </div>
      </div>
    ) : (
      <div className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-y-auto p-4">
        <p className="text-muted-foreground">Hỏi Bắp về máy, giá, khuyến mại, tồn Shopee và nội dung wiki.</p>
        {!hop.chuaBat && GOI_Y.map((g) => (
          <Bubble key={g} variant="outline"><BubbleContent asChild><button type="button" disabled={dangGui} onClick={() => hoi(g)}>{g}</button></BubbleContent></Bubble>
        ))}
      </div>
    )
  else
    than = (
      <div className="min-h-0 flex-1">
        <MessageScrollerProvider key={hop.id} autoScroll>
          <MessageScroller>
            <MessageScrollerViewport aria-label="Trò chuyện với Bắp" className={rong ? '[scrollbar-gutter:stable_both-edges]!' : undefined}>
              <MessageScrollerContent className={cn('gap-4 p-4', rong && 'mx-auto w-full max-w-3xl')}>
                {hop.tin.map((t) => <MessageScrollerItem key={t.id} messageId={t.id}><Tin t={t} /></MessageScrollerItem>)}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      </div>
    )

  const ten = hop?.ds.find((c) => c.id === hop.id)?.ten ?? 'Cuộc mới'
  const coCuoc = !!hop?.ds.length
  return (
    <div className="flex h-full flex-col">
      {(rong || coCuoc) && (
        <div className={cn('flex items-center gap-1', rong ? 'p-2.75' : 'px-2 pt-2')}>
          {hop && coCuoc && (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className={hop.id ? 'min-w-0' : 'shrink-0'} aria-label={`Cuộc trò chuyện: ${ten}`}>
                    <span className="truncate">{ten}</span><CaretDown aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="max-w-80">
                  <DropdownMenuRadioGroup value={hop.id ?? ''} onValueChange={mo}>
                    {hop.ds.map((c) => <DropdownMenuRadioItem key={c.id} value={c.id}><span className="truncate">{c.ten}</span></DropdownMenuRadioItem>)}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="ghost" size="icon-sm" className={rong ? undefined : 'ml-auto'} aria-label="Cuộc mới" title="Cuộc mới" disabled={!hop.id} onClick={() => mo(null)}>
                <NotePencil aria-hidden="true" />
              </Button>
            </>
          )}
          {rong && <div className="-my-0.5 ml-auto min-w-0">{phai}</div>}
        </div>
      )}
      {than}
      {hop?.duocDung && !(rong && hop.tin.length === 0) && <div className={cn('p-3', rong && 'mx-auto w-full max-w-3xl px-4 pb-4')}>{oHoi}</div>}
    </div>
  )
}
