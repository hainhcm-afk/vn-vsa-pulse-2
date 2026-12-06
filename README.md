# VN-VSA Pulse

Ứng dụng di động theo dõi chứng khoán Việt Nam (HOSE, HNX, UPCOM) thời gian thực và nhận diện 8 mẫu hình **VSA (Volume Spread Analysis)** kinh điển.

## 1. Cài đặt & chạy thử trên máy
```bash
npm install
npx expo start
```

## 2. Đẩy mã nguồn lên GitHub
```bash
git init
git add .
git commit -m "Initial commit: VN-VSA Pulse app"
git branch -M main
git remote add origin https://github.com/<TEN-TAI-KHOAN>/vn-vsa-pulse.git
git push -u origin main
```

## 3. Tạo file APK cài trực tiếp lên điện thoại Android (EAS Build)
Không cần cài Android Studio trên máy tính:
```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```
Sau khi build xong (khoảng 5–10 phút), EAS sẽ trả về đường dẫn và mã QR để tải trực tiếp file `.apk` về điện thoại Android.

## 4. Tự động build APK trên GitHub Actions
1. Tạo token trên https://expo.dev/settings/access-tokens
2. Vào GitHub Repo -> **Settings** -> **Secrets and variables** -> **Actions** -> thêm secret tên `EXPO_TOKEN`.
3. Mỗi lần push lên nhánh `main` (hoặc bấm **Run workflow**), GitHub Actions sẽ tự động kích hoạt build `.apk` trên EAS.
