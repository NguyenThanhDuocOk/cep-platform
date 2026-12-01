# Cấu hình Supabase Auth cho CEP

## Môi trường

- Dùng một Supabase project cho Wiki và Learning trong mỗi môi trường. Sao chép `.env.example` sang `.env.local`, điền URL và publishable key trước khi build. Origin chuẩn của Development Auth là `http://127.0.0.1:3000`. Dùng đúng origin này khi mở app, đặt `CEP_AUTH_SITE_URL` và cấu hình Site URL. Khi triển khai, dùng origin HTTPS của môi trường.
- Với project CEP Development, điền UUID và email của tài khoản Preview đã duyệt từ **Authentication → Users**, kể cả khi `CEP_WIKI_DEV_PREVIEW=0`. App dùng hai giá trị để chặn danh tính Preview khỏi phiên CEP. Chỉ điền mật khẩu Preview trên instance review riêng, chạy bằng `npm run dev` và giữ ngoài tunnel/reverse proxy. Dùng host loopback khác nhau cho hai instance, ví dụ `localhost` cho Preview và `127.0.0.1` cho Auth, để trình duyệt cách ly cookie theo host. Instance Auth phải chạy với `CEP_WIKI_DEV_PREVIEW=0`.

## Dashboard và mẫu email

1. Mở **Sign In / Providers** của CEP Development. Giữ Email/Password, cho phép signup và bật **Confirm email**. App yêu cầu mật khẩu mới từ 12 ký tự. [Sign In / Providers](https://supabase.com/dashboard/project/ljsdatzmtqltlevobzif/auth/providers)
2. Mở **URL Configuration**, đặt **Site URL** thành `http://127.0.0.1:3000` và lưu. Ở **Redirect URLs**, thêm từng URL bên dưới, giữ dấu `/` cuối. Với môi trường khác, thay origin bằng `CEP_AUTH_SITE_URL` tương ứng. [URL Configuration](https://supabase.com/dashboard/project/ljsdatzmtqltlevobzif/auth/url-configuration)

```text
http://127.0.0.1:3000/vi/auth/confirm/
http://127.0.0.1:3000/en/auth/confirm/
http://127.0.0.1:3000/zh-cn/auth/confirm/
http://127.0.0.1:3000/vi/auth/recovery/
http://127.0.0.1:3000/en/auth/recovery/
http://127.0.0.1:3000/zh-cn/auth/recovery/
```

3. Mở **Email Templates**. Thay CTA trong mẫu **Confirm signup** và **Reset password** bằng link tương ứng rồi lưu từng mẫu. App điền `RedirectTo` theo locale. [Email Templates](https://supabase.com/dashboard/project/ljsdatzmtqltlevobzif/auth/templates) · [Biến mẫu email](https://supabase.com/docs/guides/auth/auth-email-templates)

```html
<!-- Confirm signup -->
<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}">Xác nhận email / Confirm email / 验证邮箱</a>

<!-- Reset password -->
<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}">Đặt lại mật khẩu / Reset password / 重置密码</a>
```

4. Lead đã cấu hình Gmail Custom SMTP và lưu hai mẫu thư CEP Crimson Editorial với `RedirectTo` + `TokenHash`. Chọn một địa chỉ test do Lead kiểm soát, chưa có trong Auth Users. Việc gửi và nhận thư được kiểm chứng trong luồng bên dưới. [Hướng dẫn SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

## Nghiệm thu trên Development

Lead xác nhận PASS 11/11 trên Supabase thật, gồm SMTP, signup, xác nhận email, login, cross-browser, giữ phiên, đổi locale, logout, forgot/reset password và xác minh bản ghi trong `auth.users`. Lead cũng tạo một tài khoản test bằng **Auto Confirm** trong Dashboard và đăng nhập thành công. Giữ **Confirm email** bật cho đăng ký công khai.

1. Dùng cửa sổ ẩn danh mở [trang đăng ký local](http://127.0.0.1:3000/vi/signup/) với Preview OFF. Sau signup, tìm tài khoản test trong [Auth Users](https://supabase.com/dashboard/project/ljsdatzmtqltlevobzif/auth/users). Đăng nhập trước xác nhận phải bị từ chối.
2. Mở thư xác nhận trên cùng máy đang chạy CEP. Link phải mở `/vi/auth/confirm/`. Bấm xác nhận trong CEP và kiểm tra tài khoản đã xác nhận trong Auth Users. Sau đó đăng nhập.
3. Reload [Tài khoản](http://127.0.0.1:3000/vi/account/), đổi sang EN và ZH-CN. Trang tài khoản và nút header phải giữ đúng phiên. Trong cửa sổ khách, route tài khoản phải chuyển về login và Wiki vẫn truy cập được.
4. Mở [Quên mật khẩu](http://127.0.0.1:3000/vi/forgot-password/) và dùng thư recovery trên cùng máy. Link phải mở `/vi/auth/recovery/`, rồi chuyển sang trang đặt lại mật khẩu. Sau khi lưu, thử lại link đã dùng và mật khẩu cũ. Cả hai phải bị từ chối. Đăng nhập bằng mật khẩu mới phải thành công. JWT đã phát hành có thể còn hiệu lực ở Supabase API đến khi hết hạn. [Supabase sessions](https://supabase.com/docs/guides/auth/sessions)
5. Đăng xuất rồi mở lại `/vi/account/`. Trang phải chuyển về login. Báo PASS/FAIL từng bước và trạng thái bản ghi trong Auth Users. Giữ mật khẩu, link có token và cookie trong môi trường kiểm thử.
