# CEP Crimson Editorial

`giaodien.png` là tham chiếu trực quan cho giao diện CEP. Trang chủ dùng ảnh lớn, bố cục cắt chéo và lời dẫn ngắn. Danh sách trường ưu tiên tra cứu. Trang chi tiết ưu tiên tiêu đề, tab và nội dung theo cấu trúc.

## Màu và kiểu chữ

| Token thương hiệu | Giá trị | Vai trò |
| --- | --- | --- |
| Burgundy | `#650817` | Header, footer, vùng ảnh và khối nổi bật |
| Crimson | `#960F29` | Hành động chính và trạng thái đang chọn |
| Ivory | `#F9F5EF` | Nền sáng và thanh tìm kiếm |
| Beige | `#EADCCD` | Khối nội dung phụ |
| Champagne | `#D5B49B` | Số thứ tự biên tập và focus trên burgundy |
| Ink | `#101820` | Chữ trên nền sáng |
| White | `#FFFFFF` | Bề mặt chức năng và nút đăng nhập |

Đổi giao diện sáng tối qua các token ngữ nghĩa trong `src/app/globals.css`. Noto Serif có subset Latin và tiếng Việt cho tiêu đề. Be Vietnam Pro dùng cho nội dung, điều hướng và form. Tiếng Trung dùng Noto Sans SC hoặc font hệ thống phù hợp, với serif hệ thống cho tiêu đề.

## Bố cục và tương tác

- Trang chủ bố trí hero, tìm kiếm nhanh, khối Học bổng và Ngành học, danh sách trường nổi bật, thành phố và bốn khối tài nguyên. Các liên kết cũ như `#hoc-bong` và `#cam-nang` mở nội dung tương ứng qua fragment.
- Dùng CSS riêng của trang chủ cho số biên tập, ảnh cắt chéo và chuyển động nhẹ. Trên điện thoại chuyển sang cột, ưu tiên nhãn rõ và kích thước nút đủ chạm. Tôn trọng `prefers-reduced-motion`.
- Dùng token chung cho filter, thẻ trường, tiêu đề, tab, phân trang, bảng và hộp thoại. Giữ nhãn và thứ tự điều hướng bàn phím khi thay đổi bố cục.
- Ảnh ImageGen nằm trong `public/images/editorial/` gồm sinh viên trong khuôn viên, học liệu, thư viện và cảnh minh họa Bắc Kinh, Thượng Hải, Hàng Châu. Khối cộng đồng dùng ảnh Long Long gốc trong `public/branding/`. Giấy phép font đi kèm trong `public/fonts/`.
