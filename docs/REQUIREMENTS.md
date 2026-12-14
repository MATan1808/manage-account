# Tài liệu Yêu cầu Hệ thống (REQUIREMENTS) — Desktop App Quản lý Tài khoản Google & Antigravity

> **Chủ dự án:** Anh Tân  
> **Ngày lập:** 2026-12-14  
> **Tham chiếu ý tưởng:** `docs/IDEA.md`  
> **Trạng thái:** Chờ anh Tân duyệt để chuyển sang bước Thiết kế (`SPEC.md`)

---

## 1. Mục tiêu sản phẩm
Xây dựng ứng dụng Desktop (phong cách tương tự 9r) giúp anh Tân quản lý tập trung nhiều tài khoản Google / Antigravity: theo dõi gói & thời hạn theo thời gian thực, nhận diện tài khoản đang dùng trên Antigravity, xem model khả dụng, kiểm soát lượng token tiêu hao và quota (5 giờ / 1 tuần), đánh dấu người đang sử dụng và hỗ trợ lưu/khôi phục cấu hình Chrome profile an toàn.

---

## 2. Yêu cầu Chức năng (Functional Requirements — FR)

### FR-01: Truy cập thẳng giao diện chính & Thêm tài khoản
- **FR-01.1:** Mở ứng dụng là vào thẳng màn hình quản lý chính, **không yêu cầu màn hình đăng nhập vào app**.
- **FR-01.2:** Cho phép anh Tân đăng nhập / thêm mới, chỉnh sửa, tìm kiếm và xóa các tài khoản Google cần theo dõi ngay trong giao diện chính.

### FR-02: Theo dõi Gói tài khoản & Thời hạn Real-time (Không Hardcode)
- **FR-02.1:** Phân loại chính xác cấp độ tài khoản: **Thường (Free)**, **Plus**, **Pro**, **Ultra**.
- **FR-02.2:** Phân biệt rõ **gói Paid** và **gói Free**.
- **FR-02.3:** Hiển thị **thời hạn tham gia gói** (ngày bắt đầu, ngày gia hạn / hết hạn, cảnh báo sắp hết hạn).
- **FR-02.4:** Trạng thái gói và thời hạn **bắt buộc cập nhật theo thời gian thực (real-time)** dựa trên trạng thái thực tế của tài khoản (không hardcode cứng), đảm bảo phản ánh đúng khi tài khoản bị quét/thu hồi gói hoặc được nâng cấp từ gói Thường lên Plus / Pro / Ultra.

### FR-03: Nhận diện tài khoản đang dùng trên Antigravity
- **FR-03.1:** Khi anh Tân đang chạy Antigravity bằng một tài khoản nào đó, app phải hiển thị nổi bật trạng thái **"Đang sử dụng"** (Active) trên đúng tài khoản đó để anh biết mình đang dùng tài khoản nào.

### FR-04: Hiển thị Model, Token tiêu hao & Quota (5h / 1 tuần)
- **FR-04.1:** Hiển thị danh sách **các model khả dụng** theo gói của từng tài khoản (ví dụ: `Gemini 4 Neon`, `Gemini 4 Carbon`, `Gemini 4 Hydrogen`, `Orchestrator`, `Claude Opus 5.5`, `Claude Sonnet 5.5`...).
- **FR-04.2:** Thống kê lượng **token đã sử dụng** theo từng tài khoản (chi tiết theo model) và **tổng hợp nhiều tài khoản**.
- **FR-04.3:** Theo dõi **quota còn lại** theo hai chu kỳ: **5 giờ (5h)** và **1 tuần (1 week)** cho từng tài khoản/model.
- **FR-04.4:** Hỗ trợ lọc/sắp xếp nhanh các tài khoản **còn quota** và **có model cần dùng** để anh Tân dễ điều phối chuyển đổi.

### FR-05: Đánh dấu người đang sử dụng (Assignment / Tagging)
- **FR-05.1:** Cho phép gắn nhãn/đánh dấu **ai đang sử dụng** từng tài khoản (ví dụ: Anh Tân đang dùng trên máy này, hoặc tên người khác đang dùng chung).
- **FR-05.2:** Cho phép lọc và xem tách bạch mức tiêu hao giữa tài khoản do anh Tân dùng và tài khoản do người khác dùng.

### FR-06: Quản lý, Lưu & Xuất Cấu hình Chrome Profile / Session
- **FR-06.1:** Lưu trữ thông tin cấu hình / profile Chrome gắn với từng tài khoản.
- **FR-06.2:** Hỗ trợ **xuất (export) và nhập (import)** gói cấu hình/dữ liệu profile khi cài lại Windows hoặc chuyển sang máy khác, giúp mở đúng profile trên Chrome một cách thuận tiện nhất và hạn chế tối đa việc phải nhớ mật khẩu, đăng nhập lại và xác thực điện thoại thủ công cho hàng loạt tài khoản.

---

## 3. Yêu cầu Phi chức năng (Non-Functional Requirements — NFR)

### NFR-01: Tuân thủ chính sách Google & An toàn tài khoản (Bắt buộc)
- **NFR-01.1:** Không tự động hóa đăng nhập trái phép, không giả mạo fingerprint/thiết bị, không bypass cơ chế xác minh bảo mật của Google.
- **NFR-01.2:** Cơ chế đồng bộ real-time (gói, model, quota) phải kiểm soát tần suất hợp lý, tránh spam request hoặc gọi endpoint bất thường gây rủi ro bị Google quét và khóa/mất gói.
- **NFR-01.3:** Việc lưu/xuất Chrome profile phải tôn trọng cơ chế bảo mật của hệ điều hành (như Windows DPAPI) và cảnh báo rõ cho người dùng nếu thao tác chuyển máy có rủi ro làm Google yêu cầu xác minh lại.

### NFR-02: Hiệu năng & Trải nghiệm người dùng (UI/UX)
- **NFR-02.1:** Giao diện Desktop gọn gàng, trực quan (tham khảo phong cách 9r), nhìn lướt là thấy ngay: tài khoản nào đang Active trên Antigravity, gói gì, còn bao nhiêu quota 5h / 1 tuần, ai đang dùng.
- **NFR-02.2:** Khởi động nhanh, không lag khi quản lý danh sách 20–50+ tài khoản Google.

### NFR-03: Bảo mật dữ liệu cục bộ
- **NFR-03.1:** Dữ liệu cấu hình, token/session (nếu lưu cục bộ) và file export phải được lưu trữ an toàn trên máy cá nhân, có tùy chọn mã hóa file export khi mang sang máy khác.
