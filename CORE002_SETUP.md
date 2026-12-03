# CORE-002 — Shared Profile & RBAC

Baseline `af81813`. CORE-002 CLOSED ngày 01/12/2026. Migration `20261201090000` và Super Admin đã nghiệm thu trên Development `ljsdatzmtqltlevobzif`. Xem [PROGRESS.md](PROGRESS.md) để biết kết quả kiểm thử.

## Contract dùng chung

- `public.profiles.id` là FK tới `auth.users.id`. Trigger tạo profile rỗng và role Student cho account thường, kể cả trước xác nhận email. Backfill idempotent, không ghi đè dữ liệu profile. User chưa xác nhận email hoặc bị ban không có quyền truy cập.
- Profile chỉ cho SELECT của chính mình và UPDATE display_name, avatar_url, locale. Không sao chép email, password, token hoặc user_metadata vào profile; không đọc hồ sơ của người khác. Không render avatar URL bên ngoài cho đến khi có chính sách media phù hợp.
- RBAC dùng `cep_core` riêng, không thêm schema vào Exposed schemas của PostgREST. Student có quyền hồ sơ và các quyền cơ bản dành cho Learning, Mentor, Tracker. Staff nhận role theo module. Module Admin có thể được cấu thành từ các vai trò được duyệt; chưa cấp quyền nghiệp vụ quản trị mở rộng. Super Admin có quyền quản lý role và truy cập Admin Center, các quyền nội dung cần role cụ thể.
- `public.current_permissions()` chỉ trả quyền của người gọi. `cep_core.has_permission(text)` dùng trong RLS; luôn lấy auth.uid() và dữ liệu hiện tại. Kết hợp quyền với ownership/assignment cho dữ liệu Learning, Mentor, Tracker khi triển khai.
- `src/features/auth/access.ts` cung cấp getCurrentProfile, updateCurrentProfile, getCurrentPermissions, hasPermission, requirePermission, setUserRole. Dùng Supabase SSR user client và phiên getUser() của CORE-001; lỗi DB chặn thao tác. Mutation chỉ dùng trong Server Action/Route Handler có Origin đúng, xử lý PermissionDeniedError thành 403 khi phù hợp. Không dùng kết quả client hoặc cache liên request để cấp quyền.
- Quyền Wiki editor/publisher cũ được ánh xạ 1:1; bảng legacy được đóng băng, compatibility helper kiểm tra RBAC mới. Giữ policy, revision locks, trạng thái, nguồn đã xác minh và audit hiện hữu. Người tạo/sửa nội dung hoặc gửi duyệt revision không được publish revision đó dù có role publisher. Người có quyền publish vẫn có thể reject. Mọi thay đổi RBAC thực tế (kể cả cascade) ghi nhật ký; người dùng không được sửa log.
- Preview cũ lấy từ membership Development và được lưu vào excluded_users vĩnh viễn cho vòng đời account. Khi thu hồi membership vẫn không cấp Student/Staff. Preview mới chỉ tạo bằng Auth Admin API với app_metadata `{"cep_account_type":"development_preview"}` ngay khi tạo user, rồi DBA thêm membership ở Development. Không dùng user_metadata. Khi đổi account Preview, Lead vô hiệu hóa hoặc gắn app_metadata marker cho account cũ trước khi đổi biến UUID/email server và kiểm thử cách ly. Với Development mới, áp dụng proposal DB-003 trước CORE-002; nếu tạo bảng Preview sau CORE-002 thì cần cài trigger cep_core_guard_preview trước khi cấp membership.

## Preflight & deployment (Lead)

1. Giữ Preview OFF trong instance Auth; xác nhận project Development đúng trước mọi thao tác.
2. Khi MCP OAuth được sửa, chạy **chỉ đọc** `supabase/tests/core002_preflight.sql` trên project đích. So sánh bảng, policy, grant, trigger, function, role membership và migration history với DB-001 + DB-003 nếu là Development. Kiểm tra UUID Preview khớp cấu hình, không trùng Staff; xác minh từng staff role và danh tính với Lead. Không lưu output UUID, email hoặc credentials vào Git.
3. Nếu có schema drift, role bất thường hoặc thiếu quyền DB owner với auth.users, dừng và đối chiếu. Không chạy db push/repair để vượt migration DB-003 chỉ có trên Development. Sao lưu database (bao gồm Auth và nhật ký) bằng cơ chế backup được Lead duyệt; kiểm chứng khả năng phục hồi. Triển khai trong thời gian không có ghi role/signup.
4. Sau phê duyệt riêng, áp dụng `supabase/migrations/20261201090000_shared_profile_rbac.sql` bằng workflow migration của Supabase có ghi lịch sử. Migration chạy trong một transaction. Không áp dụng lại proposal DB-003 trên Development hiện tại. Chưa deploy app có helper mới trước khi migration và smoke test remote thành công.
5. Kiểm tra số profile/Student khớp account thường, không có overlap excluded_users, mappings legacy khớp, RLS/grants đúng. Chạy nghiệm thu signup mới, hồ sơ cá nhân, quyền nhiều role, revoke, Preview và Wiki publication bằng tài khoản kiểm thử được duyệt. Không publish dữ liệu mẫu.

## Bootstrap Super Admin

Chỉ thực hiện trên Development `ljsdatzmtqltlevobzif`. Lead tạo tài khoản quản trị chuyên dụng bằng luồng signup và xác nhận email thật, đăng nhập thử trên instance Auth với Preview OFF. Dùng mật khẩu riêng mạnh, không dùng chung tài khoản hoặc tài khoản test/Preview. Lấy UUID từ Authentication > Users trong Dashboard đúng project. Không gửi mật khẩu, token, hoặc lưu UUID thật trong repo.

### Kiểm tra chỉ đọc trước khi xác nhận

Trong SQL Editor với quyền DBA, thay placeholder bằng UUID vừa đối chiếu với email của tài khoản chuyên dụng. Chưa gọi bootstrap.

```sql
begin read only;
select u.id, u.email_confirmed_at is not null as email_verified,
       cep_core.is_eligible(u.id) as eligible,
       exists (select 1 from public.profiles p where p.id = u.id) as has_profile,
       exists (select 1 from cep_core.excluded_users e where e.user_id = u.id)
         or exists (select 1 from cep_wiki.preview_users v where v.user_id = u.id)
         or coalesce(u.raw_app_meta_data->>'cep_account_type' = 'development_preview', false) as is_preview,
       array(select r.role_code from cep_core.user_roles r where r.user_id = u.id order by r.role_code) as roles
from auth.users u where u.id = '<VERIFIED_AUTH_USER_UUID>'::uuid;
select count(*) as existing_super_admins from cep_core.user_roles where role_code = 'super_admin';
select permission_code from cep_core.role_permissions where role_code = 'super_admin' order by permission_code;
select current_user as effective_db_role,
       has_function_privilege(current_user, 'cep_core.bootstrap_super_admin(uuid)', 'EXECUTE') as dba_can_bootstrap,
       has_function_privilege('anon', 'cep_core.bootstrap_super_admin(uuid)', 'EXECUTE') as anon_can_bootstrap,
       has_function_privilege('authenticated', 'cep_core.bootstrap_super_admin(uuid)', 'EXECUTE') as authenticated_can_bootstrap,
       has_function_privilege('service_role', 'cep_core.bootstrap_super_admin(uuid)', 'EXECUTE') as service_can_bootstrap;
select tgname, tgenabled, tgfoid::regprocedure as trigger_function
from pg_trigger where tgrelid = 'cep_core.user_roles'::regclass
  and not tgisinternal and tgname in ('audit_rbac', 'guard_membership');
commit;
```

PASS khi có đúng một dòng target, verified/eligible/has_profile đều true, is_preview false, roles chỉ `{student}`, existing_super_admins = 0, mapping đúng `admin.access` và `core.roles.manage`, DBA execute true và ba role ứng dụng execute false. Hai trigger phải hoạt động ở chế độ thường (`O` hoặc `A`) và trỏ đến đúng helper. Lead phải xác nhận đây là tài khoản quản trị chuyên dụng do mình kiểm soát (DB không có marker nhận diện mọi tài khoản test). Dừng nếu bất kỳ điều kiện nào sai. Chờ Lead xác nhận UUID đích trước khi cấp quyền.

### Chỉ chạy sau khi Lead xác nhận đích

Chạy toàn bộ block dưới đây trong một lần ở SQL Editor DBA; thay placeholder bằng UUID đã xác nhận. Kiểm tra lại điều kiện dưới khóa và rollback toàn bộ nếu audit hoặc mapping sai.

```sql
begin;
select pg_advisory_xact_lock(204002, 1);
lock table auth.users, public.profiles, cep_core.excluded_users,
  cep_wiki.preview_users, cep_core.user_roles, cep_core.role_permissions,
  cep_core.rbac_audit_logs in share row exclusive mode;
do $$
declare
  target uuid := '<VERIFIED_AUTH_USER_UUID>'::uuid;
  audit_before bigint;
begin
  if not cep_core.is_eligible(target)
     or not exists (select 1 from public.profiles where id = target)
     or exists (select 1 from cep_wiki.preview_users where user_id = target)
     or (select array_agg(role_code order by role_code) from cep_core.user_roles where user_id = target)
        is distinct from array['student']::text[]
     or (select array_agg(permission_code order by permission_code) from cep_core.role_permissions where role_code = 'super_admin')
        is distinct from array['admin.access','core.roles.manage']::text[]
     or has_function_privilege('anon', 'cep_core.bootstrap_super_admin(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'cep_core.bootstrap_super_admin(uuid)', 'EXECUTE')
     or has_function_privilege('service_role', 'cep_core.bootstrap_super_admin(uuid)', 'EXECUTE') then
    raise exception 'Bootstrap preflight failed';
  end if;
  select coalesce(max(id), 0) into audit_before from cep_core.rbac_audit_logs;
  perform cep_core.bootstrap_super_admin(target);
  if (select count(*) from cep_core.user_roles where role_code = 'super_admin') <> 1
     or not exists (select 1 from cep_core.user_roles where user_id = target and role_code = 'super_admin')
     or (select count(*) from cep_core.rbac_audit_logs where id > audit_before
          and entity = 'user_roles' and action = 'INSERT'
          and new_value = jsonb_build_object('user_id', target, 'role_code', 'super_admin')) <> 1 then
    raise exception 'Bootstrap verification failed';
  end if;
end;
$$;
commit;
```

Sau commit, đăng nhập bằng tài khoản quản trị riêng, xác minh `public.current_permissions()` bằng phiên Auth của chính tài khoản: quyền Student hiện hữu cộng `admin.access` và `core.roles.manage`. Đối chiếu audit INSERT với UUID đích và database_role của DBA; actor_id có thể NULL vì thao tác qua DBA. Kiểm tra lại Preview không có profile/role, tài khoản thường không có quyền quản lý role. Không cấp thêm role nghiệp vụ trong bước này. Chỉ đóng CORE-002C.3 sau nghiệm thu live.

Bootstrap từ chối nếu đã có Super Admin. Sau đó Super Admin dùng RPC set_user_role cho người khác (không tự cấp/thu hồi role; Student là role nền tảng). Grant yêu cầu account đã xác nhận, không ban, không Preview. RPC có audit và khóa transaction cho thao tác role. Chưa có Admin UI. Nếu mất toàn bộ account Super Admin, DBA xác minh danh tính, kiểm tra lại backup/audit rồi dùng bootstrap khi không còn membership Super Admin; nếu vẫn có membership của tài khoản bị ban/mất quyền truy cập, DBA khôi phục account hoặc thực hiện recovery có phê duyệt và audit trước.

## Rollback / recovery

- Trước commit: lỗi migration làm rollback toàn bộ transaction. Xác minh baseline và xử lý nguyên nhân rồi chạy lại có phê duyệt.
- Sau commit: ưu tiên forward fix để giữ profile, audit, quyền đã cấp/thu hồi và các publication đã thực hiện. Tạm dừng ghi, snapshot database và audit, đối chiếu quyền effective và mọi thay đổi từ khi migration chạy. Không tự động dùng bảng legacy làm nguồn quyền vì có thể khôi phục quyền đã thu hồi.
- Nếu buộc quay về CORE-001: phục hồi backup đã kiểm chứng vào môi trường cô lập trước, đối chiếu delta Auth/profile/RBAC/Wiki và phê duyệt kế hoạch chuyển quyền hiện tại về legacy. Giữ quy tắc cấm tự publish đã được Lead duyệt trong mọi bản recovery. Không DROP schema CASCADE, không xóa dữ liệu người dùng hoặc nhật ký. Chỉ cutover sau khi kiểm thử đầy đủ; migration history cần được đối chiếu riêng.

## Kiểm thử cục bộ

```powershell
node supabase/tests/core002-regression.mjs
node --test supabase/tests/core002-access.test.mjs
npm run lint
npm run typecheck
npm run build
```

SQL regression dùng PGlite in-memory với Supabase Auth mô phỏng, mặc định dùng bản có sẵn tại .qa/db001/package/dist/index.js. Developer khác đặt CEP_PGLITE_PATH tới module PGlite cục bộ đã cài. Chạy cả Development (có Preview) và Production (không Preview), không kết nối remote. Kết quả remote cần nghiệm thu riêng.
