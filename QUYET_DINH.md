# Các quyết định

## Luật
- Lặp thế lần 2 cảnh báo, lần 3 phân xử. Luật 2004 không ghi số lần nên đây là quy ước của app.
- Đếm 50 nước không ăn quân là 100 lượt liên tiếp. Bỏ qua chi tiết Điều 12c về việc nước chiếu chỉ được tính tối đa 5 nước.
- Nước vừa chiếu vừa dọa bắt được tính là nước chiếu, không tính là nước đuổi.
- Bộ phân xử lặp nước khớp thư viện pyffish ở 99,5% của 16.500 chu kỳ ngẫu nhiên. Các ca lệch là căn giả và "một chiếu một bắt", ở đó app theo Luật Cờ Tướng Việt Nam.
- Bốn, năm Tốt cùng cột ghi theo số thứ tự từ trước ra sau: `B(2)-6`, "Tốt thứ 2 bình 6". Hai cột đều có từ hai Tốt trở lên thì ghi thêm cột: `Bt5.1`, "Tốt trước cột 5 tiến 1".

## Máy đánh
- Tự viết, không dùng mã của Pikafish hay Stockfish.
- Kết quả tự đấu 40 ván, đổi bên, mức trên thắng mức dưới: 2 hơn 1 là 89%, 3 hơn 2 là 94%, 4 hơn 3 là 97,5%, 5 hơn 4 là 97,5%, 6 hơn 5 là 100%. Khi thử, mức 6 bị giới hạn 1,2 triệu nút mỗi nước để lặp lại được.
- Trong cây tìm kiếm chỉ xét chiếu mãi. Đuổi bắt mãi được xét ở nước gốc bằng bộ luật đầy đủ.

## Giao diện
- Quân Đen là mặt sơn tối chữ sáng, quân Đỏ là mặt gỗ chữ son, nên phân biệt được khi không nhìn ra màu.
- Kiểu quân thứ ba vẽ chính cách đi của quân thay cho hình con vật, để người mới nhìn là biết đi thế nào.
- Bản 0.2 không hiện nút đấu online vì phần đó chưa làm.
- Ván với máy: đồng hồ dừng khi app xuống nền. Ván online sau này sẽ không dừng.
- Hết giờ rồi bấm Đi lại thì mỗi bên có ít nhất 1 phút để chơi tiếp.

## Android
- Cần Android System WebView 88 trở lên. Cũ hơn thì hiện trang hướng dẫn cập nhật.
- Bản debug có mã app riêng (`.thu`) để cài song song với bản chính.
- Phần PWA để sang Giai đoạn 3, khi có địa chỉ web thật.
