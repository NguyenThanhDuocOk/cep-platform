# University Wiki V1 — bàn giao

> Chính sách mới nhất 15/12/2026 theo Lead: Wiki Editor bấm **Xuất bản ngay** để lưu và hiển thị công khai, không cần duyệt/Publisher. Hai migration `20261215100000` và `20261215110000` đã triển khai Development lúc 15:01 giờ Việt Nam, backup/restore/compare và postflight PASS. Checklist tách người duyệt cũ bên dưới đã được thay thế; xem mục mới nhất trong PROGRESS.md.

Cập nhật 14/12/2026 · `feature/university-wiki`. Code và local QA đã hoàn thiện; V1 đã triển khai Development ngày 12/12 lúc 16:12 giờ Việt Nam. **Chưa CLOSED** vì còn nghiệm thu nghiệp vụ live. Các ghi chú chờ credentials/migration trong lịch sử PROGRESS là trạng thái trước khi runner hoàn tất.

Checkpoint code: `ec26e09` (database/deployment) và `7c87211` (ứng dụng/QA). Không merge main.

## Phạm vi đã thực hiện

| Hạng mục | Kết quả |
| --- | --- |
| WIKI-001 | Admin Center có danh sách/tìm/lọc/phân trang, tạo/sửa, nội dung VI/EN/ZH-CN, các nhóm tuyển sinh/học phí/học bổng/hồ sơ/chỗ ở/nguồn, xếp hạng có nguồn và ngày xác minh. Gợi ý slug, điều hướng mục, báo thiếu dữ liệu, bảo vệ thay đổi chưa lưu khi tải lại/rời bằng liên kết. |
| WIKI-002 | LibreTranslate phía server, batching/cache/rate limit; xuất/nhập JSON, xem trước/chỉnh sửa/xác nhận ghi đè, dấu kiểm duyệt và phát hiện nguồn/bản dịch thay đổi. Giữ tên chính thức, số, mã kỳ thi, tiền tệ, URL. **Chưa có provider cấu hình**, hiện dùng JSON fallback. |
| WIKI-003 | Template XLSX nhiều sheet và CSV theo schema, ánh xạ cột, kiểm tra/xem trước, create/update/skip/error, báo cáo CSV. Tối đa 200 trường/4.000 dòng, file 5 MB; kiểm tra ZIP theo số byte giải nén thực, từ chối formula/macro/external links. Chỉ nhập draft; cập nhật thay toàn bộ nội dung phải được xác nhận, kiểm tra phiên bản và có receipt chống lặp. |
| WIKI-004 | Logo/cover/gallery, preview/thay/gỡ/sắp thứ tự, alt/nguồn/ghi công/quyền dùng. Kiểm tra binary/kích thước/pixel, tối ưu WebP ≤1920 px. Bucket riêng tư; ảnh draft chỉ staff đọc, ảnh được tham chiếu bởi bản published mới công khai. Giữ asset của bản đã xuất bản. |
| WIKI-005 | Public listing/search/filter/sort/page, detail đủ các tab, locale fallback, SEO locale, nổi bật trang chủ, lưu và so sánh tối đa ba trường. Nổi bật dùng `featured_rank`, độc lập với xếp hạng học thuật. |
| WIKI-006 | Saved/recent research trong Portal hiện có. RPC/RLS theo user; so sánh local tách tài khoản. Guest tiếp tục lưu local. |
| WIKI-007–008 | Giữ Crimson Editorial; kiểm tra Chrome production, ba ngôn ngữ/320–768–1280 px, scheme sáng/tối và đo navigation. Kiểm thử workflow, quyền, dữ liệu, import, Storage, lịch sử và cách ly tài khoản. |

Người tham gia chỉnh sửa không được tự duyệt/xuất bản revision đó, kể cả khi có hai vai trò Wiki. Super Admin không tự có quyền Wiki. Bản published cũ được giữ đến khi bản mới xuất bản nguyên tử. Không sửa Learning, không nhập trường giả vào remote, không xuất bản demo seed.

## Kiểm thử

Các kết quả dưới đây dùng database PostgreSQL cô lập và Supabase/Auth/Storage loopback. Không thay thế nghiệm thu Supabase thật.

- Chrome PASS tạo/lưu/mở lại, JSON dịch, ảnh private/public, gửi duyệt/trả sửa/tạo revision/gửi lại/duyệt/xuất bản, homepage/list/detail, search/filter, import/duplicate, saved/Portal/cách ly và compare. Guest, Student, Editor, Publisher, Super Admin được kiểm tra.
- Matrix Light/Dark/System xác minh `data-theme` thực tế, ba locale và 320/768/1280 px trên homepage/list/detail/CMS/import/media/Portal PASS không tràn ngang ở document; mở các mục editor khi kiểm tra form.
- Hồi quy Development/Production PASS RBAC/RLS, sự tách biệt editor/publisher, ranking, provenance dịch/cache/rate limit, import rollback/idempotency, Storage kể cả policy rộng, bảo toàn ảnh published và dữ liệu theo tài khoản.
- Gói deployment PASS sai baseline/chạy lại bị chặn, rollback toàn bộ khi ledger lỗi, 11 mục ledger sau triển khai, RPC/RLS/postflight và feature disable giữ dữ liệu.
- Kiểm thử mô hình PASS bảo toàn tên/số/URL, nguồn đổi/xóa, Excel/CSV/duplicate/formula/ZIP và ảnh giả/SVG/kích thước.
- Lint, typecheck và production build PASS; 9/9 access/model tests PASS. Kiểm tra mọi tệp pending và browser assets không có credentials riêng tư PASS. `npm audit` ghi nhận 0 advisory sau cập nhật dependency tương thích.

Chrome warm navigation median ba lượt, TTFB/document load (ms): homepage 153/286, listing 112/295, detail 289/407, Portal 110/256, CMS detail 69/178. Đã sửa race nút compare trước khi trạng thái tài khoản tải xong. Các số đo dùng fixture nhỏ/loopback, không suy rộng thành SLA.

Lệnh tại workspace:

```powershell
npm run lint
npm run typecheck
npm run build
node --test supabase/tests/core002-access.test.mjs supabase/tests/wiki-v1.test.mjs
node supabase/tests/core002-regression.mjs
node supabase/tests/wiki-v1-deployment.mjs
node supabase/tests/wiki-cms-browser.mjs
```

Regression cần PGlite ở `.qa/db001/package/dist/index.js`; Chrome cần Playwright ở `.qa/playwright/package/index.mjs` và Chrome cài sẵn. Có thể đặt `CEP_PGLITE_PATH`, `CEP_PLAYWRIGHT_PATH`, `CEP_CHROME_PATH`. Đây là công cụ QA cục bộ, không phải dependency production. Server loopback dùng port 46054/46055, chặn truy cập Supabase remote. Fixture trường/ảnh chỉ dùng trong database tạm.

## Triển khai Development — hoàn tất

Lead đã duyệt rõ bốn migration V1 trong chat ngày 12/12/2026. Runner `scripts/Deploy-WikiV1.ps1 -ApprovedDevelopment` đã hoàn tất với exit code 0; backup, migration và postflight đều PASS. Kết quả tại `.qa/wiki-v1-rollout-result.json`, postflight tại `.qa/wiki-v1-remote-postflight.log`. Không chạy lại gói đã áp dụng.

Recovery point: `E:\CEP-BACKUPS\2026-12-12_PRE_WIKIV1_6fc68cb53272\PRE-WIKIV1.7z`. SHA-256 độc lập ngày 14/12 khớp sidecar và runner: `459E2D288D6B73DE10370370CE167ECF0B36E548A7582D8214C554F664784200`. Quy trình dưới đây lưu lại cách triển khai đã dùng.

Bốn migration phải chạy theo thứ tự, sau baseline bảy migration kết thúc `20261207100000_wiki_cms`:

1. `20261212100000_wiki_v1_editor`: ranking, metadata dịch, wrapper save tương thích client cũ, copy remap, cache dịch.
2. `20261212110000_wiki_bulk_import`: receipt và RPC import draft.
3. `20261212120000_wiki_media`: asset metadata, bucket, Storage policies, RPC.
4. `20261212130000_wiki_member_research`: saved/recent và RPC/RLS.

Gói chỉ dành Development `ljsdatzmtqltlevobzif`, yêu cầu preview schema và đúng ledger; không dùng trực tiếp cho Production. Không sửa UUID Auth/RBAC hay schema Learning. Migration giữ nguyên con trỏ published, trạng thái và thời gian revision đã xuất bản; postflight trong giao dịch kiểm tra lại.

```powershell
node scripts/prepare-wiki-v1-deployment.mjs --output .qa/wiki-v1-deploy.sql
node scripts/prepare-wiki-v1-deployment.mjs --check .qa/wiki-v1-deploy.sql
```

SHA-256 gói: `1f24b48f50f771dd9d4558e9f796c94cb89acf2005933118572a1cbd6f8e8957`.

Sau khi Lead duyệt riêng V1:

1. Đối chiếu project ID/kết nối Development và chạy `supabase/deployment/wikiv1-baseline.sql` chỉ đọc.
2. Dùng runner backup hiện có `E:\CEP-BACKUPS\CORE002C1-tools\Run-Core002C1.ps1`, chế độ `-BeforeMigration wikiv1`. Đã bổ sung riêng chế độ này để capture Storage cùng snapshot và so sánh catalog/policy/dữ liệu khi restore; các chế độ cũ giữ nguyên. `supabase/tests/wiki-v1-backup.ps1` PASS PostgreSQL 17 thật. Rollout kiểm checksum ba tệp runner/capture/compare để chặn workflow cũ thiếu Storage. Phải có recovery point mới đạt mã hóa, SHA-256, giải nén, restore PostgreSQL cô lập và so sánh nguồn. Nhập mật khẩu PostgreSQL/passphrase qua luồng tương tác, không ghi chat/log/env. Backup cũ WIKI-001 không thay recovery point mới. Đây là logical backup metadata Storage; object bytes hiện hữu không nằm trong archive, migration không sửa/xóa object bytes.
3. Chạy gói đã kiểm checksum bằng `psql -X -W -v ON_ERROR_STOP=1` trên kết nối đã xác minh. Gói có một transaction ngoài, lock timeout, ledger cùng transaction và schema reload. Dừng nếu gate nào FAIL.
4. Chạy `supabase/deployment/wikiv1-postflight.sql` trong transaction read-only. Ledger phải có 11 mục. Kiểm thử RPC từ chối Guest, RLS, Storage thật, Auth/RBAC hiện có và trường BLCU cũ.
5. Nếu mất kết nối lúc commit: kiểm ledger trước khi thử lại. Không reset database.

Rollback trước commit là rollback transaction. Sau commit ưu tiên forward fix. `supabase/rollback/wiki-v1.sql` vô hiệu hóa write/cache/import/upload/save mới nhưng giữ schema/dữ liệu/history, quyền đọc ảnh đã published và metadata tương thích CMS. Không xóa bảng, object hay ledger. Re-enable cần migration grant đã review; nếu cần phục hồi toàn database phải có kế hoạch downtime và đánh giá dữ liệu mới. Không downgrade qua bản CMS cũ trước khi đánh giá field mới.

## Cấu hình và hạn chế còn lại

- Bốn migration V1 đã áp dụng trên Development; postflight SQL PASS ledger/RPC/RLS/Storage policies. Còn nghiệm thu upload/download và nghiệp vụ bằng tài khoản thật, chưa xác nhận Storage end-to-end live.
- REST Development ngày 14/12: public HTTP 200, một trường thật published, BLCU giữ nguyên revision; không đọc được draft/demo. RPC V1 capabilities và saved đã có, từ chối Guest bằng `401/42501`. Code đã push tới feature branch.
- Dịch tự động cần `CEP_WIKI_TRANSLATE_URL` trỏ LibreTranslate HTTPS tin cậy (hoặc loopback), `CEP_WIKI_TRANSLATE_API_KEY` nếu provider yêu cầu. Chỉ lưu server-side. Kiểm tra chi phí/hạn mức và nghiệm thu dịch thật trước khi công bố hoạt động. JSON fallback có sẵn.
- Upload cần `CEP_SUPABASE_ADMIN_SECRET` server-side, bucket migration và Storage thật. File đầu vào PNG/JPEG/WebP ≤8 MiB; server tối ưu, object không ghi đè. Upload chưa được gắn vào revision có thể để lại object không tham chiếu; chưa có job thu gom. Không xóa tự động asset published.
- Import update là thay toàn bộ bộ nội dung được xem trước, không phải merge từng cột. Nên xuất/giữ file nguồn và kiểm tra preview. Slug trường có sẵn giữ ổn định.
- Public listing vẫn đọc tập card rồi lọc/phân trang trong URL ở client; chưa benchmark dataset hàng nghìn trường hoặc tải đồng thời. Portal chỉ đọc card của các slug saved/recent. Số đo loopback là smoke measurement, không phải SLA production.
- Bảo vệ chưa lưu hiện bao phủ reload/đóng trang và liên kết trong editor; cần lưu trước khi dùng history/back hoặc chuyển tài khoản.

## Nghiệm thu live chính xác

1. Sau triển khai V1, chạy `npm run dev`, mở `http://127.0.0.1:3000/vi/login/`. Đặt `CEP_AUTH_SITE_URL=http://127.0.0.1:3000`, `CEP_WIKI_DEV_PREVIEW=0`. Dùng hai tài khoản thật khác nhau: Wiki Editor và Wiki Publisher. Gán quyền trong Admin Center bằng tài khoản có quyền quản lý vai trò; không dùng Preview.
2. Editor mở `/vi/admin/wiki/` → **Thêm trường**. Nhập trường thật, tên VI, thành phố/loại/website, slug được gợi ý. Nhập các nhóm dữ liệu có tài liệu xác minh; thêm URL nguồn chính thức + ngày xác minh. Không điền số liệu chưa kiểm chứng. Lưu và mở lại qua tìm/lọc.
3. Mở **dịch nội dung**, xuất JSON, bổ sung bản dịch EN/ZH-CN, nhập lại/xem trước/kiểm tra/xác nhận và lưu. Hoặc dùng provider sau khi đã cấu hình. Sửa/xóa nguồn để xác nhận cảnh báo bản dịch cũ; cập nhật và review trước khi gửi.
4. Thêm logo/cover/gallery đã có quyền dùng, nguồn/ghi công/alt. Upload/lưu, sắp lại/thay/gỡ và mở lại. Guest không đọc được ảnh draft. Thêm xếp hạng có tổ chức/năm/phạm vi/nguồn/ngày xác minh nếu có; muốn lên homepage thì đặt **thứ hạng nổi bật** riêng.
5. Editor gửi duyệt. Publisher mở cùng danh sách, lọc **Chờ duyệt**, vào tên trường, **Yêu cầu chỉnh sửa** kèm ghi chú. Editor tạo draft từ revision bị trả, sửa/lưu/gửi lại. Publisher độc lập **Duyệt phiên bản** rồi **Xuất bản phiên bản**. Editor từng tham gia không được tự duyệt dù có hai vai trò.
6. Guest mở `/vi/schools/<slug>/`, `/en/schools/<slug>/`, `/zh-cn/schools/<slug>/`; kiểm tất cả tab, nguồn, ảnh, ranking và fallback. Search/filter/sort/pagination, homepage featured khi đã đặt `featured_rank`. Draft/pending/demo không được công khai.
7. Student lưu trường, vào `/vi/account/`, tải lại xác nhận còn; xem nghiên cứu gần đây, bỏ lưu, chọn 2–3 trường để so sánh. Đăng nhập tài khoản khác không thấy dữ liệu cũ. Guest dùng local. Kiểm tra Student/Super Admin không có quyền Wiki bị chặn CMS.
8. Editor tạo revision mới từ published, sửa và lưu; Guest vẫn thấy bản cũ. Mở hai tab sửa cùng draft để xác nhận xung đột. Kiểm audit actor/time/source và published cũ sau khi bản mới xuất bản.
9. Tải template Excel/CSV, dùng dữ liệu trường thật đã xác minh. Preview file đúng/sai/thiếu/trùng; import draft; thử lại không tạo trùng; chỉ update khi chọn rõ và xác nhận. Guest/Publisher không có quyền edit bị từ chối import/upload.
10. Thử VI/EN/ZH-CN, Light/Dark/System, bàn phím và 320/768/1280 px trên public/CMS/import/media/Portal. Kiểm session/đăng nhập/roles hiện hữu và smoke Learning bằng owner, không thay mã Learning.

## Cổng Production

Cần Lead nghiệm thu live đầy đủ, duyệt provider/Storage/billing, recovery point và gói baseline Production riêng, cấu hình domain/Auth/redirect/server secrets, đo dữ liệu/tải đại diện, rà soát quyền và integration review trước merge main. Chưa đóng V1 hoặc triển khai Production trong phạm vi này.
