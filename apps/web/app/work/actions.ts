'use server'

/**
 * Server actions khu Work — gọi RPC public bọc schema `work` (work_*).
 *
 * Vì sao qua RPC: PostgREST chỉ phục vụ schema được expose (mặc định `public`),
 * còn bảng `work.*` cố tình KHÔNG expose. RPC `security definer` là cửa duy nhất.
 *
 * Mọi action gọi requireNhanSu() trước (cổng nền tảng: mọi nhân sự đang hoạt động),
 * rồi dùng dataClient() (service_role, chỉ chạy trên server). Email lấy từ session
 * đã xác minh — KHÔNG bao giờ nhận email từ tham số client.
 */
import { cskhNguon } from '@/lib/cskh/nguon'
import { dataClient } from '@/lib/nen-tang/db'
import type { LienKet } from '@/lib/work'
import { requireNhanSu } from '@/lib/nen-tang/phien'
import { chuanHoaEmail } from '@/lib/nen-tang/vao-cua'
import { revalidatePath } from 'next/cache'

export type NguoiLam = { staff_id: string; ten: string; email: string; role: string }

export type ViecRow = {
  id: number
  ref: string
  title: string
  description: string | null
  status: string
  priority: number
  start_at: string | null
  due_at: string | null
  team_id: number | null
  team_name: string | null
  team_color: string | null
  my_role: string | null
  sub_n: number
  assignees: NguoiLam[]
  links: LienKet[]
}

export type ViecTeamRow = Omit<ViecRow, 'description' | 'start_at' | 'my_role'> & {
  creator_ten: string | null
  /** Vị trí trong cột kanban. Chỉ work_bang_team trả cột này. */
  sort_order: number
  /** Lần ĐỤNG cuối (sửa dòng việc · nhật ký có người làm · bình luận) — work_18. Tab "Lâu không đụng", cột "Cập nhật". */
  touched_at?: string | null
  /** Nguồn việc tự sinh ('ticket:<mã>' · 'serial:' · 'visit:' / 'plan:' · 'loi:') — work_21. Tab theo nguồn ở Bảng team. */
  origin_ref?: string | null
}

export type NenTang = {
  me: { id: string; ten: string; email: string; vai_tro: string[] } | null
  teams: { id: number; key: string; name: string; color: string | null }[]
  nhan_su: { id: string; ten: string; email: string }[]
  projects: { id: number; name: string; team_id: number | null }[]
}

export type ChiTietViec = {
  task: {
    id: number; ref: string; title: string; description: string | null
    status: string; priority: number; visibility: string
    start_at: string | null; due_at: string | null; completed_at: string | null
    team_id: number | null; parent_id: number | null; origin: string
    team_name: string | null; team_color: string | null
    creator_ten: string | null; created_at: string
    /** Có cha thì hiện đường về cha ở đầu panel — nếu không, việc con là ngõ cụt. */
    parent_ref: string | null; parent_title: string | null
  }
  assignees: NguoiLam[]
  co_the_sua: boolean
  links: LienKet[]
  comments: {
    id: number; body: string; ten: string | null; created_at: string
    /** Tên những người được nhắc — dùng để tô đậm đúng chỗ, xem chiaTheoNhac(). */
    nhac_ten: string[]
  }[]
  activity: { id: number; verb: string; payload: Record<string, unknown> | null; ten: string | null; created_at: string }[]
  subtasks: { id: number; ref: string; title: string; status: string }[]
  /** Việc phải xong TRƯỚC việc này. Còn cái nào chưa xong thì không đánh dấu xong được. */
  chan_boi: { id: number; ref: string; title: string; status: string }[]
  /** Việc đang chờ việc NÀY xong. Mình chậm là họ kẹt. */
  dang_chan: { id: number; ref: string; title: string; status: string }[]
}

/** Email của người đang đăng nhập — nguồn danh tính DUY NHẤT cho mọi RPC dưới đây. */
async function emailHienTai(): Promise<string> {
  const u = await requireNhanSu()
  return chuanHoaEmail(u.email)
}

/** Gọi RPC + ném lỗi kèm thông điệp gốc từ Postgres (đã là tiếng Việt). */
async function goi<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const email = await emailHienTai()
  const { data, error } = await dataClient().rpc(fn, { p_email: email, ...args })
  if (error) throw new Error(error.message)
  return data as T
}

/**
 * Kết quả của server action gọi từ trình duyệt.
 *
 * VÌ SAO TRẢ VỀ CHỨ KHÔNG NÉM: Next CHE mọi lỗi ném ra từ server action khi
 * chạy production, thay bằng "An error occurred in the Server Components
 * render. The specific message is omitted…". Người dùng đáng ra phải đọc được
 * "Không có quyền xem việc này" hay "Việc phải còn ít nhất 1 người phụ trách"
 * thì lại nhận một đoạn tiếng Anh vô nghĩa. Nên mọi thông điệp dành cho người
 * dùng đi qua đường trả-về, không đi qua đường ném.
 */
export type KQ<T> = { ok: true; duLieu: T } | { ok: false; loi: string }

async function boc<T>(fn: () => Promise<T>): Promise<KQ<T>> {
  try {
    return { ok: true, duLieu: await fn() }
  } catch (e) {
    return { ok: false, loi: e instanceof Error ? e.message : 'Thao tác không thành công' }
  }
}

// ── Đọc ─────────────────────────────────────────────────────────────────────
export async function nenTang(): Promise<NenTang> {
  return goi<NenTang>('work_nen_tang', {})
}

export async function vieCcuaToi(): Promise<ViecRow[]> {
  return (await goi<ViecRow[]>('work_viec_cua_toi', {})) ?? []
}

/** Bản cho TRÌNH DUYỆT — trả lỗi thay vì ném (xem ghi chú ở KQ<T>). */
export async function bangTeamKQ(loc: Parameters<typeof bangTeam>[0] = {}): Promise<KQ<ViecTeamRow[]>> {
  return boc(() => bangTeam(loc))
}

export async function bangTeam(loc: {
  team_id?: number | null
  assignee?: string | null
  status?: string | null
  q?: string | null
} = {}): Promise<ViecTeamRow[]> {
  return (await goi<ViecTeamRow[]>('work_bang_team', {
    p_team_id: loc.team_id ?? null,
    p_assignee: loc.assignee ?? null,
    p_status: loc.status ?? null,
    p_q: loc.q ?? null,
  })) ?? []
}

/**
 * Việc đang gắn một bản ghi ERP (vd ticket CSKH — Xem nhanh "Việc đã gắn"), đọc từ work_bang_team (việc người này
 * xem được + links) rồi lọc theo liên kết. Không migration.
 * ponytail: đọc mọi việc xem được rồi lọc ở server app — có RPC tra ngược task_link theo mã thì đổi sang RPC đó.
 */
export async function viecGanErp(loai: string, ma: string): Promise<KQ<ViecTeamRow[]>> {
  return boc(async () => (await bangTeam()).filter((v) => v.links?.some((l) => l.loai === loai && l.ma === ma)))
}

/**
 * Việc tự sinh của từng lượt bảo trì (`origin_ref = 'visit:<id>'`, việc con của "Bảo trì định kỳ" theo gói — work_20), chỉ việc
 * người xem thấy được. Trang khách hiện link ở từng đợt. Lỗi (DB chưa có work_20…) → [] để hồ sơ khách không hỏng theo.
 */
export async function viecLuotBaoTri(ids: string[]): Promise<{ visit_id: string; task_id: number; ref: string; status: string }[]> {
  if (!ids.length) return []
  return (await goi<{ visit_id: string; task_id: number; ref: string; status: string }[]>('work_viec_luot_bao_tri', { p_visit_ids: ids }).catch(() => [])) ?? []
}

export async function chiTietViec(id: number): Promise<KQ<ChiTietViec>> {
  return boc(() => goi<ChiTietViec>('work_chi_tiet_viec', { p_task_id: id }))
}

// ── Ghi ─────────────────────────────────────────────────────────────────────
function lamMoi() {
  revalidatePath('/work')
  revalidatePath('/work/team')
}

export async function taoViec(input: {
  title: string
  description?: string | null
  priority?: number
  due?: string | null
  start?: string | null
  team_id?: number | null
  parent_id?: number | null
  assignees?: { staff_id: string; role: string }[]
  visibility?: string
}): Promise<KQ<{ id: number; ref: string }>> {
  return boc(async () => {
  const kq = await goi<{ id: number; ref: string }>('work_tao_viec', {
    p_title: input.title,
    p_priority: input.priority ?? 3,
    p_due: input.due ?? null,
    p_team_id: input.team_id ?? null,
    p_description: input.description ?? null,
    p_start: input.start ?? null,
    p_parent_id: input.parent_id ?? null,
    p_assignees: input.assignees?.length ? input.assignees : null,
    p_visibility: input.visibility ?? 'team',
  })
  lamMoi()
  return kq
  })
}

export async function doiTrangThai(id: number, status: string): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_doi_trang_thai', { p_task_id: id, p_status: status })
    lamMoi()
  })
}

export async function suaViec(id: number, input: {
  title?: string | null
  description?: string | null
  priority?: number | null
  due?: string | null
  team_id?: number | null
  visibility?: string | null
  xoa_due?: boolean
  xoa_team?: boolean
}): Promise<KQ<void>> {
  return boc(async () => {
  await goi<void>('work_sua_viec', {
    p_task_id: id,
    p_title: input.title ?? null,
    p_description: input.description ?? null,
    p_priority: input.priority ?? null,
    p_due: input.due ?? null,
    p_team_id: input.team_id ?? null,
    p_visibility: input.visibility ?? null,
    p_xoa_due: input.xoa_due ?? false,
    p_xoa_team: input.xoa_team ?? false,
  })
  lamMoi()
  })
}

export async function ganNguoi(taskId: number, staffId: string, role = 'doer'): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_gan_nguoi', { p_task_id: taskId, p_staff_id: staffId, p_role: role })
    lamMoi()
  })
}

export async function boNguoi(taskId: number, staffId: string): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_bo_nguoi', { p_task_id: taskId, p_staff_id: staffId })
    lamMoi()
  })
}

/**
 * Kéo thẻ trên bảng kanban: đổi trạng thái VÀ vị trí trong một lệnh gọi.
 *
 * Gộp làm một, không tách hai lệnh: kéo một phát mà nửa đường gãy thì thẻ nằm
 * sai cột với thứ tự của cột cũ, người dùng không hiểu vì sao.
 */
export async function keoTha(taskId: number, status: string, thuTu: number): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_keo_tha', { p_task_id: taskId, p_status: status, p_sort_order: thuTu })
    lamMoi()
  })
}

/**
 * Thêm bình luận, kèm danh sách người được nhắc (@tên).
 *
 * Người được nhắc sẽ được kéo vào việc với vai Theo dõi, nên việc hiện luôn trong
 * "Việc của tôi" của họ — RPC lo phần đó. Server vẫn lọc lại `mentions`, client
 * gửi gì cũng phải là nhân sự đang hoạt động.
 */
export async function themBinhLuan(
  taskId: number, body: string, nhac?: string[],
): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_them_binh_luan', {
      p_task_id: taskId, p_body: body, p_mentions: nhac?.length ? nhac : null,
    })
    lamMoi()
  })
}

// ── Gắn khách / ticket / đơn ────────────────────────────────────────────────

/**
 * Gợi ý để chọn. Trả tối đa 8 dòng; dưới 2 ký tự thì không tìm.
 *
 * Truyền `taskId` để RPC thu hẹp ticket/đơn về đúng khách việc đó đã gắn — chọn
 * khách rồi mà vẫn phải lội qua 428 đơn của mọi người là vô nghĩa.
 */
export async function timErp(loai: string, tuKhoa: string, taskId?: number): Promise<KQ<GoiYErp[]>> {
  return boc(async () => {
    const kq = await goi<GoiYErp[]>('work_tim_erp', { p_loai: loai, p_tu_khoa: tuKhoa, p_task_id: taskId ?? null })
    // Khu Việc còn đọc SalesTracking; khách + ticket của bản mới nằm ở Masterdata → rỗng thì nói vì sao, đừng để tưởng gõ sai.
    if (!kq.length && loai !== 'don' && tuKhoa.trim().length >= 2 && cskhNguon() === 'md')
      throw new Error('Không thấy. Ticket và khách tạo ở bản mới chưa gắn được vào việc.')
    return kq
  })
}

export type GoiYErp = { ma: string; nhan: string; phu: string | null }

export async function ganErp(taskId: number, loai: string, ma: string): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_gan_erp', { p_task_id: taskId, p_loai: loai, p_ma: ma })
    lamMoi()
  })
}

export async function boErp(linkId: number): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_bo_erp', { p_link_id: linkId })
    lamMoi()
  })
}

// ── Việc tự sinh từ ERP ─────────────────────────────────────────────────────
export type LuatTuSinh = {
  key: string
  name: string
  mo_ta: string | null
  nguon: string
  active: boolean
  priority: number
  team_key: string | null
  han_ngay: number
  max_moi_lan: number
  last_run_at: string | null
  last_created: number
  nguoi_nhan: string | null
  nguoi_nhan_ten: string | null
  /** Sự kiện phải cũ hơn bao nhiêu GIỜ mới sinh việc. null = không xét. */
  nguong_gio: number | null
  /** Chỉ nhìn sự kiện trong ±n NGÀY quanh hôm nay. null = không xét. */
  cua_so_ngay: number | null
}

/** Một dòng "nếu chạy bây giờ thì sinh cái này" — chỉ xem, không ghi. */
export type ThuLuat = { luat: string; se_sinh: { khoa: string; mo_ta: string; moc: string }[] }

export type ManTuSinh = {
  luat: LuatTuSinh[]
  la_quan_ly: boolean
  /**
   * Công tắc CHUNG của bộ quét. Tắt thì cron 15 phút vẫn chạy nhưng về sớm,
   * không sinh gì — bất kể luật nào đang bật. Để chỉnh luật thoải mái mà chưa
   * có gì tự chạy, rồi bật một phát khi data đã gọn.
   */
  cong_tac_bat: boolean
  nhan_su: { id: string; ten: string }[]
  gan_day: (ViecTeamRow & { origin_ref: string | null; created_at: string })[]
  /** Tổng việc auto trong DB — để nói rõ "bạn thấy 8/20, phần còn lại của người khác". */
  tong_auto: number
}

export async function manTuSinh(): Promise<ManTuSinh> {
  return goi<ManTuSinh>('work_luat_tu_sinh', {})
}

/** Chạy bộ quét ngay. Chỉ cấp quản lý — RPC tự chặn, đây chỉ là đường gọi. */
export async function chayTuSinh(): Promise<KQ<{ luat: string; da_tao: number }[]>> {
  return boc(async () => {
    const kq = await goi<{ luat: string; da_tao: number }[]>('work_chay_tu_sinh', {})
    lamMoi()
    revalidatePath('/work/tu-sinh')
    return kq ?? []
  })
}

// ── Việc con · phụ thuộc · KPI ──────────────────────────────────────────────

/** Thêm việc con ngay trong panel. Kế thừa team + phạm vi xem của việc cha. */
export async function taoViecCon(parentId: number, title: string): Promise<KQ<{ id: number; ref: string }>> {
  return boc(async () => {
    const kq = await goi<{ id: number; ref: string }>('work_tao_viec_con', {
      p_parent_id: parentId, p_title: title,
    })
    lamMoi()
    return kq
  })
}

/** `blockedById` phải xong trước `taskId`. RPC tự chặn vòng khoá nhau. */
export async function themPhuThuoc(taskId: number, blockedById: number): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_them_phu_thuoc', { p_task_id: taskId, p_blocked_by_id: blockedById })
    lamMoi()
  })
}

export async function boPhuThuoc(taskId: number, blockedById: number): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_bo_phu_thuoc', { p_task_id: taskId, p_blocked_by_id: blockedById })
    lamMoi()
  })
}

/** Việc của tôi đã xong trong 7 ngày qua — cho ô KPI "Xong tuần này" (bấm được). */
export async function xongTuanNay(): Promise<ViecRow[]> {
  return (await goi<ViecRow[]>('work_xong_tuan_nay', {})) ?? []
}

export type ViecGoiY = { id: number; ref: string; title: string; status: string; team_name: string | null }

/** Tìm việc để chọn làm "việc chặn". Gõ ≥2 ký tự; không dấu cũng khớp. */
export async function timViec(q: string, truId?: number): Promise<KQ<ViecGoiY[]>> {
  return boc(async () =>
    (await goi<ViecGoiY[]>('work_tim_viec', { p_q: q, p_tru_id: truId ?? null })) ?? [])
}

/** Gạt công tắc chung của bộ quét (cron 15 phút). Chỉ quản lý — RPC tự chặn. */
export async function batTatTuSinh(bat: boolean): Promise<KQ<{ bat: boolean }>> {
  return boc(async () => {
    const kq = await goi<{ bat: boolean }>('work_bat_tat_tu_sinh', { p_bat: bat })
    revalidatePath('/work/tu-sinh')
    return kq
  })
}

export async function batTatLuat(key: string, active: boolean): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_bat_tat_luat', { p_key: key, p_active: active })
    revalidatePath('/work/tu-sinh')
  })
}

/** Sửa tham số một luật. Trường nào bỏ trống thì giữ nguyên. */
export async function suaLuat(key: string, input: {
  priority?: number | null
  han_ngay?: number | null
  max_moi_lan?: number | null
  nguong_gio?: number | null
  cua_so_ngay?: number | null
  team_key?: string | null
}): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_sua_luat', {
      p_key: key,
      p_priority: input.priority ?? null,
      p_han_ngay: input.han_ngay ?? null,
      p_max_moi_lan: input.max_moi_lan ?? null,
      p_nguong_gio: input.nguong_gio ?? null,
      p_cua_so_ngay: input.cua_so_ngay ?? null,
      p_team_key: input.team_key ?? null,
    })
    revalidatePath('/work/tu-sinh')
  })
}

/** Xem trước: nếu chạy luật này BÂY GIỜ thì nó sinh những gì. Không ghi gì cả. */
export async function thuLuat(key: string): Promise<KQ<ThuLuat>> {
  return boc(() => goi<ThuLuat>('work_thu_luat', { p_key: key }))
}

export async function doiNguoiNhan(key: string, staffId: string | null): Promise<KQ<void>> {
  return boc(async () => {
    await goi<void>('work_doi_nguoi_nhan', { p_key: key, p_staff_id: staffId })
    revalidatePath('/work/tu-sinh')
  })
}

// ── Thao tác hàng loạt ──────────────────────────────────────────────────────
export type KetQuaHangLoat = {
  da_sua: number
  bo_qua: number
  /** Việc bị bỏ qua vì còn việc khác chặn — chỉ xảy ra khi chuyển sang "Xong". */
  bi_chan?: number
}

/**
 * Sửa nhiều việc một lượt. Trường nào bỏ trống thì không đụng tới.
 * Việc không có quyền sửa bị bỏ qua và đếm vào `bo_qua` — không ném lỗi,
 * vì chọn 20 việc mà 2 cái không có quyền thì vẫn nên làm 18 cái kia.
 */
export async function hangLoat(ids: number[], input: {
  status?: string | null
  gan_ai?: string | null
  gan_vai?: string
  bo_ai?: string | null
  priority?: number | null
  due?: string | null
  xoa_due?: boolean
  team_id?: number | null
  xoa_team?: boolean
}): Promise<KQ<KetQuaHangLoat>> {
  return boc(async () => {
  const kq = await goi<KetQuaHangLoat>('work_hang_loat', {
    p_ids: ids,
    p_status: input.status ?? null,
    p_gan_ai: input.gan_ai ?? null,
    p_gan_vai: input.gan_vai ?? 'doer',
    p_bo_ai: input.bo_ai ?? null,
    p_priority: input.priority ?? null,
    p_due: input.due ?? null,
    p_xoa_due: input.xoa_due ?? false,
    p_team_id: input.team_id ?? null,
    p_xoa_team: input.xoa_team ?? false,
  })
  lamMoi()
  revalidatePath('/work/tu-sinh')
  return kq
  })
}

// ── Xoá hàng loạt — hai nhịp: xem trước rồi mới xoá ─────────────────────────
export type XemTruocXoa = {
  /** Số việc THỰC SỰ mất — đã cộng cả việc con bị xoá lây theo cascade. */
  se_xoa: number
  /** Trong số đó, bao nhiêu là việc con không được chọn trực tiếp. */
  viec_con: number
  /** Việc đã chọn nhưng không có quyền xoá. */
  bo_qua: number
  binh_luan: number
  nhat_ky: number
  chip: number
  nguoi_lam: number
  /** Bao nhiêu việc trong đó là việc TỰ SINH. */
  tu_sinh: number
  /** Tên các luật tự sinh đang BẬT sẽ dựng lại đúng mấy việc đó. */
  luat_dang_bat: string[]
  /** Chốt danh sách. Phải nộp lại đúng chuỗi này khi bấm xoá thật. */
  dau_van: string | null
}

/**
 * Đếm trước thứ sẽ mất, KHÔNG xoá gì.
 *
 * Con số đáng sợ không phải số việc đã chọn mà là `se_xoa`: `task.parent_id` là
 * FK ON DELETE CASCADE, nên xoá một việc cha là mất cả nhánh con, im lặng.
 * Hộp xác nhận phải nói ra con số đó trước khi CEO bấm.
 */
export async function xemTruocXoa(ids: number[]): Promise<KQ<XemTruocXoa>> {
  return boc(() => goi<XemTruocXoa>('work_xem_truoc_xoa', { p_ids: ids }))
}

/**
 * Xoá thật. `dauVan` là chuỗi do xemTruocXoa() trả về — nộp lại để chứng minh
 * danh sách chưa đổi từ lúc đọc con số. Cron việc tự sinh chạy 15 phút một lần,
 * nên khoảng giữa hai nhịp KHÔNG phải là khoảng an toàn.
 */
export async function xoaHangLoat(ids: number[], dauVan: string): Promise<KQ<{ da_xoa: number; bo_qua: number }>> {
  return boc(async () => {
    const kq = await goi<{ da_xoa: number; bo_qua: number }>('work_xoa_hang_loat', {
      p_ids: ids,
      p_dau_van: dauVan,
    })
    lamMoi()
    revalidatePath('/work/tu-sinh')
    return kq
  })
}
