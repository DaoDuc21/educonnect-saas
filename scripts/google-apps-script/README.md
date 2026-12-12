# Hướng dẫn kết nối Google Drive miễn phí (2 phút)

Hệ thống dùng **Google Apps Script Web App** gắn trực tiếp vào tài khoản Google cá nhân của anh:
- **0 đồng vĩnh viễn**, dùng trực tiếp `15 GB` Google Drive miễn phí sẵn có.
- **Không cần tạo Google Cloud Billing**, **không hết hạn token OAuth sau 7 ngày**.
- Dữ liệu được ký **HMAC-SHA256** và lưu trong thư mục `My Drive / PunEdu_Database`:
  - Tệp chính: `educonnect-db.json`
  - Bản sao lưu tự động theo ngày (giữ 14 ngày): `backups/educonnect-YYYY-MM-DD.json`

## Các bước thực hiện

1. Truy cập https://script.google.com bằng đúng tài khoản Google muốn dùng làm nơi lưu dữ liệu, bấm **New project** (Dự án mới) và đặt tên `PunEdu Database Bridge`.
2. Xóa toàn bộ mã mặc định trong `Code.gs`, dán toàn bộ nội dung tệp [`Code.gs`](./Code.gs) vào và bấm **Save** (`Ctrl + S`).
3. Vào **Project Settings** (biểu tượng bánh răng bên trái) → cuộn xuống mục **Script Properties** → bấm **Add script property**:
   - Property: `BRIDGE_SECRET`
   - Value: dán đúng giá trị `GDRIVE_SYNC_SECRET` trong tệp `.env` của máy chủ.
   - Bấm **Save script properties**.
4. Bấm **Deploy** → **New deployment** → chọn loại **Web app**:
   - **Execute as:** `Me` (tài khoản Google của anh)
   - **Who has access:** `Anyone` *(bắt buộc — mọi request đều đã bị chặn nếu thiếu chữ ký HMAC-SHA256 hợp lệ)*
   - Bấm **Deploy**, cấp quyền truy cập Google Drive cho chính script của anh, rồi sao chép **Web app URL** dạng:
     `https://script.google.com/macros/s/.../exec`
5. Dán URL vừa nhận vào biến `GDRIVE_APPS_SCRIPT_URL=...` trong tệp `.env` của máy chủ PunEdu và khởi động lại dịch vụ.
   - Sau đó anh có thể vào **Quản trị viên → Cài đặt hệ thống** để kiểm tra kết nối, đồng bộ hoặc khôi phục bản sao lưu bất kỳ lúc nào.
