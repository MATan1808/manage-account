# Lịch sử Thay đổi (Changelog)

## v1.8.2 (2026-12-16)
- [IMPROVE] Tinh chỉnh giao diện theo chuẩn **Unslop & UI/UX Pro Max**: bỏ colored shadow/gradient trên thẻ, chuẩn hóa bảng màu trung tính, chuyển tiêu đề bảng sang Sentence case, thêm `tabular-nums` cho toàn bộ số liệu, nới cột tên model tránh cụt chữ (`196px`) và phân cấp lại nút trên Header.

## v1.8.1 (2026-12-16)
- [IMPROVE] Hiển thị **Bảng giá chi tiết từng Model** (`Gemini 4 Hydrogen`, `Gemini 4 Carbon`, `Gemini 4 Neon`, `Orchestrator`, `Claude Sonnet 5.5`, `Claude Opus 5.5`) gồm giá Input / Output / Trung bình ($/1M tokens) và nguồn giá Live API.

## v1.8.0 (2026-12-16)
- [NEW] Tích hợp **Pricing Service** (`electron/pricingService.ts`) tự động kéo đơn giá token mới nhất từ OpenRouter Public API (`https://openrouter.ai/api/v1/models`) kèm nút **Cập nhật giá API** và fallback chuẩn 2026.
- [NEW] Tính tổng dồn **Token & Chi phí USD** cho **1 ngày (Hôm nay)**, **7 ngày**, **30 ngày**, theo nhóm model và từng tài khoản trên Dashboard `Usage & Token`.

## v1.7.0 (2026-12-16)
- [NEW] Nâng cấp tab **Usage & Token Analytics** thành Dashboard trực quan chuẩn 9Router (`electron/db.ts` -> `getUsageAnalytics`, `src/components/UsageTable.tsx`):
  - KPI **Hôm nay**, **Tổng 7/14/30 ngày**, **Trung bình/ngày**.
  - **Biểu đồ cột tiêu hao theo từng ngày** (tách màu **Anh Tân** vs **Người khác**).
  - **Phân bổ theo nhóm Model** và **Nhật ký tiêu hao theo ngày/giờ**.

## v1.6.0 (2026-12-14)
- [NEW] Thêm tính năng **Quản lý Chủ Farm & Member (Google Family)**: tab **Quản lý Farm** (`src/components/FarmView.tsx`), vai trò `Chủ Farm / Member` trong DB và nút **Quét Family** mở `families.google.com` tự nhận diện Chủ Farm + danh sách Member và tự động liên kết với các tài khoản sẵn có trong app.

## v1.5.3 (2026-12-14)
- [NEW] Tự động đối chiếu email tài khoản với 20+ Chrome Profiles cục bộ (`Local State`) khi khởi động, khi nhập từ 9Router và khi bấm `Đồng bộ tất cả` để tự điền sẵn cột `CHROME PROFILE` và hiện nút mở Chrome Profile ngay.
- [IMPROVE] Chuyển nút Quả địa cầu (`Phiên Google`) sang mở `https://myaccount.google.com/` thay vì mở Gemini.

## v1.5.2 (2026-12-14)
- [NEW] Hỗ trợ lưu kèm `refreshToken` được mã hóa AES-256-GCM trong file backup `.macc` (chỉ lưu khi đặt mật khẩu) và tự động đồng bộ lại toàn bộ quota 5h/Weekly ngay khi Import sang máy mới hoặc sau khi cài lại Windows.

## v1.5.1 (2026-12-14)
- [IMPROVE] Tách biệt hoàn toàn giao diện 3 tab: **Quota Tracker** (lưới thẻ 2 cột), **Accounts** (bảng quản lý gói, hạn dùng, người giữ & Chrome Profile), và **Usage & Token** (4 thẻ tổng quan + bảng thống kê tiêu hao token).

## v1.5.0 (2026-12-14)
- [NEW] Tự động ghi nhận lượng token tiêu hao vào `usage_logs` (tách riêng **Anh Tân** vs **Người khác**) mỗi khi `%` quota giảm giữa các lần đồng bộ.
- [NEW] Bổ sung nút **Nhập từ 9Router** (`electron/nineRouterImport.ts`) đọc trực tiếp tài khoản & token Antigravity từ `%APPDATA%\9router\db\data.sqlite`.
- [IMPROVE] Thêm sắp xếp (`Mặc định`, `Còn nhiều quota nhất`, `Sắp reset sớm nhất`) và đồng hồ đếm ngược `Auto-refresh (90s)`.

## v1.4.3 (2026-12-14)
- [IMPROVE] Hiển thị rõ `Paid` / `Free` ngay trên badge gói của từng thẻ (`Pro · Paid`, `Pro · Free`, `Free · Free`), giữ nguyên nhãn `billing_type` khi đồng bộ quota real-time và bổ sung bộ lọc `Paid & Free`.

## v1.4.2 (2026-12-14)
- [NEW] Tự động liên kết với Antigravity trên máy qua `%APPDATA%\Antigravity\app_storage.json` (`agy.onboarding.lastLoginUsername`): khi anh đổi tài khoản trên Antigravity, app tự động bắt đúng email và chuyển badge `Active Anti` theo thời gian thực.

## v1.4.1 (2026-12-14)
- [FIX] Lưu và hiển thị chính xác 100% các `quota_buckets` thực tế do API Google `retrieveUserQuotaSummary` trả về cho từng tài khoản (không tự gán dòng `5h` mặc định cho các tài khoản Free chỉ có gói `Weekly`).

## v1.4.0 (2026-12-14)
- [IMPROVE] Thiết kế lại toàn bộ giao diện theo đúng bố cục **9Router Quota Tracker**: Sidebar trái (`Quota Tracker`, `Accounts`, `Usage & Token`, `Backup`), lưới thẻ 2 cột, mỗi thẻ hiển thị từng dòng quota (`Gemini (5h)`, `Claude & GPT (5h)`, `Gemini (Weekly)`, `Claude & GPT (Weekly)`) kèm thanh tiến trình màu, `%` còn lại và đồng hồ đếm ngược reset (`in Xh Ym`).

## v1.3.0 (2026-12-14)
- [NEW] Tích hợp sẵn cấu hình OAuth Google Antigravity của **9Router** (`electron/antigravityQuota.ts`), mở Chrome đăng nhập ngay 1 click không cần tự điền Client ID.
- [NEW] Kết nối trực tiếp API real-time `retrieveUserQuotaSummary` để lấy gói thực tế (`Pro` / `Free`), phần trăm quota **5 giờ** & **1 tuần** cho từng nhóm model (`Claude`, `Gemini`) và thời điểm reset.

## v1.2.0 (2026-12-14)
- [NEW] Xây dựng luồng **Connect Google / Antigravity** chuẩn phong cách **9Router** (`electron/oauthServer.ts`, `src/components/ConnectModal.tsx`): Local OAuth2 PKCE Callback Server (`http://127.0.0.1:<port>/callback`), mở đúng Chrome Profile để chọn tài khoản 1 click, kèm Step 1 Copy URL & Step 2 Paste Callback URL thủ công.
- [NEW] Thêm cấu hình `OAuth Client ID / Client Secret` lưu trong `app_settings` (SQLite) và bổ sung unit test cho OAuth2 PKCE helpers.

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
