# Tiến độ CEP V0.1

## University Wiki — Quản lý nội dung đơn giản · 17/12/2026

- Wiki Editor quản lý trực tiếp trường và các nhóm nội dung. Luồng chính có Bản nháp, Đã xuất bản, Đã ẩn và Thùng rác. Tạo/sửa, xuất bản/cập nhật, ẩn, xóa mềm và khôi phục qua RPC thật. Khôi phục trường từng công khai đưa lại đúng phiên bản công khai trước khi xóa, sau kiểm tra nội dung bắt buộc.
- CMS có sáu mục, bộ lọc/trang tìm kiếm, thao tác có nhãn, xác nhận xóa, tự tạo slug và nút nổi bật. Bỏ công cụ dịch khỏi workspace mới, giữ tab VI/EN/ZH-CN và dữ liệu dịch. Giữ Project 211/985, Double First-Class, xếp hạng, Excel/CSV và nhật ký phiên bản. Tên ngành dùng chung được CRUD khi chưa có phiên bản tham chiếu.
- Upload tệp trực tiếp vào draft đã lưu, gồm logo/bìa/thư viện nhiều ảnh, thả tệp, xem trước, thay và sắp xếp. Storage và hàng ảnh được xác nhận trước khi báo đã lưu. Dọn upload mới không còn tham chiếu bằng Storage API, giữ mọi ảnh còn tham chiếu qua lịch sử. URL ngoài là lựa chọn bổ sung.
- Hồi quy PostgreSQL Development/Production cô lập PASS CRUD, bất đồng phiên bản, dữ liệu công khai giữ nguyên khi migrate, quyền theo tài khoản, image registry/cleanup và journal. Gói atomic PASS ledger 13 → 14, rollback khi ledger lỗi và giữ nguyên dữ liệu/RLS/ACL hiện có. Smoke PostgreSQL 17 PASS backup mã hóa, SHA-256, isolated restore và source comparison gồm Storage. Không dùng kết quả cục bộ thay xác nhận remote.
- Lint, typecheck, production build, 12/12 unit tests và Chrome PASS. Chrome với Editor thường kiểm tra tạo/lưu/reload/xuất bản, cập nhật public, ảnh tải/thay/xóa, thêm/sửa/xóa chỗ ở, ẩn, thùng rác, khôi phục và quyền Publisher-only. Luồng tương thích cũng PASS. Kiểm tra credentials trong mã/build PASS. [Ảnh Chrome trước/sau và cách nghiệm thu](WIKI_CONTENT_DEPLOY.md).
- Lead duyệt và triển khai migration `20261217100000_wiki_content_management.sql` trên Development ngày 18/12/2026. Runner hoàn tất 09:57:02 giờ Việt Nam, exit 0. Backup mã hóa, restore PostgreSQL 17, đối chiếu nguồn và hậu kiểm PASS. Ledger có 14 mục và migration CMS ghi 32 câu lệnh. Bản backup `E:\CEP-BACKUPS\2026-12-18_PRE_WIKICONTENT_472dc94213c0\PRE-WIKICONTENT.7z` có SHA-256 `00533B9CDD168B5808EB07D16E1BA3EE05474F91FAFFF7B79583F41C976D462A` khớp sidecar và kiểm tra độc lập. Gói triển khai SHA-256 `d8f41f329dc6ddda45b24447094bb3b3194f14dfa538cd86662241304f0e54bf`.
- REST chỉ đọc trước/sau xác nhận đúng một trường công khai và giữ revision `50982645-e2d2-4daa-a1ef-778b35935fb6`. RPC mới nhận diện và từ chối Guest với HTTP 401 / SQLSTATE 42501. Mở Admin Wiki và trang tạo mới trên localhost với phiên đăng nhập thật trả HTTP 200. Nghiệm thu ghi dữ liệu thật do Lead thực hiện, còn các bài kiểm thử ghi trước triển khai dùng fixture cô lập.
- Khi mở localhost để nghiệm thu, log phát hiện lỗi `originalSetAll is not a function` nếu SDK làm mới cookie trong yêu cầu chỉ đọc. Adapter hiện cung cấp callback hợp lệ và chỉ ghi cookie ở yêu cầu có quyền ghi. Kiểm thử riêng tái hiện lỗi trước khi sửa. Sau sửa, 13/13 unit tests và typecheck PASS. Logic kiểm tra phân quyền giữ nguyên.

## Wiki — Xuất bản ngay, không chờ duyệt · 15/12/2026

- Lead yêu cầu bỏ bước duyệt bài: Wiki Editor nhập thông tin và bấm **Xuất bản ngay** để lưu và hiển thị công khai ngay trong một transaction; không cần Publisher hoặc approval event. Vẫn có lưu nháp và luồng review cũ tùy chọn. Đây là chính sách mới nhất, thay yêu cầu chỉ Publisher tự duyệt bên dưới.
- Migration `20261215110000_wiki_immediate_publish.sql` thêm RPC riêng, giữ quyền Editor, nguồn xác minh/tên VI, chống xung đột, audit/history, lưu bản public cũ khi lỗi, archive revision cũ khi thành công và chặn demo. Draft lưu cả thay đổi chưa lưu; bài đang chờ duyệt xuất bản nội dung đã lưu, không sửa lén qua request. Rollback chỉ tắt tính năng, giữ toàn bộ dữ liệu.
- UI dùng capability `immediatePublish` để chỉ hiện nút khi backend sẵn sàng. Server action kiểm tra dữ liệu/dịch lỗi thời và revalidate Home/Wiki/detail/Admin/Portal đủ ba locale. Không tự xuất bản trường/demo nào ở remote.
- PASS hồi quy PostgreSQL Development/Production: Editor không có Publisher xuất bản mới, draft có thay đổi chưa lưu, bài chờ duyệt; Guest/Student/Publisher-only bị từ chối, thiếu nguồn rollback cả tạo mới/lưu draft, timestamp conflict, lịch sử/archiving/public/demo và rollback. PASS lint/typecheck/build, 12/12 unit tests và kiểm tra credentials/browser assets. Chrome PASS ba trường hợp xuất bản ngay bằng Editor thường, ảnh private→public, dịch, import, Wiki/Home/filter, saved/compare/Portal và ba locale tại 320/768/1280 px.
- Sửa lỗi đã xác nhận khi gửi duyệt rồi xuất bản trên cùng trang: draft dùng timestamp lúc lưu để giữ chống xung đột; bản read-only dùng timestamp mới của revision đang xem. Chrome kiểm tra đúng chuỗi thao tác này, không reload để che lỗi. Tất cả mutation QA chỉ trong fixture cô lập.
- Lead đã cho phép cập nhật Development trong chat ngày 15/12 (“cho phép luôn á”, tiếp tục “làm tiếp”). Runner hoàn tất **15:01:17 ngày 15/12 giờ Việt Nam**, exit code 0: `backupPassed`, `migrationCommitted`, `postflightPassed`, `finished` đều true. Hai migration `20261215100000` và `20261215110000` đã áp dụng nguyên tử, ledger đủ **13 mục**. Không chạy lại runner/migration đã hoàn tất.
- Gói `scripts/prepare-wiki-publish-deployment.mjs` SHA-256 `0ff50635b2ef19c8aec0a857894d1f3bd52c7887218bc0bbedb1524235f6ec3d`. PASS local baseline/function-body drift detection, repeat guard, atomic rollback khi ledger lỗi, rollback khi Auth/data/ACL/RLS thay đổi, postflight 13 mục và feature disable giữ dữ liệu. Envelope snapshot toàn bộ dữ liệu Auth/Public/Core/Wiki/Storage, RLS/policies và ACL cũ trong repeatable-read transaction. Không tự xuất bản bản ghi nào.
- Backup live `E:\CEP-BACKUPS\2026-12-15_PRE_WIKIPUBLISH_1bd3fa13ef3c\PRE-WIKIPUBLISH.7z` PASS mã hóa/integrity, restore PostgreSQL 17 cô lập và đối chiếu nguồn theo workflow đã kiểm thử. SHA-256 độc lập khớp runner và sidecar: `12BA056DBEC7C92502F786D010CB7349199756277F44CE14CEE1414311F23B70`. Kết quả `.qa/wiki-publish-rollout-result.json`, SQL hậu kiểm `.qa/wiki-publish-remote-postflight.log`; không còn chờ credentials.
- Hậu kiểm độc lập REST Development PASS: trường và revision công khai hiện có giữ nguyên so với snapshot trước deploy (một trường); RPC mới được PostgREST nhận diện và từ chối Guest bằng HTTP 401 / SQLSTATE 42501. SQL postflight PASS endpoint grants/settings, private boundary, RLS, Storage, ledger và tương thích nền. Migration không xuất bản bản ghi thật/demo nào. Còn người dùng tự xác nhận nút mới bằng tài khoản Editor thật; QA mutation tiếp tục dùng fixture, không tự sửa bài đã xuất bản.
- Nghiệm thu sau deploy: Editor mở `/vi/admin/wiki/`, thêm trường, nhập dữ liệu/nguồn → **Xuất bản ngay** → thấy revision Published và trường ở `/vi/schools/`/trang chi tiết. Draft đang chờ duyệt cũng có nút này. Không merge main/Learning/Phuong.

## Wiki — Người nhập tự duyệt khi có quyền Publisher · 15/12/2026

- Theo yêu cầu mới của Lead trong chat, người góp nội dung có `wiki.publish` được tự duyệt, trả sửa và xuất bản revision của mình. Người chỉ có `wiki.edit` vẫn chỉ nhập/lưu/gửi duyệt. Chính sách này thay yêu cầu tách người nhập/người duyệt trong ghi chú lịch sử bên dưới.
- Migration mới `20261215100000_wiki_self_review.sql` thay ba hàm workflow và thêm cờ `selfReview` trong capabilities. Giữ ACL, RLS, Auth/RBAC, nguồn xác minh, chống xung đột, bước duyệt trước xuất bản, audit/history và chặn demo. Rollback giữ dữ liệu tại `supabase/rollback/wiki_self_review.sql`. Không chỉnh migration đã triển khai.
- UI chỉ mở nút tự duyệt khi database trả `selfReview=true`; Development chưa áp dụng migration giữ hành vi cũ. So sánh revision dùng cùng quyền quyết định.
- Hồi quy PostgreSQL Development/Production PASS tự duyệt/xuất bản, từ chối Editor thường/Student/Guest, conflict, chặn xuất bản trước duyệt, private function, public visibility, bảo toàn dữ liệu/RLS/ACL và rollback. PASS lint/typecheck/build và 12/12 unit tests. Chrome PASS chính người nhập tự duyệt/xuất bản sau khi Publisher khác trả sửa, cùng hồi quy media/import/public/saved/compare/Portal, ba locale và 320/768/1280 px. PASS kiểm tra credentials trong mã và browser assets.
- Chrome phát hiện và đã sửa regression capabilities làm mất cờ media: migration và rollback hiện giữ đầy đủ rankings/translation/media; regression đối chiếu toàn bộ capabilities trước/sau và rollback, lưu ảnh qua UI đã PASS.
- Chưa chạy migration remote; cần duyệt mới trước khi áp dụng Development theo yêu cầu trước đó. Không xuất bản dữ liệu thật/demo, không thay Learning/Phuong/main.
- Nghiệm thu sau triển khai: tài khoản có cả Wiki Editor + Wiki Publisher mở trường của mình → lưu → gửi duyệt → duyệt → xuất bản; kiểm tra public và lịch sử ghi cùng actor. Editor không có Publisher vẫn không thấy nút duyệt. Trước rollout cần đối chiếu remote history/compatibility, backup mới mã hóa + restore/compare PASS và áp dụng nguyên tử kèm ledger, dùng workflow backup hiện có. Không dùng lại gói SQL V1 cũ cho migration mới.

## WIKI-UX-001 — Hoàn tất cục bộ, QA PASS · 15/12/2026

- Đã đi qua website bằng Chrome ở bốn vai trò Guest/Student/Editor/Publisher với 18 trường QA trong PostgreSQL cô lập; ảnh baseline thật tại `docs/wiki-ux/before-*.png`. Không dùng dữ liệu giả trên remote, không sửa trường thật. Browser connector/node REPL không khởi tạo được, nên dùng Chrome qua Playwright CLI để thao tác và chụp màn hình.
- Audit xác nhận: mobile phải cuộn qua bộ lọc trước khi thấy trường; trang chi tiết dành nhiều diện tích cho ảnh; Portal lặp thẻ lớn; Editor hiển thị ba ngôn ngữ cùng lúc; trang duyệt QA dài 5.445 px và thiếu so sánh nội dung. Ưu tiên sửa theo ảnh/luồng thực tế, giữ nền Crimson Editorial.
- Đã triển khai workspace theo mục/ngôn ngữ, toolbar lưu/preview/gửi duyệt, autosave tùy chọn cho draft hợp lệ sau 8 giây yên lặng và dừng khi xung đột; so sánh revision theo nội dung thay vì UUID; làm gọn import/media, tìm kiếm/filter mobile, thông tin học phí/chương trình và Portal saved/recent.
- PASS lint, typecheck, production build, 12/12 access/model/UX tests và hồi quy PostgreSQL Development/Production. Chrome PASS toàn luồng nhập/dịch JSON/ảnh/trả sửa/duyệt/xuất bản độc lập, public/search/filter/import/saved/compare. Autosave PASS giữ thao tác khi request đang chạy, dừng khi conflict hai tab, giữ input cũ và published không đổi. Matrix 189 route checks PASS, gồm bàn phím, preview/Escape, mục Sources/Programs/Media và áp dụng filter học bổng trên mobile. PASS kiểm tra credentials trong mã/assets và liên kết gallery. Runner đã được ổn định bằng chờ hydration/state và bỏ DOM ẩn streaming.
- Đo cùng fixture và production build: đầu thẻ trường mobile 1.020 → 512 px; trang Editor 5.556 → 1.439 px, form ngôn ngữ cùng lúc 3 → 1; trang Publisher 5.445 → 1.196 px, mở bài chờ duyệt 3 → 1 thao tác. Số đo hiệu năng cục bộ và giới hạn ghi trong [WIKI_UX_REPORT.md](WIKI_UX_REPORT.md); không phải SLA/load test.
- [Gallery trước/sau](docs/wiki-ux/index.html) có ảnh Chrome thật, import/media, mobile dark và conflict; có bước tự nghiệm thu và chạy fixture. Không migration remote, không sửa dữ liệu thật/demo/Learning/branch Phuong hay merge main. Gói frontend chưa được xác nhận triển khai hosting; nghiệm thu V1 bằng tài khoản/Storage thật là mốc riêng. Provider dịch chưa cấu hình; JSON fallback dùng được.

## University Wiki V1 — Đã triển khai Development, chờ nghiệm thu nghiệp vụ · 14/12/2026

- Đối chiếu `.qa/wiki-v1-rollout-result.json`: runner hoàn tất ngày 12/12 lúc 16:12 giờ Việt Nam, exit code 0; `backupPassed`, `migrationCommitted`, `postflightPassed`, `finished` đều true. Bốn migration V1 đã triển khai, postflight kiểm ledger 11 mục, RPC/RLS/Storage và tương thích nền đạt. Không chạy lại migration hoặc backup đã hoàn tất.
- Recovery point `E:\CEP-BACKUPS\2026-12-12_PRE_WIKIV1_6fc68cb53272\PRE-WIKIV1.7z`. Ngày 14/12 kiểm SHA-256 độc lập khớp cả sidecar và kết quả runner: `459E2D288D6B73DE10370370CE167ECF0B36E548A7582D8214C554F664784200`.
- Hậu kiểm REST Development ngày 14/12 PASS: public HTTP 200, một trường thật đã published; BLCU giữ revision `50982645-e2d2-4daa-a1ef-778b35935fb6`; không đọc được draft/demo qua tập revision công khai. Hai RPC V1 capabilities/saved đã được nhận diện và từ chối Guest bằng HTTP 401 / SQLSTATE 42501.
- Code và QA trước đó đã push lên `feature/university-wiki` tại `fd69793`; không thay Learning, không merge main. Các ghi chú “chờ credentials/migration” bên dưới là lịch sử trước khi runner hoàn tất.
- Còn nghiệm thu nghiệp vụ bằng Editor/Publisher độc lập trên dữ liệu thật: nhập/sửa, JSON dịch, upload Storage, trả sửa/duyệt/xuất bản, import, saved/recent và Portal. Provider dịch tự động chưa cấu hình; JSON fallback đã có. V1 chưa CLOSED, Production chưa triển khai. Xem [WIKI_V1_REPORT.md](WIKI_V1_REPORT.md).

## University Wiki V1 — Local QA PASS, Development đã được duyệt · 12/12/2026

- Hoàn thiện mã WIKI-001–007: CMS/revision/workflow, ranking có nguồn, slug/completion/unsaved protection, dịch provider + JSON fallback, Excel/CSV preview/import, upload WebP/Storage riêng tư và saved/recent trong Portal. Báo cáo và checklist chính xác tại [WIKI_V1_REPORT.md](WIKI_V1_REPORT.md). Không thay mã Learning hay demo seed.
- WIKI-008 local PASS: lint, typecheck, production build; 9/9 kiểm thử access/model; hồi quy PostgreSQL cô lập Development và Production; Chrome production toàn luồng tạo/dịch JSON/ảnh/lưu/gửi/trả sửa/sửa/gửi lại/duyệt/xuất bản bằng hai tài khoản. PASS homepage/list/detail/search/filter/import/duplicate/saved/Portal/compare và Guest/Student/Editor/Publisher/Super Admin. Kiểm tra VI/EN/ZH-CN, scheme sáng/tối và 320/768/1280 px. Không dùng kết quả local để thay nghiệm thu live.
- Sửa race đã xác nhận: nút so sánh chờ tải quyền/trạng thái tài khoản, tránh cú bấm sớm bị bỏ qua. Siết ZIP theo byte giải nén thực để không tin kích thước khai báo; kiểm thử từ chối metadata giả. Phát hiện bản dịch lỗi thời khi nguồn bị xóa. Kiểm tra credentials trên mọi tệp pending và browser assets PASS; npm audit 0 lỗ hổng.
- Số đo Chrome loopback warm, median ba lượt, TTFB/load ms: homepage 153/286, listing 112/295, detail 289/407, Portal 110/256, CMS detail 69/178. Smoke measurement với fixture nhỏ, chưa phải SLA hoặc benchmark dữ liệu lớn.
- Kiểm tra theme bổ sung PASS `data-theme` thực tế: Light/Dark/System trên homepage/list/detail/CMS/import/media/Portal, cả ba locale và 320/768/1280 px; các mục CMS mở để kiểm tra form đầy đủ. Không tràn ngang ở document. Lượt kiểm tra này chỉ bổ sung QA, không đổi mã ứng dụng.
- Gói bốn migration `20261212100000` → `20261212130000` PASS baseline/atomic rollback/ledger/grants/RLS/postflight/feature disable. SHA-256 `1f24b48f50f771dd9d4558e9f796c94cb89acf2005933118572a1cbd6f8e8957`. Sau triển khai ledger Development phải có 11 mục. Chuẩn bị `scripts/prepare-wiki-v1-deployment.mjs`, baseline/postflight và rollback giữ nguyên dữ liệu.
- Lead đã **duyệt triển khai Development V1** trong chat ngày 12/12 với điều kiện mọi gate backup PASS. Đã bổ sung Storage vào capture/compare của chế độ `-BeforeMigration wikiv1` trong workflow backup hiện có; PASS archive mã hóa, SHA-256, restore PostgreSQL 17 thật và đối chiếu dữ liệu/catalog/policy bằng fixture. Rollout kiểm checksum workflow để chặn bản cũ thiếu Storage.
- Đang chờ người dùng chạy `powershell.exe -NoProfile -ExecutionPolicy Bypass -File E:\CEP-PLATFORM\scripts\Deploy-WikiV1.ps1 -ApprovedDevelopment` và nhập PostgreSQL password/passphrase tại console. Chưa có recovery point V1 live đạt gate, chưa chạy migration mới từ xa. Kết quả có cấu trúc tại `.qa/wiki-v1-rollout-result.json` sau khi runner chạy. Không cần duyệt lại phạm vi V1 đã duyệt.
- Còn: backup/triển khai/hậu kiểm Development thực tế, cấu hình provider nếu muốn dịch tự động, nghiệm thu tài khoản/dữ liệu/Storage thật. BLCU đã published từ trước phải giữ nguyên. Chưa CLOSED V1; không merge main. Git checkpoint code: `ec26e09` (database/deployment) và `7c87211` (CMS/public/Portal/QA), tài liệu bàn giao đi cùng nhánh `feature/university-wiki`.
- Đã push ba checkpoint tới `origin/feature/university-wiki`, bao gồm `8e353ec` (báo cáo); Git Credential Manager đã được xử lý. Hậu kiểm REST Development chỉ đọc: HTTP 200, một trường thật published, BLCU vẫn ở revision `50982645-e2d2-4daa-a1ef-778b35935fb6`; RPC V1 chưa tồn tại (`PGRST202`). Chỉ còn credentials PostgreSQL/archive cho rollout được duyệt, cùng nghiệm thu live sau triển khai.

## University Wiki V1 — Đang hoàn thiện cục bộ · 12/12/2026

- Đối chiếu WIKI-001–008 theo brief mới. Giữ lại CMS/luồng xuất bản đã triển khai và dữ liệu BLCU. Các migration bổ sung V1 chưa áp dụng từ xa và cần phê duyệt riêng.
- WIKI-001 bổ sung xếp hạng học thuật có tổ chức/năm/phạm vi/nguồn/ngày xác minh, gợi ý slug còn trống, tiến độ nội dung và cảnh báo rời trang khi chưa lưu. Xếp hạng học thuật dùng bảng riêng với thứ hạng hiển thị nổi bật hiện có.
- WIKI-002 có tích hợp LibreTranslate phía server, cache theo nội dung, batching, giới hạn yêu cầu và JSON dịch xuất/nhập có xem trước. Metadata lưu theo revision, được remap khi sao chép và phát hiện nguồn thay đổi. Chưa cấu hình CEP_WIKI_TRANSLATE_URL, nên dịch tự động chưa hoạt động trên môi trường hiện tại.
- WIKI-003 có template Excel/CSV sinh từ schema editor, ánh xạ cột, kiểm tra/xem trước, phân loại create/update/skip/error, xác nhận cập nhật và báo cáo CSV. RPC nhập chỉ tạo/sửa draft, có receipt chống chạy lặp và rollback từng trường khi lỗi.
- WIKI-004 có upload ảnh logo/cover/gallery qua bucket riêng tư, xác minh binary, giới hạn kích thước/pixel, tối ưu WebP, nguồn/ghi công/quyền sử dụng, thay/xóa/sắp thứ tự trong draft. Giữ object có tham chiếu từ phiên bản đã xuất bản. Storage và migration mới đang chờ triển khai.
- WIKI-005–006 tiếp tục các chức năng public đã có, thêm hiển thị xếp hạng/logo/ghi công, metadata locale và danh sách lưu/lịch sử nghiên cứu theo tài khoản trong Portal. Khách giữ danh sách local, tài khoản đăng nhập dùng RLS/RPC riêng và danh sách so sánh local tách theo tài khoản.
- PASS hồi quy database cô lập Development/Production cho ranking, metadata/cache/rate-limit, import idempotency/rollback, Storage policy kể cả khi có policy rộng, bảo toàn ảnh published và cách ly tài khoản. PASS kiểm thử mô hình cho JSON dịch, bảo toàn số/URL, nguồn đổi, Excel/CSV/formula/duplicate, và kiểm tra nội dung ảnh. npm audit sau các bản vá dependency báo 0 advisory. Build và browser V1 đang tiếp tục, chưa ghi PASS.

## Cập nhật tiến độ · 12/12/2026

- Đối chiếu REST công khai Development xác nhận một trường thật đã xuất bản: `beijing-language-and-culture-university`, revision `50982645-e2d2-4daa-a1ef-778b35935fb6`, `development_sample=false`. Người dùng đã thực hiện nhập và gửi duyệt trong Admin Center, dữ liệu đã đọc được công khai sau xuất bản. Còn đối chiếu đầy đủ checklist nghiệm thu các nhóm nội dung, locale và lịch sử với tài khoản thật trước khi đóng toàn bộ WIKI-001.
- Bản đã xuất bản hiện có `featured_rank=null` và chưa có ảnh. Trường có trong Wiki công khai, còn mục trường nổi bật trên trang chủ yêu cầu thứ hạng nổi bật trong bản được duyệt/xuất bản. Khi thiếu ảnh, giao diện dùng ảnh dự phòng.
- Git vẫn ở `feature/university-wiki`. Các thay đổi WIKI-001 chưa commit/push. Triển khai database Development đã hoàn tất ngày 10/12, phát hành Production còn là mốc riêng. Chưa có cập nhật được xác minh cho nhánh Learning trong lần kiểm tra này.

## WIKI-001 — Đã triển khai Development · 10/12/2026

- Quy trình đã duyệt hoàn tất lúc 10:29:39 giờ Việt Nam. Kết quả `.qa/wiki001-rollout-result.json` có exit code 0, `backupPassed`, `migrationCommitted` và `postflightPassed` đều true. Các ghi chú chờ triển khai bên dưới ghi lại trạng thái của những lần chạy trước.
- Recovery point mới `E:\CEP-BACKUPS\2026-12-10_PRE_WIKI001_d705fc4701c0\PRE-WIKI001.7z` đạt các kiểm tra mã hóa/archive, restore PostgreSQL cô lập và đối chiếu nguồn của runner. Đối chiếu SHA-256 độc lập sau triển khai khớp cả sidecar và kết quả runner, giá trị `01C1EE72798AA59BFE690551F55DBA1E2A18C5BC52253DA8D2951D80C0EE2997`.
- Migration nguyên tử `20261207100000 / wiki_cms / 18 statements` đã được ghi vào ledger Development, tổng cộng bảy mục. Gói SQL triển khai giữ checksum đã duyệt `45eae07da9ad63ce67c1fb47dc980a0ab2820888f8bfeb44b250b10b6f7eba0e`.
- Postflight database PASS bảy RPC CMS với grant/settings đúng, legacy transition riêng tư, RLS bật trên 16 bảng Wiki được kiểm tra, Preview tách khỏi RBAC và các RPC quản trị tài khoản/phân quyền nền còn tồn tại. Còn 14 trường, 14 demo revision, 0 demo xuất bản. Log tại `.qa/wiki001-remote-postflight.log`.
- Hậu kiểm REST độc lập PASS cả bảy RPC từ chối Guest bằng HTTP 401 / SQLSTATE 42501, public universities đọc HTTP 200 và trả 0 trường. Điều này xác nhận RPC đã được PostgREST nhận diện và draft tiếp tục được bảo vệ.
- Còn nghiệm thu nhập/lưu/gửi duyệt bằng Wiki Editor thật, duyệt/xuất bản bằng Wiki Publisher độc lập và đối chiếu trường thật trên trang công khai theo checklist bên dưới. Chưa đánh dấu phần nghiệm thu nội dung thật hoàn tất. Thay đổi mã vẫn chưa commit/push.

## WIKI-001 — University CMS · 07/12/2026

- Admin Center → University Wiki có số liệu, danh sách phân trang, tìm theo tên VI/EN/ZH-CN hoặc slug, lọc theo thành phố và trạng thái. Wiki Editor có thể tạo trường thật, lưu bản nháp và nhập tổng quan, chương trình, kỳ/yêu cầu tuyển sinh, học bổng, chi phí, chỗ ở, hồ sơ, ảnh qua URL và nguồn xác minh. Có thể bổ sung tỉnh, thành phố và ngành còn thiếu trong biểu mẫu.
- Luồng biên tập gồm lưu nháp, gửi duyệt, duyệt, xuất bản và yêu cầu chỉnh sửa. Người đã tham gia bản sửa không thể duyệt hay xuất bản bản đó, kể cả khi có cả hai quyền. Cần tên tiếng Việt và ít nhất một nguồn có ngày xác minh. Bản công khai cũ giữ nguyên khi bản mới đang soạn hoặc duyệt, và được lưu trữ khi bản mới xuất bản. Bản demo bị loại khỏi CMS và không thể xuất bản qua luồng này.
- Migration `supabase/migrations/20261207100000_wiki_cms.sql` tái sử dụng bảng, RBAC/RLS và audit hiện có. Lưu trong một giao dịch, kiểm tra phiên bản khi ghi, giữ lịch sử và liên kết khi sao chép. Đã kiểm thử trên PostgreSQL cô lập (PGlite) cho cả baseline Development và Production. Migration chưa áp dụng từ xa. Cần Lead phê duyệt Development trước khi triển khai và nghiệm thu với tài khoản thật.
- PASS lint, typecheck, production build, 6/6 access contract và hồi quy PostgreSQL. Chrome chạy bản production qua API loopback và database cô lập: PASS chuyển hướng khách, tạo/lưu/chỉnh sửa, tìm/lọc, gửi duyệt, duyệt, chỉ hiển thị sau xuất bản, danh sách/chi tiết công khai, tên dự phòng khi thiếu bản dịch và tạo bản nháp mới ở 320 px. Dữ liệu QA chỉ nằm trong database cô lập.

### Tiếp tục ngày 10/12/2026

- Đã đọc lại mã và Git trên `feature/university-wiki`, tiếp tục các thay đổi WIKI-001 chưa commit. Nhật ký trong CMS bổ sung các lần thêm/sửa/xóa nội dung, nhóm nội dung, người thực hiện và thời điểm. Nút gửi duyệt bị khóa khi yêu cầu lưu đang chạy.
- Gói `scripts/prepare-wiki001-deployment.mjs` khóa checksum migration, yêu cầu đúng sáu migration Development hiện có, ghi ledger cùng giao dịch, kiểm tra quyền endpoint và yêu cầu PostgREST tải lại schema. Database cô lập PASS từ chối baseline sai, triển khai hợp lệ, quyền endpoint và hoàn tác schema nếu ghi ledger lỗi.
- Bộ Chrome được lưu tại `supabase/tests/wiki-cms-browser.mjs`. Chạy `npm run build` rồi `node supabase/tests/wiki-cms-browser.mjs` từ workspace. Runner dùng PostgreSQL tạm trong bộ nhớ, API loopback 46055, app 46054 và chặn truy cập Supabase từ xa. Dùng PGlite tại `.qa/db001/package/dist/index.js`, Playwright tại `.qa/playwright/package/index.mjs` và Chrome cài sẵn. Có thể đặt `CEP_PGLITE_PATH`, `CEP_PLAYWRIGHT_PATH` và `CEP_CHROME_PATH` khi công cụ nằm ở nơi khác.
- Hậu kiểm 10/12 PASS lint, typecheck, build theo cấu hình workspace, 6/6 access contract, hồi quy database Development/Production và Chrome production. Chrome xác nhận cả nhật ký thêm nội dung, tạo/lưu/sửa, tìm/lọc, duyệt/xuất bản, public listing/detail, locale fallback và tạo phiên bản mới ở 320 px. Bộ kiểm tra lần đầu dùng selector quá chặt cho nhãn nhật ký có nội dung lồng bên trong, đã sửa selector và chạy lại đạt. Build và Chrome cần quyền chạy ngoài sandbox do hạn chế ghi thư mục sinh tự động và kết nối loopback.
- WIKI-001 hoàn tất phần cục bộ và gói SQL chờ duyệt. Chưa áp dụng remote, chưa nghiệm thu trên tài khoản/dữ liệu trường thật. Thay đổi mã vẫn chưa commit/push. Demo seed giữ trạng thái chưa xuất bản.

### Gói chờ duyệt triển khai Development

Tạo và kiểm tra SQL bằng PowerShell tại `E:\CEP-PLATFORM`.

```powershell
node scripts/prepare-wiki001-deployment.mjs --output .qa/wiki001-deploy.sql
node scripts/prepare-wiki001-deployment.mjs --check .qa/wiki001-deploy.sql
```

SHA-256 của gói SQL đã kiểm tra là `45eae07da9ad63ce67c1fb47dc980a0ab2820888f8bfeb44b250b10b6f7eba0e`. Target là Supabase Development `ljsdatzmtqltlevobzif`. Cần phê duyệt trước khi thực thi từ xa theo yêu cầu của Lead trong brief WIKI-001. Migration thay đổi quyền và hàm chuyển trạng thái, nên áp dụng quy trình recovery point đã xác minh của dự án.

Sau khi được duyệt, dùng kết nối Development đã xác minh và chạy `psql -X -W -v ON_ERROR_STOP=1 -d "$env:CEP_WIKI001_DB" -f .qa/wiki001-deploy.sql`. Gói yêu cầu database/user `postgres`, bảng Preview và đúng baseline, nhưng người triển khai vẫn cần đối chiếu project ID trong cấu hình kết nối. Hậu kiểm ledger phải có bảy mục, mục cuối là `20261207100000 / wiki_cms`. Nếu mất kết nối lúc commit, đối chiếu ledger trước khi thử lại. Sau đó chạy checklist bên dưới với dữ liệu trường thật và hai tài khoản biên tập đã xác minh.

### Phê duyệt triển khai Development và chờ nhập thông tin xác thực

- Lead đã duyệt triển khai WIKI-001 trong chat, gồm kiểm tra remote, backup mới mã hóa và restore xác minh, triển khai nguyên tử và hậu kiểm. Phạm vi này đã được phép tiếp tục, không cần xin duyệt lại.
- Kết nối chỉ đọc bằng `psql -X -w` tới Development bị chặn tại xác thực với `fe_sendauth: no password supplied`. Không có pgpass hay biến môi trường PostgreSQL và `.env.local` không chứa mật khẩu database. Secret API của Admin Center không thay thế mật khẩu PostgreSQL cho quy trình backup.
- Đã chuẩn bị `supabase/deployment/wiki001-baseline.sql` để runner hiện có nhận `-BeforeMigration wiki001`, cùng `wiki001-postflight.sql`. Baseline dùng đúng kiểm tra từ gói đã duyệt. PASS hồi quy cô lập cho cả hai cấu hình, gồm baseline/postflight, quyền và hoàn tác nếu ledger lỗi. Checksum gói triển khai giữ nguyên.
- Đang chờ nhập mật khẩu PostgreSQL Development và passphrase archive trực tiếp vào cửa sổ backup tương tác. Chưa xác minh được lịch sử remote hiện tại, chưa có recovery point WIKI-001 mới đạt kiểm tra và chưa thực thi migration. Sau khi backup runner đạt exit code 0, đối chiếu archive/SHA-256 và kết quả restore, rồi tiếp tục triển khai và hậu kiểm theo phạm vi đã duyệt.

### Sửa lỗi SHA-256 của backup WIKI-001 · 10/12/2026

- Backup tương tác trước đó kết thúc exit code 1. Thư mục `E:\CEP-BACKUPS\2026-12-10_PRE_WIKI001_f0c518015a6d` hiện trống. Runner cũ xóa `.work-*` khi thất bại trước bước công bố archive, nên lần này không có ciphertext còn lại để khôi phục.
- Đã sửa `E:\CEP-BACKUPS\CORE002C1-tools\Run-Core002C1.ps1` để dùng SHA256 .NET với stream được đóng đúng cách cho archive, payload và fingerprint nguồn/restore. Bỏ phụ thuộc `Get-FileHash`. Nếu lỗi sau khi tạo archive, giữ ciphertext và SHA-256 với tên `UNVERIFIED-PRE-*.7z`, tiếp tục trả exit code 1 và chỉ công bố recovery point khi toàn bộ kiểm tra đạt.
- PASS trên Windows PowerShell 5.1: vector SHA-256 chuẩn, đường dẫn tương đối và cmdlet hash cố ý vô hiệu hóa. Fixture PostgreSQL 17 loopback PASS capture nhất quán, mã hóa, từ chối mật khẩu sai, giải mã và so sánh payload, restore cô lập, đối chiếu nguồn và công bố checksum. Kiểm thử lỗi sau archive integrity PASS giữ ciphertext/checksum nguyên vẹn và chặn công bố recovery point.
- Quy trình tiếp tục tại `.qa/wiki001-approved-rollout.ps1` thực hiện baseline remote chỉ đọc, backup mới bằng runner đã sửa, đối chiếu SHA-256 của recovery point, kiểm tra lại gói SQL đã duyệt, triển khai nguyên tử và hậu kiểm chỉ đọc. Dừng ngay nếu có bước lỗi. Kết quả không chứa credentials ghi tại `.qa/wiki001-rollout-result.json` và `.qa/wiki001-remote-postflight.log`.
- Đang chờ nhập lại mật khẩu PostgreSQL Development và passphrase archive trong cửa sổ tương tác. Các bước kiểm thử nêu trên dùng fixture cục bộ. Backup thật mới, triển khai remote và hậu kiểm live vẫn chờ chạy qua các cổng xác minh. Phê duyệt triển khai trước đó vẫn có hiệu lực.

### Nghiệm thu thủ công trên Development

1. Sau khi migration và mã được triển khai theo phê duyệt, dùng hai tài khoản Development đã xác minh, một có Wiki Editor, một có Wiki Publisher. Khi chạy app cục bộ với Development, đặt `CEP_WIKI_DEV_PREVIEW=0`, `CEP_AUTH_SITE_URL=http://127.0.0.1:3000` và chạy `npm run dev`.
2. Đăng nhập Editor, mở `/vi/admin/wiki/` → **Thêm trường**. Nhập một trường thật với slug mới, thành phố, loại trường và tên tiếng Việt. Thêm tên/mô tả theo các locale có nguồn, ít nhất một URL nguồn chính thức và ngày xác minh. Nhập nội dung đã xác minh vào các mục liên quan, gắn nguồn, và bấm **Lưu bản nháp**. Mở lại từ danh sách, tìm bằng tên hoặc slug và lọc **Bản nháp**. Kiểm tra trường chưa nằm trong `/vi/schools/` và chi tiết trả 404 trong cửa sổ ẩn danh.
3. Editor bấm **Gửi duyệt**. Dùng phiên Publisher riêng để lọc **Chờ duyệt**, mở đúng bản sửa và kiểm tra dữ liệu cùng nguồn. Bấm **Duyệt phiên bản** và xác nhận trạng thái **Đã duyệt**, trang công khai vẫn chưa hiển thị. Bấm **Xuất bản phiên bản**.
4. Trong cửa sổ ẩn danh, tìm trường tại `/vi/schools/`, mở `/vi/schools/<slug>/` và kiểm tra nội dung, ảnh, nguồn trên các tab tương ứng. Lặp lại tại `/en/schools/<slug>/` và `/zh-cn/schools/<slug>/`. Tạo bản nháp mới từ bản đã xuất bản, lưu một thay đổi và kiểm tra bản đang công khai vẫn giữ nội dung cũ. Kiểm tra nhật ký có người thực hiện, thời điểm và các mốc duyệt/xuất bản.
5. Mở cùng bản nháp ở hai tab Editor, lưu thay đổi ở tab thứ nhất rồi thử lưu tab thứ hai. Xác nhận báo xung đột và dữ liệu tab thứ nhất được giữ. Sau khi gửi duyệt, tài khoản từng tham gia sửa bản đó phải bị chặn tự duyệt/xuất bản. Publisher có thể yêu cầu chỉnh sửa kèm ghi chú, Editor tạo bản nháp mới từ bản bị trả lại, sửa và gửi duyệt lại.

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
