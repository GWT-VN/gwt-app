# Bot Pancake tự trả lời — RUNBOOK

Mỗi lượt: `launchd` gọi script → đọc hội thoại mới → phân loại (Claude Sonnet) → soạn (Claude Haiku 5.5, hoặc GPT) → gửi / chuyển người, báo Discord.
Thiết kế: `docs/specs/2026-11-25-chatbot-pancake-gwt-app-design.md`.

## Chạy

**Mac mini (chạy thật từ 2026-12-07):** code ở `~/Bots/gwt-app` (clone từ repo trần `~/Bots/gwt-app.git` — Mac mini không có quyền
GitHub), launchd `com.gwt.pancake.app` (`~/Library/LaunchAgents/com.gwt.pancake.app.plist`) chạy mỗi 60 giây trong `apps/web`,
`ENV_FILE=~/Bots/.secrets/gwtapp-pancake.env`, log `~/Bots/logs/pancake-app.log`. `node_modules` chỉ cần `@supabase/supabase-js`.

Cập nhật code — Mac mini chạy **`rework/v2.0.0`** (từ 11/12/2026; trước đó chạy nhánh `feat/chatbot-pancake-tu-tra-loi`).
Sửa bot trên nhánh tên có `chatbot`/`pancake` → PR vào rework → merge → deploy từ máy dev (test bot xanh mới đẩy,
không cần khởi động lại — lượt sau dùng code mới; script in sẵn lệnh lùi):

```bash
git fetch origin && git checkout --detach origin/rework/v2.0.0 && bash apps/web/scripts/pancake-deploy.sh
```

Rào: chỉ nhánh tên có `chatbot`/`pancake` được sửa file bot — `tools/scripts/rao-bot.sh`, gọi từ `.githooks/pre-commit`
và check GitHub `Rào bot Pancake` (`.github/workflows/rao-bot.yml`). Luật cho agent: `CLAUDE.md` cùng thư mục.

Tắt hẳn: `launchctl bootout gui/$(id -u)/com.gwt.pancake.app && launchctl disable gui/$(id -u)/com.gwt.pancake.app`.
Bật lại: `launchctl enable …` rồi `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.gwt.pancake.app.plist`.

```bash
# chạy tay một lượt, Node ≥ 24
ENV_FILE=~/Bots/.secrets/gwtapp-pancake.env \
  node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON apps/web/scripts/pancake-luot.ts        # theo PANCAKE_TU_GUI
# thêm --kho: chạy khô — ép chế độ "thu" (không gửi gì cho khách), webhook Discord nhận dòng ✉️ THỬ
```

Env: `ENV_FILE` được nạp vào `process.env`; biến đặt inline (`PANCAKE_TU_GUI=thu node …`) hoặc từ launchd THẮNG file; trùng khoá trong file thì dòng SAU thắng.
Thư mục sổ đếm không ghi được → `{"loi":"DEM_DIR_HONG"}`, thoát 1 (không chạy, để trần/ngày không mở toang).

Stdout: đúng một dòng JSON mỗi page `{"trang":…,"viec":…,"gui":…}`; thoát 1 nếu có `loi`. Không in chữ khách / SĐT / khoá.

Biến env (xem `.env.example`): `PANCAKE_TU_GUI` `PANCAKE_PAGES` `PANCAKE_PAGE_TOKEN_<id>` `PANCAKE_TU_GUI_TRANG` `PANCAKE_GIO_LAM`
`PANCAKE_GIO_BOT` `PANCAKE_TRAN_NGAY` `PANCAKE_DEM_DIR` `PANCAKE_HOTLINE` `PANCAKE_PHAN_LOAI_MODEL` `PANCAKE_TRA_LOI_MODEL`
`PANCAKE_PING_KHIEU_NAI` `DISCORD_WEBHOOK_PANCAKE_BAO` (+ `DISCORD_PANCAKE_BAO_THREAD` nếu webhook là kênh Forum: id bài để đăng vào, thiếu thì Discord trả 400) `SUPABASE_URL` `SUPABASE_SERVICE_ROLE_KEY` `ANTHROPIC_API_KEY` `OPENAI_API_KEY`.
Sai / thiếu biến nào → in `{"loi":"…"}` (chỉ nêu tên biến) và thoát 1, không gửi gì.

## Bật / tắt

Sửa `PANCAKE_TU_GUI` trong file env (lượt sau có hiệu lực, không cần khởi động lại):
- `tat` — không làm gì. · `thu` — phân loại + soạn + báo Discord nhưng KHÔNG gửi khách. · `bat` — tự gửi.

Khi nghi ngờ: đặt `tat` trước, tìm nguyên nhân sau.

## Đổi page

`PANCAKE_PAGES` (JSON id + tên ≤ 14 ký tự) + `PANCAKE_PAGE_TOKEN_<id>`; page nào được tự gửi thì có id trong `PANCAKE_TU_GUI_TRANG`.
Page Zalo cá nhân (`pzl_`) và Shopee (`spo_`) không bao giờ được tự gửi. Thêm page mới: chạy `thu` một thời gian rồi mới đưa vào `PANCAKE_TU_GUI_TRANG`.

## Đổi giờ

- `PANCAKE_GIO_LAM` (mặc định `1-6 08:00-18:00`, giờ VN): trong giờ này bot im, nhân viên làm.
- `PANCAKE_CHO_NV_PHUT` (1–29, lẻ được vd `7.5`, tuỳ chọn — anh Dũng 08/12): có thì trong `PANCAKE_GIO_LAM` (ca NV) bot vẫn đọc + ghi ticket + báo nhóm,
  và tự trả lời tin khách đã chờ quá ngần ấy phút mà không NV nào trả lời (kể cả khi NV từng nhắn trong 24 giờ).
- NV đã trả lời tin khách đang chờ → bot vẫn soạn câu trả lời và báo Discord dạng `📝 MẪU — NV đã trả lời, bot không gửi` để so; không gửi khách.
  Bot chạy cả ngày (anh Dũng chốt 2026-12-07): đặt `0-0 00:00-00:01` — giờ làm chỉ còn 1 phút Chủ nhật, cấu hình chưa có cách tắt hẳn.
- `PANCAKE_GIO_BOT` (vd `18:00-22:00`): bot chỉ chạy trong khung này; bỏ trống = mọi giờ ngoài giờ làm.
- `PANCAKE_TRAN_NGAY` (mặc định 20): trần số hội thoại bot gửi mỗi page mỗi ngày. Sổ đếm ở `~/Bots/state/pancake-app-dem-<pageId>.json`
  (đổi thư mục bằng `PANCAKE_DEM_DIR`); xoá file = đếm lại từ 0 trong ngày.

## Log

`~/Bots/logs/pancake-app.log` (stdout + stderr của launchd). Mỗi lượt vài dòng JSON như trên. Lỗi là mã ngắn (`PANCAKE_HTTP_429`, `CLAUDE_HTTP_529`…).

## Bot cũ phải tắt

Hai bot cùng chạy = khách nhận tin đôi. Plist `com.gwt.pancake` do `GWT-Agent-Team/mac/cai-launchd.sh --chi com.gwt.pancake` cài (không phải từ GWT-ERP `scripts/chatbot/mac/`).
**Tắt = CẢ HAI lệnh** (chỉ `bootout` thì lần chạy `cai-launchd.sh` sau nạp lại):

```bash
launchctl bootout gui/$(id -u)/com.gwt.pancake
launchctl disable gui/$(id -u)/com.gwt.pancake
```

Rồi gỡ `com.gwt.pancake` khỏi danh sách nhãn của `cai-launchd.sh`. Kiểm:

```bash
launchctl print gui/$(id -u)/com.gwt.pancake          # phải báo "Could not find service"
launchctl print-disabled gui/$(id -u) | grep pancake  # com.gwt.pancake => disabled
```

Nhãn mới `com.gwt.pancake.app` tắt theo đúng cách: `bootout` + `disable` (bật lại: `enable` + `bootstrap`).

## Quay về bot cũ

Không bao giờ bật cả hai cùng lúc — tắt bản mới TRƯỚC:
1. `launchctl bootout gui/$(id -u)/com.gwt.pancake.app` rồi `launchctl disable gui/$(id -u)/com.gwt.pancake.app` (và đặt `PANCAKE_TU_GUI=tat`).
2. Thêm lại `com.gwt.pancake` vào danh sách nhãn của `cai-launchd.sh`, rồi `launchctl enable gui/$(id -u)/com.gwt.pancake` và `bash GWT-Agent-Team/mac/cai-launchd.sh --chi com.gwt.pancake` (bootstrap).
3. Hội thoại bản mới đã `da_xu_ly` nên bot cũ không trả lại tin cũ.

## Giá và khuyến mãi bot báo

anh Dũng chốt 2026-11-30: giá máy, % giảm, quà và giá lõi bán trực tiếp (Facebook) lấy theo artifact bảng giá
https://claude.ai/artifact/D1qQ7wHcTwRSMq3oZnM6sM, **không** lấy từ sheet CTKM nữa.

- Dữ liệu nằm ở `chatbot.promotions` (Masterdata), `kenh = 'Facebook'`, `source = 'bang-gia-artifact'`; bot đọc qua view
  `api.chatbot_promotion` (chỉ tháng hiện tại). Máy: CTS20NG, CTD50NG, CTS10NB/NW, GPUN-4000XEN-G (GN610), GTUN-8600HP-G
  (USH10), WH15A, WH30A. Lõi: 15 mã lõi (giá sau KM < niêm yết thì bot báo "giá bán trực tiếp …, giá niêm yết …").
- Job `com.gwt.dong-bo-ctkm` (06:00, đọc tab "Tracking FB") **đã tắt** trên Mac mini 2026-11-30 (`launchctl bootout` +
  `disable`). Bật lại sẽ xoá và ghi đè các dòng tháng hiện tại có `source = 'sheet-ctkm'` — dòng `bang-gia-artifact` không bị xoá
  nhưng bị upsert đè nếu sheet có cùng mã.
- 2026-12-29: CTS20 thôi tặng GN610, quà tháng 12 về combo 14.900.000đ (bình gas, lõi PCF, lõi NF, gói test) — thẻ `CTS20KM` còn một tin.
  Đổi quà của máy có thẻ KM thì sửa CẢ HAI: `chatbot.promotions` trước, thẻ trong `the-noi-dung.ts` sau (lệch số là bot chặn thẻ).
- 2027-01-01 (VAT 10%): thẻ nạp lại từ bản xuất page Ge Water Technician 03:35 ngày 1/1; tin `CTS20KM` thứ hai (giá 2026) bỏ tay vì page chưa xoá —
  lần xuất sau nếu còn thì bỏ tiếp. 7 giá lõi tháng 1 đã đổi ở `chatbot.promotions`. Giá ví dụ trong lời dặn (`tu-tra.ts`) đổi theo.
- View chỉ thấy tháng hiện tại: đã chép sẵn tháng 11 và tháng 12/2026. Sang tháng mới, hoặc artifact đổi giá, phải ghi lại
  `chatbot.promotions` (Data → `execute_sql`) — không thì bot báo giá niêm yết, không quà.

## Bài đã duyệt từ kênh nạp Discord (Bắp)

anh Dũng 2026-12-22: khách cũng được trả lời theo thông số mới nạp. `tra_may` kèm các bài `chatbot.knowledge_docs` có
`source = 'discord_nap'`, chưa bị thay (`thay_boi` trống), dòng `Mã máy:` khớp máy đang tra (`khoiBaiNap` trong `cong-cu/so-lieu-chu.ts`).
Duyệt xong là bot dùng ngay ở lượt sau, không cần deploy.

- `doc_type = 'noi_bo'` không bao giờ đưa cho bot. Dòng `> Nạp bởi …`, `Nguồn: …` và dòng có link Discord bị bỏ trước khi đưa cho model.
- Bài ghi `Mã máy: tất cả` chưa được đọc (chỉ bài của đúng máy).
- Gỡ một bài khỏi bot: đổi `doc_type` thành `noi_bo` hoặc đặt `thay_boi`.

## Kiểm bằng SQL

```sql
select page_id, count(*) as da_bao
from chatbot.pancake_conversations
where discord_bao_luc > now() - interval '1 day'
group by 1 order by 2 desc;
```

## Model soạn trả lời

**Đang dùng (anh Dũng chốt 26/11/2026): `PANCAKE_TRA_LOI_MODEL=claude-haiku-5-5`, bật suy luận (thinking adaptive, effort medium).**
Tên model bắt đầu `claude-` → gọi Anthropic (`goiClaudeCongCu` trong `claude.ts`, dùng `ANTHROPIC_API_KEY`); còn lại → OpenAI như cũ.
Đổi lại GPT chỉ cần đặt lại biến này. `OPENAI_API_KEY` vẫn bắt buộc (embedding của kho tài liệu).

Đo 26/11/2026 (tin khách thật trên Forum + 7 câu tổng hợp): Haiku nhanh hơn GPT 2–3 lần, chọn máy dứt khoát hơn; tắt suy luận thì 2/7 câu
rớt kiểm căn cứ và hay tự chèn giá, bật suy luận thì 0/7 rớt, bớt chèn giá, chậm hơn khoảng 1,5–2 lần (6–24 giây/câu).

### Đo GPT (trước khi đổi)

Từng chọn **gpt-6.1-terra**: `PANCAKE_TRA_LOI_MODEL=gpt-6.1-terra`. Bot gọi `/v1/responses` (không phải chat/completions) vì gpt-5.6+/6.x từ chối function tools trên chat/completions.

Đo 25/11/2026 trên 30 câu khách thật; "câu có ý không căn cứ" do gpt-5.5-pro chấm đối chiếu kết quả tool.

| model | số câu | tự gửi được | câu có ý không căn cứ / ý | token vào/ra | giây/câu |
|---|---|---|---|---|---|
| gpt-6.1-terra (CHỌN) | 30 | 26 | 0 / 0 | 428k / 20k | 15,9 |
| gpt-5.5 | 30 | 25 | 1 / 5 | 447k / 32k | 13,6 |
| gpt-5.6-terra | 30 | 26 | 2 / 4 | 392k / 23k | 9,8 |
| gpt-6.2-sol | 30 | 26 | 1 / 5 | 470k / 19k | 13,8 |
| gpt-5.4-mini (đo trước khi sửa lỗi giá KM) | 30 | 23 | — (4 câu bị rào "căn cứ không khớp") | 399k / 17k | 3,5 |
