# Design System Master — EduConnect Red-Orange Modern

> Nguồn chuẩn duy nhất (`Source of Truth`) được xây dựng bằng `ui-ux-pro-max`, tham khảo kiến trúc học viện hiện đại của `https://zim.vn/`.

## 1. Kiến trúc & Phong cách
- **Hệ thống phong cách:** Modern Academy Showcase + Bento Box Grid + Soft UI Evolution (Light-first, high contrast, sắc nét).
- **Cấu trúc Landing Page (tham khảo `zim.vn`):**
  1. **Announcement Top Bar** (mỏng, nền `#0F172A`, lịch khai giảng & hotline `1900 8888`)
  2. **Sticky Modern Navbar** (nền trắng sắc nét `#FFFFFF/95`, logo phẳng, menu theo lộ trình khóa học, nút Test đầu vào + Đăng nhập)
  3. **Widescreen Hero** (ảnh nền studio sáng `public/images/hero-academy-modern.jpg`, tiêu đề lớn độ tương phản cao, 2 CTA đối xứng, kết hợp **dải 4 thẻ chọn lộ trình/khóa học nhanh** ở mép dưới Hero: *IELTS 7.0+*, *Toán vào 10 Chuyên*, *THPT QG & ĐGNL*, *Gia sư 1:1* — bấm để lọc & cuộn thẳng xuống danh mục khóa học)
  4. **Bento Grid Hệ sinh thái học tập** (lưới bất đối xứng 12 cột: Personalized Learning · Mô hình sĩ số Solo/Micro/Standard · Chấm bài Rubric 24h · Phòng học trực tuyến & Sổ liên lạc phụ huynh)
  5. **Danh mục khóa học chuẩn học viện** (bộ lọc theo lộ trình/khối lớp/tìm kiếm/sắp xếp, thẻ khóa học có badge mục tiêu, sĩ số, lịch học, giảng viên, giá `tabular-nums`, modal chi tiết & đăng ký 4 bước)
  6. **Bảng dự toán học phí tương tác** (`TuitionCalculator`)
  7. **Đội ngũ giảng viên chuyên môn**
  8. **Bảng vàng thành tích & phản hồi học viên**
  9. **Khối Đăng ký tư vấn & Kiểm tra đầu vào 2 cột cuối trang** (`#register` / `#admissions-form`)
  10. **Footer học viện hiện đại**

---

## 2. Color Tokens (`EduConnect Red-Orange Modern`)
| Role | Hex | CSS Variable | Mục đích |
| :--- | :--- | :--- | :--- |
| Brand Primary | `#DC2626` | `--color-primary` | CTA chính, dấu nhấn mục tiêu, thương hiệu chủ đạo |
| Brand Primary Hover | `#B91C1C` | `--color-primary-hover` | Hover nút CTA chính |
| Brand Secondary Accent | `#EA580C` | `--color-accent` | Điểm nhấn phụ Đỏ–Cam, thanh tiến độ, badge nổi bật |
| Brand Soft Tint | `#FFF1F2` / `#FFF7ED` | `--color-brand-soft` | Nền nhấn nhẹ cho tag/active pill |
| Page Canvas | `#F8FAFC` | `--color-bg` | Nền tổng thể hiện đại (Landing sections & Portal workspace) |
| Surface Card | `#FFFFFF` | `--color-surface` | Thẻ nội dung, Navbar, Sidebar, Modal |
| Surface Muted | `#F1F5F9` | `--color-surface-muted` | Input, nested card, tab rail |
| Dark Contrast Panel | `#0F172A` | `--color-dark` | Top announcement bar, bảng dự toán học phí, panel vai trò Login |
| Text Primary | `#0F172A` | `--color-text` | Tiêu đề & văn bản chính (contrast > 14:1 trên `#FFFFFF`) |
| Text Secondary | `#475569` | `--color-text-secondary` | Mô tả, phụ đề, nhãn điều hướng (contrast > 6.5:1) |
| Text Muted | `#64748B` | `--color-text-muted` | Metadata, thời gian, chú thích |
| Hairline Border | `#E2E8F0` | `--color-border` | Viền thẻ, đường chia, viền input |
| Semantic Success | `#16A34A` | `--color-success` | Trạng thái hoàn tất, đã thu, đạt mục tiêu |
| Semantic Danger | `#DC2626` | `--color-danger` | Cảnh báo, lỗi form, chưa nộp |

---

## 3. Typography & Radius & Depth
- **Font chữ:** `Plus Jakarta Sans` (400, 500, 600, 700) cho giao diện & tiêu đề; `JetBrains Mono` (400, 500, 600) kèm `font-variant-numeric: tabular-nums` cho band điểm, học phí, giờ học, mã lớp, keycap.
- **Border Radius:** Control/Button/Input `rounded-xl` (`10–12px`) hoặc `rounded-lg` (`8px`), Card `rounded-2xl` (`16px`), Panel/Modal `rounded-2xl` (`16–20px`).
- **Shadows (Soft UI Evolution):**
  - `shadow-soft`: `0 1px 2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)`
  - `shadow-card-hover`: `0 10px 25px -5px rgba(15, 23, 42, 0.08), 0 4px 10px -4px rgba(15, 23, 42, 0.04)`
  - `shadow-float`: `0 20px 35px -10px rgba(15, 23, 42, 0.12)`
- **Accessibility & Motion:** Focus ring `2px solid #DC2626` với `ring-offset-2`, mọi tương tác `150–200ms cubic-bezier(0.22, 1, 0.36, 1)`, tôn trọng `prefers-reduced-motion`, không dùng emoji làm icon cấu trúc.
