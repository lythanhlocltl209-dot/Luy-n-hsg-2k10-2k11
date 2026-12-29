# LTL · HSG Toán — Lý Vân Phong – LTL

Ứng dụng web luyện thi và quản lý đề thi Học sinh giỏi môn Toán tự luận 10 câu (thang điểm 20,0), hỗ trợ **Kho đề** và **Kho luyện tập** tách biệt, tự chấm biểu điểm 0,25đ, in A4 / cách dòng, mã QR, lịch mở–đóng đề và đồng bộ **Firebase Cloud**.

## Chế độ hoạt động

- **Không cần cấu hình `.env`**: ứng dụng tự động chạy ở chế độ `localStorage` để dùng thử ngay trên một máy.
- **Có cấu hình `VITE_FIREBASE_*`**: ứng dụng tự động chuyển sang đồng bộ thời gian thực với **Firebase Authentication** và **Cloud Firestore** (khóa tài khoản đẩy học sinh ra tức thì, tách riêng đề thi và đáp án).

## Hướng dẫn tạo project Firebase & triển khai bảo mật

1. Truy cập [Firebase Console](https://console.firebase.google.com/) và bấm **Add project** để tạo project mới.
2. Vào **Build → Authentication → Sign-in method**, bật nhà cung cấp **Email/Password** (hệ thống tự ánh xạ tài khoản `hs01` thành email nội bộ `hs01@ltl-hsg.local` để học sinh chỉ cần nhập Tên đăng nhập + Mật khẩu).
3. Vào **Build → Firestore Database → Create database** (chọn vùng gần nhất như `asia-southeast1`).
4. Mở tab **Rules** của Firestore, dán toàn bộ nội dung file `firestore.rules` trong thư mục gốc dự án rồi bấm **Publish**.
5. Vào **Project Settings → General → Your apps**, thêm một ứng dụng **Web (`</>`)**, sao chép cấu hình vào file `.env.local` (dựa trên `.env.example`):

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

6. Tạo tài khoản Giáo viên / Admin đầu tiên:
   - Trong **Authentication → Users**, thêm user với email `<ten-admin>@ltl-hsg.local` (ví dụ `admin@ltl-hsg.local`) và mật khẩu mạnh.
   - Sao chép `User UID` vừa tạo.
   - Trong **Firestore Database**, tạo collection `users` với document ID là chính `UID` đó và các trường:
     - `username`: `"admin"` (string)
     - `fullName`: `"Lý Vân Phong"` (string)
     - `role`: `"admin"` (string)
     - `status`: `"active"` (string)
     - `createdAt`: `"2026-03-01"` (string)
7. Sau khi đăng nhập bằng tài khoản `admin`, vào **Quản trị → Tài khoản** để tạo tài khoản học sinh trực tiếp, hoặc khóa/mở tài khoản theo thời gian thực.

## Cấu trúc dữ liệu Firestore

- `users/{uid}`: hồ sơ tài khoản, vai trò (`admin` | `student`) và trạng thái (`active` | `locked`).
- `exams/{examId}`: chỉ lưu đề bài, metadata, lịch mở/đóng (`startTime`, `endTime`, `endTimeTs`, `autoUnlockAfterClose`), **không chứa đáp án**.
- `exam_solutions/{examId}`: lưu riêng gợi ý, đáp án cuối, lời giải chi tiết, biểu điểm 0,25đ và mở rộng/bẫy.
- `submissions/{examId}_{uid}`: tiến độ, ghi chú nháp, điểm tự chấm, thời gian làm và số lần rời tab.
- `settings/auth`: cấu hình mặc định khi học sinh tự đăng ký (`defaultSignupStatus`: `"locked"` chờ giáo viên duyệt hoặc `"active"` mở ngay).

## Triển khai GitHub Pages

1. Đặt `VITE_BASE_PATH=/<ten-repo>/` trong workflow build (hoặc `.env.production`).
2. Chạy `npm run build` và xuất thư mục `dist/`. Toàn bộ logo, watermark, favicon, `manifest.webmanifest` và tệp dữ liệu đều tự động chuẩn hóa theo `VITE_BASE_PATH` (fallback `/`) để không lỗi 404.
