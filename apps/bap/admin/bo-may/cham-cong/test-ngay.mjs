// Test luật NGÀY ĐỐI CHIẾU TIN NHẮN — chạy: node cham-cong/test-ngay.mjs (exit 0 = đạt, 1 = hỏng).
// Mỗi ca gắn nhãn FIX-* = bản sửa mà ca đó bảo vệ. Gỡ fix → ca đó PHẢI hỏng (red-green).
//
// Bối cảnh (2026-07-25): có người chấm ngày 24/7 nhưng gõ nhầm "25/7" → bot ghi sổ một ngày CHƯA TỚI,
// sinh dòng ma + 2 lời nhắc oan. Luật mới: ngày trong tin phải ĐỐI CHIẾU với ngày GỬI TIN (giờ VN).
//   • ngày gõ  >  ngày gửi tin  → BẤT KHẢ (không ai chấm cho ngày chưa xảy ra) → không đọc được, phải nhắc
//   • ngày gõ  <= ngày gửi tin  → hợp lệ, kể cả bù chấm hôm sau mới gửi ảnh → ghi vào ĐÚNG ngày đã gõ
//   • buLui = số ngày bù lùi (0 = chấm trong ngày) → nơi gọi tự quyết ngưỡng nhắc xác nhận.
//
// chamcong.mjs có guard CLI (dòng ~1331) nên import KHÔNG chạy bot, không đụng Sheet/Discord.
import { parseLine, parseRecords, dongNgayTuongLai } from "./chamcong.mjs";

let dat = 0, hong = 0;
function ok(nhan, thuc, mong) {
  if (thuc === mong) { dat++; return; }
  hong++;
  console.log(`✗ ${nhan}\n    mong: ${mong}\n    thực: ${thuc}`);
}

// Tin gửi lúc nào → chuỗi ISO (UTC). VN = UTC+7 nên phải trừ 7h khi đặt mốc.
//   vn("2026-07-24 09:00") = tin gửi 9h sáng 24/7 giờ VN.
const vn = (s) => {
  const m = s.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 7, +m[5])).toISOString();
};

// Rút gọn kết quả để so sánh: "DD/MM/YYYY|giờ|bu<N>" hoặc "LOI:<mã>" / "KHONG-DOC-DUOC".
const T = (txt, tsVN) => {
  const r = parseLine(txt, vn(tsVN));
  if (!r.ok) return r.loi ? `LOI:${r.loi}` : "KHONG-DOC-DUOC";
  return `${r.date}|${r.time}|bu${r.buLui}`;
};

// ── FIX-tuong-lai: chặn ngày gõ SAU ngày gửi tin ────────────────────────────
// Ca THẬT 24/07/2026 (Minh Ánh): gửi tin lúc 22:06 ngày 24/7 nhưng gõ "25/7".
// Trước fix: bot ghi thành bản ghi 25/7 → sổ mọc dòng ma + nhắc oan "25/7 thiếu check-in".
ok("tương lai 1 ngày (ca Minh Ánh 24/7)", T("25/7 - checkout - 22:06", "2026-07-24 22:06"), "LOI:tuong-lai");
// Gõ nhầm THÁNG cũng là tương lai — không được lẫn sang nhánh "chuyển năm".
ok("tương lai 2 tháng (nhầm tháng)", T("24/9 - checkin - 9:00", "2026-07-25 10:00"), "LOI:tuong-lai");

// ── Chấm trong ngày: không đổi hành vi cũ ───────────────────────────────────
ok("chấm trong ngày", T("24/7 - checkin - 9:00", "2026-07-24 09:05"), "24/07/2026|9:00|bu0");
ok("chấm trong ngày, ghi rõ năm", T("24/07/2026 - checkin - 9:00", "2026-07-24 09:05"), "24/07/2026|9:00|bu0");

// ── FIX-bu-lui: hôm sau mới gửi check-out vẫn ghi vào ĐÚNG ngày đã làm ──────
// Đây là ca Dũng nêu: "nhỡ hôm sau người dùng mới gửi checkout thì sao".
ok("bù chấm hôm sau mới gửi", T("24/7 - checkout - 18:00", "2026-07-25 10:00"), "24/07/2026|18:00|bu1");
ok("bù chấm đúng biên 7 ngày", T("18/7 - checkin - 9:00", "2026-07-25 10:00"), "18/07/2026|9:00|bu7");
ok("bù chấm 8 ngày (quá biên → nơi gọi nhắc)", T("17/7 - checkin - 9:00", "2026-07-25 10:00"), "17/07/2026|9:00|bu8");

// ── FIX-nua-dem: mốc ngày lấy theo GIỜ VN, không phải UTC ───────────────────
// Tan ca 23:50 nhưng bấm gửi lúc 00:10 hôm sau → ngày TIN đã sang 25/7, ngày GÕ vẫn 24/7 ⇒ bù lùi hợp lệ.
// Nếu tính theo UTC thì tin 17:30Z vẫn là 24/7 → buLui=0, sai mốc.
ok("gửi sau nửa đêm (00:10 VN ngày 25/7)", T("24/7 - checkout - 23:50", "2026-07-25 00:10"), "24/07/2026|23:50|bu1");
ok("gửi sát nửa đêm (23:50 VN ngày 24/7)", T("24/7 - checkout - 23:50", "2026-07-24 23:50"), "24/07/2026|23:50|bu0");

// ── FIX-chuyen-nam: "31/12" gõ ngày 01/01 là HÔM QUA, không phải 364 ngày tới ─
// Không có fix này, luật tương lai sẽ chặn oan toàn bộ ngày cuối năm gõ sang năm mới.
ok("chuyển năm 31/12 gõ ngày 01/01", T("31/12 - checkout - 18:00", "2027-01-01 10:00"), "31/12/2026|18:00|bu1");

// ── Không đổi: thiếu thành phần vẫn là lỗi cú pháp (luật 3 thành phần giữ nguyên) ──
ok("thiếu ngày", T("checkin 9:00", "2026-07-24 09:05"), "KHONG-DOC-DUOC");
ok("thiếu giờ", T("24/7 checkin", "2026-07-24 09:05"), "KHONG-DOC-DUOC");
ok("thiếu vào/ra", T("24/7 - 9:00", "2026-07-24 09:05"), "KHONG-DOC-DUOC");

// ── parseRecords: cùng luật, và tin nhiều dòng lọc bỏ dòng ngày tương lai ───
const R = (txt, tsVN) => parseRecords(txt, vn(tsVN)).map((r) => `${r.type}@${r.date}`).join(",");
ok("nhiều dòng hợp lệ", R("24/7 - checkin - 9:00\n24/7 - checkout - 18:00", "2026-07-24 18:05"),
  "checkin@24/07/2026,checkout@24/07/2026");
// Dòng tương lai bị LOẠI, dòng hợp lệ vẫn ghi → không vì một dòng sai mà mất cả tin.
ok("nhiều dòng, một dòng tương lai bị loại", R("24/7 - checkin - 9:00\n25/7 - checkout - 18:00", "2026-07-24 18:05"),
  "checkin@24/07/2026");

// ── dongNgayTuongLai: nguồn NỘI DUNG của lời nhắc "ngày sai" ────────────────
// Nhắc phải nêu ĐÚNG cặp (ngày đã gõ, ngày gửi tin) thì người đọc mới biết sai ở đâu.
const D = (txt, tsVN) => dongNgayTuongLai(txt, vn(tsVN)).map((r) => `${r.date}<${r.ngayTin}`).join(",");
ok("nêu đúng ngày gõ và ngày gửi", D("25/7 - checkout - 22:06", "2026-07-24 22:06"), "25/07/2026<24/07/2026");
ok("tin hợp lệ thì không có gì để nhắc", D("24/7 - checkout - 18:00", "2026-07-25 10:00"), "");
ok("bù chấm xa cũng KHÔNG phải ngày sai", D("17/7 - checkin - 9:00", "2026-07-25 10:00"), "");
ok("chuyển năm không bị coi là ngày sai", D("31/12 - checkout - 18:00", "2027-01-01 10:00"), "");
ok("tin nhiều dòng: chỉ nêu dòng tương lai", D("24/7 - checkin - 9:00\n25/7 - checkout - 18:00", "2026-07-24 18:05"),
  "25/07/2026<24/07/2026");
// Cùng một ngày sai lặp lại 2 dòng → chỉ nhắc 1 lần, không nói lải nhải.
ok("gộp trùng ngày sai", D("25/7 - checkin - 9:00\n25/7 - checkout - 18:00", "2026-07-24 18:05"),
  "25/07/2026<24/07/2026");
ok("thiếu cú pháp thì không tính là ngày sai", D("25/7 gì đó", "2026-07-24 18:05"), "");

// ── FIX-ngay-hai-cham: chữ số của NGÀY không bao giờ bị đọc thành GIỜ ────────
// Ca THẬT 2026-10-07 (anh Bình): "6/10: check out bình 18h" → bot ghi ra 10:00 (lấy "10:" của ngày "6/10:" làm giờ).
ok("ngày rồi ':' — ca thật checkout", T("6/10: check out bình 18h", "2026-10-07 08:38"), "06/10/2026|18:00|bu1");
ok("ngày rồi ' :' — ca thật checkin", T("7/10 : check in bình 9h", "2026-10-07 08:38"), "07/10/2026|9:00|bu0");
ok("ngày rồi ':' — giờ H:MM", T("12/10: checkin 8:22", "2026-10-12 08:25"), "12/10/2026|8:22|bu0");
ok("ngày rồi ':' dính chữ", T("12/10:checkin 8:22", "2026-10-12 08:25"), "12/10/2026|8:22|bu0");
ok("ngày D.M rồi ':'", T("6.10: in 8h", "2026-10-06 08:05"), "06/10/2026|8:00|bu0");
ok("ngày D/M/YYYY rồi ':'", T("06/10/2026: out 18h", "2026-10-06 18:05"), "06/10/2026|18:00|bu0");
ok("ngày rồi ' - '", T("6/10 - checkout - 18:23", "2026-10-06 18:25"), "06/10/2026|18:23|bu0");
ok("ngày rồi '-' dính giờ", T("6/10-17:05-checkout", "2026-10-06 17:10"), "06/10/2026|17:05|bu0");
// Cùng gốc, lớp PHÚT-TỪ-NGÀY: giờ trơn đứng trước ngày 2 chữ số từng lấy phút từ ngày ("8h 06/10" → 8:06); và ngày rồi ";".
ok("giờ trơn rồi ngày → phút không lấy từ ngày", T("checkin 8h 06/10", "2026-10-06 08:05"), "06/10/2026|8:00|bu0");
ok("giờ trơn rồi ngày D/M/YYYY", T("in 8h 11/10/2026", "2026-10-11 08:05"), "11/10/2026|8:00|bu0");
ok("ngày rồi ';'", T("6/10; in 8h", "2026-10-06 08:05"), "06/10/2026|8:00|bu0");
ok("loại, ngày rồi ':' rồi giờ", T("in 11/10: 11h", "2026-10-11 11:05"), "11/10/2026|11:00|bu0");
const RT = (txt, tsVN) => parseRecords(txt, vn(tsVN)).map((r) => `${r.type}@${r.date}@${r.time}`).join(",");
ok("hai dòng ngày rồi ':' — ca thật", RT("6/10: check out bình 18h\n7/10 : check in bình 9h", "2026-10-07 08:38"),
  "checkout@06/10/2026@18:00,checkin@07/10/2026@9:00");

console.log(`\n${dat} đạt · ${hong} hỏng`);
process.exit(hong ? 1 : 0);
