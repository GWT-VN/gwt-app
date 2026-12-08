import { Flow, FlowList, FlowNode, FlowParallel } from '@/components/ui/flow'
import { BienThe, KhoiHang } from '../_khung/tam'

/* Demo dùng chung cho KhoiFlow (/ds/tron) và KhoiFlowHang (/ds) — dữ liệu demo. Flow chưa có trên artifact. */

const TICKET = (
  <Flow aria-label="Quy trình ticket">
    <FlowNode trangThai="xong">Mới</FlowNode>
    <FlowNode trangThai="dang" moTa="KTV đang kiểm tra máy">
      Đang xử lý
    </FlowNode>
    <FlowNode>Chờ khách</FlowNode>
    <FlowNode>Xong</FlowNode>
  </Flow>
)

const BAO_HANH = (
  <Flow aria-label="Quy trình bảo hành">
    <FlowNode trangThai="xong">Lắp máy</FlowNode>
    <FlowParallel>
      <FlowNode trangThai="dang">Kích hoạt BH</FlowNode>
      <FlowList>
        <FlowNode>Hẹn bảo trì</FlowNode>
        <FlowNode moTa="6 tháng sau lắp">Bảo trì lần 1</FlowNode>
      </FlowList>
    </FlowParallel>
  </Flow>
)

const SUA_CHUA = (
  <Flow aria-label="Quy trình sửa chữa">
    <FlowNode trangThai="xong">Tiếp nhận</FlowNode>
    <FlowNode trangThai="dang">Chẩn đoán</FlowNode>
    <FlowParallel>
      <FlowNode>Thay linh kiện</FlowNode>
      <FlowNode trangThai="tat" moTa="Hết hạn bảo hành">
        Đổi máy
      </FlowNode>
    </FlowParallel>
    <FlowNode>Bàn giao</FlowNode>
  </Flow>
)

const DOC = (
  <Flow huong="doc" aria-label="Quy trình sửa chữa (dọc)">
    <FlowNode trangThai="xong">Tiếp nhận</FlowNode>
    <FlowNode trangThai="dang">Chẩn đoán</FlowNode>
    <FlowParallel>
      <FlowNode>Thay linh kiện</FlowNode>
      <FlowNode trangThai="tat">Đổi máy</FlowNode>
    </FlowParallel>
    <FlowNode>Bàn giao</FlowNode>
  </Flow>
)

/** #flow — bản cột cho /ds/tron (chưa có preview artifact để so khớp). */
export function KhoiFlow() {
  return (
    <section id="flow" className="scroll-mt-6">
      <h2 className="mb-4 [font:var(--text-heading-xs)]">
        <a href="#flow">Flow</a>
      </h2>
      <div className="flex max-w-[1000px] flex-col gap-6">
        {TICKET}
        {BAO_HANH}
        {SUA_CHUA}
        {DOC}
      </div>
    </section>
  )
}

/** #flow dạng hàng cho /ds. */
export function KhoiFlowHang() {
  return (
    <KhoiHang neo="flow">
      <BienThe ten="Ngang" moTa="Mặc định. Bước đã xong có dấu ✓, bước đang làm nổi khung. Sơ đồ rộng hơn chỗ thì cuộn ngang.">
        {TICKET}
      </BienThe>
      <BienThe ten="Song song" moTa="Rẽ nhánh khi hai việc chạy cùng lúc. Một nhánh có thể là chuỗi nhiều bước.">
        {BAO_HANH}
      </BienThe>
      <BienThe ten="Nhập lại · bước tắt" moTa="Các nhánh gộp về bước sau. Bước không áp dụng thì mờ, đường nối vào nó cũng mờ.">
        {SUA_CHUA}
      </BienThe>
      <BienThe ten="Dọc" moTa="Bước trên xuống dưới, nhánh đứng cạnh nhau. Dùng ở cột hẹp.">
        {DOC}
      </BienThe>
    </KhoiHang>
  )
}
