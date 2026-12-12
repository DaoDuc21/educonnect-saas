# Blueprint Nâng Cấp Giao Diện Hiện Đại (Tham Khảo `zim.vn` + `ui-ux-pro-max`)

## 1. Sơ Đồ Kiến Trúc Giao Diện

```mermaid
flowchart LR
  Master["design-system/educonnect/MASTER.md\nPlus Jakarta Sans + JetBrains Mono\n#FFFFFF / #F8FAFC / #0F172A + #DC2626 / #EA580C"]

  Master --> Tokens["globals.css + tailwind.config.js + layout.tsx"]
  Tokens --> Brand["BrandMark.tsx (Modern Red-Orange Mark)"]

  Tokens --> Public["Public Academy Experience (ZIM-style)"]
  Public --> Nav["Announcement Bar + PublicNavbar"]
  Public --> Hero["Widescreen Hero (hero-academy-modern.jpg)\n+ 4 Quick Course Track Cards"]
  Public --> Bento["Bento Grid Hệ sinh thái học tập (4 ô bất đối xứng)"]
  Public --> Catalog["Course Catalog + TuitionCalculator + Tutors + Reviews"]
  Public --> Lead["Bottom 2-Column Consultation Form (#register / #admissions-form)"]

  Tokens --> Auth["LoginPage (#F8FAFC + #0F172A Directory)"]
  Tokens --> Portal["Modern SaaS Portal (#F8FAFC Canvas)"]
  Portal --> Shell["PortalShell + Sidebar + Header + NotificationPopover"]
  Portal --> Chat["ChatQuickModal + ChatHub"]
  Portal --> Dash["AnalyticsDashboard + LearningResourcesHub + StudentLearningHub"]
```

## 2. Bản Đồ File & Module Thay Đổi
| File | Chỉnh sửa cốt lõi |
| :--- | :--- |
| `src/app/globals.css`, `tailwind.config.js`, `src/app/layout.tsx` | Đổi font sang `Plus Jakarta Sans` + `JetBrains Mono`; chuyển toàn bộ token sang `#FFFFFF / #F8FAFC / #F1F5F9 / #E2E8F0 / #0F172A` và brand accent `#DC2626 / #EA580C`. |
| `src/components/shared/BrandMark.tsx` | Cập nhật biểu trưng hiện đại nền `#DC2626` / `#0F172A` sắc nét, chữ `Plus Jakarta Sans` đậm vừa `font-bold`. |
| `src/components/public/PublicNavbar.tsx` | Thêm thanh thông báo khai giảng mỏng phía trên + Navbar trắng hiện đại có nút Test đầu vào (`#register`) và Đăng nhập. |
| `src/components/public/PublicLandingPage.tsx` | Hero rộng dùng `/images/hero-academy-modern.jpg` + dải 4 thẻ chọn khóa học nhanh bên dưới Hero; Bento Grid Hệ sinh thái học tập kiểu `zim.vn`; Danh mục khóa học nâng cấp; Đội ngũ giảng viên; Bảng vàng thành tích; Khối Form tư vấn 2 cột cuối trang (`#register` / `#admissions-form`) giữ 100% logic draft/validation/lead. |
| `src/components/public/TuitionCalculator.tsx` | Đồng bộ nền `#F8FAFC` / `#FFFFFF`, thẻ dự toán `#0F172A` + nút `#DC2626`, giữ 100% công thức & cuộn mượt xuống `#admissions-form`. |
| `src/components/public/PublicFooter.tsx` | Footer học viện nền `#0F172A` (hoặc trắng sạch viền `#E2E8F0`) rõ cấu trúc, đầy đủ anchor links. |
| `src/components/auth/LoginPage.tsx` | Nền `#F8FAFC`, form trắng `#FFFFFF`, panel danh mục tài khoản `#0F172A` với điểm nhấn `#DC2626 / #EA580C`, giữ 100% logic auth. |
| `src/components/layout/PortalShell.tsx`, `Sidebar.tsx`, `Header.tsx` | Chuyển toàn bộ `#FAFAFA / #171717 / #C2410C` sang `#F8FAFC / #FFFFFF / #E2E8F0 / #0F172A / #DC2626`. |
| `src/components/notifications/NotificationPopover.tsx`, `src/components/chat/ChatQuickModal.tsx`, `ChatHub.tsx`, `src/components/shared/PortalPageSkeleton.tsx` | Xóa sạch tông nâu/giấy ấm (`#1C1A18`, `#EFE9DE`, `#FFF1EB`), đồng bộ `#FFFFFF / #F8FAFC / #0F172A / #DC2626`. |
| `src/components/admin/AnalyticsDashboard.tsx`, `src/components/tutor/LearningResourcesHub.tsx`, `src/components/student/StudentLearningHub.tsx` | Đồng bộ thẻ trắng viền `#E2E8F0`, chữ `#0F172A`, số `JetBrains Mono tabular-nums`, điểm nhấn `#DC2626 / #EA580C`. |

## 3. Bộ Skill & Công Cụ Dự Án
- **`ui-ux-pro-max`**: `design-system/educonnect/MASTER.md`, chuẩn UX/WCAG & Next.js.
- **`image-generator`**: Ảnh nền Hero `public/images/hero-academy-modern.jpg`.
- **`Skill-11-Graphify-Ban-Do-Tri-Thuc`**: Chốt phiên sau khi hoàn tất.
