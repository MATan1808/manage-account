# Tài liệu Thiết kế Kỹ thuật (SPEC) — Desktop App Quản lý Tài khoản Google & Antigravity

> **Chủ dự án:** Anh Tân  
> **Repository:** `git@github.com:MATan1808/manage-account.git`  
> **Ngày lập:** 2026-12-14  
> **Tham chiếu:** `docs/IDEA.md`, `docs/REQUIREMENTS.md`  
> **Trạng thái:** Chờ anh Tân duyệt để chuyển sang bước Lập kế hoạch & Code

---

## 1. Công nghệ đề xuất (Tech Stack)
- **Desktop Framework:** Electron + React + TypeScript + Vite
- **UI & Styling:** Tailwind CSS + Lucide Icons (giao diện tối/sáng gọn gàng, trực quan theo phong cách 9r)
- **Cơ sở dữ liệu cục bộ:** SQLite (`better-sqlite3`) lưu trực tiếp trên máy cá nhân (`%APPDATA%/manage-account/manage_account.db`)
- **Quản lý tiến trình & File:** Node.js (`child_process` để mở đúng Chrome Profile, `fs`/`chokidar` để theo dõi trạng thái cục bộ, `archiver`/AES-256 để đóng gói Export/Import)

---

## 2. Kiến trúc Đồng bộ Real-time & Nhận diện Antigravity (An toàn, Không Hardcode)

### 2.1. Nhận diện tài khoản đang sử dụng trên Antigravity (FR-03)
- App sử dụng **Local Read-Only Watcher** theo dõi file trạng thái/cấu hình cục bộ của Antigravity trên máy (ví dụ trong `%USERPROFILE%\.gemini\antigravity\`).
- Khi phát hiện anh Tân chuyển tài khoản trên Antigravity, app tự động cập nhật cờ `is_active_antigravity = true` cho tài khoản tương ứng và gắn badge **"Đang sử dụng (Anti)"** nổi bật trên Dashboard.

### 2.2. Đồng bộ Gói, Thời hạn, Model & Quota 5h / 1 tuần (FR-02, FR-04)
- **Không hardcode gói:** Trường `plan_tier` (`free` | `plus` | `pro` | `ultra`) và `billing_type` (`free` | `paid`) chỉ lưu cache từ lần đồng bộ gần nhất (`last_synced_at`). Mỗi lần đồng bộ đều ghi đè theo trạng thái thực tế mới nhất (phát hiện ngay khi tài khoản được nâng gói hoặc bị Google quét hạ/thu hồi gói).
- **Cơ chế đồng bộ an toàn (NFR-01):**
  - Đọc dữ liệu từ local state/session hợp lệ kết hợp refresh theo chu kỳ an toàn (mặc định 60–120 giây/lần khi app đang mở, kèm nút **Sync ngay** thủ công).
  - Có cơ chế **Rate-limit & Exponential Backoff** nếu gặp lỗi mạng hoặc giới hạn từ Google, tuyệt đối không spam request.
  - Nếu tài khoản bị thu hồi quyền hoặc hết phiên, chuyển trạng thái sang `needs_reauth` / `revoked` để cảnh báo anh Tân thay vì tiếp tục gọi liên tục.

---

## 3. Thiết kế Cơ sở dữ liệu (SQLite Local Schema)

### 3.1. Bảng `accounts`
| Cột | Kiểu | Mô tả |
|---|---|---|
| `id` | TEXT (PK) | UUID của bản ghi tài khoản |
| `email` | TEXT (UNIQUE) | Địa chỉ email Google |
| `display_name` | TEXT | Tên hiển thị |
| `plan_tier` | TEXT | `free` \| `plus` \| `pro` \| `ultra` (cập nhật real-time) |
| `billing_type` | TEXT | `free` \| `paid` |
| `plan_start_at` | DATETIME | Ngày tham gia gói |
| `plan_expires_at` | DATETIME | Ngày hết hạn / gia hạn gói |
| `is_active_antigravity` | INTEGER | `1` nếu đang được dùng trên Antigravity, `0` nếu không |
| `assigned_to` | TEXT | Tên người đang dùng (VD: `Anh Tân`, `Nhân viên A`...) |
| `chrome_profile_dir` | TEXT | Đường dẫn / tên thư mục Chrome Profile gắn với tài khoản |
| `status` | TEXT | `active` \| `needs_reauth` \| `revoked` \| `expired` |
| `notes` | TEXT | Ghi chú thêm |
| `last_synced_at` | DATETIME | Thời điểm đồng bộ real-time gần nhất |
| `created_at` / `updated_at` | DATETIME | Thời gian tạo & cập nhật |

### 3.2. Bảng `account_models`
| Cột | Kiểu | Mô tả |
|---|---|---|
| `id` | TEXT (PK) | UUID |
| `account_id` | TEXT (FK) | Liên kết tới `accounts.id` |
| `model_id` | TEXT | Mã model (VD: `gemini-4-neon`, `claude-opus-5-5`...) |
| `model_name` | TEXT | Tên hiển thị (VD: `Gemini 4 Neon Medium`) |
| `is_available` | INTEGER | `1` nếu gói hiện tại có quyền dùng model này |
| `quota_5h_used` | REAL | Mức đã dùng trong chu kỳ 5 giờ (%) hoặc token |
| `quota_5h_reset_at` | DATETIME | Thời điểm reset chu kỳ 5 giờ |
| `quota_1w_used` | REAL | Mức đã dùng trong chu kỳ 1 tuần (%) hoặc token |
| `quota_1w_reset_at` | DATETIME | Thời điểm reset chu kỳ 1 tuần |
| `updated_at` | DATETIME | Thời điểm cập nhật |

### 3.3. Bảng `usage_logs`
| Cột | Kiểu | Mô tả |
|---|---|---|
| `id` | TEXT (PK) | UUID |
| `account_id` | TEXT (FK) | Tài khoản tiêu hao |
| `model_id` | TEXT | Model sử dụng |
| `tokens_used` | INTEGER | Số token tiêu hao ghi nhận |
| `used_by` | TEXT | Người dùng tại thời điểm ghi nhận (`Anh Tân` / tên người khác) |
| `recorded_at` | DATETIME | Thời điểm ghi nhận |

---

## 4. Thiết kế Giao diện (UI Screens — Phong cách 9r)

1. **Màn hình chính (Dashboard — Mở app vào thẳng):**
   - **Top Summary Bar:** Hiển thị nhanh tổng số tài khoản, số tài khoản còn quota 5h/1w, tài khoản đang Active trên Antigravity, tổng token tiêu hao (tách riêng **Anh Tân dùng** vs **Người khác dùng**).
   - **Toolbar Lọc & Tìm kiếm:** Tìm theo email/tên người dùng; lọc theo gói (`Free`, `Plus`, `Pro`, `Ultra`), trạng thái (`Còn quota`, `Đang dùng trên Anti`, `Sắp hết hạn / Bị quét`), người giữ tài khoản.
   - **Danh sách tài khoản (Table / Card View):**
     - Badge nổi bật **"Đang sử dụng (Anti)"** cho tài khoản đang chạy trên Antigravity.
     - Thông tin gói real-time (`Free` / `Plus` / `Pro` / `Ultra` + `Paid`/`Free` + ngày hết hạn).
     - Thanh tiến trình **Quota 5h** và **Quota 1 tuần** kèm đồng hồ đếm ngược đến lúc reset.
     - Danh sách **Model khả dụng** của tài khoản (hiển thị dạng tags/chips trực quan).
     - Nhãn **Người đang sử dụng** (`assigned_to`) có thể sửa nhanh tại chỗ.
     - Nút thao tác nhanh: **Mở Chrome Profile**, **Sync ngay**, **Chi tiết / Sửa**, **Export**.
2. **Modal Thêm / Đăng nhập tài khoản:** Thêm tài khoản mới, gắn thư mục Chrome Profile có sẵn hoặc tạo profile mới, gắn người sử dụng.
3. **Modal Export / Import Profile & Backup:**
   - Chọn 1 hoặc nhiều tài khoản để xuất thành file backup (tùy chọn đặt mật khẩu mã hóa AES-256).
   - Khi Import sang máy mới / Windows mới cài lại: khôi phục danh sách tài khoản, cấu hình profile và hiển thị hướng dẫn mở từng Chrome profile một cách an toàn.

---

## 5. Lưu ý Kỹ thuật về Chrome Profile khi Đổi máy / Cài lại Windows
- Chrome trên Windows mã hóa cookie đăng nhập bằng **Windows DPAPI** (gắn chặt với tài khoản Windows và phần cứng máy cũ).
- Do đó, khi Export sang máy khác hoặc sau khi cài lại Windows:
  - App sẽ khôi phục toàn bộ **metadata tài khoản, lịch sử quota, nhãn người dùng, cấu hình Chrome profile (bookmarks, settings, extensions)** và hỗ trợ mở đúng cửa sổ Chrome profile đó chỉ bằng 1 click.
  - Nếu Google yêu cầu xác minh lại phiên đăng nhập trên máy mới (do đổi môi trường Windows/DPAPI), app sẽ thông báo rõ trạng thái `needs_reauth` để anh đăng nhập lại 1 lần hợp lệ, **không** can thiệp bẻ khóa DPAPI hay giả mạo thiết bị nhằm bảo vệ tài khoản không bị Google quét.
