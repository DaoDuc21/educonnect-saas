# Blueprint Thiết Kế Giao Diện Unslop — EduConnect

> Tài liệu chuẩn hóa giao diện theo quy trình 9 lớp của skill **unslop** (Damir Sokolovsky, CC BY 4.0) kết hợp cặp font **Be Vietnam Pro + JetBrains Mono** và định hướng học thuật riêng của EduConnect.

## 1. Năm Dòng Định Hướng (Direction)
- **Product:** Nền tảng điều phối lịch học, quản lý gia sư 1:1/nhóm nhỏ và theo dõi tiến độ học tập dành cho trung tâm luyện thi, phụ huynh và học sinh Việt Nam.
- **Character:** Trầm tĩnh, học thuật, có kỷ luật và ấm áp (`grounded, scholarly, disciplined, warm`).
- **World:** Phòng học sáng tự nhiên, giấy vở ngà ấm, mực đen than và nét bút son chấm bài.
- **Moments:** (1) Hero Trang chủ dùng bức tranh minh họa bàn học nắng chiều (`public/images/hero-study-desk.jpg`) hòa mép vào nền giấy ngà `#F7F4EE`, kết hợp xem trước lịch học/lộ trình thực tế; (2) Trong Portal, Lịch tổng quan và Biểu đồ tiến độ/tài chính nổi bật trên nền chrome trung tính yên tĩnh.
- **Signature:** Đường kẻ dọc/gạch chân mảnh màu son (`#C2410C`) đánh dấu trạng thái đang chọn và biểu trưng phẳng **EduConnect** hình trang vở đánh dấu bút son (loại bỏ hoàn toàn ô gradient + icon `Sparkles`).

---

## 2. Kiến Trúc Hệ Thống Giao Diện

```mermaid
flowchart TD
  Tokens["Design Tokens (globals.css + tailwind.config.js)\nBe Vietnam Pro + JetBrains Mono\nWarm Paper (#F7F4EE) & Neutral Portal (#FAFAFA)\n1 Accent: Vermilion Ink (#C2410C)"]
  Brand["BrandMark.tsx (Biểu trưng phẳng EduConnect)"]

  Tokens --> Brand
  Tokens --> Landing["Landing Public Surface (#F7F4EE)"]
  Tokens --> Auth["LoginPage (#F7F4EE)"]
  Tokens --> Portal["Portal Workspace (#FAFAFA)"]

  Landing --> Navbar["PublicNavbar (Quiet Header)"]
  Landing --> Hero["PublicLandingPage + hero-study-desk.jpg + Product Preview"]
  Landing --> Calc["TuitionCalculator"]
  Landing --> Footer["PublicFooter"]

  Portal --> Shell["PortalShell + PortalPageSkeleton"]
  Portal --> Side["Sidebar (256px, row 36px, sentence case, không badge rối)"]
  Portal --> Head["Header (Quiet bar, Ctrl+K keycap, solid CTA)"]
  Portal --> Chat["ChatQuickModal + ChatHub (Portal hóa, 1 accent)"]
  Portal --> Core["Core Screens (MasterSchedule, AnalyticsDashboard, LearningResourcesHub, StudentLearningHub)"]
```

---

## 3. Design Tokens 9 Lớp (Áp Dụng Nhất Quán)
| Lớp | Chuẩn áp dụng |
| :--- | :--- |
| **1. Spacing** | Lưới 4px (`4, 8, 12, 16, 20, 24, 32, 48, 64, 96`); Sidebar `256px`, padding `16px`, nav rows `h-9` (`36px`), gap `2px`; page edges `24–32px`. |
| **2. Color** | **Landing/Login (Warm):** nền `#F7F4EE`, thẻ `#FDFBF7`, raised `#EFE9DF`, chữ `#1F1B16` / `#5E554A` / `#7B7266`, viền `rgba(31,27,22,0.09)`. **Portal (Graphite Neutral):** nền `#FAFAFA`, thẻ `#FFFFFF`, raised `#F4F4F5`, chữ `#171717` / `#525252` / `#737373`, viền `rgba(23,23,23,0.08)`. **1 Accent duy nhất:** Đỏ son `#C2410C` (hover `#9A3412`), semantic `#15803D` / `#B91C1C`. Không hue gradient, không gradient text, không glow, không radial wash/blob. |
| **3. Icons** | 1 bộ duy nhất (`lucide-react`), `16px` hoặc `18px`, `strokeWidth={1.5}`, màu theo text role (`secondary`/`muted`), bỏ toàn bộ emoji và `Sparkles` trang trí. |
| **4. Copy** | Tiếng Việt điềm đạm, cụ thể; không dấu chấm than `!`; không câu chào `"Chào buổi sáng..."`; không tuyên bố chưa kiểm chứng (`80%`, `Top 1%`, `15,000+`, `98.8%`); không dấu chấm cuối tiêu đề ngắn. |
| **5. Type** | **`Be Vietnam Pro`** (400, 500, 600 — không dùng 700–900 cho heading), **`JetBrains Mono`** (`tabular-nums`) cho số liệu, mã, keycap; **sentence case** toàn bộ nhãn (bỏ `uppercase tracking-wider`); bỏ `italic` nhấn mạnh. |
| **6. Layout** | Giữ nguyên toàn bộ tính năng và thứ tự section; Hero bất đối xứng với ảnh bàn học bên phải + vùng trống giấy ấm bên trái cho headline + Product Preview thực tế bên dưới; Portal giữ kích thước đầy đủ `max-w-[1440px]`. |
| **7. Details** | Nested radius: control/button/input `rounded-lg` (`8px`), card `rounded-xl`/`rounded-2xl` (`12–16px`), modal/panel `rounded-2xl` (`16px`); bỏ pill thừa trên meta/count; stat card chỉ gồm nhãn + số `tabular-nums` + so sánh ngữ cảnh. |
| **8. Visuals** | Ảnh `public/images/hero-study-desk.jpg` hòa mép bằng gradient mask vào `#F7F4EE`; xóa bỏ `AmbientMeshBackground` orbs/dot-grid; không thêm ảnh trang trí thừa ở dashboard. |
| **9. Motion** | 1 đường cong `cubic-bezier(0.22, 1, 0.36, 1)` (`150ms` tương tác, `220ms` entrance); bỏ `animate-pulse`, `animate-ping`, `animate-bounce`, `animate-spin` (trừ loading spinner thật), bỏ `transition-all` và `hover:scale`. |

---

## 4. Bảng Bản Đồ File / Module Thay Đổi
| File | Vai trò & Chỉnh sửa chính |
| :--- | :--- |
| `src/app/layout.tsx` | Nạp `Be_Vietnam_Pro` và `JetBrains_Mono` qua `next/font/google`, gán CSS variables `--font-sans`, `--font-mono`. |
| `src/app/globals.css` | Xóa mesh/bento/glow/glass-override `.portal-workspace .bg-white.rounded-3xl`; định nghĩa token Warm & Neutral, `.surface-card`, `.btn-accent`, `.btn-secondary`, `.btn-ink`, `.signature-rule`, `tabular-nums`, motion 1 curve. |
| `tailwind.config.js` | Cố định fontFamily `sans`/`mono`, neutral shadows nhỏ sạch, bỏ colored glow shadows. |
| `src/components/shared/BrandMark.tsx` | Biểu trưng phẳng EduConnect mới (dùng thống nhất cho Navbar, Footer, Login, Sidebar). |
| `src/components/shared/AmbientMeshBackground.tsx` | Trả về `null` (gỡ bỏ hoàn toàn quầng mờ & lưới chấm AI, giữ export tương thích ngược). |
| `src/components/public/PublicNavbar.tsx` | Header giấy ấm yên tĩnh, logo phẳng, nav sentence case, link Hotline tĩnh + 1 nút Đăng nhập. |
| `src/components/public/PublicLandingPage.tsx` | Hero với `hero-study-desk.jpg` + Product Preview + form tư vấn sạch, dọn toàn bộ 9 passes, giữ 100% logic form/draft/filter/modal. |
| `src/components/public/TuitionCalculator.tsx` | Đồng bộ Warm paper + 1 accent Đỏ son, bảng dự toán mực than phẳng không gradient tím-indigo, số `tabular-nums`. |
| `src/components/public/PublicFooter.tsx` | Nền giấy ấm phẳng, hairline border, logo phẳng, nhãn sentence case. |
| `src/components/auth/LoginPage.tsx` | Nền `#F7F4EE`, bỏ greeting `"Chào Mừng Trở Lại!"`, bỏ glow blobs/gradient, giữ 100% `ROLE_DIRECTORY` & auth API. |
| `src/components/layout/PortalShell.tsx` | Nền trung tính `#FAFAFA`, `max-w-[1440px]`, giữ 100% hydration/prefetch/chat sync/redirect. |
| `src/components/layout/Sidebar.tsx` | Sidebar 256px trung tính, bỏ thẻ quyền hạn cồng kềnh & 12 badge màu tĩnh, nav `h-9` + signature bar đỏ son, giữ 100% prefetch/RBAC. |
| `src/components/layout/Header.tsx` | Thanh 64px phẳng, ô search `rounded-lg` + keycap `Ctrl K`, badge unread đỏ son đặc, nút CTA rắn không gradient. |
| `src/components/notifications/NotificationPopover.tsx` | Bỏ 7 màu cầu vồng, bỏ `animate-pulse`, giữ semantic dot tinh tế và toàn bộ logic đọc/xóa/điều hướng. |
| `src/components/chat/ChatQuickModal.tsx` & `ChatHub.tsx` | Bỏ gradient đa sắc ở header/tabs/bong bóng chat, dùng 1 màu nhấn `#C2410C` + bề mặt trung tính, giữ 100% Portal & sync. |
| `src/components/shared/PortalPageSkeleton.tsx` | Skeleton trung tính `#F4F4F5` / `#E5E7EB`, bỏ màu cam & bento-card. |
| `src/components/admin/MasterSchedule.tsx`, `AnalyticsDashboard.tsx`, `LearningResourcesHub.tsx`, `src/components/student/StudentLearningHub.tsx`, `StudentResourcesView.tsx` | Dọn `font-black`, `uppercase tracking-`, emoji, gradient tối, glow, animation lặp, chuẩn hóa stat cards & nested radius. |

---

## 5. Bộ Skill & Công Cụ Dự Án (Project Toolkit)
- **Skill chủ đạo:** `unslop` (`C:\Users\daodu\.agents\skills\unslop\SKILL.md`)
- **Tạo ảnh:** `image-generator` (đã tạo `public/images/hero-study-desk.jpg`)
- **Bản đồ tri thức:** `Skill-11-Graphify-Ban-Do-Tri-Thuc` (chốt phiên sau khi xong)
- **Kiểm chứng:** `npx tsc --noEmit`, `npm test`, `npm run build`, `node --test tests/api-integration.test.mjs`, kiểm tra trực quan bằng `browser` subagent nếu cần.

---

## 6. Điểm Nóng & Lưu Ý Kỹ Thuật
- **Bảo toàn logic 100%:** Không thay đổi tên props, API endpoints, validation regex (`VIETNAMESE_PHONE_REGEX`), `localStorage` draft key (`educonnect_admissions_draft`), `ROUTE_PREFETCH_APIS`, `educonnect:chat-updated` / `educonnect:schedule-updated` events, hoặc `createPortal(..., document.body)` của các modal.
- **Không phá vỡ các trang con chưa chạm tới:** Giữ alias CSS trung tính sạch cho `.bento-card`, `.bento-card-static`, `.btn-vibrant-primary` trong `globals.css` (quy về bề mặt phẳng hairline & nút solid accent `#C2410C`, không glow/gradient) để mọi trang phụ đang dùng class cũ tự động trở nên sạch đẹp ngay lập tức mà không vỡ giao diện.
