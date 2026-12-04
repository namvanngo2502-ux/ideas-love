# Hẹn Hò Bí Mật

Web nhỏ cho hai người, có hai phần:

- **Hẹn hò:** mỗi người ra đề hẹn hò theo từng ngày trong tuần, web tự sinh 5 gợi ý, người kia mở dần từng gợi ý để đoán. Đoán càng sớm càng nhiều sao, đoán trúng thì nhận phần thưởng.
- **Tâm trạng:** phiếu check-in 10 câu mỗi ngày (lo lắng, suy nghĩ lặp lại, tập trung, hứng thú, năng lượng, giấc ngủ, cơ thể, yếu tố kích hoạt, cảm giác được lắng nghe, an toàn với bản thân). Web tính chỉ số ổn định 0–100, vẽ biểu đồ 30 ngày và so sánh 7 ngày gần nhất với 7 ngày trước để thấy sự cải thiện.

## Cấu trúc

| File | Vai trò |
|---|---|
| `index.html` | Toàn bộ giao diện, không cần build |
| `api/ideas.js` | API chạy trên Vercel, lưu dữ liệu vào Upstash Redis |
| `test.js` | Kiểm thử API và logic tính điểm bằng Redis giả: `node test.js` |
| `.env.example` | Các biến môi trường cần có |

## Đưa lên GitHub

1. Vào github.com, bấm **New repository**, đặt tên (ví dụ `hen-ho-bi-mat`), chọn **Private**, bấm **Create**.
2. Bấm **uploading an existing file**, kéo thả toàn bộ file trong thư mục này (giữ nguyên thư mục `api`), rồi **Commit changes**.

Hoặc dùng dòng lệnh:

```bash
git init && git add . && git commit -m "Hẹn Hò Bí Mật"
git branch -M main
git remote add origin https://github.com/<tên-bạn>/hen-ho-bi-mat.git
git push -u origin main
```

Hãy để repo ở chế độ **Private**. Dự án chứa dữ liệu cá nhân khi chạy, và tuyệt đối không commit file `.env`.

## Deploy lên Vercel (gói Hobby miễn phí)

1. Đăng nhập vercel.com bằng GitHub.
2. **Add New → Project**, chọn repo vừa tạo, giữ mặc định, bấm **Deploy**.
3. Vào dự án, mở tab **Storage**, tạo **Upstash Redis** (gói Free) và kết nối vào dự án. Vercel tự thêm biến kết nối Redis.
4. Vào **Settings → Environment Variables**, thêm hai biến:
   - `CODE_A`: mã đăng nhập của Người A.
   - `CODE_B`: mã đăng nhập của Người B (khác `CODE_A`, dài và khó đoán).
   Mỗi biến bật cho môi trường **Production**.
5. Vào tab **Deployments**, bấm **Redeploy** để các biến có hiệu lực.
6. Mở link `*.vercel.app`, mỗi người nhập mã của mình. Web tự biết bạn là A hay B theo mã.

Nếu mở `/api/ideas` mà thấy lỗi 500, nội dung lỗi sẽ nói rõ thiếu gì (URL Redis, token Redis hoặc mã đăng nhập).

Tên nút trên Vercel có thể thay đổi theo thời gian. Gói Hobby dành cho dùng cá nhân, phi thương mại.

## Quyền riêng tư của tab Tâm trạng

- Mỗi check-in mặc định chỉ người điền xem được. Người kia chỉ thấy check-in mà người điền tick **Chia sẻ**.
- Câu 10 (an toàn với bản thân) và ghi chú của câu 10 có ô tick riêng. Không tick thì người kia không thấy, kể cả khi đã chia sẻ phần còn lại.
- Việc che giấu nằm ở server, nên nó chỉ đáng tin khi mỗi người có mã riêng. Nếu chỉ đặt `COUPLE_CODE` dùng chung, tab Tâm trạng bị khoá và báo cần cài `CODE_A`, `CODE_B`.
- Dữ liệu lưu trong Redis không mã hoá. Ai vào được tài khoản Vercel hoặc Upstash của bạn đều đọc được. Hãy bảo vệ các tài khoản đó bằng xác thực hai bước.
- Câu 10 không được tính vào chỉ số cải thiện. Khi ai đó chọn "có suy nghĩ thoáng qua", "lặp lại" hoặc "có ý định hoặc kế hoạch", web hiện ngay thông tin hỗ trợ: 115 (cấp cứu), Ngày Mai 096 306 1414, HOPE 0865 044 400. Giờ hoạt động của các đường dây có thể thay đổi, hãy kiểm tra lại định kỳ và sửa trong `index.html` (hằng `LINES`) nếu cần.
- Công cụ này giúp hai người quan sát và trao đổi. Nó không chẩn đoán và không thay thế bác sĩ hay chuyên gia sức khỏe tâm thần.

## Cách tính chỉ số

- Câu 1, 2, 3, 7: điểm càng cao càng tệ, nên được đảo chiều. Câu 4, 5, 6, 9: điểm càng cao càng tốt. Câu 8 và 10 không tính điểm.
- Chỉ số ngày = trung bình các câu đã trả lời, quy về 0–100. Bỏ qua câu nào cũng được.
- So sánh tuần cần ít nhất 3 ngày check-in ở mỗi tuần. Thay đổi từ 7 điểm trở lên mới tính là tốt lên hay kém đi (từng câu: từ 0,3 điểm trên thang 0–4).
- Nếu trong 14 ngày gần nhất có ít nhất 7 ngày check-in và chỉ số trung bình dưới 50, web nhắc nên cân nhắc gặp chuyên gia. Đây chỉ là gợi ý, không phải chẩn đoán. Ngưỡng nằm trong hàm `lowStretch` ở `index.html`.

## Lưu ý khác

- Hai người mỗi ngày chỉ ra một đề hẹn hò. Check-in tâm trạng cũng một lần mỗi ngày, có thể điền bù cho ngày đã qua.
- Web hỏi lại server mỗi 15 giây khi đang mở, không phải realtime. Việc này giữ số lượt gọi Redis ở mức thấp cho gói miễn phí.
- Đổi múi giờ bằng biến `TZ_OFFSET_HOURS` nếu không ở Việt Nam.
