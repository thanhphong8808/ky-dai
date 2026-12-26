# Hướng dẫn

## Cài app trên điện thoại
1. Mở trang Releases của repo này trên điện thoại, bấm vào file `KyDai-....apk` mới nhất để tải.
2. Mở file vừa tải. Nếu Android hỏi, cho phép cài app từ nguồn này.
3. Bản sau cài đè lên bản trước, không mất ván đang dở và tiến độ học.

## Khóa ký
Khóa ký không nằm trong repo. Mất khóa thì không phát hành được bản cập nhật cài đè, nên hãy cất file khóa và mật khẩu ở nơi an toàn.

Quy trình phát hành hiện tại:
1. Đẩy code lên `main`. GitHub Actions test, build và chơi thử trên máy ảo, rồi đưa APK chưa ký lên nhánh `ci-apk`.
2. APK được ký ngoài GitHub bằng khóa riêng rồi đẩy lên nhánh `signed`.
3. GitHub Actions kiểm tra chữ ký, chạy thử đúng file đó trên máy ảo rồi phát hành ở mục Releases.
