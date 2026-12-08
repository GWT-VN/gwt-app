# Nghiên cứu: framework thay Next.js cho gwt-app (rework v2) — deploy Cloudflare Workers, giữ Supabase

Ngày: 2026-12-03 · Phạm vi: chỉ đọc + nguồn gốc (docs, blog chính thức, npm/GitHub API). Không sửa code.

## 1. Kết luận

- **Đề xuất: TanStack Start 1.x** (SSR trên Workers qua `@cloudflare/vite-plugin`). Lý do chính: `createServerFn` là RPC gọi được từ bất kỳ đâu → ánh xạ gần 1:1 với ~344 server action đang được 124 file client gọi trực tiếp; search params có kiểu/validate hợp với app nhiều bảng-lọc; có hướng dẫn chuyển từ Next chính chủ, có tab Supabase SSR chính chủ, có template shadcn và Cloudflare.
- **Điều kiện:** Start mới stable từ 2026-10-13 (≈7 tuần) → bắt buộc **pilot 1 lát cắt dọc** (đăng nhập + OAuth + middleware phiên + 1 màn danh sách + 1 mutation + đọc kho `pg`) chạy thật trên Workers trước khi cam kết.
- **Dự phòng: React Router v8 (framework mode)** — chín hơn (dòng Remix/RR nhiều năm, lịch major hằng năm, Shopify Hydrogen dựa vào), Supabase/Cloudflare/shadcn đều có tài liệu chính chủ. Chọn nếu pilot Start lộ chặn (phiên/cookie, bundle) hoặc ưu tiên độ chín hơn công chuyển. Đổi lại: mutation phải theo mô hình `action`/`fetcher` gắn route → viết lại call-site nhiều hơn.
- **Không đề xuất làm đích dài hạn:** vinext (Cloudflare tự ghi "in beta" trong docs; bảng tương thích có bộ test *server action + Node middleware* trượt 0/78 — đúng tổ hợp gwt-app dùng). Vite SPA + Hono: công lớn nhất (viết lại ~344 action thành API hoặc dời 557 truy vấn ra trình duyệt dựa hoàn toàn vào RLS). Next 16 + OpenNext là mốc rẻ nhất nếu mục tiêu CHỈ là đổi host sang Workers.
- **Bất kể chọn gì:** Workers mặc định chạy gần người dùng (VN) còn DB ở Singapore → phải đặt `placement.region` về vùng DB; và Pool `pg` toàn cục của kho phải đổi sang client theo request (+ Hyperdrive).

## 2. Bảng so sánh

| Tiêu chí | TanStack Start | React Router v8 (framework) | vinext | Vite SPA + Hono | Next 16 + OpenNext (mốc) |
|---|---|---|---|---|---|
| Bản mới nhất (npm) | `@tanstack/react-start` 1.170.0 (2026-11-28); stable đầu tiên 1.169.0 (2026-10-12) | `react-router` 8.5.3 (2026-11-24); v7 vẫn vá 7.18.7 cùng ngày | 1.4.7 (2026-11-26); gói tạo 2026-02-16 | `hono` (không đo bản); `@tanstack/react-router`/`react-router` dùng chế độ thư viện | `next` 16.5.0 (2026-12-02); `@opennextjs/cloudflare` 1.20.19 (2026-11-25) |
| Tải/tuần (25/11–01/12/2026) | 15,36 tr | `react-router` 77,45 tr (gồm cả dùng làm thư viện); `@react-router/dev` 4,62 tr | 2,81 tr | `hono` 110,5 tr | `next` 83,17 tr; OpenNext CF 2,43 tr |
| GitHub stars / open issue+PR | TanStack/router 15.430 / 879 | remix-run/react-router 56.660 / 194 | cloudflare/vinext 9.451 / 771 | honojs/hono 33.250 / 381 | vercel/next.js 143.932 / 4.171; opennextjs-cloudflare 1.921 / 104 |
| Trạng thái | Stable 1.0 (blog 2026-10-13), cam kết API | Stable; lịch major hằng năm; v7 tiếp tục nhận bản vá bảo mật | Mâu thuẫn: blog "production-ready" (2026-09-28) ↔ docs Cloudflare "in beta" (2026-11-05) ↔ README "use with caution" | Thành phần đều stable | Next stable; OpenNext hỗ trợ Next 16 mọi minor; `proxy.ts` Node "experimental" |
| Cloudflare Workers | Guide chính thức + `create cloudflare --framework=tanstack-start` | Guide chính thức + `--framework=react-router` (v8 cho dự án mới) | Cloudflare gọi là cách mặc định chạy Next trên Workers | Guide React+Vite và Hono chính thức | Guide OpenNext chính thức (nay là phương án dự phòng sau vinext) |
| Supabase SSR auth | Tab TanStack Start trong "Creating a client" + quickstart chính chủ | Tab React Router chính chủ (loader/action, `parseCookieHeader`/`serializeCookieHeader`) | Như Next (dùng nguyên code `@supabase/ssr` hiện có) | Tab Hono chính chủ (phía API) | Như hiện tại |
| Mutation | `createServerFn` (RPC có kiểu) | `action` + `<Form>`/`useFetcher`; Server Functions `"use server"` chỉ có trong RSC — **experimental** | Server Actions như Next | Endpoint Hono + fetch | Server Actions |
| Làm mới dữ liệu | `router.invalidate()` | Tự revalidate mọi loader sau action | `revalidatePath` (có test pass) | Tự quản (vd TanStack Query) | `revalidatePath` |
| Middleware/phiên | Global request middleware (`src/start.ts`) + `beforeLoad` | `middleware` mặc định bật ở v8 (server + client) | `proxy.ts`/`middleware.ts` theo Next 16 | Middleware Hono | `proxy.ts` (experimental trên OpenNext) |
| shadcn | Có trang cài + `shadcn create`/`init -t start` | Có trang cài + template `react-router` | Như Next | Template `vite` | Như hiện tại |
| Hướng dẫn chuyển từ Next | **Có, chính chủ** (11 bước, chạy song song được, không codemod) | Không có guide riêng; docs chỉ ghi "migrating from Next.js → dùng Framework Mode" | `vinext check` + `vinext init` (+ Agent Skill) | Không | Không cần |
| Người dùng production (nguồn chính chủ) | Lovable, Netlify, Unkey (blog TanStack) | Shopify Hydrogen (shopify.dev changelog) | Không nêu tên ("large customers") | Không xét | Không tìm nguồn chính chủ cho Next-trên-Workers cụ thể |
| Ước lượng công (mục 5) | 35–60 ngày-người | 40–70 ngày-người | 5–15 ngày-người (nếu tương thích) | 50–90 ngày-người | 3–8 ngày-người |

## 3. Chi tiết từng ứng viên

### 3.1 TanStack Start

- **Ổn định:** Blog chính thức 2026-10-13: "TanStack Start 1.0 is finally stable", coi là cam kết API ([blog](https://tanstack.com/blog/tanstack-start-1-0)). npm: 1.169.0 đăng 2026-10-12 23:22 UTC; hướng dẫn chuyển từ RC ghi 1.169 là bản stable đầu tiên ([migrate-from-release-candidate](https://tanstack.com/start/latest/docs/framework/react/migrate-from-release-candidate) — lấy qua kết quả tìm, chưa mở trang). Không thấy chính sách LTS/khung hỗ trợ cụ thể trong bài blog.
- **Yêu cầu:** peer `vite >= 8.0.0`, Node `>= 22.12.0` (npm registry, đo 2026-12-03).
- **Cloudflare:** Guide chính thức (cập nhật 2026-11-05): `npm create cloudflare@latest -- my-app --framework=tanstack-start`; `@cloudflare/vite-plugin` với `viteEnvironment: { name: "ssr" }`; hỗ trợ SSR + streaming, server functions, prerender, entrypoint Queues/Cron/DO; binding qua `import { env } from "cloudflare:workers"`; phải bỏ `nitro()` nếu có ([guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/)).
- **Supabase:** Quickstart chính chủ dùng `@supabase/ssr`, server client đọc cookie bằng `getCookies()` và ghi bằng `setCookie()`/`setResponseHeader()` từ `@tanstack/react-start/server`; truy vấn bọc trong `createServerFn` vì import protection chặn import server trong file route ([quickstart](https://supabase.com/docs/guides/getting-started/quickstarts/tanstack)). Trang "Creating a client" có tab TanStack Start: bảo vệ route bằng server function `getClaims()` gọi trong `beforeLoad` của layout route, redirect `/login`; server function trả dữ liệu riêng phải tự kiểm `getClaims()` ([creating-a-client](https://supabase.com/docs/guides/auth/server-side/creating-a-client)). Thư viện client Supabase UI cho TanStack ghi "beta" (qua kết quả tìm: [supabase.com/ui/docs/tanstack/client](https://supabase.com/ui/docs/tanstack/client), chưa mở trang).
- **Middleware:** request middleware chạy cho mọi request (server route, SSR, server function); global đăng ký qua `createStart` trong `src/start.ts`; nếu tự định nghĩa `src/start.ts` phải thêm `createCsrfMiddleware()` ([middleware](https://tanstack.com/start/latest/docs/framework/react/guide/middleware)). Docs không có ví dụ refresh phiên/cookie cụ thể → phải tự dựng (đưa vào pilot).
- **SSR chọn lọc:** `ssr: true | false | 'data-only'` theo route, `defaultSsr` toàn cục, và SPA mode riêng ([selective-ssr](https://tanstack.com/start/latest/docs/framework/react/guide/selective-ssr)). Với app nội bộ không cần SEO, `'data-only'` cho màn bảng nặng giảm CPU render trên Worker.
- **RSC:** có tích hợp nhưng tác giả "stop using it on tanstack.com" (blog 1.0) → không dựa vào RSC.
- **Chuyển từ Next:** guide chính chủ 11 bước, chạy song song app Next khi chuyển, không codemod; ánh xạ: `layout.tsx`→`__root.tsx`, `'use server'`→server function, `revalidatePath`→`router.invalidate()` (chỉ nạp lại dữ liệu route đang hiện, không xoá cache CDN), `cookies()`→`getCookie`/`setCookie`, `next/font`→tự host ([migrate-from-next-js](https://tanstack.com/start/latest/docs/framework/react/migrate-from-next-js)).
- **shadcn:** có trang cài TanStack Start, hỗ trợ `shadcn/create` và `init -t start` ([shadcn installation](https://ui.shadcn.com/docs/installation)).
- **Production:** Lovable (app sinh mới), Netlify (framework mặc định cho AI app builder), Unkey (portal mã nguồn mở) — nguồn: blog TanStack (chính chủ framework, không phải blog các công ty đó).
- **Rủi ro:** stable còn non; 879 issue+PR mở; nhịp phát hành rất dày (1.169 → 1.170 trong 6 tuần, `start-plugin-core` 1.173) → ghim phiên bản, nâng có kế hoạch.

### 3.2 React Router v8 (framework mode) — và Remix 3

- **Ổn định:** Blog chính thức 2026-06-17 công bố v8: tối thiểu Node 22.22.0, React 19.2.7, Vite 7; ESM-only; middleware thành mặc định; bỏ `react-router-dom`; bỏ dev proxy Cloudflare riêng để dùng `@cloudflare/vite-plugin`; chuyển sang **lịch major hằng năm**; v7 "will continue to receive security updates", v6 và Remix v2 hết hỗ trợ ([blog v8](https://remix.run/blog/react-router-v8)). npm: 8.5.3 (2026-11-24), v7 vẫn ra 7.18.7 cùng ngày.
- **Remix 3 có ảnh hưởng?** Blog v8 tách vai: React Router là meta-framework React; Remix phát triển riêng thành framework full-stack, không phụ thuộc; khuyên RR cho production "battle-tested" ([blog v8](https://remix.run/blog/react-router-v8)). Bài RC Remix 3 (2026-08-31) mô tả "a brand-new UI runtime", có thể thay middleware `render` bằng bản React ([remix-3-release-candidate](https://remix.run/blog/remix-3-release-candidate)). npm `remix` 3.0.0 đăng 2026-10-01 22:58 UTC, mới nhất 3.3.0 (2026-11-19), 65.962 tải/tuần. → **Kết luận: Remix 3 không phải bản kế nhiệm RR v7/v8; không thấy dấu hiệu RR bị bỏ** (v8 ra sau khi Remix 3 tách, có lịch major hằng năm). Rủi ro còn lại là đội ngũ chia sức — suy luận, không có nguồn.
- **RSC:** vẫn experimental ở 8.5.3: "subject to breaking changes in minor/patch releases"; Server Functions `"use server"` có nhưng experimental, và docs cảnh báo không dựa vào route middleware để phân quyền cho Server Functions ([RSC](https://reactrouter.com/how-to/react-server-components)). → Với gwt-app phải dùng mô hình loader/action, không giữ được `'use server'`.
- **Cloudflare:** guide chính thức (cập nhật 2026-11-12): `npm create cloudflare@latest -- my-app --framework=react-router`, v8 cho dự án mới, binding qua `context.cloudflare.env` trong loader/action; **SPA mode không hỗ trợ với Cloudflare Vite plugin** ([guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/react-router/)). Peer `@react-router/dev` có `wrangler ^4`.
- **Supabase:** tab React Router chính chủ: `createServerClient` trong loader/action, `getAll` qua `parseCookieHeader(request.headers.get('Cookie'))`, `setAll` ghi `Set-Cookie` bằng `serializeCookieHeader` ([creating-a-client](https://supabase.com/docs/guides/auth/server-side/creating-a-client)). Có thể gom vào root `middleware` (docs middleware nói rõ mẫu "committing a session" từ root middleware) ([middleware](https://reactrouter.com/how-to/middleware)).
- **Middleware:** `export const middleware` (server) / `clientMiddleware` theo route; chạy lồng cha→con; `throw redirect()` để chặn; đọc/sửa header response sau `next()`; **lưu ý:** server middleware chỉ chạy khi có request `.data` — điều hướng client tới route không có loader sẽ không chạy middleware ([middleware](https://reactrouter.com/how-to/middleware)).
- **Mutation:** action xong thì "all loader data on the page is revalidated" tự động; `<Form>`, `useSubmit`, `useFetcher` ([actions](https://reactrouter.com/start/framework/actions)). Thay được cả `revalidatePath` (161 dòng) lẫn `router.refresh()` (121 dòng).
- **Chuyển từ Next:** không có guide riêng trên reactrouter.com (đã tìm theo domain); trang Picking a Mode ghi "Use Framework Mode if you: … are migrating from Next.js" ([modes](https://reactrouter.com/start/modes)).
- **shadcn:** có trang cài React Router và template `react-router` ([shadcn installation](https://ui.shadcn.com/docs/installation)).
- **Production:** Shopify Hydrogen chuyển từ Remix 2 sang React Router 7 ở bản 2025.5.0 ([shopify.dev changelog](https://shopify.dev/changelog/hydrogen-may-2025-release) — lấy qua kết quả tìm, chưa mở trang).

### 3.3 vinext (Cloudflare — API Next trên Vite)

- **Trạng thái — các nguồn chính chủ mâu thuẫn:**
  - Blog Cloudflare 2026-09-28 "introducing Vinext 1.0": "graduates from an AI experiment to a production-ready framework"; tương thích "surpasses 99%" cho tính năng khách hay yêu cầu, **trừ Cache Components**; không nêu chính sách hỗ trợ; không nêu tên khách hàng ([blog](https://blog.cloudflare.com/vinext-nextjs-on-vite/)).
  - Docs Cloudflare Next.js (cập nhật 2026-11-05): "Cloudflare recommends vinext as the default way…" nhưng cũng ghi "vinext is in beta. Before adopting it for an existing production application, run the compatibility check." ([nextjs guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)).
  - README: "not yet a drop-in replacement for every application or production workload"; FAQ "You can, with caution" ([README](https://github.com/cloudflare/vinext)).
  - vinext.dev: "94%" của "Next.js 16 API surface" ([vinext.dev](https://vinext.dev)).
- **Tương thích liên quan gwt-app** (trang compatibility, lần chạy 2026-12-03, đối chiếu Next v16.2.6): `revalidatePath`, `redirect`, `notFound`, `unstable_rethrow`, `proxy-runtime`, `rewrites-redirects` đều Pass; `app-action` 70/78 pass; **`app-action-node-middleware` Fail 0/78** ([compatibility](https://vinext.dev/compatibility)). gwt-app dùng đúng tổ hợp Server Action + `proxy.ts` (Node runtime ở Next 16) → **rủi ro cao, phải chạy thử thật**.
- **Font:** README: `next/font/google` tải CDN lúc chạy, không tự host/subset; font local chèn lúc chạy, không trích lúc build. gwt-app tự host Inter qua `next/font/local` (giữ `ss03`/`cv11`) → cần kiểm.
- **Yêu cầu:** peer `react ^19.3.1`, `vite ^8` (npm) → gwt-app đang React 19.2.4 phải nâng.
- **Supabase/shadcn:** giữ nguyên code hiện có (không có tài liệu riêng, vì vinext giả lập API Next).
- **Đánh giá:** công thấp nhất để lên Workers nhưng vẫn khoá vào ngữ nghĩa Next do bên thứ ba tái hiện; dự án ~10 tháng tuổi, 771 issue+PR mở.

### 3.4 Vite SPA (React Router/TanStack Router) + API Hono trên Workers

- Cloudflare có guide React+Vite và Hono ([danh sách guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/)); Supabase có tab Hono ([creating-a-client](https://supabase.com/docs/guides/auth/server-side/creating-a-client)); shadcn có template `vite`.
- Hợp bản chất app nội bộ (không SEO) và tải nhẹ nhất cho Worker. Nhưng với gwt-app: 101/102 page là Server Component (90 page `async`) đọc DB trên server; 344 hàm `'use server'` → phải (a) viết lại thành ~344 endpoint Hono + lớp gọi phía client, hoặc (b) dời 557 lệnh `.from()` ra trình duyệt và để RLS là rào duy nhất — đổi mô hình bảo mật, cần audit RLS toàn bộ. `admin.createUser` và kho `pg` vẫn cần server. → công và rủi ro bảo mật lớn nhất.

### 3.5 Mốc: giữ Next 16 + OpenNext

- OpenNext Cloudflare: "All minor and patch versions of Next.js 16 and the latest minor of Next.js 15 are supported"; Node Middleware (`proxy.ts`) "experimental support since 1.20.3"; Windows "full support is not guaranteed" (khuyên WSL) ([opennext.js.org/cloudflare](https://opennext.js.org/cloudflare)).
- **Nhưng** peer của bản 1.20.19: `next >=15.5.29 <16 || >=16.4.5` (npm) → gwt-app (16.2.10) phải nâng Next trước.
- Next docs: Adapter API ổn định; Cloudflare chưa nằm trong danh sách adapter "verified" (trang cập nhật 2026-03-30) ([deploying-to-platforms](https://nextjs.org/docs/app/guides/deploying-to-platforms)).
- Docs Cloudflare hiện xếp OpenNext là dự phòng cho app chưa chuyển được sang vinext ([nextjs guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)).
- **Mâu thuẫn giới hạn kích thước Worker:** OpenNext ghi 3 MiB (Free)/10 MiB (Paid) tính bản nén; trang Limits của Cloudflare (cập nhật 2026-11-25) ghi 64 MiB không nén, "không có giới hạn bản nén" ([limits](https://developers.cloudflare.com/workers/platform/limits/)). Tin trang Limits (mới hơn, của nền tảng) nhưng cần đo khi build thật.

### 3.6 Điểm chung cho MỌI phương án chạy server trên Workers

- **Độ trễ:** hiện deploy Vercel `regions: ["sin1"]` (cùng Singapore với DB). Worker mặc định chạy gần người gọi → mỗi truy vấn Supabase thành khứ hồi VN↔Singapore. Cloudflare Placement: đặt `[placement] region = "aws:ap-southeast-1"` cho một backend ở vùng biết trước; docs nói giảm từ "20 to 30 milliseconds per query to 1 to 3 milliseconds" ([placement](https://developers.cloudflare.com/workers/configuration/placement/), cập nhật 2026-10-12). Vùng AWS thật của project Supabase cần xác nhận trên Dashboard.
- **Kho `pg`:** `lib/kho/doc.ts` giữ `Pool` toàn cục (`max: 2`). Cloudflare: "Do not create database clients or connection pools in the global scope", Workers không cho I/O xuyên request ([connection-lifecycle](https://developers.cloudflare.com/hyperdrive/concepts/connection-lifecycle/)); khuyên tạo client mỗi request + Hyperdrive, dùng chuỗi "Direct connection" ([Hyperdrive + Supabase](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-database-providers/supabase/)). DB kho dùng `KHO_DB_URL` + CA riêng — chưa kiểm nó có phải Supabase không.
- **Giới hạn:** 128 MB/isolate, 6 kết nối đồng thời/request, CPU mặc định 30 s (Paid) ([limits](https://developers.cloudflare.com/workers/platform/limits/)). `xlsx` xuất file lớn trên Worker cần đo CPU/RAM.

## 4. Ánh xạ khái niệm Next → framework đề xuất (áp cho gwt-app)

| Next (gwt-app hiện tại) | TanStack Start (đề xuất) | React Router v8 (dự phòng) |
|---|---|---|
| `page.tsx` async RSC (101 trang) | route file `createFileRoute(...)` + `loader` gọi server function | route module: `loader` + default component |
| `layout.tsx` (3) | `__root.tsx` + layout route có `<Outlet />` | layout route + `<Outlet />` |
| `'use server'` (25 file, ~344 hàm export) | `createServerFn({ method: 'POST' }).validator(...).handler(...)`; client gọi trực tiếp/`useServerFn` | route `action` + `<Form>`/`useFetcher`; gọi kiểu hàm → `fetcher.submit` tới resource route |
| `revalidatePath` (161 dòng gọi) | `router.invalidate()` sau mutation (chỉ dữ liệu route đang hiện) | bỏ — tự revalidate sau action |
| `router.refresh()` (121) | `router.invalidate()` | `useRevalidator().revalidate()` |
| `proxy.ts` (refresh phiên, chặn đường, ép đổi mật khẩu, nhét header đường dẫn) | global request middleware (`src/start.ts`) refresh cookie + `beforeLoad` ở layout `_authed` redirect (mẫu Supabase) — đường dẫn đã có sẵn trong `beforeLoad` nên bỏ mẹo header | root `middleware` (refresh + `throw redirect`) — đường dẫn có trong `request.url` |
| `next.config` `redirects()` (`/marketing` → `/wiki/marketing`) | route `/marketing/$` với `beforeLoad` `throw redirect(...)` (hoặc Cloudflare Redirect Rules) | route `/marketing/*` với `loader` `throw redirect(...)` |
| `next/link` (124) | `Link` của `@tanstack/react-router` (`to` + `params` có kiểu) | `Link` của `react-router` |
| `useRouter().push/replace` | `useNavigate()` | `useNavigate()` |
| `usePathname` | `useLocation().pathname` | `useLocation().pathname` |
| `useSearchParams` | `validateSearch` + `Route.useSearch()` | `useSearchParams` (cùng tên) |
| `redirect()` phía server (48 dòng) | `throw redirect({ to })` | `throw redirect(url)` |
| `notFound()` | `throw notFound()` + `notFoundComponent` | `throw data(null, { status: 404 })` + `ErrorBoundary` |
| `unstable_rethrow` (1) | bỏ (redirect/notFound là giá trị ném riêng) — chưa kiểm chi tiết | bỏ — chưa kiểm chi tiết |
| `loading.tsx`/`error.tsx` (gwt-app: 0 file) | `pendingComponent`/`errorComponent` | `HydrateFallback`/`ErrorBoundary`, `useNavigation()` |
| `next/headers` `cookies()`/`headers()` (4 file) | `getCookie`/`setCookie`/`getCookies` từ `@tanstack/react-start/server` | đọc `request.headers`, ghi `Set-Cookie` vào header response |
| `app/auth/callback/route.ts` (OAuth Google) | server route (server handlers) | resource route (`loader`, không component) |
| `next/font/local` (Inter tự host) | `@font-face` trong CSS | `@font-face` trong CSS |
| `next/font/google` (Geist ở `app/layout.tsx`) | Fontsource/tự host | Fontsource/tự host |
| `server-only` (18 file) | import protection của Start / file chỉ import trong server function — chưa kiểm chi tiết | `*.server.ts` (quy ước RR) — chưa kiểm chi tiết |
| `export const dynamic = …` (≥10 page) | bỏ (SSR theo request mặc định) | bỏ |
| `NEXT_PUBLIC_*` env | `import.meta.env.VITE_*` (client); `env` từ `cloudflare:workers` (server) | `import.meta.env.VITE_*`; `context.cloudflare.env` |
| `metadata` | route `head` + `HeadContent` | export `meta` |

## 5. Ước lượng công, rủi ro, đường chuyển dần

### Số đo dùng để tính (đo lại 2026-12-03 trên worktree này bằng grep — codegraph không có index cho worktree)

- 998 file ts/tsx trong `app lib components bang hooks`; 102 `page.tsx` (1 `'use client'`, 90 `export default async function`); 7 async server component ngoài page.
- `'use server'` ở đầu file: **25 file** (19 trong `app/`, 6 trong `lib/`) — brief ghi 21; **344** dòng `export async function` trong các file này.
- `revalidatePath(`: **161 dòng gọi** (brief ghi ~20 — khác cách đếm); `router.refresh()`: 121; `redirect(` server: 48; 124 file client import action.
- Chỉ 1 `route.ts`; 0 `loading/error/not-found.tsx`; `next/image` không dùng.

### Ước lượng (ƯỚC LƯỢNG THÔ, 1 dev + AI hỗ trợ, chưa tính chờ duyệt)

| Hạng mục | Cách tính | TanStack Start | RR v8 |
|---|---|---|---|
| Khung + Workers + Supabase SSR + middleware phiên + OAuth callback + font + `pg` theo request + placement | việc nền, làm 1 lần | 5–8 ngày | 5–8 ngày |
| 101 page → route + loader | 0,5–1 giờ/page | 7–13 ngày | 7–13 ngày |
| 344 hàm action | Start: bọc `createServerFn` 5–10 phút/hàm; RR: tách action theo route/resource route 10–20 phút/hàm | 4–8 ngày | 7–14 ngày |
| Call-site ở 124 file client | Start: đổi chữ ký `fn(a)`→`fn({ data })`; RR: chuyển sang `fetcher`/`useSubmit` + trạng thái chờ | 2–4 ngày | 4–7 ngày |
| `revalidatePath` 161 + `router.refresh` 121 | Start: thay `router.invalidate()`; RR: phần lớn xoá | 2–3 ngày | 1–2 ngày |
| `next/navigation` 167 + `next/link` 124 | shim 1 module + thay import; typed link của Start chặt hơn | 3–5 ngày | 2–4 ngày |
| Test vitest (mock `next/*`) | — | 2–3 ngày | 2–3 ngày |
| QA toàn app (102 màn, sáng/tối, 3 khổ — theo luật giao UI) | ~0,5 giờ/màn + sửa lỗi | 8–12 ngày | 8–12 ngày |
| **Tổng** | | **≈ 35–60 ngày-người** | **≈ 40–70 ngày-người** |

Các phương án khác: vinext 5–15 ngày-người (nâng React ≥19.3.1, `vinext check`, sửa `pg`/font, QA) — **nếu** tổ hợp action + Node middleware chạy được; OpenNext 3–8 ngày-người (nâng Next ≥16.4.5, wrangler, `pg`, QA; dev trên Windows nên dùng WSL); SPA + Hono 50–90 ngày-người.

### Rủi ro chính

1. **Start còn non** (stable 7 tuần, 879 issue+PR mở) → ghim phiên bản, pilot trước.
2. **Phiên Supabase trên Workers**: logic `proxy.ts` hiện tại vá 2 lỗi thật (POST `/login` bị đá; vòng 307 cookie ma) — phải giữ nguyên ngữ nghĩa ở middleware mới, viết test cho cả hai.
3. **Độ trễ** nếu quên placement (đang ở `sin1`).
4. **`pg` Pool toàn cục** gãy trên Workers.
5. **Hai codebase chạy song song** trong thời gian chuyển → gấp đôi chỗ sửa lỗi.
6. **Lỗi an ninh khi đổi mô hình mutation**: server function / action là endpoint công khai — mỗi hàm phải tự gọi `requireStaff()` như hiện tại (RR docs và Supabase docs đều nhấn điều này).

### Đường chuyển dần (đề xuất)

1. **Bước 0, làm ngay trong Next (không phụ thuộc framework đích):** tách thân 344 action và các hàm đọc trong page thành module server thuần (`lib/.../*.ts`, không `next/*`), `'use server'` chỉ còn lớp mỏng gọi vào. Gom `next/navigation` + `next/link` qua 1 module shim nội bộ. Đổi `pg` sang client theo request. → giảm diff về sau, có ích kể cả khi ở lại Next.
2. **Pilot 1 tuần** trên Start: login + OAuth + middleware phiên + 1 màn danh sách có lọc + 1 mutation + 1 màn kho, deploy Worker staging có placement. Tiêu chí qua: phiên không rơi, không vòng redirect, thời gian tải màn ≤ bản Vercel hiện tại (đo thật).
3. **Chuyển theo module** (Kho → Ticket → Khách → Sales…): cùng domain, định tuyến theo tiền tố đường dẫn giữa app cũ và mới. Cookie phiên dùng chung được nếu cả hai cùng `@supabase/ssr` và cùng domain — **suy luận, cần thử trong pilot**.
4. Cắt Next khi module cuối xong; giữ đường lùi (bản Vercel) tới khi ổn định.

## 6. Những gì CHƯA kiểm được

- Chưa chạy thử bất kỳ framework nào với code gwt-app (không cài gói theo yêu cầu); chưa chạy `npx vinext check`.
- Chưa mở trang: hướng dẫn chuyển từ RC của Start, Supabase UI TanStack client ("beta"), changelog Shopify Hydrogen — chỉ thấy qua kết quả tìm.
- Chưa xác minh chính sách hỗ trợ dài hạn của TanStack Start (trang "Support Overview" không đọc được nội dung) và thời hạn vá bảo mật của RR v7.
- Chưa đo kích thước bundle Worker của gwt-app; mâu thuẫn giới hạn 10 MiB nén (OpenNext) ↔ 64 MiB không nén (Cloudflare Limits) chưa phân xử bằng build thật.
- Chưa xác nhận vùng AWS của project Supabase. (DB kho `KHO_DB_URL` ĐÃ rõ: pooler Supabase Masterdata cổng 6543, role `kho_app_doc` — theo `docs/kho/README.md`.)
- Chưa đo CPU/RAM khi xuất `xlsx` lớn trên Worker.
- Ánh xạ `server-only`, `unstable_rethrow` và cookie dùng chung giữa 2 app là suy luận, chưa thử.
- Không tìm thấy nguồn chính chủ về người dùng production cho vinext và cho Next-trên-Workers qua OpenNext.
- Số tải npm bị thổi bởi CI/AI app builder (vd Lovable sinh app bằng Start) — chỉ là chỉ báo xu hướng.

## 7. Nguồn (truy cập 2026-12-03)

- npm downloads API: `https://api.npmjs.org/downloads/point/last-week/<pkg>` (kỳ 2026-11-25 → 2026-12-01); npm registry `https://registry.npmjs.org/<pkg>` (phiên bản, ngày, peer).
- GitHub API: `https://api.github.com/repos/{remix-run/react-router, TanStack/router, cloudflare/vinext, opennextjs/opennextjs-cloudflare, vercel/next.js, honojs/hono, remix-run/remix}` (+ `/releases`).
- TanStack Start 1.0 — https://tanstack.com/blog/tanstack-start-1-0 (2026-10-13)
- TanStack migrate from Next.js — https://tanstack.com/start/latest/docs/framework/react/migrate-from-next-js
- TanStack middleware — https://tanstack.com/start/latest/docs/framework/react/guide/middleware
- TanStack selective SSR — https://tanstack.com/start/latest/docs/framework/react/guide/selective-ssr
- TanStack migrate from RC — https://tanstack.com/start/latest/docs/framework/react/migrate-from-release-candidate (qua kết quả tìm)
- React Router v8 — https://remix.run/blog/react-router-v8 (2026-06-17)
- React Router RSC — https://reactrouter.com/how-to/react-server-components (bản 8.5.3)
- React Router middleware — https://reactrouter.com/how-to/middleware (8.5.3)
- React Router actions — https://reactrouter.com/start/framework/actions (8.5.3)
- React Router modes — https://reactrouter.com/start/modes
- Remix 3 RC — https://remix.run/blog/remix-3-release-candidate (2026-08-31)
- Vinext 1.0 — https://blog.cloudflare.com/vinext-nextjs-on-vite/ (2026-09-28)
- vinext README — https://github.com/cloudflare/vinext
- vinext site / compatibility — https://vinext.dev , https://vinext.dev/compatibility (lần chạy 2026-12-03, Next v16.2.6)
- Cloudflare framework guides — https://developers.cloudflare.com/workers/framework-guides/web-apps/ (2026-04-23)
- Cloudflare Next.js — https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/ (2026-11-05)
- Cloudflare React Router — https://developers.cloudflare.com/workers/framework-guides/web-apps/react-router/ (2026-11-12)
- Cloudflare TanStack Start — https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/ (2026-11-05)
- Cloudflare Placement — https://developers.cloudflare.com/workers/configuration/placement/ (2026-10-12)
- Cloudflare Limits — https://developers.cloudflare.com/workers/platform/limits/ (2026-11-25)
- Hyperdrive connection lifecycle — https://developers.cloudflare.com/hyperdrive/concepts/connection-lifecycle/ (2026-04-21)
- Hyperdrive + Supabase — https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-database-providers/supabase/ (2026-04-21)
- Workers Postgres tutorial — https://developers.cloudflare.com/workers/tutorials/postgres/ (2026-10-23)
- OpenNext Cloudflare — https://opennext.js.org/cloudflare ; known issues https://opennext.js.org/cloudflare/known-issues
- Next.js deploying to platforms — https://nextjs.org/docs/app/guides/deploying-to-platforms (2026-03-30)
- Supabase creating a client (SSR) — https://supabase.com/docs/guides/auth/server-side/creating-a-client
- Supabase TanStack quickstart — https://supabase.com/docs/guides/getting-started/quickstarts/tanstack
- shadcn installation — https://ui.shadcn.com/docs/installation
- Shopify Hydrogen May 2025 — https://shopify.dev/changelog/hydrogen-may-2025-release (qua kết quả tìm)
