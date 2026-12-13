# Blueprint Kiến Trúc: Trung Tâm Quản Lý Tài Khoản & Phân Quyền Chi Tiết

Tài liệu thiết kế chuẩn cho phân hệ **Quản lý Tài khoản (Quản trị viên, Giảng viên & Gia sư, Học sinh, Phụ huynh)**, cơ chế **Cấp & Đặt lại mật khẩu (`scrypt` + bàn giao 1 lần)** và **Ma trận Phân quyền RBAC áp dụng thực tế** cho Giảng viên/Gia sư.

---

## 1. Sơ Đồ Kiến Trúc Tổng Thể

```mermaid
flowchart TD
  AdminUI["Admin UI: /admin/accounts (AccountManagementHub)"]
  Modals["Modals Tạo/Sửa/Reset + Bàn Giao Mật Khẩu"]
  APIUsers["/api/users, /api/users/[id], /api/users/[id]/reset-password"]
  APITutors["/api/tutors, /api/tutors/[id]"]
  APIStudents["/api/students, /api/students/[id]"]
  APIParents["/api/parents, /api/parents/[id]"]
  APIPerms["/api/permissions (Admin + Tutor RBAC)"]

  UsersRepo["UsersRepository (Single Source of Truth)"]
  PermsLogic["src/lib/auth/permissions.ts + rbac.ts"]
  SessionMgr["src/lib/auth/session.ts (revokeUserSessions + cache)"]
  MemStore["MemoryStore + Normalizers (schemaVersion=1)"]
  DriveSync["persistence.ts -> Local Disk + Google Drive"]
  TutorPortal["Tutor Portal & APIs (requireTutorPermission)"]
  ParentPortal["Parent Portal (/parent/* - 1 Phụ huynh ↔ Nhiều Con)"]

  AdminUI --> Modals
  Modals --> APIUsers & APITutors & APIStudents & APIParents & APIPerms
  APIUsers & APITutors & APIStudents & APIParents & APIPerms --> UsersRepo
  UsersRepo --> SessionMgr
  UsersRepo --> PermsLogic
  UsersRepo --> MemStore
  MemStore --> DriveSync
  PermsLogic --> TutorPortal
  UsersRepo --> ParentPortal
```

---

## 2. Luồng Cấp / Đặt Lại Mật Khẩu & Thực Thi Quyền Giảng Viên

```mermaid
sequenceDiagram
  actor Admin as Super Admin / Học Vụ
  participant Hub as AccountManagementHub
  participant API as Reset / Create Account API
  participant Repo as UsersRepository + scrypt
  participant Sess as Session Manager
  actor User as Giảng viên / Học sinh / Phụ huynh

  Admin->>Hub: Tạo tài khoản hoặc bấm Đặt lại mật khẩu
  Hub->>API: POST /api/tutors (hoặc /students, /parents, /users/[id]/reset-password)
  API->>Repo: resolveInitialPassword() -> sinh mật khẩu mạnh hoặc kiểm tra >= 6 ký tự
  Repo->>Repo: Lưu scrypt hash vào users & đánh dấu markMemoryStoreDirty
  API->>Sess: revokeUserSessions(userId) + invalidateUserSessionCache
  API-->>Hub: 200/201 (Cache-Control: no-store) + generatedPassword (1 lần)
  Hub-->>Admin: Hiện CredentialsHandoverModal (Sao chép Email/MK/Link)
  User->>API: Đăng nhập bằng mật khẩu mới -> /api/auth/me trả kèm tutorPermissions
  User->>API: Gọi /api/homework hoặc /api/attendance
  API->>Repo: requireTutorPermission(req, key)
  alt Quyền bị Admin tắt trong Ma trận RBAC
    API-->>User: 403 TUTOR_PERMISSION_DENIED
  else Quyền đang bật
    API-->>User: 200 OK / Dữ liệu hợp lệ
  end
```

---

## 3. Bản Đồ File & Module

| Tệp / Module | Vai trò (1 dòng) |
| :--- | :--- |
| `src/types/index.ts` | Bổ sung `PermissionRoleKey`, `TutorType`, `TutorPermissionKey`, `ParentAccount` và mở rộng optional fields cho `AuthUser`, `RolePermission`, `Tutor`, `Student`. |
| `src/lib/auth/password.ts` | Thêm `generateStrongPassword()` (`node:crypto.randomInt`) và `resolveInitialPassword()` cho tạo/đặt lại mật khẩu an toàn. |
| `src/lib/auth/permissions.ts` | Logic thuần (Node 24 test safe) định nghĩa `DEFAULT_PERMISSIONS_MATRIX` (8 quyền Admin + 7 quyền Tutor) và `normalizePermissionsMatrix()`. |
| `src/lib/auth/rbac.ts` | Thêm `hasTutorPermission()`, `getEnabledTutorPermissions()`, `requireTutorPermission()` kèm cache 30s & invalidate khi đổi quyền. |
| `src/lib/auth/session.ts` | Đảm bảo `createSession()` luôn tạo `createdAt > revokedBefore` tránh race 1ms khi tự reset mật khẩu. |
| `src/lib/imageUtils.ts` | Helper tái sử dụng `compressAvatarFile()` (crop vuông 1:1, 256×256 WebP/JPEG < 220 KB) cho mọi modal tài khoản & `/profile`. |
| `src/lib/db/memoryStore.ts` | Bổ sung `toParentAccounts()`, `enrichTutorsWithUsers()`, `enrichStudentsWithUsers()` và `par-3..5` cho chế độ demo/test. |
| `src/lib/db/persistence.ts` | Tự backfill `normalizePermissionsMatrix()` và enrich Tutor/Student khi `deserializeMemoryState()` snapshot Google Drive cũ. |
| `src/lib/db/repositories/users.repository.ts` | CRUD đầy đủ cho Admin, Tutor, Student, Parent (1-N con), reset password, khóa/mở tài khoản thu hồi session, xóa ảnh Unsplash mặc định. |
| `src/lib/db/repositories/operations.repository.ts` | Đồng bộ `approveLeadProvision()` dùng kết quả `{ student, generatedPassword }` mới từ `UsersRepository.createStudent()`. |
| `src/app/api/users/[id]/reset-password/route.ts` | API `POST` đặt lại mật khẩu, thu hồi session cũ, trả `generatedPassword` với `Cache-Control: no-store`. |
| `src/app/api/parents/route.ts` & `[id]/route.ts` | API `GET/POST/PATCH` quản lý tài khoản Phụ huynh và liên kết nhiều con (`childrenIds`). |
| `src/app/api/tutors/[id]/route.ts` & `students/[id]/route.ts` | Mở rộng `PATCH` cập nhật hồ sơ chi tiết, loại giảng viên, liên kết phụ huynh và trạng thái khóa/mở. |
| `src/app/api/permissions/route.ts` & `auth/me/route.ts` | Cho phép bật/tắt cột `tutor` trên ma trận phân quyền và đính kèm `tutorPermissions` khi Tutor gọi `/api/auth/me`. |
| `src/app/api/(schedule|attendance|homework|quizzes|resources|conversations)/*` | Gắn `requireTutorPermission(...)` thật cho role `tutor` và fix scope lọc dữ liệu con cho `role === 'parent'`. |
| `src/components/shared/AvatarBadge.tsx` | Component avatar thống nhất: hiện ảnh nếu hợp lệ, fallback mượt sang chữ cái đầu khi trống hoặc lỗi. |
| `src/components/admin/CredentialsHandoverModal.tsx` | Thẻ bàn giao tài khoản 1 lần kèm sao chép Email/Mật khẩu/Link đăng nhập chuẩn EduConnect. |
| `src/components/admin/ResetPasswordModal.tsx` | Modal chọn tự sinh hoặc nhập tay mật khẩu mới và cảnh báo đăng xuất mọi thiết bị. |
| `src/components/admin/Add(Admin|Tutor|Student|Parent)Modal.tsx` | Bộ 4 modal tạo & chỉnh sửa hồ sơ chi tiết kèm mật khẩu, upload ảnh đại diện, phân loại giảng viên và liên kết Học sinh ↔ Phụ huynh. |
| `src/components/admin/AccountManagementHub.tsx` | Trung tâm Quản lý Tài khoản 5 tab (Admin, Giảng viên & Gia sư, Học sinh, Phụ huynh, Ma trận Phân quyền) chuẩn Red-Orange Modern. |
| `src/components/layout/(Sidebar|PortalShell).tsx` & `TutorPermissionNotice.tsx` | Ẩn tab/QuickChat và hiển thị màn hình thông báo thân thiện khi Tutor bị tắt quyền tương ứng. |
| `database/01_schema.sql` & `02_account_rbac_migration.sql` | Bổ sung cột `tutor`, `perm_key`, `scope`, `tutor_type`, `school`, `target_goal`, `enrolled_courses`, `address`, `notes`. |

---

## 4. Bộ Skill & Công Cụ Dự Án (Project Toolkit)

- **Backend & Persistence:** Next.js 14 App Router APIs, `scrypt` password hashing, `revokeUserSessions`, Zero-Dependency `persistence.ts` + Google Drive Bridge (`node:https` an toàn trên iOS `--jitless`).
- **UI/UX Design:** **EduConnect Red-Orange Modern** (`#DC2626` / `#EA580C`, `#0F172A`, `#F8FAFC`, `#E2E8F0`, `rounded-xl`/`rounded-2xl`, `font-mono tabular` cho số, không dùng Unsplash fallback).
- **Xử lý Ảnh:** `compressAvatarFile` + `sanitizeAvatarUrl` (base64 WebP/JPEG `<= 250 KB`, chặn SVG/HTML XSS).
- **Kiểm thử & Đồ thị tri thức:** `tsc --noEmit`, `tests/unit.test.mjs`, `tests/api-integration.test.mjs`, deploy qua Control Center API + SSH `base64` trên iPhone 6S, và `Skill-11-Graphify-Ban-Do-Tri-Thuc` để chốt phiên.

---

## 5. Điểm Nóng & Quy Tắc An Toàn

1. **Node `--jitless` (iOS):** Tuyệt đối không dùng server-side `fetch()`/`undici`; giữ nguyên `node:https` trong `gdriveBridge.ts`.
2. **Node 24 Native Type-Stripping (`npm test`):** Mọi file bị `tests/unit.test.mjs` import trực tiếp phải dùng `import type` cho type/interface từ `@/types` và tách logic thuần khỏi `next/server`.
3. **Không bao giờ lưu plain-text password:** Chỉ trả `generatedPassword` 1 lần trong HTTP response với `Cache-Control: no-store`.
4. **Tương thích ngược snapshot Google Drive:** Giữ `schemaVersion: 1`; khi hydrate snapshot cũ, bảo toàn 100% cờ quyền Admin đã chỉnh và chỉ bổ sung cột `tutor` + `perm-tutor-1..7`.
5. **Chống tự khóa & chống redirect loop:** Cấm khóa hoặc hạ quyền `super_admin` cuối cùng; khi tắt `tutor.earnings.view`, trang `/tutor/earnings` hiện thông báo sạch thay vì redirect lặp.
