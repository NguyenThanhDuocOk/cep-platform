# WIKI-UX-001 — Product Experience Refinement

> Chính sách mới nhất 15/12/2026 theo Lead: Wiki Editor bấm **Xuất bản ngay** để lưu và hiển thị công khai, không cần duyệt/Publisher. Hai migration `20261215100000` và `20261215110000` đã triển khai Development lúc 15:01 giờ Việt Nam, backup/restore/compare và postflight PASS. Các kiểm tra tách người duyệt bên dưới là lịch sử QA trước thay đổi; xem mục mới nhất trong PROGRESS.md.

15/12/2026 · `feature/university-wiki` · Hoàn tất triển khai và QA cục bộ.

## Audit bằng trình duyệt

Chrome chạy website thật với Auth/RPC/RLS/PostgreSQL fixture cô lập, 18 trường gắn nhãn QA. Đã đi qua tìm kiếm/mở trường, đăng nhập Student/lưu/so sánh/Portal, danh sách và biểu mẫu Editor, hàng đợi và phiên bản Publisher. Ảnh là screenshot trình duyệt, không phải mockup AI. Không thao tác ghi vào Supabase Development hoặc dữ liệu published thật.

| Mức ưu tiên | Vướng mắc đã quan sát | Thay đổi |
| --- | --- | --- |
| Cao | Mobile chưa thấy trường trong màn hình đầu vì hero/bộ lọc chiếm chỗ | Search luôn hiện, filter thu gọn, hero ngắn, kết quả lên sớm |
| Cao | Editor có ba form ngôn ngữ cạnh nhau, nhiều cuộn | Một ngôn ngữ đang nhập, điều hướng từng mục và dữ liệu giữ khi chuyển |
| Cao | Lưu/gửi duyệt xa nội dung; rủi ro nhiều tab | Toolbar sticky, autosave opt-in cho draft hợp lệ, giữ expected timestamp và dừng khi conflict |
| Cao | Publisher phải tự đối chiếu các phiên bản | So sánh nhóm nội dung với published, resolve quan hệ và bỏ UUID remap để tránh thay đổi giả |
| Trung bình | Ảnh lớn, học phí/tuyển sinh nằm trong tab | Summary có học phí, học bổng, tuyển sinh, chương trình; liên kết mở đúng tab |
| Trung bình | Portal lặp card/ảnh và phần tra cứu nằm sau hồ sơ | Saved dạng hàng ngắn, resume và recent ở đầu dashboard, compare dùng cơ chế chung |
| Trung bình | Preview import là JSON kỹ thuật, mapping quá dài | Preview nội dung đọc được; mapping cơ bản trước, cột khác mở thêm |

## Ảnh trước/sau

Baseline từ Git `6cb21c3`; trước/sau dùng cùng fixture và production build. [Gallery chín cặp ảnh](docs/wiki-ux/index.html) · [Bảng mobile](docs/wiki-ux/comparison-mobile.png) · [Bảng Editor](docs/wiki-ux/comparison-editor.png).

| Màn hình | Trước | Sau |
| --- | --- | --- |
| Danh sách desktop | [Ảnh](docs/wiki-ux/before-listing.png) | [Ảnh](docs/wiki-ux/after-listing.png) |
| Danh sách mobile | [Ảnh](docs/wiki-ux/before-mobile.png) | [Ảnh](docs/wiki-ux/after-mobile.png) |
| Chi tiết trường | [Ảnh](docs/wiki-ux/before-detail.png) | [Ảnh](docs/wiki-ux/after-detail.png) |
| Workspace Editor | [Ảnh](docs/wiki-ux/before-editor-form.png) | [Ảnh](docs/wiki-ux/after-editor-form.png) |
| Publisher | [Ảnh](docs/wiki-ux/before-review.png) | [Ảnh](docs/wiki-ux/after-review.png) |
| Saved/Portal | [Ảnh](docs/wiki-ux/before-saved.png) | [Ảnh](docs/wiki-ux/after-saved.png) |
| Import preview | [Ảnh](docs/wiki-ux/before-import.png) | [Ảnh](docs/wiki-ux/after-import.png) |
| Media | [Ảnh](docs/wiki-ux/before-media.png) | [Ảnh](docs/wiki-ux/after-media.png) |

## Phạm vi giữ nguyên

Database/migrations/data, RLS/RBAC, source verification, optimistic conflict checks, independent approval/publication và quyền truy cập vẫn dùng hạ tầng hiện có. Bản published cũ giữ nguyên khi sửa draft. Không merge main, không chạm Learning hoặc `E:\CEP-PHUONG`. Provider dịch chưa cấu hình được ghi rõ; JSON fallback vẫn dùng được.

## QA và đo lường

- PASS lint, TypeScript strict, production build và 12/12 kiểm thử access/model/UX: UUID copy, trường thay đổi, tên dòng trùng, học phí khác tiền tệ/kỳ tính và số 0.
- PASS hồi quy PostgreSQL cô lập Development/Production: Core/Admin/Wiki, RLS/RBAC, revision history, independent approval, import rollback/idempotency, Storage và cách ly saved.
- PASS Chrome toàn luồng tạo/sửa, JSON dịch, ảnh private/public, gửi duyệt, trả sửa, sửa/gửi lại, duyệt/xuất bản bằng hai người, public/home/search/filter, import/duplicate, saved/Portal/compare và các quyền.
- PASS bốn hành trình UX và autosave: gõ khi request lưu đang chạy vẫn giữ dữ liệu; tab cũ gặp conflict dừng autosave và giữ nội dung; published cũ không đổi.
- PASS matrix 189 route checks: VI/EN/ZH-CN × Light/Dark/System × 320/768/1440 px × bảy trang. Kiểm tra Sources/Programs/Media, không tràn ngang, bàn phím, preview/Escape và áp dụng tìm kiếm + học bổng bằng nút cuối bộ lọc mobile. Test đợi React hydrate/cập nhật trạng thái và chỉ chọn DOM đang hiển thị, tránh bản ẩn trong streaming. [Ảnh kết quả filter](docs/wiki-ux/after-mobile-filter-applied.png).
- PASS kiểm tra credential patterns/giá trị local trong toàn bộ tệp pending và browser assets; locale keys đồng bộ và liên kết gallery offline đầy đủ.
- PASS screenshot import/media, số thao tác Publisher và render gallery offline. Browser connector không khởi tạo được nên dùng Chrome qua Playwright CLI.

## Mức độ thuận tiện trước/sau

| Chỉ số với cùng fixture | Trước | Sau |
| --- | ---: | ---: |
| Vị trí đầu thẻ trường mobile 390×844, px | 1.020 | 512 |
| Vị trí đầu thẻ trường desktop, px | 777 | 571 |
| Chiều cao trang Editor, px | 5.556 | 1.439 |
| Vị trí nút lưu Editor trong trang, px | 2.479 | 329, sticky |
| Form ngôn ngữ tổng quan hiện cùng lúc | 3 | 1 |
| Chiều cao trang duyệt, px | 5.445 | 1.196 |
| Publisher mở bài chờ duyệt từ danh sách, thao tác | 3 | 1 |
| Điều hướng thêm để xem bản cũ rồi quay lại | 2 | 0 |
| Chiều cao Portal Student có saved, px | 2.031 | 1.731 |

Chuyển ngôn ngữ nay cần một lần bấm, đổi lại chỉ có một form đang nhập. Đây là task/layout smoke, chưa phải nghiên cứu với người dùng. Portal trống có thêm hướng dẫn nên không khẳng định mọi trạng thái đều ngắn hơn. Số liệu gốc ở `before/after-metrics.json`, `before/after-navigation.json`, `before/after-performance.json` trong thư mục ảnh.

## Hiệu năng cục bộ

Chrome production, median ba lượt warm, cùng fixture. TTFB / load tính bằng ms; JS là tài nguyên JavaScript của lượt đo layout, KiB.

| Trang | Trước, ms | Sau, ms | JS trước → sau |
| --- | ---: | ---: | ---: |
| Home | 472 / 825 | 97 / 187 | 530 → 540 |
| Listing | 356 / 579 | 125 / 208 | 542 → 545 |
| Detail | 623 / 823 | 160 / 209 | 523 → 524 |
| Portal | 73 / 218 | 36 / 91 | 543 → 531 |
| Admin list | 183 / 365 | 76 / 144 | 573 → 575 |
| Editor | 104 / 293 | 45 / 119 | 573 → 575 |

Số đo chịu ảnh hưởng cache/tải máy; không suy ra mức tăng tốc do riêng UX, SLA hoặc khả năng tải hàng trăm trường. Chưa có load test dữ liệu lớn. Lượt đo Portal dùng Editor với saved trống, tách khỏi chiều cao Student có saved ở trên. Danh sách thêm một truy vấn chi phí tối thiểu qua repository/RLS hiện có để hiện học phí; không trộn tiền tệ/kỳ tính hoặc bịa dữ liệu thiếu.

## Tự nghiệm thu

Để xem giao diện với Development, từ `E:\CEP-PLATFORM` chạy `npm run dev`, mở `http://127.0.0.1:3000/vi/` và dùng tài khoản thật đã cấp quyền. Để thử đủ các bước bên dưới mà không sửa nội dung thật, khởi động fixture theo hướng dẫn cuối mục, mở `http://127.0.0.1:46054/vi/` và dùng các tài khoản QA. Các URL tương đối trong checklist thuộc môi trường đang kiểm tra.

1. Guest: mở `/vi/schools/`, tìm tên, chọn thành phố/hệ; ở 320 px mở Bộ lọc → nâng cao → áp dụng. Mở trường, kiểm tra summary và liên kết mở đúng tab; thiếu dữ liệu có hướng dẫn.
2. Student: đăng nhập, lưu hai trường, so sánh rồi mở `/vi/account/`; kiểm tra tiếp tục tra cứu, saved/recent, bỏ lưu và cách ly khi đổi tài khoản.
3. Editor: mở `/vi/admin/wiki/`, tìm/lọc, thêm hoặc mở draft QA. Chuyển mục và VI/EN/ZH-CN; lưu, preview, bật autosave rồi chờ 8 giây. Mở cùng draft ở tab khác để kiểm tra conflict; tab cũ phải giữ nội dung và báo lỗi, không ghi đè. Thử JSON dịch và preview CSV/Excel.
4. Publisher độc lập: mở hàng đợi Chờ duyệt, xem so sánh, trả sửa kèm ghi chú. Editor sửa/gửi lại, Publisher duyệt và xuất bản. Người góp nội dung không được tự duyệt/xuất bản. Kiểm tra public và lịch sử; draft không thay bản public cũ.
5. Đổi ba ngôn ngữ và Light/Dark/System; dùng Tab/Arrow/Home/End/Escape, kiểm tra mobile.

Lặp QA cô lập: cần PGlite/Playwright/Chrome theo đường dẫn hoặc `CEP_PGLITE_PATH`, `CEP_PLAYWRIGHT_PATH`, `CEP_CHROME_PATH` trong runner. Chạy production build rồi `node supabase/tests/wiki-cms-browser.mjs` cho nghiệp vụ. Với UX, chạy `node supabase/tests/wiki-cms-browser.mjs --ux-server` ở một terminal; chờ `UX FIXTURE READY`, rồi chạy `node supabase/tests/wiki-ux-browser.mjs --after` và `node supabase/tests/wiki-ux-matrix.mjs`. Dừng sạch bằng `New-Item -ItemType File -Path .qa/wiki-ux-stop -Force`. Tài khoản `editor/publisher/student@example.invalid`, mật khẩu `Local QA password`, chỉ tồn tại trong fixture cục bộ, không đăng nhập Development.

## Giới hạn và triển khai

Autosave opt-in cho draft đã tồn tại, hợp lệ, sau 8 giây yên lặng; dừng khi conflict/quyền/lỗi kết nối. Chưa có offline recovery; cảnh báo link/reload không được coi là bảo vệ mọi tình huống browser history. Preview là nội dung để đọc, không mô phỏng chính xác layout public. Provider dịch chưa cấu hình; JSON fallback hoạt động và UI nói rõ giới hạn.

Gói UX kiểm thử cục bộ trên nhánh feature, chưa khẳng định đã triển khai frontend hosting. Không migration mới hay dữ liệu thật bị sửa, không xuất bản demo. Nghiệm thu nghiệp vụ tài khoản/Storage thật của V1 trên Development là mốc riêng; không dùng fixture PASS để đóng thay.
