# Deploy miraigo.vimai.jp

Một Worker Cloudflare (`wrangler.toml`) vừa phục vụ bản web tĩnh (`out/`, Workers Static Assets) vừa chặn nội dung VIP (`worker/index.ts`).

```bash
npm ci
npm run verify          # QC + test + typecheck + lint + build (build tạo out/ và out/_locked/)
npm run audio:sync      # đẩy audio mới/đổi lên R2 trước khi deploy (dừng nếu bucket chạm 9 GB)
npx wrangler deploy     # cần wrangler đã đăng nhập tài khoản Cloudflare của ViMai
```

- Tên miền: `routes = [{ pattern = "miraigo.vimai.jp", custom_domain = true }]`. `vimai.jp` dùng DNS của Cloudflare nên bản ghi tự tạo. Bản xem trước: `miraigo.tienviet18.workers.dev`.
- D1: Worker chỉ đọc bảng `web_vip_grants` của `vimai-cms` (VIP web bán trên vimai.jp). Cần migration `0033_web_vip_plans.sql` của vimai-ecosystem đã chạy (cột `expires_at`).
- Giới hạn Workers Static Assets: 20.000 file mỗi bản (gói miễn phí), 25 MiB mỗi file. `scripts/prune-out.mjs` dừng build khi out/ quá 19.500 tệp.
- Audio truyện (`public/audio`, ~6.000 tệp, ~1 GB) nằm ở R2 bucket `miraigo-media` (binding `MEDIA`), không nằm trong out/. Worker phục vụ `/audio/*` từ R2 (có Range, ETag). Tạo bucket lần đầu: `npx wrangler r2 bucket create miraigo-media` (đã tạo 01/12, APAC). **Luật Việt 01/12/2026: tổng R2 của cả tài khoản luôn dưới 9 GB** (R2 miễn phí 10 GB); `npm run audio:sync` tự dừng nếu vượt. Audio ngữ pháp (`public/grammar/audio`) cũng ở R2, key giữ nguyên đường dẫn (`audio/...`, `grammar/audio/...`).
- Firebase: project `miraigo-vimai`. Thêm tên miền mới vào Authentication → Settings → Authorized domains, và vào giới hạn website của API key (Google Cloud → Credentials).
- Đăng nhập (Google, Apple) chạy trên chính tên miền app: `authDomain` = tên miền đang mở, Worker chuyển tiếp `/__/auth/*`. Nên mỗi tên miền mới phải thêm `https://<tên miền>/__/auth/handler` vào: (1) Google Cloud → Google Auth Platform → Clients → "Web client (auto created by Google Service)", mục redirect URI + JavaScript origin (thiếu là lỗi `redirect_uri_mismatch`); (2) Apple Developer → Identifiers → Services ID `jp.vimai.miraigo.web` → Sign In with Apple → Domains + Return URLs. Console Google Cloud của project nằm ở `authuser=1` trên Chrome iMac.
- Apple: App ID `jp.vimai.miraigo` (Sign In with Apple, primary), Services ID `jp.vimai.miraigo.web` (web), Team `4U2GV65PJ4`. Firebase → Authentication → Apple đã bật với Services ID đó. **Bản iPhone**: dùng bundle `jp.vimai.miraigo`, bật capability Sign In with Apple (entitlement `com.apple.developer.applesignin` như ViBJT), đăng nhập Apple gốc bằng cùng project Firebase, nên VIP mua trên web giữ nguyên. Trước khi nộp App Store: tạo khoá Sign in with Apple (Keys) và điền "OAuth code flow configuration" trong Firebase để thu hồi token khi xoá tài khoản (quy tắc 5.1.1(v)).
- Firestore rules: `firestore.rules` (dán vào console → Firestore → Rules, hoặc `firebase deploy --only firestore:rules`).
