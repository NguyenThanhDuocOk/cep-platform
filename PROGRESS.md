# Tiến độ CEP V0.1

## Learning · XP và chuỗi ngày học · 06/12/2026

- Tham khảo mô hình Duolingo về bài ngắn, tiến độ trực quan và động lực học. CEP Learning có XP, chuỗi ngày học và thẻ thống kê theo tài khoản. Hoàn thành bài nhận 10 XP, nộp bài nhận 5 XP. Hoàn thành lặp lại cùng bài trong ngày không cộng trùng XP.
- Migration `20261206130000_learning_rewards.sql` tạo thống kê riêng theo học viên và cập nhật streak theo ngày máy chủ. Typecheck, lint và kiểm tra diff PASS. Chưa áp dụng migration lên Development.
- Bài nói ghi âm cũng nhận XP một lần sau khi nộp thành công qua `20261206140000_learning_audio_rewards.sql`.

## Learning · ghi âm bài nói · 06/12/2026

- Bài nộp Learning hỗ trợ ghi âm thật bằng `MediaRecorder`, xem lại audio trước khi gửi, upload WebM riêng tư vào Supabase Storage và gắn bản ghi với lượt nộp. Người chấm nghe lại bản ghi trong hàng chờ, học viên nghe lại trong lịch sử.
- Storage chỉ cho học viên upload vào thư mục của chính mình. Quyền đọc giới hạn cho chủ bài và người có `learning.publish`. RPC kiểm tra đường dẫn, file tồn tại, lượt nộp và chống tự chấm.
- Typecheck và lint PASS sau thay đổi. Build vẫn gặp lỗi môi trường hiện có `ERR_REQUIRE_ESM` khi Tailwind nạp `magic-string`. Migration `20261206120000_learning_speaking.sql` chưa áp dụng lên Development.

## Learning · tổng quan tiến độ và vòng đời bản nháp · 06/12/2026

- Trang Learning có thẻ tiến độ cá nhân theo HSK, HSKK, CSCA và IELTS. Admin Learning cho phép tác giả bỏ bản nháp bằng RPC có kiểm tra chủ sở hữu, trạng thái và quyền `learning.edit`.
- Typecheck và lint PASS. Build lần này bị lỗi môi trường Node/Tailwind hiện tại với `ERR_REQUIRE_ESM` khi Tailwind nạp `magic-string`. Lỗi không phát sinh từ mã Learning. Kiểm thử migration mới chưa chạy được vì thư viện PGlite cô lập trước đó đã bị dọn khỏi thư mục tạm.
- Migration mới `20261206110000_learning_draft_lifecycle.sql` chưa áp dụng lên Development. Sau khi được duyệt, kiểm tra thêm thao tác bỏ bản nháp và tổng quan tiến độ bằng tài khoản học viên thật.

## Learning · tiến độ, bài nộp và chấm điểm · 06/12/2026

- Mục lục hiển thị tiến độ và dẫn tới bài học tiếp theo. Học viên chủ động đánh dấu đang học, hoàn thành hoặc học lại theo phiên bản, nộp câu trả lời văn bản, xem lịch sử và nộp lại sau khi được chấm. Portal hiển thị 10 lượt nộp gần nhất. Giao diện có VI/EN/ZH-CN.
- Quy ước local cần Lead xác nhận khi nghiệm thu. Người có quyền learning.publish được chấm bài của người khác trên thang 0–100 kèm nhận xét. Hàng chờ lấy tối đa 50 bài cũ nhất mỗi lượt, ẩn mã học viên. RPC kiểm tra quyền, từ chối trùng lượt nộp và chấm lại. Xem README.md.
- PASS lint, typecheck, production build Node 22 và PostgreSQL cô lập với Auth/Storage mô phỏng. Chrome với Supabase mô phỏng PASS đăng nhập, tạo và sửa nháp, gửi PDF thử, gửi duyệt, xuất bản, mục lục, hoàn thành, nộp bài, chấm, xem nhận xét và nút nộp lại, lịch sử Portal ở 360 px. Kiểm thử SQL xác minh lần nộp lại. Chrome bản build PASS 4 bài thử × 3 locale, 320 px, bàn phím, reduced motion, chuyển khách khỏi Admin và 404.
- Development ngày 06/12 trả 404 PGRST205 cho learning_lessons. Ba migration Learning chưa được áp dụng trong phiên này. Máy chỉ có URL và publishable key trong .env.local. Tiếp tục với cấu hình Auth, phê duyệt triển khai Development, kiểm tra tài khoản thật, Storage và các lượt nộp trên Development.

## Learning · chỉnh sửa bài nháp · 05/12/2026

- Tác giả có quyền `learning.edit` có thể sửa chương, tiêu đề, mục tiêu, nguồn và nội dung của bản nháp trong Admin Learning. Khi hai tab cùng sửa, lần lưu từ phiên bản cũ bị từ chối. Form giữ nội dung vừa nhập để tác giả sao chép trước khi tải lại. Thông báo hỗ trợ VI/EN/ZH-CN.
- PASS lint, typecheck, production build và kiểm thử PostgreSQL cô lập cho lưu đúng phiên bản, xung đột, quyền tác giả, thu hồi quyền, ràng buộc dữ liệu và khóa sửa sau khi gửi duyệt. Chrome PASS hồi quy Learning công khai ở 3 locale, 320 px, bàn phím và chuyển khách khỏi Admin.
- Chưa nghiệm thu form sửa bằng phiên biên tập viên trên Chrome. Lệnh khởi chạy môi trường Auth mô phỏng cho lượt kiểm này bị công cụ chặn. Hai migration Learning đang ở local. Điểm tiếp tục là nghiệm thu Development với tài khoản biên tập và tài khoản duyệt riêng, gồm chỉnh sửa, tải học liệu, gửi duyệt và xuất bản.

## Learning M1 · nhánh local · 05/12/2026

- Trang Learning mở bốn mục lục HSK, HSKK, CSCA và IELTS. Mỗi hướng có một bài thử biên soạn trong ứng dụng với câu luyện và lời giải bằng VI/EN/ZH-CN. Hai bài tiếng Trung dùng giọng đọc của thiết bị và có bản chép lời. Mục lục đọc các bài đã xuất bản từ Supabase và báo riêng lỗi truy vấn.
- Admin Learning dùng quyền CEP hiện có để tạo bản nháp, tải PDF/MP4/MP3 (50 MiB/file), gửi duyệt, xem học liệu và xuất bản bản thay thế. Migration tạo bảng phiên bản bài, Storage riêng tư, RLS và giao dịch duyệt. Bản này chưa lưu tiến độ hay bài nộp cá nhân.
- PASS lint, typecheck, production build (Node 22). Chrome local PASS điều hướng, mở lời giải bằng bàn phím, 4 bài × 3 locale, 320 px, reduced motion, chuyển Guest khỏi Admin và 404 cho lộ trình sai. PostgreSQL cô lập (PGlite, mô phỏng Auth/Storage) PASS chính sách tải file, cách ly draft, kiểm tra file thiếu, chặn tự duyệt, thay thế nguyên tử và giữ file khi sửa bài.
- Supabase Development trả HTTP 404 khi đọc bảng Learning ngày 05/12. Migration chưa áp dụng từ nhánh local. Bước nghiệm thu tiếp theo là áp dụng migration vào môi trường được duyệt, cấu hình Auth Development theo AUTH_SETUP.md và kiểm tra lượt upload/xuất bản thực bằng hai tài khoản Learning riêng.

## Phase 05 · 03/12/2026

- ADMIN-001, ADMIN-002 và ADMIN-003 đã **CLOSED**. **VERIFIED BY LEAD**: nghiệm thu live Admin Center trên Development đạt 12/12, sáu mục migration kết thúc bằng `20261203100000 / admin_roles_audit / 10 câu lệnh`, recovery point mã hóa đã được kiểm chứng và Supabase Admin Secret đã được cấu hình riêng phía server. Nguồn là xác nhận của Lead trong brief Phase 05. Không lặp thao tác live đã nghiệm thu.
- **PERF-001 CLOSED.** Chrome và Supabase mô phỏng xác nhận lượt đọc trên trang chủ và danh sách Wiki giảm từ 15 xuống 9, trang chi tiết giảm từ 27 xuống 21. Đo lại chi tiết qua 24 vòng đối chiếu với cùng fixture 8 trường. Thời gian tải warm median/p95 giảm từ 857,5/1.430 xuống 799/1.216 ms. Hai nhóm 12 vòng đều có median warm thấp hơn baseline. Kết quả live Development ghi riêng trong báo cáo.
- **CORE-003 CLOSED.** Lead duyệt `next start` cục bộ kết nối Supabase Development làm đích bàn giao nội bộ. Chrome live **PASS** điều hướng Trang chủ, Wiki, Learning, Đăng nhập và Đăng ký. Wiki hiển thị danh mục rỗng và trả `404` cho chi tiết không tồn tại. Năm URL Portal/Admin trả `307` về đăng nhập với `private, no-store`. Giữ bằng chứng Chrome cục bộ cho ba locale, ba chế độ theme, năm chiều rộng và thao tác bàn phím, Auth guard 4/4, access contract 6/6 và PostgreSQL cô lập. CORE-001, PORTAL-001–002 và ADMIN-001–003 có bằng chứng live **VERIFIED BY LEAD**.
- Đã sửa hai lỗi phát hiện khi tích hợp. Portal hiển thị trạng thái lỗi khi chưa xác minh được quyền và giữ kín dữ liệu tài khoản. Menu công khai ở 320 px nằm trong viewport với nút tài khoản dạng biểu tượng có tên truy cập theo locale. Điều hướng Wiki/Learning về trang chủ dùng Next.js. Chrome đã xác minh lại các trường hợp này.
- Rà soát bảo mật và Git **PASS** các kiểm tra cục bộ. Đã cập nhật `cross-spawn` qua ESLint từ 7.0.6 lên 7.1.2 để xử lý advisory Critical trên Windows. Audit toàn bộ và audit production sau sửa báo 0 lỗ hổng. Kiểm tra có che dữ liệu xác thực không phát hiện kết quả khớp trong cây làm việc, index, lịch sử và 50 script phía client. `.gitignore` bổ sung mẫu cho dump và backup. `main` và ref `origin/main` cục bộ đều là tổ tiên của HEAD. Migration Dashboard vẫn staged riêng.
- **Phase 05 CLOSED · GIT-002 CLOSED · TEAM-001 READY.** PR #1 đã hợp nhất vào `main` tại `b62c759`. Đã xác minh cây mã nguồn khớp với bản đã duyệt và đồng bộ fast-forward `feature/university-wiki` cùng `feature/learning` với `main`. Dùng lại kết quả **PASS** của Phase 05. Nghiệm thu phát hành Production là mốc riêng với checklist đọc cho Student, Wiki Staff và Super Admin. [PR tích hợp](https://github.com/NguyenThanhDuocOk/cep-platform/pull/1) · [Báo cáo QA](QA_REPORT.md).

## Lịch sử kiểm tra trước khi Lead nghiệm thu Admin Center · 03/12/2026

- [Ma trận bằng chứng độc lập trước khi Lead nghiệm thu và checklist live](ADMIN003_DEPLOY.md#3-complete-live-acceptance-with-approved-accounts).
- Xác minh độc lập PASS 15 URL Admin trực tiếp cho Guest trên bản build kết nối Development (`307`, `private, no-store`) và 5 RPC đọc trên Development (`401`, `42501`). Supabase MCP lỗi làm mới OAuth. PostgreSQL và trình duyệt chưa có phiên đã duyệt dùng được để đối chiếu dữ liệu và kiểm tra truy cập có đăng nhập. Chờ Lead duyệt hộp thư và thao tác trên tài khoản test Development.
- Đã sửa cục bộ lỗi chuyển người dùng đã xác thực về đăng nhập khi RPC quyền tạm lỗi. Chrome xác nhận thông báo không thể xác minh quyền, không hiển thị điều hướng Admin, không gọi số liệu và vẫn chuyển Guest về đúng đường dẫn. PASS lint, typecheck, production build, 6/6 access contract, PostgreSQL cô lập Development/Production và cả ba bộ Chrome ADMIN-001–003. Bản sửa chưa triển khai.

## ADMIN-003 — CLOSED trên Development · 03/12/2026

- `/[locale]/admin/roles/` hiển thị danh mục vai trò, quyền và tài khoản được gán. Chi tiết tài khoản hỗ trợ gán/thu hồi nhiều vai trò cho tài khoản đủ điều kiện, yêu cầu xác nhận và lý do. `/[locale]/admin/audit-logs/` gộp lịch sử phân quyền và quản trị tài khoản, tìm kiếm, lọc và phân trang phía server.
- Migration `20261203100000_admin_roles_audit.sql` dùng `cep_core` hiện có, thay RPC gán vai trò để bắt buộc lý do/xác nhận và giữ audit trong cùng giao dịch. Chặn tự thay đổi vai trò, sửa vai trò Student, gán quyền cho Preview và mất Super Admin cuối. Quyền cập nhật trên yêu cầu mới trong phiên hiện tại. Rollback vô hiệu hóa endpoint ADMIN-003 và giữ vai trò, audit, mã tài khoản.
- PASS lint, typecheck, production build, 6/6 kiểm thử access contract và PostgreSQL cô lập Development/Production. Chrome với Supabase mô phỏng PASS gán/thu hồi, hủy xác nhận, phiên hiện tại, từ chối trái quyền, bộ lọc audit, VI/EN/ZH-CN, Light/Dark và 320 px. PostgreSQL xác minh quyền theo mô-đun và chặn người đã tham gia sửa draft tự publish dù có cả hai vai trò Wiki.
- PostgreSQL 17 với hai kết nối đồng thời PASS thu hồi Super Admin chéo, còn đúng một Super Admin đủ điều kiện và một audit event. Preview live PASS đăng nhập vào app CEP bị chặn và không cấp phiên. Còn chờ phiên Wiki Staff đã được duyệt.
- Preview `http://127.0.0.1:46046/[locale]/admin/roles/` và `http://127.0.0.1:46046/[locale]/admin/audit-logs/`. PASS sáu chuyển hướng khách với `307` và `private, no-store`.
- Lead báo hoàn tất triển khai và hậu kiểm Development. Ledger có đúng 6 mục, kết thúc bằng `20261203100000 / admin_roles_audit / 10 câu lệnh`. Lead xác nhận preflight, backup mã hóa, restore cô lập và SHA-256 PASS. Recovery point `2026-12-03_PRE_ADMIN003_cbf673c745b6` có trong thư mục backup.
- GET Development trên cả `admin_role_catalog` và `admin_audit_history` xác nhận từ chối Guest (`401`, `42501`) và Preview đã xác thực (`403`, `42501`). Còn kiểm tra bằng Super Admin, Student, Wiki staff và luồng thay đổi quyền/audit với tài khoản test được duyệt.
- PostgreSQL 17 loopback PASS `-BeforeMigration admin003` với runner hiện có, mã hóa, SHA-256, restore cô lập và đối chiếu nguồn. Gói triển khai/rollback PASS kiểm tra checksum, chặn sai baseline, ghi 10 câu lệnh cùng giao dịch và rollback toàn bộ khi lỗi ghi ledger. Hậu kiểm PASS 3 RPC đúng quyền, ít nhất một Super Admin đủ điều kiện và không có quyền hay dòng danh bạ Preview. Vô hiệu hóa giữ nguyên mã tài khoản, phân quyền, audit và ledger. [Lệnh CMD và checklist nghiệm thu ADMIN-001–003](ADMIN003_DEPLOY.md).

## ADMIN-002 — CLOSED trên Development · 03/12/2026

- Tiếp tục từ migration `20261202150000_admin_accounts.sql`, rollback, các tệp `src/features/admin/account-*`, hai route Users, phần tích hợp Auth và bản dịch đã có trong working tree. Đã hoàn thiện xác nhận thao tác, quyền của luồng Auth quản trị, thử lại bước ghi audit và bố cục bảng trên mobile.
- User Management gồm danh sách, tìm theo mã/tên/email, lọc vai trò/xác minh/trạng thái, sắp xếp, phân trang, chi tiết và sao chép UUID trong mục kỹ thuật. Migration backfill mã `CEP-USR`, tự cấp mã qua sequence và giữ nguyên UUID, vai trò và quan hệ dữ liệu. Tài khoản Development Preview bị loại khỏi danh sách và luồng quản trị.
- Super Admin có thể sửa tên/ngôn ngữ, tạo tài khoản chưa xác minh, khóa/mở khóa và yêu cầu email khôi phục. Shared Auth/RBAC/RLS áp dụng khóa cho cả phiên hiện tại và lần đăng nhập mới. Audit lưu người thực hiện, đối tượng, thao tác, trường thay đổi, lý do, kết quả và thời điểm. Secret chỉ dùng phía server cho thao tác Auth quản trị. Thử lại xác nhận audit không gửi lại email.
- PASS 10/10 Auth/RBAC, PostgreSQL cô lập với cấu hình Development và Production, gồm migration, phân quyền, audit, khóa phiên, bảo toàn mã và rollback. PostgreSQL 17 riêng biệt PASS 12 đăng ký đồng thời, mã duy nhất, backfill và không tái sử dụng mã.
- PASS lint, typecheck và production build. Chrome trên bản production với Supabase mô phỏng kiểm tra truy cập, danh sách/chi tiết, bộ lọc, phân trang, sửa hồ sơ, tạo tài khoản, khóa/mở khóa, phục hồi mật khẩu và audit. Lượt kiểm tra cuối PASS loading, VI/EN/ZH-CN, Light/Dark, danh sách/chi tiết ở 320 px và cuộn bảng bằng bàn phím.
- Preview production tại `http://127.0.0.1:46043/[locale]/admin/users/`. Đã xác minh 6 route danh sách/chi tiết trên ba locale chuyển khách về đúng trang đăng nhập (`307`, `private, no-store`).
- Lead xác nhận preflight Development PASS với đúng bốn migration nền, có Dashboard RPC và chưa có bảng `accounts` hay view `account_directory` của ADMIN-002.
- Runner trong `E:\CEP-BACKUPS\CORE002C1-tools` hỗ trợ `-BeforeMigration admin002` và dùng lại cho migration sau qua tệp baseline được duyệt. Lead xác nhận recovery point `2026-12-03_PRE_ADMIN002_fc88f542696e` PASS mã hóa, SHA-256, restore cô lập và đối chiếu nguồn. Đã thấy archive và tệp checksum tại thư mục backup.
- PostgreSQL 17 loopback PASS gói triển khai và rollback đã xác minh SHA-256, chặn tệp bị sửa và sai lịch sử, thực thi 31 câu lệnh migration và ghi ledger trong cùng giao dịch. Lỗi ghi ledger đã rollback cả DDL. Postflight xác nhận sáu RPC đúng quyền và không thiếu mã. Rollback vô hiệu hóa sáu RPC, giữ mã, khóa, audit và lịch sử.
- Chính sách backup theo rủi ro. Migration tài khoản, phân quyền, phá hủy hoặc dữ liệu rủi ro cao cần recovery point đã xác minh. Thay đổi chỉ giao diện không cần backup database.
- Lead xác nhận đã cấu hình secret phía server, áp dụng `20261202150000_admin_accounts` và hậu kiểm live PASS với 4 tài khoản, 0 thiếu mã, 0 mã ngoài phạm vi và cả 6 RPC đúng quyền. Lead xác nhận ledger PASS với 5 dòng, `20261202150000 / admin_accounts` có 31 câu lệnh.
- GET chỉ đọc trên Development xác nhận `admin_accounts` và `admin_account` từ chối Guest (`401`, `42501`). Phiên Preview đã được duyệt xác nhận cả hai RPC từ chối (`403`, `42501`), không có quyền CEP và chỉ đọc được bản mẫu trong phạm vi Wiki chưa xuất bản. Còn nghiệm thu bằng phiên Super Admin, Student, Wiki staff và một hộp thư test được duyệt cho luồng tạo/sửa, khôi phục, khóa/mở khóa và audit. [Runbook](ADMIN002_DEPLOY.md).

## ADMIN-001 — CLOSED trên Development · Số liệu Dashboard 02/12/2026

- Lead nghiệm thu live layout và điều hướng PASS. Dashboard cũ chỉ truy vấn bản sửa với `wiki.read_staff`. Vai trò `super_admin` mặc định có `admin.access` và `core.roles.manage`. Kiểm tra chỉ đọc trên Supabase live thấy RPC hiện tại giới hạn quyền của chính người gọi và `admin_dashboard_metrics` chưa có (`PGRST202`). Truy vấn HEAD dự phòng cho University Wiki trả HTTP 200.
- Lead đã duyệt phương án RPC Development. Migration `supabase/migrations/20261202090000_admin_dashboard_metrics.sql` kiểm tra quyền và vai trò trong cơ sở dữ liệu. Super Admin nhận bốn số liệu tài khoản email CEP, bốn số liệu Wiki và tối đa năm đăng ký, năm hoạt động RBAC. Wiki staff chỉ nhận số liệu Wiki. Dữ liệu đăng ký gồm tên hiển thị, thời điểm và trạng thái xác minh email. Dữ liệu RBAC gồm thao tác, nhóm dữ liệu và thời điểm.
- Số liệu tài khoản loại trừ Development Preview dựa trên dấu tin cậy và bảng loại trừ bền vững. Số trường đếm các trường có ít nhất một bản sửa chính thức. Khi RPC chưa được triển khai, Wiki staff tiếp tục đọc số liệu qua RLS hiện hữu. UI phân biệt đang tải, số 0, danh sách rỗng, thiếu quyền, chờ triển khai và lỗi truy vấn.
- PASS 10/10 Auth/RBAC, PostgreSQL cô lập Development/Production, Chrome với Supabase mô phỏng, lint, typecheck và production build. Chrome kiểm tra một RPC cho Super Admin, trạng thái tải và lỗi, số 0, hoạt động rỗng, quyền bị thu hồi, fallback Wiki, VI/EN/ZH-CN và Light/Dark.
- Đã chuẩn bị [lệnh triển khai, rollback và nghiệm thu live](ADMIN001_DEPLOY.md). PASS triển khai, hậu kiểm và rollback trên PostgreSQL cô lập. Lịch sử ghi đúng ba câu lệnh và chặn lịch sử khác dự kiến hoặc cấu hình Production. Rollback giữ nguyên số tài khoản và sự kiện RBAC. Checksum backup CORE-002 khớp. Chưa áp dụng migration remote. ADMIN-001 tiếp tục OPEN đến khi nghiệm thu live Dashboard PASS.
- Trước triển khai, Lead xác nhận preflight live PASS với đúng ba migration nền. Chế độ `-Admin001` tái sử dụng công cụ CORE002C1, thêm `cep_core` và xác minh restore trước khi lưu archive. Thử nghiệm PostgreSQL 17 cô lập PASS mã hóa, checksum, restore và đối chiếu snapshot.
- Lead xác nhận đã triển khai `20261202090000` và Dashboard live hoạt động. Đã đối chiếu checksum của recovery point `2026-12-02_PRE_ADMIN001_f23664827a40`. GET Development xác nhận RPC từ chối Guest (`401`, `42501`) và Preview đã xác thực (`403`, `42501`). Chờ kiểm tra cấu hình/grant và các phiên Student, Wiki staff, Super Admin theo runbook.

### Admin Center shell

- Dashboard và các route quản trị tại `/[locale]/admin/` dùng phiên Auth và `admin.access`; từng route kiểm tra quyền mô-đun trước khi tải dữ liệu. Portal có liên kết Admin Center dành cho tài khoản đủ quyền.
- University Wiki hiển thị số bản sửa đã xuất bản, chờ duyệt và bản nháp qua RLS, bỏ mẫu Development Preview. Các mục quản trị chưa triển khai hiển thị trạng thái bằng VI/EN/ZH-CN; lối tắt dẫn tới tính năng đã có.
- Layout có điều hướng theo nhóm quyền, sidebar thu gọn trên desktop và mở bằng nút trên mobile, breadcrumb, menu tài khoản, đổi ngôn ngữ và Light/Dark.
- Đã sửa lỗi chuyển route khiến nhãn điều khiển dùng tiếng Việt trên trang tiếng Anh. Bộ thông điệp phía client lấy theo locale của route.
- PASS lint, typecheck, production build, 10/10 kiểm thử Auth/RBAC và cả hai cấu hình PostgreSQL cô lập. Chrome trên production build với Supabase mô phỏng PASS Guest, Student và Preview, quyền theo vai trò và thu hồi quyền, số liệu Wiki và trạng thái lỗi, bàn phím, VI/EN/ZH-CN, Light/Dark, responsive và hồi quy PORTAL-002.
- Preview `http://127.0.0.1:46020/[locale]/admin/`. Đã xác minh redirect `307`, đường dẫn quay lại sau đăng nhập và `private, no-store` cho Dashboard và Wiki ở cả ba locale. Chờ nghiệm thu live Supabase với tài khoản quản trị nền tảng và tài khoản có `wiki.read_staff` đã được duyệt.

## PORTAL-002 — CLOSED 02/12/2026

- Trang `/[locale]/account/profile/` dùng chung sidebar, menu tài khoản và dữ liệu theo phiên với dashboard. Hiển thị email, quyền vai trò và ngày đăng ký từ Supabase khi có. Dùng chữ cái đầu cho avatar.
- Lưu hoặc xóa tên hiển thị qua RLS trên hồ sơ của chính người dùng. Tùy chọn ngôn ngữ lưu vào `profiles.locale` và chuyển trang sang route tương ứng. Theme Sáng/Tối/Theo hệ thống dùng cấu hình `next-themes` hiện có và lưu trên trình duyệt.
- Đổi mật khẩu xác minh mật khẩu hiện tại qua Supabase Auth, cập nhật trên phiên thành viên đang dùng và dọn phiên xác minh tạm. Khi Supabase yêu cầu phiên mới, dẫn về trang đăng nhập với đường dẫn quay lại cài đặt đã được kiểm tra.
- PASS lint, typecheck, production build, 10/10 kiểm thử Auth/RBAC và RBAC PostgreSQL cô lập trên cấu hình Development/Production. Chrome trên bản production với Supabase mô phỏng xác minh Guest/Preview, quyền sở hữu, lọc trường ghi, mỗi trang chỉ đọc Auth/Profile/RBAC một lần, đồng bộ menu/dashboard, đổi ngôn ngữ, ba chế độ theme, đổi mật khẩu và đăng nhập lại bằng mật khẩu mới. PASS VI/EN/ZH-CN, bàn phím và responsive.
- Preview `http://127.0.0.1:46020/[locale]/account/profile/` đã kiểm tra redirect khách trên cả ba locale và quay lại trang cài đặt sau đăng nhập. Lead xác nhận nghiệm thu live Supabase PASS và duyệt đóng PORTAL-002.

## PORTAL-001 — CLOSED 01/12/2026

- Dashboard thành viên tại `/vi/account/`, `/en/account/`, `/zh-cn/account/`. Dùng phiên Auth đã xác minh, giao diện Crimson Editorial, sidebar desktop, menu mobile, menu tài khoản, điều hướng Wiki/Learning và đăng xuất. Hỗ trợ Light/Dark.
- Tải email từ Supabase Auth, hồ sơ từ `profiles` theo RLS và quyền hiện hành từ `current_permissions()`. Nhãn vai trò phản ánh các quyền đặc trưng của CORE-002. Chỉ hiển thị trạng thái Admin Center khi có `admin.access`. Liên kết module dẫn tới trang đã có.
- PASS lint, typecheck, production build, 10/10 kiểm thử Auth/RBAC và hai kiểm thử RBAC PostgreSQL cô lập. Chrome trên production build với Supabase mô phỏng PASS chuyển hướng Guest, cách ly Preview, hồ sơ theo phiên, Student/Super Admin, thu hồi quyền, lỗi tải dữ liệu, Wiki/Learning, bàn phím, đăng xuất, 3 locale, 2 theme và 5 chiều rộng từ 320 đến 1440 px.
- Preview production `http://127.0.0.1:46020` đã xác minh redirect `307` và `private, no-store` trên cả ba locale. Lead đã nghiệm thu live và duyệt đóng PORTAL-001.

## CORE-002 — CLOSED 01/12/2026

- PASS 10/10 kiểm thử Auth guard và shared access contract; PostgreSQL cô lập PASS RBAC, Profile, RLS, Wiki và cách ly Guest, Student, Staff, Super Admin, Development Preview trên cấu hình Development/Production. Tái sử dụng bằng chứng live đã xác nhận tại C.1–C.3 và CORE-001; không thực hiện thêm thao tác ghi remote.
- PASS lint, typecheck, production build (exit code 0). Rà soát server-only helpers, phiên xác minh, Origin, quyền theo request, giới hạn dữ liệu Profile, RLS, audit và cách ly Preview.
- PASS quét working tree và nội dung lịch sử Git. Kết quả khớp trước đó chỉ nằm trong metadata tác giả/committer của bốn commit. Không phát hiện credential trong nội dung commit. `.env.local` và `.qa/` được ignore. Backup đã kiểm chứng nằm ngoài repository.
- Lead xác nhận `M_ID` không còn tái hiện sau khi xử lý môi trường trình duyệt. Không cần sửa mã CEP cho lỗi này.

## Roadmap nền tảng chung — Lead đã duyệt 01/12/2026

Sau CORE-002, hoàn thành theo thứ tự trước khi bàn giao Learning:

1. PORTAL-001 — Shared User Portal layout và navigation.
2. PORTAL-002 — Profile và Account Settings có chức năng thực.
3. ADMIN-001 — Protected Admin Center layout và Dashboard.
4. ADMIN-002 — User Management.
5. ADMIN-003 — Role Management và RBAC Audit.
6. CORE-003 — Nghiệm thu tích hợp.
7. GIT-002 — Review và merge main theo phê duyệt của Lead.
8. TEAM-001 — Bàn giao Learning Developer.

Mọi UI mới tuân thủ CEP Crimson Editorial Design System, responsive, VI/EN/ZH-CN và Light/Dark. Dùng chung Auth, Profile, RBAC và các permission helpers.

## CORE-002C — CLOSED trên Development

- CORE-002C.3 CLOSED (01/12/2026). PASS bootstrap Super Admin duy nhất trên Development, xác minh danh tính/Auth, Profile, Student, mapping quyền, audit INSERT, quyền thực tế qua phiên Auth, fingerprint tài khoản khác, cách ly Preview và chống leo thang quyền.

- CORE-002C.1 CLOSED. Lead xác nhận PASS preflight remote, backup mã hóa, kiểm tra toàn vẹn, restore cô lập và đối chiếu nguồn.
- CORE-002C.2 đã được duyệt riêng cho Development `ljsdatzmtqltlevobzif`. Migration `20261201090000_shared_profile_rbac.sql` đã đối chiếu SHA-256. Kiểm thử cục bộ PASS Auth guards 4/4, access contract 6/6, Wiki/RBAC trên cả hai cấu hình cơ sở dữ liệu cô lập, lint và typecheck. Luồng thử nghiệm xác minh signup phát sinh, restore bản sao lưu mới, ghi đủ 51 câu lệnh vào migration history và dừng khi fingerprint backup lệch.
- Chrome với Auth mock PASS trong workspace cô lập sau khi form hydrate: chuyển hướng khách, cách ly Preview, đăng nhập, đổi ngôn ngữ, đăng xuất và tải trang Wiki. Lần gửi form trước hydration nhận `Origin: null`.
- CORE-002C.2 CLOSED (01/12/2026). Lead xác nhận live deployment PASS, migration `20261201090000` đã commit trên Development. Tại thời điểm nghiệm thu: 4 Auth user đã xác minh, 3 profile, 3 Student và 1 Preview được cách ly. Backup đã kiểm chứng được giữ nguyên. Chưa bootstrap Super Admin.

## CORE-002B — Chuẩn bị cục bộ, chờ nghiệm thu remote

- Baseline af81813. Migration 20261201090000_shared_profile_rbac.sql tạo Profile, Student, RBAC theo module, audit, trigger/backfill và compatibility Wiki; chặn tự cấp quyền và tự publish revision đã tham gia. Preview dùng membership riêng và exclusion bền vững. Có server-only access helpers, bootstrap Super Admin và hướng dẫn preflight/recovery trong CORE002_SETUP.md.
- PostgreSQL cô lập PASS cả Development và Production, gồm rollback khi overlap Preview/Staff, provisioning/backfill, ownership, grants, nhiều role, revoke, audit, tự publish bị từ chối, publication/versioning và Auth cascade. Server access contract PASS 6/6; Auth guard hồi quy PASS 4/4. Lint, typecheck, production build PASS.
- Hồi quy Chrome với mock chưa chạy được: build workspace cô lập bị EPERM khi mkdir _global-error.segments/_global-error; phương án workspace mới bị EPERM khi tạo junction public. Không ghi PASS cho browser.
- Chưa kiểm tra schema/membership remote vì MCP OAuth đang lỗi theo trạng thái đã ghi nhận; chưa chạy migration remote hoặc bootstrap. Lead kiểm tra SQL preflight và duyệt trước khi triển khai. Chưa commit/push.

## CORE-001 — Hoàn thành 01/12/2026

- Đã đặt `CEP_AUTH_SITE_URL=http://127.0.0.1:3000` và UUID đã xác minh của tài khoản Preview trong `.env.local` (Git ignore). Instance Auth mặc định chạy với `CEP_WIKI_DEV_PREVIEW=0`.
- Supabase MCP lỗi làm mới OAuth. Đã kiểm tra trực tiếp endpoint công khai `GET /auth/v1/settings` của Development: Email, signup và Confirm email đang bật. Truy vấn RLS thật cho anon trả 0 revision, tài khoản Preview thấy 14 draft mẫu và 0 published.
- Instance Auth kết nối Supabase thật đã qua kiểm tra Homepage, danh sách Wiki và API so sánh cho khách. Route tài khoản chuyển khách sang login đúng VI/EN/ZH-CN, API phiên trả `401` và slug không tồn tại trả `404`. Chrome xác nhận form login từ chối đúng tài khoản Preview và không cấp cookie phiên học viên.
- Instance Preview riêng ở `http://localhost:3001` đã trả draft mẫu qua API so sánh cho yêu cầu loopback cùng origin. Yêu cầu cross-site tới cùng endpoint không nhận draft. Trang login trên instance Preview không hiển thị form đăng nhập học viên.
- Lead xác nhận nghiệm thu Auth trên Supabase thật PASS 11/11, gồm SMTP, signup, xác nhận email, login, cross-browser, giữ phiên, đổi locale, logout, forgot/reset password và bản ghi `auth.users`. Tài khoản test tạo thủ công bằng **Auto Confirm** cũng đăng nhập thành công. [AUTH_SETUP.md](AUTH_SETUP.md) ghi origin chuẩn `http://127.0.0.1:3000`, sáu URL và hai mẫu email.
- Next.js “1 Issue” là cảnh báo hydration khi extension trình duyệt chèn thuộc tính `bis_*` vào HTML. Smoke test trên Chrome tắt extension qua cả ba locale, không còn lỗi hydration hay lỗi trang.
- Rà soát cuối bao gồm phiên phía server, cookie HttpOnly, kiểm tra Origin, giới hạn redirect, cách ly Preview và token email dùng một lần. Quét mã nguồn và thay đổi staged không phát hiện credentials hoặc token. `.env.local` nằm ngoài Git. Audit dependency production trả 0 cảnh báo.
- Lint, typecheck, production build, 4 kiểm thử guard và hồi quy Auth trên Chrome với Supabase mô phỏng đều PASS khi đóng CORE-001.

## CORE-001B — Triển khai Shared Authentication

- Baseline `271d95c`. Auth email/password dùng `@supabase/ssr` phía server, có xác nhận email, yêu cầu đặt lại mật khẩu, lưu mật khẩu mới và đăng xuất. `/[locale]/account/` kiểm tra phiên theo request. Header đọc trạng thái qua API riêng. UI dùng VI/EN/ZH-CN và token Crimson Editorial.
- Wiki tiếp tục đọc bằng client `anon`. Development Preview chạy loopback ở instance riêng với UUID đã duyệt. Instance nghiệm thu Auth tắt Preview và chặn phiên mang UUID/email Preview. Giữ nguyên schema/RLS Wiki và phạm vi Learning, Profile/RBAC, Admin.
- Chrome trên bản production và Supabase mô phỏng đã qua signup, xác nhận email, login, refresh phiên, reset, logout, chặn CSRF/redirect ngoài site, từ chối token hết hạn hoặc đã dùng và cách ly hai trình duyệt. Wiki công khai và Learning preview vẫn mở cho khách. UI đã kiểm tra ba locale, bàn phím, mobile dark và desktop light.
- Lint, typecheck, production build và 4 kiểm thử guard PASS. Guard kiểm tra Preview loopback, cô lập UUID/email Preview, cấu hình cookie HTTPS, Origin và giới hạn redirect/token. `npm audit --omit=dev` trả 0 cảnh báo. Audit đầy đủ còn báo `cross-spawn@7.0.6` trong ESLint từ baseline.
- Kết thúc CORE-001B, Supabase Development đã bật Email, signup và Confirm email. Origin, UUID Preview và nghiệm thu email được chuyển sang CORE-001C.

## DB-003 — Hoàn thành 01/12/2026

- Next.js Server Runtime và Supabase repository đã thay static export/mock cho Homepage, School Listing, School Detail (10 tab), bộ lọc và API so sánh tối đa 3 trường. Dùng publishable key, RLS, truy vấn no-store và slug động; không fallback về mock. `.env.local` bị Git bỏ qua; cấu hình `.env.example` trước khi build. NEXT_PUBLIC variables cần đúng tại thời điểm build.
- Remote Development đã đối chiếu 14 trường draft, 42 bản dịch, 15 ảnh, 0 published, 17 bảng bật RLS trước migration preview, 0 khóa ngoại chưa xác thực, 0 quyền ghi anon.
- Lint, typecheck, production build PASS. Chrome smoke PASS: Homepage và listing 3 locale, trạng thái rỗng, Learning, URL tìm kiếm/lọc, responsive listing 390/1440, slug không tồn tại HTTP 404, API comparison rỗng/giới hạn 3. Xác minh request từ Next.js tới Supabase HTTP 200. Kiểm thử request bị từ chối HTTP 401 bằng key sai: giao diện lỗi và API 503 PASS, không fallback.
- Lead đã duyệt. `supabase/proposals/db003_preview.sql` đã áp dụng trên Development `ljsdatzmtqltlevobzif` với migration remote `20261130074003_development_preview`, 15 policy SELECT preview, bảng membership riêng và 14 draft được giữ nguyên. Giữ SQL ngoài migration Production. Kiểm thử SQL cô lập PASS cho quyền đọc 14 mẫu, cách ly anon/user thường, cấm ghi/chuyển trạng thái và thu hồi quyền preview. Sau migration, REST anon trên 7 bảng trường/bản sửa/bản dịch/ảnh/thành phố/tỉnh/ngành đều trả 0 dòng.
- 01/12/2026 — Lead đã tạo tài khoản Auth Preview và bật membership. Kiểm tra cấu hình và login PASS; Supabase Development trả 14 trường draft, 42 bản dịch, 15 ảnh, 0 published. Chrome PASS 14 thẻ (6+6+2), 10 tab trên cả 14 trường, tìm kiếm VI/EN/ZH-CN, bộ lọc hệ/thành phố/ngành/học bổng, lưu trường qua reload, so sánh 3 trường và từ chối trường thứ tư; danh sách và chi tiết Thanh Hoa EN/ZH-CN, slug không tồn tại 404. API so sánh tối đa 3 PASS.
- Phát hiện Auth HTTP 429 do đăng nhập lặp lại trong repository, khiến API so sánh trả 503. Đã tái sử dụng phiên Preview trong bộ nhớ server và gộp đăng nhập đồng thời; kiểm thử lại UI so sánh PASS. Mỗi truy vấn dữ liệu vẫn đọc Supabase với `no-store` và RLS. Không thay schema, seed, tài khoản hoặc membership.
- Kiểm tra độ mới PASS khi thay đổi có kiểm soát phản hồi REST thực tại lớp kiểm thử và reload không rebuild; đã khôi phục phản hồi gốc. Ngày 01/12/2026, Lead xác nhận đã cập nhật trực tiếp `university_translations` trên Supabase và localhost hiển thị dữ liệu mới không cần rebuild. DB-003 hoàn thành nghiệm thu.
- REST anon trên 15 bảng trả 0 dòng; kiểm thử PostgreSQL cô lập PASS cho cách ly user thường, cấm ghi và thu hồi membership. Production build/start khi `.env.local` vẫn bật Preview không hiển thị draft; kiểm tra key sai trả HTTP 401, UI lỗi/API 503, không fallback mock. Lint, typecheck, build và production smoke PASS. Không publish mẫu để thử.

## Lịch sử V0.1 và DB-001

- DB-001 đã áp dụng migration `20261130063458_university_wiki.sql` và seed lên Supabase Development `ljsdatzmtqltlevobzif` ngày 30/11/2026.
- Đã đối chiếu 14 trường với mock data gốc. Supabase có 14 bản nháp chưa xác minh, 42 bản dịch và 15 ảnh minh họa. Tất cả khóa ngoại đã được xác thực và RLS bật trên 17 bảng. API dưới quyền `anon` trả 0 dòng từ bảng trường, bản sửa, bản dịch và ảnh. Quyền `anon` không có quyền ghi hoặc chuyển trạng thái.
- Có thể sinh lại seed bằng `node scripts/generate-university-seed.mjs` với Node.js 24. Các bảng học phí, kỳ tuyển sinh và học bổng chờ dữ liệu xác minh.
- Đã thử SQL trên PostgreSQL 17.5 và 19.0 cục bộ với Supabase Auth mô phỏng. Seed chạy lặp được và dừng cả giao dịch nếu trùng slug ngoài fixture. Đã kiểm tra RLS, thay phiên bản xuất bản, nhật ký và khóa ngoại giữa các bản sửa.
- Khi nối lớp truy xuất dữ liệu, Homepage, danh sách và chi tiết đọc bản sửa qua `universities.published_revision_id`. CMS dùng cùng schema với phiên Supabase Auth của nhân sự và gọi `transition_university_revision` để chuyển trạng thái.
- Mốc review gồm Master Layout công khai, Trang chủ, Danh sách trường và Chi tiết trường ở cả ba ngôn ngữ. Danh sách có 14 trường mẫu, tìm kiếm đa ngôn ngữ, lọc, phân trang, lưu trường và so sánh tối đa ba trường trên thiết bị.
- Homepage V2 giữ hero Crimson Editorial, ghép bộ lọc và trường nổi bật vào University Wiki, thêm khối CEP Learning và gom bốn lối tắt tài nguyên. Navigation và footer dùng cùng cấu trúc ở cả ba ngôn ngữ. Checkpoint trước V2 là `6716905`. Xem `DESIGN_SYSTEM.md`.
- Bản xem trước CEP Learning tại `/<locale>/learning/` giới thiệu HSK, HSKK, CSCA và IELTS.
- Tiếp tục dùng Master Prompt và tài liệu giới thiệu CEP dạng DOCX cho nội dung. Long Long dùng tệp JPG gốc ở khối cộng đồng.
- Chạy `npm run dev` (loopback) để chỉnh sửa hoặc `npm run build` rồi `npm run preview` để chạy bản server production. Dùng Webpack vì Turbopack gặp lỗi tiến trình PostCSS trên Windows. DB-003 đã bỏ postbuild dành cho static export.
- Homepage V2 đã qua lint, typecheck và production build. Playwright trên Chrome đã kiểm tra điều hướng, bộ lọc Wiki, Learning, lưu và so sánh trường, chi tiết, tiếng Việt/Anh/Trung, giao diện sáng tối và responsive ở 9 chiều rộng từ 375 đến 1920 px.
- Footer đang dùng các liên kết của dự án. Có thể bổ sung mạng xã hội và trang pháp lý sau khi có URL chính thức.
- Dữ liệu học phí, yêu cầu HSK, kỳ tuyển sinh và hạn nộp chờ nguồn xác minh. Đăng nhập và tư vấn hiển thị trạng thái bản xem trước. Chờ duyệt giao diện trước khi mở rộng các route khác.
