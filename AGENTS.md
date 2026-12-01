# Quy tắc phát triển CEP

- Mốc hiện tại là V0.1 Frontend First, Study Abroad First. Dùng CEP Crimson Editorial và bố cục Homepage V2. Xem `DESIGN_SYSTEM.md` và `PROGRESS.md` trước khi đổi giao diện.
- Ưu tiên tài liệu nghiệp vụ CEP cho nội dung và ảnh tham chiếu cho cấu trúc tương tác. Tuân thủ phạm vi mà Project Lead yêu cầu ở phiên hiện tại. Giữ nguyên tài nguyên mascot Long Long trong `public/branding/long-long.jpg`.
- Dùng Next.js App Router, TypeScript strict, next-intl, next-themes, Tailwind và Lucide. Định tuyến `/vi/`, `/en/`, `/zh-cn/` bằng đoạn `[locale]`. Giữ page files tập trung vào điều phối và metadata.
- Đặt token dùng chung trong `src/app/globals.css` và bố cục biên tập của trang chủ trong `src/features/home/home-editorial.css`. Tái sử dụng Master Layout, form tìm kiếm, thẻ trường, lưới, tiêu đề section và dialog. Kiểm tra bàn phím, focus, trạng thái rỗng, reduced motion và hiển thị trên điện thoại.
- Quản lý thông điệp UI ở `messages/` và hỗ trợ đủ locale đã công bố. Giữ tên trường đa ngôn ngữ. Hiển thị thông báo rõ khi đoạn mô tả dùng tiếng Việt làm fallback.
- University Wiki đọc Supabase qua repository dùng chung; fixture trong `src/data/mocks/` chỉ dùng để sinh seed. Không fallback về mock khi truy vấn lỗi. Đặt tìm kiếm, lọc, sắp xếp và phân trang trong URL. Dùng localStorage cho theme, trường đã lưu và danh sách so sánh tối đa ba trường.
- Gắn nhãn cho dữ liệu và ảnh campus minh họa. Để trống học phí, yêu cầu, hạn nộp và điều kiện học bổng khi chưa được xác minh. Đưa link nguồn, kỳ tuyển sinh và thời điểm xác minh vào bản ghi khi có dữ liệu. Giữ chế độ noindex cho bản review.
- DB-003 dùng Next.js Server Runtime, publishable key và RLS. Public chỉ đọc bản đã xuất bản; preview Development cần tài khoản Auth riêng có quyền đọc mẫu draft được Lead duyệt. Không dùng service role cho Public. Chờ yêu cầu riêng trước khi triển khai Admin, đăng nhập thật hoặc tiếp nhận dữ liệu cá nhân.
- Chỉ kiểm tra phạm vi thay đổi trong lúc phát triển. Chạy lint, typecheck, build và kiểm tra trình duyệt ở mốc hoàn thành. Cập nhật `PROGRESS.md` với kết quả thực tế và điểm tiếp tục.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
