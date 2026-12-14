# Hồ sơ Ý tưởng & Yêu cầu Dự án — Desktop App Quản lý Tài khoản Google

> **Chủ dự án:** Anh Tân  
> **Ngày ghi nhận:** 2026-12-14  
> **Trạng thái:** Đang thu thập & chốt yêu cầu (Chưa bắt đầu code)

---

## 1. Thông tin & Bối cảnh của Anh Tân
- **Người dùng chính:** Anh Tân (quản lý nhiều tài khoản Google cùng lúc trên Chrome, hiện có ~20+ Chrome profiles như ảnh chụp màn hình).
- **Nỗi đau hiện tại (Pain points):**
  - Có quá nhiều tài khoản Google / Chrome profiles, mỗi lần cài lại Windows hoặc đổi máy phải nhớ mật khẩu, đăng nhập lại từng tài khoản và xác thực 2 bước trên điện thoại rất mất thời gian.
  - Khó theo dõi tài khoản nào đang dùng gói nào (Thường / Plus / Pro / Ultra), gói trả phí (Paid) hay miễn phí (Free), và ngày hết hạn / gia hạn của từng gói.
  - Không nắm được mức độ tiêu hao token và quota còn lại (chu kỳ 5 giờ và 1 tuần) của từng tài khoản để điều phối sử dụng hợp lý.
  - Tài khoản có thể được anh Tân dùng trực tiếp trên máy này hoặc chia sẻ cho người khác dùng chung — cần biết rõ **ai đang giữ/dùng tài khoản nào** để tránh chồng chéo và kiểm soát mức tiêu hao.
- **Tham chiếu giao diện / trải nghiệm mong muốn:** App desktop quản lý tài khoản Google tương tự phong cách của **9r**.

---

## 2. Mục tiêu & Tính năng cốt lõi

### 2.1. Mở App vào thẳng giao diện chính (Không cần màn hình đăng nhập App)
- Khi mở Desktop App là **vào thẳng giao diện quản lý luôn**, không cần bước đăng nhập tài khoản riêng của app.
- Vào trong app rồi mới thực hiện **đăng nhập / thêm các tài khoản Google** cần theo dõi vào danh sách quản lý.

### 2.2. Quản lý thông tin, Gói tài khoản & Thời hạn theo Real-time (Không Hardcode)
- Hiển thị danh sách tất cả tài khoản Google đã thêm.
- Phân loại rõ cấp độ tài khoản (**Thường (Free)**, **Plus**, **Pro**, **Ultra**), phân biệt **gói Paid** và **gói Free**.
- **Cập nhật Real-time (không gán cứng):** Trạng thái gói và thời hạn tham gia gói (ngày bắt đầu, ngày gia hạn / hết hạn) phải được đồng bộ theo trạng thái thực tế theo thời gian thực, tuyệt đối không hardcode cứng — vì tài khoản có thể bị hạ/mất gói bất ngờ khi bị quét, hoặc được nâng cấp từ gói Thường lên Plus / Pro / Ultra.

### 2.3. Theo dõi Token, Quota & Danh sách Model của từng tài khoản (Mục đích chính)
- **Hiển thị tài khoản đang hoạt động trên Antigravity:** Khi anh Tân đang sử dụng Antigravity bằng tài khoản nào, app tự động nhận diện và hiển thị nổi bật trạng thái **"Đang được sử dụng"** (Active) ngay trên tài khoản đó để anh biết chính xác mình đang dùng tài khoản nào.
- **Hiển thị đầy đủ các Model của gói:** Tài khoản nào đang sở hữu/khả dụng những model nào (ví dụ trên Antigravity: `Gemini 4 Neon`, `Gemini 4 Carbon`, `Gemini 4 Hydrogen`, `Orchestrator`, `Claude Opus 5.5`, `Claude Sonnet 5.5`...) thì hiển thị rõ danh sách model đó ngay trên từng tài khoản.
- Xem lượng **token đã sử dụng** cho **từng tài khoản** (theo model) và **tổng hợp nhiều tài khoản**.
- Theo dõi **quota còn lại** theo hai mốc thời gian:
  - Chu kỳ **5 giờ (5h)**.
  - Chu kỳ **1 tuần (1 week)**.
- Giúp anh Tân nhìn nhanh được **tài khoản nào còn quota, còn model nào** để chuyển sang dùng và tự điều chỉnh nhịp độ sử dụng.

### 2.4. Đánh dấu người đang sử dụng (Assignment / Tagging)
- Có cơ chế **đánh dấu / gắn nhãn người đang sử dụng** cho từng tài khoản (ví dụ: Anh Tân đang dùng, hoặc tên người khác đang mượn/dùng chung).
- Phân tách rõ nguồn tiêu hao: do máy của anh Tân dùng hay do người khác đang dùng.

### 2.5. Lưu trữ & Di chuyển Session / Chrome Profile
- Lưu lại thông tin phiên đăng nhập / cấu hình profile của từng tài khoản.
- Nhu cầu thực tế: khi cài lại Windows hoặc chuyển sang máy khác, có thể xuất dữ liệu để mở lại trên Chrome mà không phải nhập lại mật khẩu và xác thực điện thoại nhiều lần cho hàng loạt tài khoản.

---

## 3. Lưu ý quan trọng về Chính sách Google & Bảo mật (Bắt buộc cân nhắc khi thiết kế)

1. **Tránh vi phạm chính sách Google (ToS) & bị quét mất gói:**
   - **Không** tự động hóa hành vi đăng nhập trái phép, spam request, giả mạo thiết bị/fingerprint, hay bypass cơ chế bảo mật của Google.
   - **Không** chia sẻ/xuất cookie nhạy cảm hoặc token phiên đăng nhập qua lại giữa nhiều IP/thiết bị khác nhau một cách bất thường — Google có cơ chế phát hiện bất thường (Device Bound Session Credentials / kiểm tra IP & thiết bị), dễ dẫn đến khóa phiên, bắt xác minh lại hoặc vô hiệu hóa gói.
   - **Không** dùng endpoint nội bộ không chính thức để poll/scrape quota liên tục với tần suất cao.

2. **Lưu ý kỹ thuật về Chrome Profile trên Windows:**
   - Chrome trên Windows mã hóa cookie và mật khẩu đã lưu bằng **Windows DPAPI** (gắn chặt với tài khoản Windows và máy hiện tại). Vì vậy, copy thẳng thư mục `User Data` sang máy khác hoặc sau khi cài lại Windows thường không tự giải mã được cookie đăng nhập nếu không dùng cơ chế đồng bộ chính chủ của Chrome hoặc đăng nhập lại hợp lệ.
   - Khi sang bước thiết kế (`SPEC.md`), cần chọn giải pháp an toàn: ưu tiên quản lý thư mục Chrome profile (`--user-data-dir`) cục bộ, hỗ trợ mở nhanh đúng profile Chrome, kết hợp sao lưu metadata/cấu hình an toàn thay vì can thiệp trái phép vào session cookie.

3. **Mục đích sử dụng chuẩn:**
   - App tập trung vào **theo dõi, thống kê, gắn nhãn người dùng và điều phối sử dụng** (biết tài khoản nào còn quota, ai đang dùng, gói còn hạn bao lâu), đặt tính an toàn tài khoản lên hàng đầu.

---

## 4. Các điểm cần trao đổi thêm trước khi thiết kế & code
1. **Phạm vi dịch vụ theo dõi:** Dựa theo ảnh anh gửi (Antigravity với gói Google AI Pro và các model Gemini 4 / Claude 5.5), mình sẽ tập trung theo dõi quota & model của **Antigravity / Google AI** (hay có thêm Gemini web / Gemini API nào khác nữa không)?
2. **Cách lấy dữ liệu real-time an toàn:** Thống nhất cơ chế đồng bộ trạng thái gói, danh sách model và quota 5h / 1 tuần sao cho cập nhật đúng thực tế mà vẫn tuân thủ tần suất/chính sách an toàn, tránh bị Google quét.
3. **Hệ điều hành mục tiêu:** Chủ yếu chạy trên Windows (như máy hiện tại) hay cần cả macOS?
