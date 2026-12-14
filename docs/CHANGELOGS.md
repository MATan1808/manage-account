# Lịch sử Thay đổi (Changelog)

## v1.1.0 (2026-12-14)
- [NEW] Thêm luồng **Đăng nhập Google** trực tiếp qua cửa sổ phiên cô lập (`electron/googleSession.ts`), tự động nhận diện email, tên hiển thị và gói (`Free / Plus / Pro / Ultra`) từ phiên đã đăng nhập.
- [NEW] Lưu `session_partition` riêng cho từng tài khoản trong SQLite và bổ sung nút **Phiên Google** trên từng thẻ tài khoản để mở lại nhanh không cần nhập lại mật khẩu.
- [IMPROVE] Tách nút **Đăng nhập Google** làm luồng chính trên Dashboard và giữ **Gắn Chrome Profile** làm tùy chọn bổ trợ.

## v1.0.0 (2026-12-14)
- [NEW] Khởi tạo ứng dụng Desktop Electron + React + TypeScript + Tailwind CSS + SQLite (`sql.js`).
- [NEW] Xây dựng cơ chế theo dõi gói real-time (`free`, `plus`, `pro`, `ultra`), cập nhật danh sách model khả dụng và quota 5h / 1 tuần.
- [NEW] Tích hợp `AntigravityWatcher` theo dõi cục bộ để đánh dấu tài khoản đang sử dụng trên Antigravity.
- [NEW] Tích hợp `chromeProfiles` quét `Local State` và mở nhanh đúng Chrome Profile, kèm Export/Import `.macc` mã hóa AES-256-GCM.
- [NEW] Bổ sung unit test (`tests/core.test.ts`) cho SQLite DB, real-time sync, mã hóa bundle và Chrome profile scanner.
