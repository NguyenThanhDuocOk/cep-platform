# Tiến độ CEP V0.1

- Mốc review gồm Master Layout công khai, Trang chủ, Danh sách trường và Chi tiết trường ở cả ba ngôn ngữ. Danh sách có 14 trường mẫu, tìm kiếm đa ngôn ngữ, lọc, phân trang, lưu trường và so sánh tối đa ba trường trên thiết bị.
- Hướng trực quan hiện tại là CEP Crimson Editorial theo `giaodien.png`. Trang chủ có hero ảnh sinh viên, thanh tìm kiếm nổi, hai khối biên tập, trường nổi bật dạng danh sách, thành phố và bốn khối tài nguyên. Header, footer, token và kiểu chữ dùng chung với hai trang trường. Xem `DESIGN_SYSTEM.md`.
- Tiếp tục dùng Master Prompt và tài liệu giới thiệu CEP dạng DOCX cho nội dung. Long Long dùng tệp JPG gốc ở khối cộng đồng.
- Chạy `npm run dev` để chỉnh sửa hoặc `npm run build && npm run preview` để duyệt bản tĩnh. Dùng Webpack vì Turbopack gặp lỗi tiến trình PostCSS trên Windows. Bước `postbuild` chuẩn hóa tên tệp tải trước của Next.js trong bản xuất tĩnh trên Windows.
- Build, lint và TypeScript đạt sau refactor. Playwright trên Chrome đã kiểm tra các khối trang chủ, tìm kiếm, bộ lọc, lưu và so sánh trường, tab và thư viện ảnh, locale, giao diện sáng tối, reduced motion, 404 và console. Ba loại trang đạt kiểm tra tràn ngang ở 375, 390, 430, 768, 1024, 1280, 1440 và 1920 px.
- Footer đang dùng các liên kết của dự án. Có thể bổ sung mạng xã hội và trang pháp lý sau khi có URL chính thức.
- Dữ liệu học phí, yêu cầu HSK, kỳ tuyển sinh và hạn nộp chờ nguồn xác minh. Đăng nhập và tư vấn hiển thị trạng thái bản xem trước. Chờ duyệt giao diện trước khi mở rộng các route khác.
