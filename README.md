# Quỹ BG CLUB

Web app quản lý quỹ câu lạc bộ. Giao diện chạy trên Netlify, dữ liệu nằm trong Google Sheet, Apps Script đứng giữa để đọc và ghi.

| Tệp | Việc |
|---|---|
| `public/index.html` | Giao diện |
| `public/config.js` | Link nối tới Apps Script |
| `netlify.toml` | Cấu hình Netlify |
| `apps-script/Code.gs` | Mã dán vào Apps Script (Netlify không đăng tệp này) |

## 1. Google Sheet và Apps Script

1. Mở Google Sheet của quỹ, vào **Tiện ích mở rộng > Apps Script**.
2. Thay toàn bộ `Code.gs` bằng nội dung `apps-script/Code.gs`, bấm lưu.
3. Nếu là lần đầu: tải lại Google Sheet, chọn menu **BG CLUB > Cài đặt lần đầu**, cấp quyền và đặt mã thủ quỹ.
4. Triển khai:
   - Lần đầu: **Triển khai > Tuỳ chọn triển khai mới > Ứng dụng web**, thực thi bằng **Tôi**, quyền truy cập **Bất kỳ ai**.
   - Đã triển khai trước đó: **Triển khai > Quản lý các tuỳ chọn triển khai > bút chì > Phiên bản mới > Triển khai**. Link giữ nguyên.
5. Chép link kết thúc bằng `/exec`. Mở thử link phải thấy web app hoặc dòng "Kho dữ liệu Quỹ BG CLUB đang hoạt động."

## 2. GitHub

1. Tạo kho mới trên GitHub, nên để **Private**.
2. Chọn **uploading an existing file**, kéo toàn bộ nội dung bên trong thư mục này vào, bấm **Commit changes**. Ngay trang đầu của kho phải thấy `netlify.toml` và thư mục `public`.
3. Mở `public/config.js`, bấm bút chì, dán link `/exec` vào giữa hai dấu nháy của `api`, bấm **Commit changes**.

## 3. Netlify

1. **Add new project > Import an existing project > GitHub**, chọn kho vừa tạo.
2. Giữ nguyên các ô cấu hình (đã có trong `netlify.toml`), bấm **Deploy**.
3. Đổi tên miền ở phần cấu hình dự án, ví dụ `bgclub-quy.netlify.app`.

Từ đó, mỗi lần sửa tệp trên GitHub, Netlify tự cập nhật. Riêng `Code.gs` phải dán lại vào Apps Script và triển khai phiên bản mới.

## Khi gặp lỗi

| Thông báo | Cách xử lý |
|---|---|
| Chưa nối với Google Sheet | `config.js` chưa có link, hoặc link không kết thúc bằng `/exec` |
| Chưa kết nối được Google Sheet | Kiểm tra quyền truy cập là **Bất kỳ ai** và đã triển khai phiên bản mới của `Code.gs` |
| Chưa cài đặt | Chạy menu **BG CLUB > Cài đặt lần đầu** trong Google Sheet |
| Chưa đặt mã thủ quỹ | Chọn menu **BG CLUB > Đổi mã thủ quỹ** |

Không đưa mã thủ quỹ lên GitHub. Ai có link trang đều xem được tên thành viên và số tiền còn thiếu.
