# Manage Account — Desktop App Quản lý Tài khoản Google & Antigravity

Ứng dụng Desktop (Electron + React + TypeScript + Tailwind CSS + SQLite) giúp quản lý nhiều tài khoản Google / Antigravity theo phong cách 9r:
- Mở app vào thẳng Dashboard (không cần màn hình đăng nhập).
- Theo dõi gói (**Thường / Plus / Pro / Ultra**), phân biệt **Paid / Free** và thời hạn theo **real-time** (không hardcode).
- Tự động nhận diện và gắn badge **"Đang sử dụng (Anti)"** cho tài khoản đang chạy trên Antigravity.
- Hiển thị danh sách **model khả dụng** theo từng tài khoản kèm thanh tiến trình quota **5 giờ** và **1 tuần**.
- Đánh dấu người đang sử dụng (`Anh Tân` vs người khác) và tách bạch thống kê token tiêu hao.
- Quét danh sách **Chrome Profiles** có sẵn trên máy, mở nhanh đúng profile bằng 1 click, hỗ trợ **Export / Import** file `.macc` mã hóa AES-256-GCM.

## Tài liệu dự án
- [Ý tưởng & Bối cảnh](docs/IDEA.md)
- [Yêu cầu Hệ thống](docs/REQUIREMENTS.md)
- [Thiết kế Kỹ thuật](docs/SPEC.md)
- [Lịch sử Thay đổi](docs/CHANGELOGS.md)

## Lệnh chạy & kiểm thử
```bash
npm install
npm run typecheck
npm test
npm run build
npm run dev
```
