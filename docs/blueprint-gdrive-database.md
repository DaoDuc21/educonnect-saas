# Blueprint Kiến Trúc Cơ Sở Dữ Liệu Hybrid Local-First + Google Drive (0đ Vĩnh Viễn)

> Tài liệu `[Giai đoạn 4/5]` cho hệ thống lưu trữ dữ liệu bền vững **0 đồng vĩnh viễn** của **PunEdu (EduConnect SaaS)** trên máy chủ mini **iPhone 6S** (`https://punedu.taskeduca.id.vn`), lưu trực tiếp toàn bộ dữ liệu và bản sao lưu ngày vào **Google Drive cá nhân** qua **Google Apps Script Web App Bridge** mà không cần Google Cloud Billing, không hết hạn OAuth 7 ngày và không cài thêm thư viện ngoài.

---

## 1. Sơ Đồ Kiến Trúc 2 Tầng & Luồng Đồng Bộ

```mermaid
flowchart TD
    REQ["API Route Handlers & Repositories\n(Next.js Standalone trên iPhone 6S)"] -->|"1. Kiểm tra USE_MEMORY_STORE=true"| REACH["client.ts :: isDbReachable()\nGọi ensureMemoryStoreHydrated()"]
    REACH -->|"2. Đọc/Ghi RAM < 1ms"| MEM["MemoryDatabaseState (globalThis)\n20 mảng domain + sessions/revoked Map & Set"]
    MEM -->|"3. markMemoryStoreDirty(reason)"| PERSIST["persistence.ts\nTăng revision++ & ghi updatedAt"]

    PERSIST -->|"Lớp 1 · Debounce 250ms\nAtomic temp -> rename"| DISK[("Ổ cứng iPhone 6S\ndata/educonnect-db.json")]
    PERSIST -->|"Lớp 2 · Debounce 3000ms\nIn-flight Coalescing + Retry"| BRIDGE["gdriveBridge.ts\nKý HMAC-SHA256 + ts + nonce"]

    BRIDGE -->|"POST (redirect: manual) -> 302 -> GET"| GAS["Google Apps Script Web App\n(Code.gs · Execute as: Me)"]
    GAS -->|"LockService + Check revision/SHA-256"| GDRIVE[("Google Drive · PunEdu_Database\n- educonnect-db.json\n- backups/educonnect-YYYY-MM-DD.json (14 ngày)")]
```

### Luồng Boot Hydration & Redirect 302 của Google Apps Script

```mermaid
sequenceDiagram
    participant App as Next.js Server (Boot)
    participant Local as Local Disk (educonnect-db.json)
    participant Bridge as gdriveBridge.ts
    participant GAS as script.google.com/macros/s/.../exec
    participant Echo as script.googleusercontent.com

    App->>Local: Đọc snapshot local + verify checksumSha256
    App->>Bridge: Gọi action "read" (timeout 8000ms, single-flight)
    Bridge->>GAS: POST body JSON {action, ts, nonce, payloadText, sig} (redirect: manual)
    GAS-->>GAS: Verify HMAC-SHA256, ts (±300s), nonce replay, đọc Drive
    GAS-->>Bridge: HTTP 302 Found -> Location: script.googleusercontent.com/macros/echo?...
    Bridge->>Echo: GET Location (không gửi lại body POST)
    Echo-->>Bridge: HTTP 200 JSON {ok, payloadText}
    Bridge-->>App: Trả snapshot từ Drive
    App->>App: pickNewerSnapshot(local, drive) theo revision -> updatedAt
    alt Drive mới hơn Local
        App->>Local: Nạp vào RAM & ghi đè cập nhật Local
    else Local mới hơn Drive
        App->>Bridge: Nạp Local & lên lịch đẩy bù lên Drive
    end
```

---

## 2. Bản Đồ File & Module

| Tệp / Thư mục | Vai trò 1 dòng |
| :--- | :--- |
| `scripts/google-apps-script/Code.gs` | Web App Google Apps Script xác thực HMAC-SHA256, đọc/ghi `PunEdu_Database/educonnect-db.json` và xoay vòng backup 14 ngày. |
| `scripts/google-apps-script/README.md` | Hướng dẫn 3 bước dán `Code.gs`, đặt `BRIDGE_SECRET` và Deploy Web App lấy URL kết nối. |
| `src/lib/db/gdriveBridge.ts` | Client Node.js native ký HMAC-SHA256 và xử lý đúng 2 bước `302 Redirect` của Google Apps Script. |
| `src/lib/db/persistence.ts` | Bộ điều phối Hybrid Persistence: atomic local snapshot, single-flight boot hydration, debounce 3s, coalescing, retry & backup API. |
| `src/lib/db/memoryStore.ts` | Tích hợp hydrate đồng bộ lần đầu, `mutateMemoryStore`, `markMemoryStoreDirty` và giữ đơn điệu `revision` khi reset. |
| `src/lib/db/client.ts` | Kích hoạt `ensureMemoryStoreHydrated()` khi dùng Memory/Drive và short-circuit `checkDatabaseHealth()` khi `USE_MEMORY_STORE=true`. |
| `src/lib/db/repositories/*.ts` | Gắn `markMemoryStoreDirty(reason)` tại tất cả 29 điểm ghi dữ liệu domain bền vững trên 5 repositories. |
| `src/lib/auth/session.ts` & `change-password/route.ts` | Đồng bộ khi đổi mật khẩu và thu hồi phiên đăng nhập; loại trừ bước re-hydrate token đọc thuần khỏi sync. |
| `src/app/api/health/route.ts` | Bổ sung trường `persistence` vào `/api/health` mà vẫn giữ nguyên `status` tương thích ngược. |
| `src/app/api/admin/database/route.ts` | API quản trị (chỉ `super_admin`) để kiểm tra kết nối, sync ngay, tải từ Drive, tạo/khôi phục backup. |
| `src/app/(portal)/admin/settings/page.tsx` | Giao diện EduConnect Red-Orange Modern quản lý trạng thái đồng bộ Google Drive và khôi phục snapshot an toàn. |
| `tests/unit.test.mjs` & `tests/api-integration.test.mjs` | Kiểm thử offline HMAC, 302 redirect, atomic local write, `STALE_REVISION` và RBAC `/api/admin/database` bằng Mock HTTP Server. |

---

## 3. Bộ Skill & Công Cụ Dự Án (Project Toolkit)

- **Runtime Persistence (`0-dependency`):** Hoàn toàn dùng module có sẵn của Node.js (`node:fs`, `node:path`, `node:crypto`, global `fetch`) — không cài thêm `googleapis` hay native addon để giữ RAM iPhone 6S nhẹ (~55–70 MB) và tránh lỗi biên dịch ARM64.
- **Google Drive Bridge:** Google Apps Script (`Code.gs`) miễn phí vĩnh viễn gắn tài khoản Google cá nhân (`20.000` lượt chạy/ngày, 15 GB lưu trữ Drive).
- **Kiểm thử & Xác minh:** `npx tsc --noEmit`, `npm test` (unit test + Mock Apps Script 302 Redirect), `npm run build`, và `node --test tests/api-integration.test.mjs` chạy trên cổng tạm `3099`.
- **Quản lý tri thức & Triển khai:** `Skill-11-Graphify-Ban-Do-Tri-Thuc` để chốt phiên sau khi hoàn thành; deploy lên `/var/mobile/apps/punedu` trên iPhone 6S qua SSH + Restart qua Control Center API.

---

## 4. Hợp Đồng Dữ Liệu, Bảo Mật & Điểm Nóng Kỹ Thuật

### 4.1. Envelope Dữ Liệu (`PersistedDatabaseEnvelope`)
- Cấu trúc JSON lưu ở cả Local (`data/educonnect-db.json`) và Google Drive (`educonnect-db.json`):
  - `schemaVersion`: `1`
  - `revision`: số nguyên tăng đơn điệu (`+1`) sau mỗi mutation bền vững
  - `updatedAt`: ISO-8601 UTC
  - `sourceInstanceId`: UUID theo tiến trình server
  - `checksumSha256`: `sha256(JSON.stringify(state))` chống tệp hỏng / ghi dở
  - `state`: 20 mảng domain + 3 cấu trúc đặc biệt (`sessions` đã lọc phiên hết hạn, `revokedSessions` giới hạn 5.000 mục, `revokedUsersBefore`)

### 4.2. Hợp Đồng Ký HMAC-SHA256 (`gdriveBridge.ts` ↔ `Code.gs`)
- Vì Apps Script `doPost(e)` không đọc được custom HTTP header, chữ ký nằm ngay trong JSON body (`Content-Type: text/plain;charset=utf-8`):
  - `{ action, ts, nonce, payloadText, backupFileId?, force?, sig }`
  - Chuỗi ký chuẩn: ``signingInput = `${action}.${ts}.${nonce}.${payloadText}` ``
  - Với `restore_backup`, `payloadText` mang JSON `{"backupFileId":"..."}` để `backupFileId` cũng được bảo vệ bởi chữ ký HMAC.
  - Chống phát lại: lệch thời gian `|now - ts| <= 300` giây và `nonce` lưu trong `CacheService` TTL `360` giây.

### 4.3. Biến Môi Trường (`.env`)
- `USE_MEMORY_STORE=true`
- `LOCAL_DB_PATH=./data/educonnect-db.json` (trên iPhone 6S: `/var/mobile/apps/punedu/data/educonnect-db.json`)
- `GDRIVE_APPS_SCRIPT_URL=https://script.google.com/macros/s/<DEPLOY_ID>/exec`
- `GDRIVE_SYNC_SECRET=<64-hex-ngau-nhien>` (trùng với `BRIDGE_SECRET` trong Script Properties của Apps Script)
- `GDRIVE_SYNC_DEBOUNCE_MS=3000`
- `SESSION_SECRET=<64-hex-ngau-nhien>`
- `SEED_DEMO_DATA=false` *(bắt buộc `false` ở bản chính thức; chỉ đặt `true` khi chạy bộ kiểm thử tự động/CI)*
- `ADMIN_EMAIL=admin@taskeduca.id.vn`
- `ADMIN_NAME=Quản Trị Viên EduConnect`
- `ADMIN_PASSWORD_HASH=<scrypt-hash-cua-mat-khau-quan-tri>` *(tạo bằng `hashPassword()`, tuyệt đối không lưu mật khẩu thật vào mã nguồn)*

### 4.5. Chế Độ Vận Hành Chính Thức (`Production Clean Mode`)
- Khi `SEED_DEMO_DATA !== 'true'` (mặc định production), `buildInitialState()` không nạp bất kỳ tài khoản hay dữ liệu thử nghiệm nào (`@educonnect.vn`, `mockData`, `mockQuizzes`, v.v.):
  - Tạo duy nhất **1 tài khoản Super Admin** (`adminRole: 'super_admin'`) từ `ADMIN_EMAIL` / `ADMIN_NAME` / `ADMIN_PASSWORD_HASH` (nếu thiếu hash/password thì khóa đăng nhập thay vì fallback mật khẩu mặc định).
  - Giữ lại **Ma trận phân quyền RBAC** (`mockPermissionsMatrix`) và **1 phòng học Online mặc định** (`room-online-1`).
  - Toàn bộ 17 mảng dữ liệu nghiệp vụ còn lại (`students`, `tutors`, `courses`, `events`, `invoices`, `homework`, `quizzes`, `leads`, `conversations`, `chatMessages`...) đều khởi tạo rỗng `[]`.

### 4.4. Các Điểm Nóng Kỹ Thuật Đã Xử Lý
1. **302 Redirect của Google Apps Script:** `fetch` chuẩn tự đổi `POST -> GET` nhưng cần dùng `redirect: 'manual'` 2 bước để phát hiện sớm redirect sang `accounts.google.com` (khi chưa đặt *Who has access: Anyone*), kiểm tra hostname đích an toàn, và parse lỗi HTML rõ ràng.
2. **Idempotency & Chống ghi đè ngược:** Nếu request `write` bị timeout sau khi Drive đã ghi nhưng trước khi nhận phản hồi 302, lần retry tiếp theo có cùng `(revision, checksumSha256)` được Apps Script trả `ok: true, idempotent: true`. Bản cũ hơn bị chặn với `STALE_REVISION`.
3. **Windows Atomic Write:** `atomicRenameWithRetry(tmp, target, 3, 30ms)` kết hợp `localWriteChain` giúp không bao giờ corrupt snapshot kể cả trên Windows Defender lẫn iOS APFS.
4. **Bảo toàn phiên Admin khi Pull/Restore:** Thao tác `pull_from_drive` và `restore_backup` giữ lại phiên hiện tại của Admin đang bấm nút để tránh văng khỏi cổng quản trị, đồng thời xóa sạch `cache` và ghi ngay xuống ổ đĩa.
5. **Tránh vòng lặp sync giả từ Session:** Không đánh dấu dirty trong `getCurrentUserFromToken` khi re-hydrate token từ cookie vào RAM (`session.ts`).
6. **Tương thích Node `--jitless` trên iOS:** Sử dụng `node:https` / `node:http` thuần thay cho `globalThis.fetch` (`undici`) vì cờ `--jitless` trên iPhone 6S tắt WebAssembly khiến `undici` lỗi `WebAssembly is not defined`.
