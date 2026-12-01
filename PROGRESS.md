# Tiến độ CEP V0.1

## CORE-001 — Hoàn thành 01/12/2026

- Đã đặt `CEP_AUTH_SITE_URL=http://127.0.0.1:3000` và UUID đã xác minh của tài khoản Preview trong `.env.local` (Git ignore). Instance Auth mặc định chạy với `CEP_WIKI_DEV_PREVIEW=0`.
- Supabase MCP lỗi làm mới OAuth. Đã kiểm tra trực tiếp endpoint công khai `GET /auth/v1/settings` của Development: Email, signup và Confirm email đang bật. Truy vấn RLS thật cho anon trả 0 revision, tài khoản Preview thấy 14 draft mẫu và 0 published.
- Instance Auth kết nối Supabase thật đã qua kiểm tra Homepage, danh sách Wiki và API so sánh cho khách. Route tài khoản chuyển khách sang login đúng VI/EN/ZH-CN, API phiên trả `401` và slug không tồn tại trả `404`. Chrome xác nhận form login từ chối đúng tài khoản Preview và không cấp cookie phiên học viên.
- Instance Preview riêng ở `http://localhost:3001` đã trả draft mẫu qua API so sánh cho yêu cầu loopback cùng origin. Yêu cầu cross-site tới cùng endpoint không nhận draft. Trang login trên instance Preview không hiển thị form đăng nhập học viên.
- Lead xác nhận nghiệm thu Auth trên Supabase thật PASS 11/11, gồm SMTP, signup, xác nhận email, login, cross-browser, giữ phiên, đổi locale, logout, forgot/reset password và bản ghi `auth.users`. Tài khoản test tạo thủ công bằng **Auto Confirm** cũng đăng nhập thành công. [AUTH_SETUP.md](AUTH_SETUP.md) ghi origin chuẩn `http://127.0.0.1:3000`, sáu URL và hai mẫu email.
- Next.js “1 Issue” là cảnh báo hydration khi extension trình duyệt chèn thuộc tính `bis_*` vào HTML. Smoke test trên Chrome tắt extension qua cả ba locale, không còn lỗi hydration hay lỗi trang.
- Rà soát cuối bao gồm phiên phía server, cookie HttpOnly, kiểm tra Origin, giới hạn redirect, cách ly Preview và token email dùng một lần. Quét mã nguồn và thay đổi staged không phát hiện credentials hoặc token. `.env.local` nằm ngoài Git. Audit dependency production trả 0 cảnh báo.
- Lint, typecheck, production build, 4 kiểm thử guard và hồi quy Auth trên Chrome với Supabase mô phỏng đều PASS khi đóng CORE-001.

## CORE-001B — Triển khai Shared Authentication

- Baseline `271d95c`. Auth email/password dùng `@supabase/ssr` phía server, có xác nhận email, yêu cầu đặt lại mật khẩu, lưu mật khẩu mới và đăng xuất. `/[locale]/account/` kiểm tra phiên theo request. Header đọc trạng thái qua API riêng. UI dùng VI/EN/ZH-CN và token Crimson Editorial.
- Wiki tiếp tục đọc bằng client `anon`. Development Preview chạy loopback ở instance riêng với UUID đã duyệt. Instance nghiệm thu Auth tắt Preview và chặn phiên mang UUID/email Preview. Giữ nguyên schema/RLS Wiki và phạm vi Learning, Profile/RBAC, Admin.
- Chrome trên bản production và Supabase mô phỏng đã qua signup, xác nhận email, login, refresh phiên, reset, logout, chặn CSRF/redirect ngoài site, từ chối token hết hạn hoặc đã dùng và cách ly hai trình duyệt. Wiki công khai và Learning preview vẫn mở cho khách. UI đã kiểm tra ba locale, bàn phím, mobile dark và desktop light.
- Lint, typecheck, production build và 4 kiểm thử guard PASS. Guard kiểm tra Preview loopback, cô lập UUID/email Preview, cấu hình cookie HTTPS, Origin và giới hạn redirect/token. `npm audit --omit=dev` trả 0 cảnh báo. Audit đầy đủ còn báo `cross-spawn@7.0.6` trong ESLint từ baseline.
- Kết thúc CORE-001B, Supabase Development đã bật Email, signup và Confirm email. Origin, UUID Preview và nghiệm thu email được chuyển sang CORE-001C.

## DB-003 — Hoàn thành 01/12/2026

- Next.js Server Runtime và Supabase repository đã thay static export/mock cho Homepage, School Listing, School Detail (10 tab), bộ lọc và API so sánh tối đa 3 trường. Dùng publishable key, RLS, truy vấn no-store và slug động; không fallback về mock. `.env.local` bị Git bỏ qua; cấu hình `.env.example` trước khi build. NEXT_PUBLIC variables cần đúng tại thời điểm build.
- Remote Development đã đối chiếu 14 trường draft, 42 bản dịch, 15 ảnh, 0 published, 17 bảng bật RLS trước migration preview, 0 khóa ngoại chưa xác thực, 0 quyền ghi anon.
- Lint, typecheck, production build PASS. Chrome smoke PASS: Homepage và listing 3 locale, trạng thái rỗng, Learning, URL tìm kiếm/lọc, responsive listing 390/1440, slug không tồn tại HTTP 404, API comparison rỗng/giới hạn 3. Xác minh request từ Next.js tới Supabase HTTP 200. Kiểm thử request bị từ chối HTTP 401 bằng key sai: giao diện lỗi và API 503 PASS, không fallback.
- Lead đã duyệt. `supabase/proposals/db003_preview.sql` đã áp dụng trên Development `ljsdatzmtqltlevobzif` với migration remote `20261130074003_development_preview`, 15 policy SELECT preview, bảng membership riêng và 14 draft được giữ nguyên. Giữ SQL ngoài migration Production. Kiểm thử SQL cô lập PASS cho quyền đọc 14 mẫu, cách ly anon/user thường, cấm ghi/chuyển trạng thái và thu hồi quyền preview. Sau migration, REST anon trên 7 bảng trường/bản sửa/bản dịch/ảnh/thành phố/tỉnh/ngành đều trả 0 dòng.
- 01/12/2026 — Lead đã tạo tài khoản Auth Preview và bật membership. Kiểm tra cấu hình và login PASS; Supabase Development trả 14 trường draft, 42 bản dịch, 15 ảnh, 0 published. Chrome PASS 14 thẻ (6+6+2), 10 tab trên cả 14 trường, tìm kiếm VI/EN/ZH-CN, bộ lọc hệ/thành phố/ngành/học bổng, lưu trường qua reload, so sánh 3 trường và từ chối trường thứ tư; danh sách và chi tiết Thanh Hoa EN/ZH-CN, slug không tồn tại 404. API so sánh tối đa 3 PASS.
- Phát hiện Auth HTTP 429 do đăng nhập lặp lại trong repository, khiến API so sánh trả 503. Đã tái sử dụng phiên Preview trong bộ nhớ server và gộp đăng nhập đồng thời; kiểm thử lại UI so sánh PASS. Mỗi truy vấn dữ liệu vẫn đọc Supabase với `no-store` và RLS. Không thay schema, seed, tài khoản hoặc membership.
- Kiểm tra độ mới PASS khi thay đổi có kiểm soát phản hồi REST thực tại lớp kiểm thử và reload không rebuild; đã khôi phục phản hồi gốc. Ngày 01/12/2026, Lead xác nhận đã cập nhật trực tiếp `university_translations` trên Supabase và localhost hiển thị dữ liệu mới không cần rebuild. DB-003 hoàn thành nghiệm thu.
- REST anon trên 15 bảng trả 0 dòng; kiểm thử PostgreSQL cô lập PASS cho cách ly user thường, cấm ghi và thu hồi membership. Production build/start khi `.env.local` vẫn bật Preview không hiển thị draft; kiểm tra key sai trả HTTP 401, UI lỗi/API 503, không fallback mock. Lint, typecheck, build và production smoke PASS. Không publish mẫu để thử.

## Lịch sử V0.1 và DB-001

- DB-001 đã áp dụng migration `20261130063458_university_wiki.sql` và seed lên Supabase Development `ljsdatzmtqltlevobzif` ngày 30/11/2026.
- Đã đối chiếu 14 trường với mock data gốc. Supabase có 14 bản nháp chưa xác minh, 42 bản dịch và 15 ảnh minh họa. Tất cả khóa ngoại đã được xác thực và RLS bật trên 17 bảng. API dưới quyền `anon` trả 0 dòng từ bảng trường, bản sửa, bản dịch và ảnh. Quyền `anon` không có quyền ghi hoặc chuyển trạng thái.
- Có thể sinh lại seed bằng `node scripts/generate-university-seed.mjs` với Node.js 24. Các bảng học phí, kỳ tuyển sinh và học bổng chờ dữ liệu xác minh.
- Đã thử SQL trên PostgreSQL 17.5 và 19.0 cục bộ với Supabase Auth mô phỏng. Seed chạy lặp được và dừng cả giao dịch nếu trùng slug ngoài fixture. Đã kiểm tra RLS, thay phiên bản xuất bản, nhật ký và khóa ngoại giữa các bản sửa.
- Khi nối lớp truy xuất dữ liệu, Homepage, danh sách và chi tiết đọc bản sửa qua `universities.published_revision_id`. CMS dùng cùng schema với phiên Supabase Auth của nhân sự và gọi `transition_university_revision` để chuyển trạng thái.
- Mốc review gồm Master Layout công khai, Trang chủ, Danh sách trường và Chi tiết trường ở cả ba ngôn ngữ. Danh sách có 14 trường mẫu, tìm kiếm đa ngôn ngữ, lọc, phân trang, lưu trường và so sánh tối đa ba trường trên thiết bị.
- Homepage V2 giữ hero Crimson Editorial, ghép bộ lọc và trường nổi bật vào University Wiki, thêm khối CEP Learning và gom bốn lối tắt tài nguyên. Navigation và footer dùng cùng cấu trúc ở cả ba ngôn ngữ. Checkpoint trước V2 là `6716905`. Xem `DESIGN_SYSTEM.md`.
- Bản xem trước CEP Learning tại `/<locale>/learning/` giới thiệu HSK, HSKK, CSCA và IELTS.
- Tiếp tục dùng Master Prompt và tài liệu giới thiệu CEP dạng DOCX cho nội dung. Long Long dùng tệp JPG gốc ở khối cộng đồng.
- Chạy `npm run dev` (loopback) để chỉnh sửa hoặc `npm run build` rồi `npm run preview` để chạy bản server production. Dùng Webpack vì Turbopack gặp lỗi tiến trình PostCSS trên Windows. DB-003 đã bỏ postbuild dành cho static export.
- Homepage V2 đã qua lint, typecheck và production build. Playwright trên Chrome đã kiểm tra điều hướng, bộ lọc Wiki, Learning, lưu và so sánh trường, chi tiết, tiếng Việt/Anh/Trung, giao diện sáng tối và responsive ở 9 chiều rộng từ 375 đến 1920 px.
- Footer đang dùng các liên kết của dự án. Có thể bổ sung mạng xã hội và trang pháp lý sau khi có URL chính thức.
- Dữ liệu học phí, yêu cầu HSK, kỳ tuyển sinh và hạn nộp chờ nguồn xác minh. Đăng nhập và tư vấn hiển thị trạng thái bản xem trước. Chờ duyệt giao diện trước khi mở rộng các route khác.
