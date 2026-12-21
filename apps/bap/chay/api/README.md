Đường chạy API (Claude Agent SDK) cho Bơ, Nho, Dâu — `node chay/api/agent.mjs <tên>` (cài: `cd chay/api && npm ci`, không `--omit=optional`).

- `agent.mjs`: Gateway → `cong-tin.mjs` (`xetTin`) → hàng đợi (mỗi kênh/thread 1 lượt, cả agent tối đa 2, chờ tối đa 10) → `query()` resume theo kênh (`~/Bots/agent-<tên>/phien-kenh.json`) → Discord REST.
- `so-chi.mjs`: `logs/chi-<tên>-<ngày VN>.json`. Chạm `tran_chi_ngay_usd` (mặc định 5) hoặc 3 lỗi API liên tiếp → `~/Bots/agent-<tên>/duong` = `phien|<mai>`, thoát 0.
- Khoá: `~/Bots/.secrets/anthropic.env` (`ANTHROPIC_API_KEY`), `~/.claude/channels/<state>/.env` (`DISCORD_BOT_TOKEN`). Không bao giờ ra log.
