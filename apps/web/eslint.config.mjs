import { readFileSync } from "node:fs";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import gwt from "./eslint/khong-mau-tho.mjs";

// Ratchet luật màu thô (CEO 03/12, học Kumo `no-primitive-colors`): file tồn đọng miễn tạm, sửa xong thì xoá khỏi JSON.
const mauThoTonDong = JSON.parse(readFileSync(new URL("./eslint/mau-tho-ton-dong.json", import.meta.url), "utf8"));

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs}"],
    plugins: { gwt },
    rules: { "gwt/khong-mau-tho": "error" },
  },
  // `[code]` trong đường dẫn route là ký tự glob → thoát `\[` `\]` để khớp đúng tên file.
  ...(mauThoTonDong.length
    ? [{ files: mauThoTonDong.map((f) => f.replace(/[[\]]/g, "\\$&")), rules: { "gwt/khong-mau-tho": "off" } }]
    : []),
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
