# CEP Crimson Editorial

Ảnh đính kèm yêu cầu Homepage V2 là tham chiếu hiện tại cho bố cục Trang chủ. Hero giữ ảnh, kiểu chữ và bố cục cắt chéo của Crimson Editorial. Danh sách trường ưu tiên tra cứu. Trang chi tiết ưu tiên nội dung theo cấu trúc.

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

- University Wiki gom banner, chọn hệ đào tạo, tìm kiếm và trường nổi bật. Hệ, thành phố và ngành dùng các tham số `degree`, `city` và `major` của danh sách trường. Liên kết Học bổng dẫn tới bộ lọc nâng cao. Các fragment liên quan tới tài nguyên vẫn mở đúng nội dung.
- CEP Learning dùng chung khối giới thiệu ở Trang chủ và bản xem trước tại `/<locale>/learning/`. Trang chủ có bốn lối tắt Cẩm nang, Hành trình, Tư vấn và Cộng đồng. Trên điện thoại, các khối tự xuống hàng và tôn trọng `prefers-reduced-motion`.
- Ba token `--elevation-1`, `--elevation-2` và `--elevation-3` phân lớp lần lượt cho thẻ thông thường, University Wiki và Learning, thanh tìm kiếm và CTA. Các token có giá trị cho cả nền sáng và tối.
- Dùng token chung cho filter, thẻ trường, tiêu đề, tab, phân trang, bảng và hộp thoại. Giữ nhãn và thứ tự điều hướng bàn phím khi thay đổi bố cục.
- Trang chủ dùng lại ảnh sinh viên ở hero và ảnh campus có sẵn. `learning-student.webp` là ảnh minh họa học viên đeo tai nghe ghi chép trong thư viện, tạo bằng ImageGen. Nội dung Cộng đồng dùng ảnh Long Long gốc. Giấy phép font nằm trong `public/fonts/`.
