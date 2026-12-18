# University Wiki — Quản lý nội dung

Migration đã triển khai Development lúc **09:57 ngày 18/12/2026** (giờ Việt Nam). Backup mã hóa, restore, đối chiếu nguồn và hậu kiểm đều PASS. Ledger có 14 mục. REST xác nhận revision công khai giữ nguyên và Guest bị từ chối trên RPC quản lý mới. Phần triển khai dưới đây ghi lại quy trình đã thực hiện. Dùng checklist ở bước 5 để nghiệm thu nghiệp vụ.

## Luồng mới

Tài khoản **Wiki Editor** có thể quản lý và xuất bản nội dung trong Admin Center. Quyền tài khoản, phân quyền toàn hệ thống và Learning tiếp tục theo cấu hình hiện tại. Backend cung cấp cờ `contentManagement` để bật giao diện mới; phiên bản trước của database vẫn dùng luồng tương thích.

1. Mở `/vi/admin/wiki/` và chọn **Thêm trường**. Nhập tên, thành phố, loại hình và nguồn đã xác minh. Slug tạo từ tên. **Lưu bản nháp**, **Xem trước nội dung** hoặc **Xuất bản**.
2. Với trường đã xuất bản, **Chỉnh sửa** mở phiên bản nháp từ bản mới nhất. **Lưu và cập nhật website** áp dụng nội dung trong một giao dịch. Website giữ bản cũ đến khi thao tác thành công.
3. Trong **Hình ảnh**, lưu bản nháp và nguồn trước, rồi chọn logo, ảnh bìa hay thư viện. Chọn nguồn, tác giả và quyền sử dụng. Thả tệp hoặc chọn từ thiết bị. Logo và ảnh bìa thay thế ảnh cùng vị trí. Thư viện nhận nhiều tệp hoặc thay một ảnh được chọn. Xóa và sắp xếp ảnh được áp dụng khi lưu hoặc xuất bản.
4. **Ẩn khỏi Wiki** gỡ trường khỏi công khai và lưu lại phiên bản. Có thể chỉnh sửa và xuất bản lại. **Xóa** đưa trường vào thùng rác. **Khôi phục** đưa trường về trạng thái trước khi xóa và đưa bản từng công khai trở lại nếu vẫn đạt điều kiện xuất bản.
5. Sáu nhóm nội dung chứa tổng quan và xếp hạng, ngành và tuyển sinh, học bổng và chi phí, chỗ ở và hồ sơ, hình ảnh, nguồn xác minh. Tên ngành dùng chung có thể sửa hoặc xóa khi chưa được phiên bản nào tham chiếu. Để đổi ngành của chương trình, thêm ngành mới và sửa chương trình trong nháp. Import Excel/CSV tiếp tục tạo hoặc cập nhật bản nháp.

Mỗi ảnh được ghi riêng sau khi Storage xác nhận tệp. Upload nhiều ảnh hiển thị số đã lưu nếu một ảnh thất bại. Tệp mới lỗi được dọn ngay khi có thể. Yêu cầu lưu nội dung và upload sau đó xử lý lại các tệp quản lý còn chờ dọn hoặc hết hạn. Registry và FK giữ ảnh còn tham chiếu từ bản hiện tại hoặc lịch sử. Ảnh đăng ký qua luồng cũ được giữ nguyên.

## Kiểm tra cục bộ

Từ `E:\CEP-PLATFORM`:

```powershell
npm run lint
npm run typecheck
npm run build
node supabase/tests/core002-regression.mjs
node supabase/tests/wiki-publish-deployment.mjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File supabase/tests/wiki-publish-backup.ps1 -ContentManagement
node supabase/tests/wiki-cms-browser.mjs --content-management
node supabase/tests/wiki-cms-browser.mjs
node scripts/prepare-wiki-content-deployment.mjs --output .qa/wiki-content-deploy.sql
node scripts/prepare-wiki-content-deployment.mjs --check .qa/wiki-content-deploy.sql
```

Các runner dùng PGlite, Playwright và Chrome như trong [báo cáo QA](WIKI_UX_REPORT.md). Chế độ browser mặc định xác nhận tương thích khi database chưa có migration mới. Chế độ `--content-management` áp dụng migration lên fixture và kiểm tra CMS mới. QA không dùng dữ liệu công khai thật.

Ảnh Chrome với dữ liệu QA. Ảnh trước chụp trên cấu hình database trước migration, với giao diện tương thích.

| Màn hình | Ảnh |
| --- | --- |
| Editor trước | [Workspace cũ](docs/wiki-content-management/before-editor.png) |
| Editor sau | [Sáu mục và nút cập nhật website](docs/wiki-content-management/after-editor.png) |
| Danh sách trường | [Lọc theo trạng thái và thao tác](docs/wiki-content-management/after-list.png) |
| Hình ảnh | [Upload và thư viện](docs/wiki-content-management/after-library.png) |
| Thùng rác | [Khôi phục trường](docs/wiki-content-management/after-trash.png) |
| Mobile | [Chọn mục nội dung](docs/wiki-content-management/after-mobile.png) |

## Triển khai Development sau phê duyệt riêng của Lead

Migration `20261217100000_wiki_content_management.sql` là gói mới. Quyết định chấp thuận yêu cầu sản phẩm không thay cho phê duyệt thực thi trên Development.

1. Đối chiếu hai đầu nguồn Git, gói SQL và kết quả QA. Xác nhận môi trường dùng `ljsdatzmtqltlevobzif`. Dùng bản build frontend mới để nghiệm thu sau khi database bật cờ tính năng.
2. Sau khi Lead phê duyệt, chạy đúng script sau trong PowerShell tương tác. Nhập mật khẩu PostgreSQL và passphrase riêng của 7-Zip tại các prompt.

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File E:\CEP-PLATFORM\scripts\Deploy-WikiContent.ps1 -ApprovedDevelopment
   ```

3. Runner kiểm tra lịch sử 13 mục và quyền hiện tại bằng kết nối chỉ đọc. Workflow backup kiểm tra mã hóa, SHA-256, khôi phục PostgreSQL 17 và đối chiếu Auth, Wiki, Core và Storage. Runner chỉ áp dụng khi có đúng một recovery point mới đã xác minh.
4. Gói SQL khóa ledger và áp dụng nguyên tử. Kiểm tra dữ liệu, ACL và RLS cũ ngay trong giao dịch. Sau commit, kiểm tra ledger 14 mục, RPC, quyền và chính sách. Kết quả ở `.qa/wiki-content-rollout-result.json` và `.qa/wiki-content-remote-postflight.log`. Khi kết nối mất gần COMMIT, đối chiếu ledger trước mọi lần thử lại.
5. So sánh danh sách và revision công khai với trước triển khai. Thử bằng Editor và tài khoản thường. Dùng trường thử được Lead duyệt cho thao tác ghi trên Development. Kiểm tra ảnh, tạo và xuất bản, sửa và cập nhật, ẩn, xóa và khôi phục, rồi reload và xác minh dữ liệu. Kiểm tra rằng tài khoản thường không có quyền ghi.

Giao dịch tự rollback nếu lỗi trước commit. Nếu cần vô hiệu hóa sau khi đã có người dùng thao tác, giữ các cột lifecycle, con trỏ khôi phục, nhật ký và registry. Chuẩn bị migration tiếp theo để tắt RPC hoặc cờ UI theo trạng thái thực tế. Không chạy lại gói cũ hoặc restore đè toàn môi trường khi chưa đối chiếu các thay đổi kể từ backup.
