import Link from 'next/link'
import { NutQuayLai } from '@/components/NutQuayLai'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { notFound } from 'next/navigation'
import { getTicket, groupsOfTicket, listTicketNotes, listTicketItems, listCatalogItems, ticketTypes, ticketsOfCustomer, ticketsOfSerial } from '@/app/actions'
import { listStaff } from '@/lib/nen-tang/nhan-su'
import { layNhanVien } from '@/lib/nen-tang/phien'
import { MucDoBadge } from '@/components/NhomLoiBadge'
import { TicketEditor } from '@/components/TicketEditor'
import { TicketNotes } from '@/components/TicketNotes'
import { TicketItems } from '@/components/TicketItems'
import { NhanViecButton } from '@/components/NhanViecButton'
import { vnDate } from '@/components/Badge'
import { DongMayTicket } from '@/components/loi/DongMayTicket'
import { dongMayCuaTicket, danhMucLoi } from '@/app/ticket/loi-actions'
import { docAnToan, THIEU_DANH_MUC, THIEU_DONG_MAY } from '@/lib/loi/anToan'
import { listLanLoi } from '@/app/ticket/lan-loi-actions'
import { docMoc, listLanLoiMd } from '@/app/ticket/lan-loi-md-actions'
import { lyDoChuaDong } from '@/lib/loi/moc'
import { LanLoiThat } from '@/app/ticket/_danh-sach/the-tab'
import { cskhNguon } from '@/lib/cskh/nguon'
import { DONG_MAY_CHI_XEM_MD } from '@/lib/loi/dongMayTicket'
import { listTepNhatKy } from '@/app/ticket/tep-actions'
import { docThemTicket } from '@/app/ticket/dau-ticket-actions'
import { dsTrangThai } from '@/app/ticket/trang-thai-actions'
import { docNguoiTicket } from '@/app/ticket/nguoi-actions'
import { coSuaDanhSach } from '@/lib/nen-tang/sua-danh-sach-server'
import { DauTicket } from '@/components/ticket/DauTicket'
import { GoiYDongTicket } from '@/components/ticket/HopDongTicket'
import { goiYDong, laNhomTT } from '@/lib/tuy-bien/trang-thai'
import { buocTicket } from '@/lib/loi/quyTrinhTicket'
import { Flow, FlowNode } from '@/components/ui/flow'
import { TicketList } from '@/components/TicketList'
import { tomTatNhatKy } from '@/components/ticket/KhoiThuGon'
import { ChuaCoSerial } from '@/components/ticket/ChuaCoSerial'
import { ngayCuaLan, ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DetailHeading } from '@/components/ui/detail-layout'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'

/**
 * Thân chi tiết một ticket ở /ticket/[mã] — chỉ còn cho ticket CHƯA gắn khách / người không có quyền xem khách (có khách thì
 * /ticket/[mã] chuyển sang trang KH, CEO 30/11 "quy về 1 trang KH có đầy đủ các tab liên quan"; trong trang KH ticket mở ở
 * panel Xem nhanh).
 */
export async function ChiTietTicket({ ma, canhBao = null }: { ma: string; canhBao?: string | null }) {
  const md = cskhNguon() === 'md'
  const [t, nhom, notes, staff, items, catalog, loaiList, { data: dongMay, loi: thieuDongMay }, { data: dsLoi, loi: thieuDanhMuc }, { data: lanLoi, loi: thieuLanLoi }, { data: lanMd }, { data: mocMd }, { data: tepNK, loi: thieuTep }, { data: them, loi: thieuCotMoi }, { data: nguoi, loi: thieuNguoi }, quyen, suaDs] = await Promise.all([
    getTicket(ma), groupsOfTicket(ma), listTicketNotes(ma), listStaff(), listTicketItems(ma),
    listCatalogItems(), ticketTypes(),
    docAnToan('dongMayCuaTicket', () => dongMayCuaTicket(ma), []), docAnToan('danhMucLoi', () => danhMucLoi(), []),
    docAnToan('listLanLoi', () => (md ? Promise.resolve([]) : listLanLoi(ma)), []),
    docAnToan('listLanLoiMd', () => (md ? listLanLoiMd(ma) : Promise.resolve([])), []),
    docAnToan('docMoc', () => (md ? docMoc(ma) : Promise.resolve(null)), null),
    docAnToan('listTepNhatKy', () => listTepNhatKy(ma), []),
    // Cột ngay_bao / cs_theo_doi (17/11) — chưa áp migration thì ẩn phần mới, trang chạy như cũ.
    docAnToan('docThemTicket', () => docThemTicket(ma), { ngay_bao: null, cs_theo_doi: null }),
    // Danh sách CS theo dõi / kỹ thuật sửa được (18/11) — chưa áp migration thì giữ ô chọn kiểu 17/11.
    docAnToan('docNguoiTicket', () => docNguoiTicket(ma), null),
    hoiQuyen({
      lichKT: ['cs.ky_thuat.ho_so', 'QUANLY'],
      chiPhi: ['cs.ticket.chi_phi', 'QUANLY'],
      sua: ['cs.ticket.tao_sua', 'NHANVIEN'],
      xemKhach: ['cs.khach.xem', 'NHANVIEN'],
      xemTatCa: ['cs.ticket.xem_tat_ca', 'QUANLY'],
    }),
    coSuaDanhSach(),
  ])
  if (!t) notFound()

  const homNay = ngayVNHomNay()
  const ngayDau = ngayCuaLan(them.ngay_bao, t.created_at)
  const cuoi = lanLoi.at(-1)
  // MD: lần không có ngày khách báo để trống (CEO 27/11) → "lần cuối" = ngày mới nhất trong các lần CÓ ngày (như view
  // machine_issue_stats), không lấy ngày tạo ticket; không lần nào có ngày → null (đầu ticket ẩn "lần cuối").
  const ngayCuoiMd = lanMd.length ? (lanMd.map((l) => l.reported_on).filter((n): n is string => !!n).sort().at(-1) ?? null) : ngayDau
  const ngayCuoi = md ? ngayCuoiMd : cuoi ? ngayCuaLan(cuoi.ngay, cuoi.created_at) : ngayDau
  const soLan = md ? Math.max(1, lanMd.length) : 1 + lanLoi.length

  const [lichMay, lichKhach, nguoiXem, { data: ttDs }] = await Promise.all([
    docAnToan('ticketsOfSerial', () => t.serial ? ticketsOfSerial(t.serial) : Promise.resolve([]), []),
    docAnToan('ticketsOfCustomer', () => t.customer_id && quyen.xemKhach ? ticketsOfCustomer(t.customer_id) : Promise.resolve([]), []),
    quyen.xemTatCa ? Promise.resolve(null) : layNhanVien(),
    // md: option trạng thái kiểu Notion cho ô Trạng thái đầu trang; đọc lỗi → 3 trạng thái cũ.
    md ? docAnToan('dsTrangThai', () => dsTrangThai(), null) : Promise.resolve({ data: null }),
  ])
  const maNguoiXem = nguoiXem?.id
  const lichSu = [...new Map([...lichMay.data, ...lichKhach.data]
    // Cùng phạm vi phân công với searchTickets. Lọc trên server trước khi tạo các mục liên kết.
    .filter((cu) => quyen.xemTatCa || cu.cs_phu_trach == null ||
      (maNguoiXem != null && (cu.cs_phu_trach === maNguoiXem || cu.ky_thuat === maNguoiXem)))
    .filter((cu) => cu.ticket_code !== t.ticket_code && Date.parse(cu.created_at) <= Date.parse(t.created_at))
    .map((cu) => [cu.ticket_code, cu])).values()]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 5)

  const may = t.serial ? (
    <Link href={`/may/${encodeURIComponent(t.serial)}`} prefetch={false} className="underline underline-offset-2">
      {t.product_name ?? t.serial}
    </Link>
  ) : t.product_name ?? 'Chưa rõ máy'
  const khach = t.customer_id ? (
    <Link href={`/khach/${t.customer_id}`} prefetch={false} className="underline underline-offset-2">
      {t.customer_name ?? 'Hồ sơ khách'}
    </Link>
  ) : t.customer_name ?? 'Chưa gắn khách'
  const baoHanh = t.serial && (
    t.warranty_activated ? (
      <Badge variant="soft" color={t.con_han_may ? 'success' : 'danger'}>
        {t.con_han_may ? 'Bảo hành đến' : 'Hết bảo hành'} {vnDate(t.warranty_full_end)}
      </Badge>
    ) : <Badge variant="soft" color="warning">Chưa kích hoạt bảo hành</Badge>
  )

  const dau = (
    <>
      <DauTicket
        code={t.ticket_code} loai={t.ticket_type} model={t.product_name} tinh={t.province}
        state={t.state} khan={t.khan} csTheoDoi={them.cs_theo_doi} ktId={t.ky_thuat} staff={staff}
        ngayDau={ngayDau} soLan={soLan} ngayCuoi={ngayCuoi} homNay={homNay}
        choSua={quyen.sua} choCs={quyen.sua && !thieuCotMoi} coCotMoi={!thieuCotMoi}
        dsCs={thieuNguoi ? null : nguoi?.cs ?? null} dsKt={thieuNguoi ? null : nguoi?.kt ?? null}
        ktHoSo={nguoi?.kt_ho_so ?? null} quanTri={suaDs}
        duongDan={<NutQuayLai macDinh="/ticket" nhan="Ticket" hienTai={ma} />}
        meta={[may, t.source_serial, baoHanh, khach, t.province].filter(Boolean)}
        ttDs={ttDs} ttHienTai={t.trang_thai ?? null}
      />

      {/* Quy trình ticket (DS Flow, học Kumo — CEO 03/12 chọn đặt ở chi tiết ticket): suy từ dữ liệu, không bước mới. */}
      {laNhomTT(t.state) && (
        // Khung ≥ 480 (cần 473 cho 4 bước ngang) → ngang; hẹp hơn (điện thoại) → dọc, khỏi cuộn ngang cắt nửa bước.
        <div className="@container">
          {(['ngang', 'doc'] as const).map((huong) => (
            <Flow
              key={huong}
              huong={huong}
              aria-label={`Quy trình ticket ${t.ticket_code}`}
              className={huong === 'ngang' ? 'hidden @min-[30rem]:block' : '@min-[30rem]:hidden'}
            >
              {buocTicket({ nhom: t.state, nguoi: t.ky_thuat_ten ?? t.cs_ten, ngayBao: ngayDau ? vnDate(ngayDau) : null, soLan }).map((b) => (
                <FlowNode key={b.nhan} trangThai={b.trangThai} moTa={b.moTa}>{b.nhan}</FlowNode>
              ))}
            </Flow>
          ))}
        </div>
      )}

      {/* Ticket không tự đóng (spec quyết định 9): mọi lần lỗi đã xử lý → gợi ý đóng, đóng vẫn qua kiểm xử lý. */}
      {md && ttDs && quyen.sua && mocMd?.ok && goiYDong(mocMd.lan, lyDoChuaDong(mocMd.lan, mocMd.moc), t.state) && <GoiYDongTicket ma={t.ticket_code} ds={ttDs} />}
      {canhBao && <Alert color="warning"><AlertDescription>{canhBao}</AlertDescription></Alert>}
      {t.may_khong_trong_he_thong && (
        <Alert color="danger">
          <AlertDescription>
            Ticket này gắn serial <code className="break-all">{t.source_serial}</code> nhưng máy không có trong hệ thống
            — Odoo đang ghi máy là tồn kho dù nó có ticket (tức đang ở nhà khách). Cần gán khách cho serial này trong
            Odoo rồi export lại.
          </AlertDescription>
        </Alert>
      )}
    </>
  )

  const lanLoiNoiDung = md ? <LanLoiThat t={t} /> : (
    <TicketEditor
      code={t.ticket_code} lastNote={t.last_note} ticketType={t.ticket_type} description={t.description}
      loaiList={loaiList} ngayBao={them.ngay_bao} ngayTao={t.created_at}
      choSua={quyen.sua} coNgayBao={!thieuCotMoi} lanLoi={lanLoi} thieuLanLoi={thieuLanLoi}
    />
  )
  const nhatKy = (
    <>
      {thieuTep && (
        <Alert color="warning" className="mb-3"><AlertDescription>Chưa tải được tệp đính kèm.</AlertDescription></Alert>
      )}
      <TicketNotes code={t.ticket_code} notes={notes} teps={tepNK} choTep={!thieuTep && quyen.sua} />
    </>
  )
  const chiPhi = <TicketItems code={t.ticket_code} items={items} catalog={catalog} choPhepSua={quyen.chiPhi} />
  const thongTin = (
    <div className="flex flex-col gap-4 border-none border-current">
      <PropertyList>
        <PropertyRow nhan="Khách">{khach}</PropertyRow>
        <PropertyRow nhan="SĐT">{t.primary_phone && <span className="tabular-nums">{t.primary_phone}</span>}</PropertyRow>
        <PropertyRow nhan="Tỉnh/TP">{t.province}</PropertyRow>
        <PropertyRow nhan="Tài khoản nhận việc">
          <span className="flex flex-wrap items-center gap-2">
            {t.cs_ten ?? 'Chưa có'}{!t.cs_phu_trach && <NhanViecButton code={t.ticket_code} />}
          </span>
        </PropertyRow>
        <PropertyRow nhan="Máy">{may}</PropertyRow>
        <PropertyRow nhan="Serial">{t.source_serial}</PropertyRow>
        <PropertyRow nhan="Ngày tạo">{vnDate(t.created_at)}</PropertyRow>
        {baoHanh && <PropertyRow nhan="Bảo hành">{baoHanh}</PropertyRow>}
      </PropertyList>

      <DetailHeading cap={3}>Máy &amp; lỗi</DetailHeading>
      <ChuaCoSerial coSerial={Boolean(t.serial || t.source_serial)} />
      {thieuDongMay
        ? <Alert color="warning"><AlertDescription>{THIEU_DONG_MAY}</AlertDescription></Alert>
        : <>
            {thieuDanhMuc && <Alert color="warning"><AlertDescription>{THIEU_DANH_MUC}</AlertDescription></Alert>}
            {md && <p className="text-sm text-muted-foreground">{DONG_MAY_CHI_XEM_MD}</p>}
            <DongMayTicket code={t.ticket_code} dong={dongMay} dsLoi={dsLoi} choSua={quyen.sua && !md} />
          </>}
      {nhom.length > 0 && (
        <PropertyList>
          <PropertyRow nhan="Nhóm lỗi">
            <span className="flex flex-wrap items-center gap-2">
              {nhom.map((n) => (
                <Button key={n.group_code} asChild size="sm" variant="outline">
                  <Link href={`/nhom-loi/${encodeURIComponent(n.group_code)}`}>
                    {n.nhom_ten}<MucDoBadge muc_do={n.muc_do} />
                  </Link>
                </Button>
              ))}
            </span>
          </PropertyRow>
        </PropertyList>
      )}
    </div>
  )
  const lichKT = quyen.lichKT && t.customer_id && (
    <Button asChild variant="outline" className="self-start">
      <Link href={`/ky-thuat?kh=${encodeURIComponent(t.customer_id)}&loai=ticket&ref=${encodeURIComponent(t.ticket_code)}&mota=${encodeURIComponent(t.description ?? '')}`}>
        Tạo lịch kỹ thuật cho ticket này
      </Link>
    </Button>
  )

  return (
    <div className="flex min-w-0 flex-col gap-5" data-ticket-chi-tiet={t.ticket_code}>
      {dau}

      {md ? (
        <section className="space-y-2" aria-labelledby="cac-lan-loi" data-nguon="md">
          <DetailHeading id="cac-lan-loi">Các lần lỗi · {soLan}</DetailHeading>
          {lanLoiNoiDung}
        </section>
      ) : lanLoiNoiDung}

      {(t.serial || (t.customer_id && quyen.xemKhach)) && (
        <section aria-labelledby="ticket-lien-quan" className="space-y-2">
          <DetailHeading id="ticket-lien-quan">Máy &amp; khách đã lỗi gì trước</DetailHeading>
          {lichMay.loi || lichKhach.loi
            ? <Alert color="warning"><AlertDescription>Chưa tải được đầy đủ lịch sử ticket.</AlertDescription></Alert>
            : null}
          {(lichSu.length > 0 || (!lichMay.loi && !lichKhach.loi)) &&
            <TicketList tickets={lichSu} empty="Chưa có ticket trước đó." />}
        </section>
      )}

      {/* Chi phí + khối khách/máy (nút Nhận việc, sửa máy & lỗi) mở sẵn: mở ticket là thấy việc phải làm ngay.
          Nhật ký gập lại — trigger đã có dòng tóm tắt. */}
      <Accordion type="multiple" defaultValue={['chi-phi', 'thong-tin']}>
        <AccordionItem value="nhat-ky">
          <AccordionTrigger>
            <span className="flex min-w-0 flex-col gap-1">
              <span>Nhật ký trao đổi · {notes.length}</span>
              <span className="truncate font-normal text-muted-foreground">{tomTatNhatKy(notes)}</span>
            </span>
          </AccordionTrigger>
          <AccordionContent>{nhatKy}</AccordionContent>
        </AccordionItem>
        <AccordionItem value="chi-phi">
          <AccordionTrigger>Chi phí &amp; vật tư · {items.length}</AccordionTrigger>
          <AccordionContent>{chiPhi}</AccordionContent>
        </AccordionItem>
        <AccordionItem value="thong-tin">
          <AccordionTrigger>Thông tin khác</AccordionTrigger>
          <AccordionContent>{thongTin}</AccordionContent>
        </AccordionItem>
      </Accordion>

      {lichKT}
    </div>
  )
}
