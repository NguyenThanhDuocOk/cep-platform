# China Entrance Pro

CEP là cổng thông tin giúp người học Việt Nam tìm hiểu trường, học bổng và quy trình du học Trung Quốc. Bản V0.1 có University Wiki đọc dữ liệu Supabase, tài khoản thành viên và Admin Center.

## Chạy dự án

Yêu cầu Node.js từ 20.9 và npm.

```bash
npm ci
npm run dev
```

Sao chép `.env.example` thành `.env.local` và cấu hình Supabase trước khi chạy ứng dụng. Mở `http://127.0.0.1:3000` khi chạy Development Auth. Dùng `npm run build` rồi `npm run preview` để chạy bản build production. `npm run lint` và `npm run typecheck` kiểm tra mã nguồn. Xem [cấu hình Supabase Auth](AUTH_SETUP.md), [runbook Profile và RBAC](CORE002_SETUP.md) và [runbook Admin Center](ADMIN003_DEPLOY.md) trước khi thiết lập tài khoản hoặc áp dụng migration.

## Đường dẫn

| Đường dẫn | Trạng thái |
| --- | --- |
| `/` | Chuyển đến `/vi/` |
| `/<locale>/` | Trang chủ và các mục học bổng, ngành, thành phố, cẩm nang, hành trình và cộng đồng |
| `/<locale>/schools/` | Danh sách với bộ lọc, sắp xếp, phân trang, lưu và so sánh |
| `/<locale>/schools/<slug>/` | Chi tiết, tab thông tin, nguồn tham khảo, ảnh và trường liên quan |
| `/<locale>/login/`, `/<locale>/signup/`, `/<locale>/forgot-password/` | Đăng nhập, đăng ký và yêu cầu đặt lại mật khẩu |
| `/<locale>/account/`, `/<locale>/account/profile/` | User Portal, hồ sơ, cài đặt tài khoản và đăng xuất, yêu cầu xác thực |
| `/<locale>/admin/`, `/<locale>/admin/users/`, `/<locale>/admin/roles/`, `/<locale>/admin/audit-logs/` | Admin Center với quyền truy cập theo từng mục |
| `/<locale>/learning/` | Trang giới thiệu Learning |

Các locale là `vi`, `en` và `zh-cn`. Wiki công khai chỉ đọc bản đã xuất bản. Development Preview có cấu hình riêng theo [hướng dẫn Auth](AUTH_SETUP.md). Trình duyệt giữ trạng thái trường lưu và so sánh cục bộ. Nút tư vấn mở hộp thoại thông tin về bản xem trước.

## Cấu trúc

- `src/app/` chứa đường dẫn, metadata và CSS tokens, sử dụng Next.js App Router và Tailwind.
- `src/components/` chứa Master Layout công khai và các thành phần dùng chung.
- `src/features/universities/` chứa kiểu dữ liệu, repository, tìm kiếm và giao diện trường. `src/data/mocks/` là nguồn dữ liệu mẫu.
- `messages/` chứa từ điển dùng qua next-intl. next-themes quản lý giao diện sáng tối.
- `public/branding/` giữ ảnh gốc Long Long. Các ảnh trong `public/images/` là ảnh campus minh họa được tạo bằng ImageGen.

Hướng giao diện hiện tại và tài nguyên ảnh, font được mô tả trong [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

Thông tin tuyển sinh, học phí, học bổng và chương trình minh họa cần đối chiếu với nguồn chính thức trước khi sử dụng. Learning, University CMS, Mentor Matching và Application Tracker thuộc các mốc sau.
