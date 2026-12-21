#!/bin/zsh
# Chạy đủ bộ kiểm như CI (.github/workflows/ci.yml) ngay trên máy — không cần GitHub.
#   zsh tools/kiem.sh          → cài sạch (npm ci) rồi chạy hết
#   zsh tools/kiem.sh --nhanh  → bỏ bước npm ci (dùng node_modules đang có)
# Thoát 0 = xanh hết; khác 0 = có phần đỏ (in tên phần). .githooks/pre-push gọi file này.
# ponytail: chạy tuần tự, ~2–4 phút; song song hoá khi thấy chậm.
emulate -L zsh
setopt pipefail
GOC=${0:A:h:h}
cd "$GOC" || exit 1
nhanh=0; [[ $1 == --nhanh ]] && nhanh=1
do=()
buoc() { local ten=$1; shift; print -r -- "── $ten"; if "$@"; then print -r -- "   ✓ $ten"; else print -r -- "   ✗ $ten"; do+=("$ten"); fi }
cai() { (( nhanh )) || (cd "$1" && npm ci --silent >/dev/null 2>&1) }
for d in shopee admin tro-ly; do buoc "cài $d" cai $d; done
for d in shopee admin tro-ly; do buoc "test $d" zsh -o pipefail -c "cd '$GOC/$d' && npm test --silent 2>&1 | tail -4"; done
buoc "test repo" zsh -o pipefail -c "node --test tests/*.test.mjs hooks/*.test.mjs mac/cau-hinh.test.mjs 2>&1 | tail -4"
buoc "cài chay/api" cai chay/api
buoc "SDK đúng bản khoá" zsh -o pipefail -c "cd chay/api && node -e \"import('@anthropic-ai/claude-agent-sdk').then(m=>{const v=require('./node_modules/@anthropic-ai/claude-agent-sdk/package.json').version;if(typeof m.query!=='function'||v!=='0.3.328')process.exit(1)})\""
buoc "test chay/api" zsh -o pipefail -c "node --test tests/api-agent.test.mjs tests/so-chi.test.mjs tests/cong-tin.test.mjs tests/gateway.test.mjs tests/quet-kenh.test.mjs tests/nhac-viec.test.mjs tests/mcp-so-nho.test.mjs tests/the-viec.test.mjs tests/cu-phap.test.mjs 2>&1 | tail -4"
buoc "quét bí mật/PII toàn cây" zsh -o pipefail -c "git ls-files -z | xargs -0 python3 tools/scripts/scan_pii_secrets.py"
if (( $#do )); then print -r -- "ĐỎ: ${(j:, :)do}"; exit 1; fi
print -r -- "XANH HẾT"
