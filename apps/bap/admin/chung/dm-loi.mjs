#!/usr/bin/env node
// admin/chung/dm-loi.mjs "<job>: <dòng lỗi>" — admin/mac/chay-dinh-ky.sh gọi khi job định kỳ lỗi: DM anh Dũng một dòng.
// Không in gì (không lộ bí mật vào log), luôn thoát 0 (DM hỏng không làm job hỏng thêm; dòng lỗi đã nằm trong log).
// Thiếu DISCORD_BOT_TOKEN / DUNG_USER_ID → dmDung trả false trước khi gọi mạng.
import { napBiMat } from './bi-mat.mjs'
import { dmDung } from './dm.mjs'

napBiMat()
await dmDung(process.argv.slice(2).join(' '))
