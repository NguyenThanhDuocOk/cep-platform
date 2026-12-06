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
| `/<locale>/learning/` | Danh mục HSK, HSKK, CSCA, IELTS và bài học thử |
| `/<locale>/learning/<track>/` | Mục lục và bài học đã xuất bản |
| `/<locale>/admin/learning/` | Soạn bài, tải học liệu và duyệt xuất bản theo quyền Learning |

Các locale là `vi`, `en` và `zh-cn`. Wiki công khai chỉ đọc bản đã xuất bản. Development Preview có cấu hình riêng theo [hướng dẫn Auth](AUTH_SETUP.md). Trình duyệt giữ trạng thái trường lưu và so sánh cục bộ. Nút tư vấn mở hộp thoại thông tin về bản xem trước.

## Kiểm tra CEP Learning

Mở `/vi/learning/hsk/sample/` để xem bài thử. Khi bật Auth, dùng đúng origin trong `AUTH_SETUP.md`. Môi trường Supabase cần có Core RBAC, Storage và ba migration Learning theo thứ tự sau.

1. `20261205090000_learning_lessons.sql` tạo bài học và kho học liệu.
2. `20261205100000_learning_edit_draft.sql` thêm kiểm tra phiên bản khi lưu nháp.
3. `20261206090000_learning_activity.sql` thêm tiến độ, bài nộp và chấm điểm.

Trên môi trường đã duyệt, dùng các phiên trình duyệt riêng để nghiệm thu.

- Người soạn có quyền `learning.edit` tạo nháp trong Admin Learning, sửa nội dung, đính kèm học liệu và gửi duyệt. Người có quyền `learning.publish` mở bài, kiểm tra và xuất bản.
- Học viên có quyền `learning.study` mở bài, chọn Bắt đầu học, kiểm tra Tiếp tục học trong mục lục, nộp câu trả lời dạng văn bản và đánh dấu hoàn thành.
- Người có quyền `learning.publish` mở Bài làm chờ chấm, nhập điểm từ 0 đến 100 và nhận xét. Học viên kiểm tra kết quả trong bài và tại `/vi/account/`, sau đó nộp lại. Mỗi lượt chấm được lưu riêng. Tiến độ gắn với phiên bản bài đã học.

## Cấu trúc

- `src/app/` chứa đường dẫn, metadata và CSS tokens, sử dụng Next.js App Router và Tailwind.
- `src/components/` chứa Master Layout công khai và các thành phần dùng chung.
- `src/features/universities/` chứa kiểu dữ liệu, repository, tìm kiếm và giao diện trường. `src/data/mocks/` là nguồn dữ liệu mẫu.
- `messages/` chứa từ điển dùng qua next-intl. next-themes quản lý giao diện sáng tối.
- `public/branding/` giữ ảnh gốc Long Long. Các ảnh trong `public/images/` là ảnh campus minh họa được tạo bằng ImageGen.

Hướng giao diện hiện tại và tài nguyên ảnh, font được mô tả trong [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

Thông tin tuyển sinh, học phí, học bổng và chương trình minh họa cần đối chiếu với nguồn chính thức trước khi sử dụng. University CMS, Mentor Matching và Application Tracker thuộc các mốc sau.
