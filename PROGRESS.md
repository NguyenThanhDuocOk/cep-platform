# Tiến độ CEP V0.1

- Mốc review gồm Master Layout công khai, Trang chủ, Danh sách trường và Chi tiết trường ở cả ba ngôn ngữ. Danh sách có 14 trường mẫu, tìm kiếm đa ngôn ngữ, lọc, phân trang, lưu trường và so sánh tối đa ba trường trên thiết bị.
- Homepage V2 giữ hero Crimson Editorial, ghép bộ lọc và trường nổi bật vào University Wiki, thêm khối CEP Learning và gom bốn lối tắt tài nguyên. Navigation và footer dùng cùng cấu trúc ở cả ba ngôn ngữ. Checkpoint trước V2 là `6716905`. Xem `DESIGN_SYSTEM.md`.
- Bản xem trước CEP Learning tại `/<locale>/learning/` giới thiệu HSK, HSKK, CSCA và IELTS.
- Tiếp tục dùng Master Prompt và tài liệu giới thiệu CEP dạng DOCX cho nội dung. Long Long dùng tệp JPG gốc ở khối cộng đồng.
- Chạy `npm run dev` để chỉnh sửa hoặc `npm run build && npm run preview` để duyệt bản tĩnh. Dùng Webpack vì Turbopack gặp lỗi tiến trình PostCSS trên Windows. Bước `postbuild` chuẩn hóa tên tệp tải trước của Next.js trong bản xuất tĩnh trên Windows.
- Homepage V2 đã qua lint, typecheck và production build. Playwright trên Chrome đã kiểm tra điều hướng, bộ lọc Wiki, Learning, lưu và so sánh trường, chi tiết, tiếng Việt/Anh/Trung, giao diện sáng tối và responsive ở 9 chiều rộng từ 375 đến 1920 px.
- Footer đang dùng các liên kết của dự án. Có thể bổ sung mạng xã hội và trang pháp lý sau khi có URL chính thức.
- Dữ liệu học phí, yêu cầu HSK, kỳ tuyển sinh và hạn nộp chờ nguồn xác minh. Đăng nhập và tư vấn hiển thị trạng thái bản xem trước. Chờ duyệt giao diện trước khi mở rộng các route khác.
