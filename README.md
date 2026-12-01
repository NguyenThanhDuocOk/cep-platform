# China Entrance Pro

CEP là cổng thông tin giúp người học Việt Nam tìm hiểu trường, học bổng và quy trình du học Trung Quốc. Bản V0.1 tập trung vào trải nghiệm tra cứu trường bằng dữ liệu mẫu.

## Chạy dự án

Yêu cầu Node.js từ 20.9 và npm.

```bash
npm ci
npm run dev
```

Mở `http://127.0.0.1:3000` khi chạy Development Auth. Dùng `npm run build` rồi `npm run preview` để chạy bản server production. `npm run lint` và `npm run typecheck` kiểm tra mã nguồn. Xem [cấu hình Supabase Auth](AUTH_SETUP.md) để bật tài khoản CEP.

## Đường dẫn

| Đường dẫn | Trạng thái |
| --- | --- |
| `/` | Chuyển đến `/vi/` |
| `/<locale>/` | Trang chủ và các mục học bổng, ngành, thành phố, cẩm nang, hành trình và cộng đồng |
| `/<locale>/schools/` | Danh sách với bộ lọc, sắp xếp, phân trang, lưu và so sánh |
| `/<locale>/schools/<slug>/` | Chi tiết, tab thông tin, nguồn tham khảo, ảnh và trường liên quan |
| `/<locale>/login/`, `/<locale>/signup/`, `/<locale>/forgot-password/` | Đăng nhập, đăng ký và yêu cầu đặt lại mật khẩu |
| `/<locale>/account/` | Tài khoản và đăng xuất, yêu cầu xác thực |

Các locale là `vi`, `en` và `zh-cn`. Wiki mở cho khách. Trình duyệt giữ trạng thái trường lưu và so sánh cục bộ. Nút tư vấn mở hộp thoại thông tin về bản xem trước.

## Cấu trúc

- `src/app/` chứa đường dẫn, metadata và CSS tokens, sử dụng Next.js App Router và Tailwind.
- `src/components/` chứa Master Layout công khai và các thành phần dùng chung.
- `src/features/universities/` chứa kiểu dữ liệu, repository, tìm kiếm và giao diện trường. `src/data/mocks/` là nguồn dữ liệu mẫu.
- `messages/` chứa từ điển dùng qua next-intl. next-themes quản lý giao diện sáng tối.
- `public/branding/` giữ ảnh gốc Long Long. Các ảnh trong `public/images/` là ảnh campus minh họa được tạo bằng ImageGen.

Hướng giao diện hiện tại và tài nguyên ảnh, font được mô tả trong [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

Thông tin tuyển sinh, học phí, học bổng và chương trình minh họa cần đối chiếu với nguồn chính thức trước khi sử dụng. Bộ lọc học phí, HSK và kỳ tuyển sinh sẽ có ích khi catalog có dữ liệu xác minh. Các khu vực tài khoản, quản trị và dịch vụ thuộc những mốc sau.
