# Tiến độ CEP V0.1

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
