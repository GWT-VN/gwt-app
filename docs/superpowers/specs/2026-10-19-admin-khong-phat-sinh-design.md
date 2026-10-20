# Phiên Admin: không phát sinh thì không gửi · tổng kết tuần trống · hỏi báo cáo quỹ theo kỳ (thiết kế)

Ngày: 2026-10-19 · Trạng thái: **đã code (PR), chờ triển khai trên Mac mini** · Vận hành: RUNBOOK mục "Phiên Admin".

## 1. Yêu cầu (chủ dự án, 2026-10-19)

1. Mọi việc gửi định kỳ: không phát sinh thì KHÔNG gửi gì. DM lỗi anh Dũng (`dm-loi.mjs`) và DM nháp (`dm-nhap.mjs`) giữ nguyên.
2. Cả tuần không phát sinh → MỘT tin tổng kết "tuần này không phát sinh" (mỗi quỹ một dòng), gửi cùng người nhận. Tuần có
   phát sinh thì không tổng kết.
3. Hỏi thì báo trạng thái theo kỳ: đến hiện tại (tồn quỹ), hôm nay, hôm qua, tuần này, tháng này, một khoảng ngày.

## 2. Rà mọi chỗ gửi tin định kỳ

| Việc (job) | Gửi gì | "Phát sinh" | Đổi? |
|---|---|---|---|
| Báo cáo sổ quỹ 20:30 (`soquy` → `report.mjs`) | DM `REPORT_RECIPIENTS` | ≥ 1 dòng thu/chi mang ngày báo cáo ở BẤT KỲ quỹ nào | **Có** — trước đây luôn gửi |
| Nhắc lại ⚠️ cuối ngày 20:30 (`scanner.mjs` `nhacLai`) | trả lời trong kênh | còn tin ⚠️ cùng lý do chưa sửa trong 7 ngày | Không — vốn chỉ gửi khi có |
| Dán ⌛ + rep hết hạn (`scanner.mjs`) | react + trả lời trong kênh | có tin ⚠️ vừa quá hạn sửa | Không — vốn chỉ gửi khi có |
| Quét mỗi giờ 08–20 (`soquy-bu`, `--no-report`) | ✅/⚠️/📷 trên tin | có tin mới/tin sửa | Không — theo tin |
| Chấm công 00:30 `nhac` (`chamcong.mjs`) | trả lời trong kênh | có lỗi chấm công MỚI chưa nhắc (`toAdd`) | Không — vốn chỉ gửi khi có |
| Chấm công 00:30 `run` / `fill-absent` / `sort` / `totals` / `sync-supabase` | không gửi Discord | — | Không |
| `watchdog.sh` | không gửi Discord (chỉ mở lại phiên + prompt "Quét bù") | — | Không |
| `dm-loi.mjs`, `dm-nhap.mjs` | DM anh Dũng | có lỗi / có bản nháp | Không (yêu cầu giữ) |

Chỉ một chỗ vi phạm: báo cáo sổ quỹ. Lệnh `report` của chấm công (`chamcong.mjs report`) không nằm trong lịch nào.

## 3. Lựa chọn mặc định — chủ dự án sửa được

- **Phát sinh (báo cáo ngày)** = có ít nhất một dòng có Thu hoặc Chi ≠ 0 mang đúng ngày báo cáo, ở bất kỳ quỹ nào trong 3 quỹ.
  Không phát sinh → bỏ CẢ tin (cả dòng tồn quỹ, CÓ HĐ chưa hoàn ứng, lời nhắc tick). Ngày báo cáo vẫn là `reportDayDMY`
  (chạy 00:00–05:59 thì lùi về hôm trước). Có phát sinh → tin y hệt định dạng cũ.
- **Tuần** = thứ Hai–Chủ nhật theo lịch VN. Tin tổng kết gửi ở lượt 20:30 có ngày báo cáo là **Chủ nhật**, chỉ khi cả 7 ngày
  không có dòng nào ở mọi quỹ. Mỗi quỹ một dòng: "không phát sinh · tồn quỹ …đ" (kèm tồn quỹ để vẫn thấy số dư mỗi tuần).
  Chủ nhật lỡ lượt (máy tắt) thì tuần đó không có tổng kết — không gửi bù.
- **Chống gửi đôi**: mốc `~/Bots/.khoa/admin-tuan-<ngày thứ Hai YYYY-MM-DD>`, tạo nguyên tử (`wx`) TRƯỚC khi gửi; không ai nhận
  được thì xoá mốc để lượt chạy lại gửi tiếp. Mốc nằm ngoài thư mục khoá ghi `admin-ghi` (thư mục đó phải rỗng). `--dry` không
  tạo mốc.
- **Tổng kết tuần chỉ cho sổ quỹ.** Chấm công không có "báo cáo ngày" để im lặng — kênh chấm công chỉ nhận lời nhắc lỗi; tin
  "tuần không lỗi" vào kênh là ồn.
- **Hỏi báo cáo theo kỳ** — lệnh MCP `bao_cao_quy(chat_id, message_id, ky, tu?, den?)`, CHỈ ĐỌC sổ:
  - `ky`: `hien_tai` (tồn quỹ + CÓ HĐ chưa hoàn ứng), `hom_nay`, `hom_qua`, `tuan_nay` (thứ Hai → hôm nay), `thang_nay`
    (ngày 1 → hôm nay), `khoang` (`tu`/`den` dd/mm/yyyy, tối đa 366 ngày). Ngày theo lịch VN của lúc hỏi (không lùi 6 giờ như
    báo cáo cuối ngày). Tồn quỹ luôn là tồn **hiện tại** (ghi rõ trong tin).
  - Người được hỏi = người gửi tin THẬT (lệnh tự đọc tin, không tin chữ Claude truyền) có id trong `REPORT_RECIPIENTS` hoặc là
    `DUNG_USER_ID`. Người khác → lệnh tự trả lời một câu từ chối ngắn dưới tin.
  - Báo cáo LUÔN gửi qua DM riêng của người hỏi (số liệu quỹ không lên kênh, vì kênh sổ quỹ có nhân viên khác). Hỏi trong
    kênh → kênh chỉ nhận một dòng "đã gửi báo cáo qua tin nhắn riêng".
  - Chỉ trong kênh/DM phiên Admin đang nghe: do `~/.claude/channels/discord-admin/access.json` quyết (lệnh không tự rào kênh —
    báo cáo chỉ đi DM người được phép, kể cả khi bị lừa truyền kênh khác). Muốn hỏi qua DM bot: `dmPolicy: "allowlist"` +
    `allowFrom` = id chị Trang, chị Hiền, anh Dũng (checklist triển khai — máy dev không đọc được file đó).
  - Chế độ nháp: không gửi gì cho người hỏi; DM anh Dũng bản nháp ("sẽ gửi báo cáo …" / "sẽ từ chối").
- Hàm thuần dùng chung (`report.mjs`): `tomTatQuy` (thay `fundSummary`), `khoangKy`, `tuanCua`, `coPhatSinh`, `buildMessage`
  (thêm tuỳ chọn tiêu đề/kỳ), `tinTuan`, `baoCaoKy`, `readBooks`, `dm` — báo cáo ngày, tổng kết tuần và lệnh hỏi dùng chung,
  không chép.

## 4. Thử

- `cd ~/Bots/gwt-discord-bot/admin/bo-may && node xet-duyet-chi-phi/report.mjs --dry [--date=dd/mm/yyyy]` → in tin sẽ gửi,
  hoặc "không phát sinh … — không gửi" (+ tin tổng kết tuần nếu là Chủ nhật tuần trống). CLI tự nạp `admin.env` + token.
- `node --test` (`admin/so-quy/bao-cao.test.mjs`): đủ ca ngày trống / ngày có / Chủ nhật tuần trống + chạy lại / tuần có phát
  sinh / từng kỳ + ranh giới ngày-tháng + ô ngày serial / người không được phép.
