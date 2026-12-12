# EduConnect SaaS — Hệ Thống Quản Lý Trung Tâm Gia Sư & Học Tập Trực Tuyến

EduConnect SaaS là nền tảng quản trị trung tâm gia sư và học tập toàn diện xây dựng trên **Next.js 14 (App Router, `output: 'standalone'`)**, **PostgreSQL 16**, **Redis 7**, và **Node.js 24**, hỗ trợ đầy đủ 4 cổng người dùng với phân quyền **Server-side RBAC + Session HMAC-SHA256**:

- **Cổng Học sinh (`/student/*`)**: Thời khóa biểu, lớp học trực tuyến (bảng trắng tương tác HTML5 Canvas & tài liệu), làm bài thi trắc nghiệm chấm điểm trên server & phân tích lỗ hổng kiến thức Bloom, bài tập về nhà, học phí VietQR (chờ đối soát).
- **Cổng Phụ huynh (`/parent/*`)**: Chuyển đổi hồ sơ đa con, theo dõi điểm danh, điểm số bài tập/đề thi thực tế, báo cáo học tập chuẩn in ấn (`@media print`), và thanh toán học phí.
- **Cổng Gia sư (`/tutor/*`)**: Đăng ký khung giờ rảnh, điểm danh lớp học & nhận xét, giao & chấm bài tập theo rubric, quản lý ngân hàng đề thi & phân tích lớp học, đối soát lương giảng dạy thời gian thực.
- **Cổng Quản trị (`/admin/*`)**: Xếp lịch tổng hợp đa chế độ (Tuần/Ngày/Tháng, Drag-and-Drop, kiểm tra trùng phòng/giáo viên), Quản lý học viên 360°, Khóa học, Tuyển sinh & cấp tài khoản (sinh mật khẩu ngẫu nhiên một lần), Học phí VietQR (đối soát `verifying` -> `paid` dành riêng cho Super Admin), Thống kê báo cáo động, và Quản lý phân quyền tài khoản.

---

## Kiến Trúc & Công Nghệ

- **Frontend / Server**: Next.js `14.2.18` (React 18, TypeScript, Tailwind CSS, Recharts, Lucide React)
- **Database**: PostgreSQL 16 (`database/01_schema.sql`, `database/02_seed.sql`) với cơ chế fallback tự động sang in-memory store (`src/lib/db/memoryStore.ts`) khi chạy offline/sandbox không có Postgres
- **Cache & Session Store**: Redis 7 (kèm fallback in-memory map)
- **Authentication & Security**:
  - Mã hóa mật khẩu `scrypt` + salt ngẫu nhiên 16 bytes + `timingSafeEqual`
  - Cookie `HttpOnly` ký `HMAC-SHA256` xác thực trên Edge Middleware (`src/middleware.ts`) & Node API routes
  - Chặn XSS cho URL ngoài bằng `sanitizeExternalUrl()`, chặn SQL injection qua allowlist cột đồng bộ (`filterSafeColumns`)
- **Kiểm thử & CI**: `node:test` + `node:assert/strict` (Unit tests & Live HTTP API integration tests), GitHub Actions (`.github/workflows/ci.yml`)

---

## Yêu Cầu Hệ Thống

- **Node.js >= 24** (hỗ trợ chạy trực tiếp các unit test TypeScript thông qua native type stripping)
- **Docker & Docker Compose** (nếu triển khai đầy đủ PostgreSQL 16 + Redis 7 + Next.js Standalone)

---

## Cài Đặt & Chạy Dự Án

### 1. Chạy phát triển nội bộ (Local Development)

```bash
# Cài đặt dependencies
npm install

# Tạo file biến môi trường từ mẫu
cp .env.example .env

# Khởi chạy dev server (tự động dùng PostgreSQL/Redis nếu khả dụng, hoặc memoryStore fallback)
npm run dev
```

Mở trình duyệt tại [http://localhost:3000](http://localhost:3000).

### 2. Triển khai với Docker Compose (PostgreSQL 16 + Redis 7 + App)

File `docker-compose.yml` đã cấu hình sẵn `postgres:16-alpine` (tự động nạp `database/01_schema.sql` và `database/02_seed.sql`), `redis:7-alpine`, và container Next.js standalone:

```bash
npm run docker:up
# Xem logs:
npm run docker:logs
# Dừng hệ thống:
npm run docker:down
```

---

## Tài Khoản Demo (Seed Data)

Mật khẩu trong dữ liệu mẫu (`database/02_seed.sql` và `memoryStore.ts`):

| Vai trò | Email | Mật khẩu |
| :--- | :--- | :--- |
| **Super Admin** | `dang.pham@educonnect.vn` | `admin123` |
| **Academic Coordinator** | `huong.vu@educonnect.vn` | `hocvu123` |
| **Admissions** | `trung.do@educonnect.vn` | `tuyensinh123` |
| **Tutor** | `hoang.tran@educonnect.vn` | `giasu123` |
| **Student 1** | `quan.nguyen@educonnect.vn` | `hocsinh123` |
| **Student 2** | `an.nguyen@educonnect.vn` | `hocsinh123` |
| **Parent** | `lan.nguyen@educonnect.vn` | `phuhuynh123` |

---

## Kiểm Thử & Chất Lượng Mã Nguồn

```bash
# Kiểm tra kiểu TypeScript
npx tsc --noEmit

# Chạy Unit Tests (Auth, RBAC token, XSS sanitizer, Schedule conflict, Quiz evaluator, Sync allowlist)
npm test

# Build bản production (standalone)
npm run build

# Chạy Integration Tests HTTP đối với server đang chạy (mặc định TEST_BASE_URL=http://127.0.0.1:3099)
npm run test:integration
```

> **Lưu ý:** `eslint` và `eslint-config-next` chưa được cài trong `devDependencies` của `package.json`, nên workflow CI dùng trực tiếp `npx tsc --noEmit`, `npm test`, `npm run build` và `npm run test:integration`.
