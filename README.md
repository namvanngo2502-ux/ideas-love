# Hẹn Hò Bí Mật

Web nhỏ cho hai người. Mỗi người ra đề hẹn hò theo từng ngày trong tuần, web tự sinh 5 gợi ý, người kia mở dần từng gợi ý để đoán. Đoán càng sớm càng nhiều sao, đoán trúng thì nhận phần thưởng.

## Cấu trúc

| File | Vai trò |
|---|---|
| `index.html` | Toàn bộ giao diện, không cần build |
| `api/ideas.js` | API chạy trên Vercel, lưu dữ liệu vào Upstash Redis |
| `test.js` | Kiểm thử API bằng Redis giả: `node test.js` |
| `.env.example` | Các biến môi trường cần có |

Đáp án và phần thưởng nằm trên server, chỉ gửi cho người đoán sau khi họ đoán trúng.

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

## Deploy lên Vercel (gói Hobby miễn phí)

1. Đăng nhập vercel.com bằng GitHub.
2. **Add New → Project**, chọn repo vừa tạo, giữ mặc định, bấm **Deploy**.
3. Vào dự án, mở tab **Storage**, tạo **Upstash Redis** (gói Free) và kết nối vào dự án. Vercel tự thêm `KV_REST_API_URL` và `KV_REST_API_TOKEN`.
4. Vào **Settings → Environment Variables**, thêm `COUPLE_CODE` với mã cặp đôi bạn chọn (dài, khó đoán).
5. Vào tab **Deployments**, bấm **Redeploy** để các biến có hiệu lực.
6. Mở link `*.vercel.app`, hai người cùng nhập mã. Một người chọn "Người A", người kia chọn "Người B".

Tên nút trên Vercel có thể thay đổi theo thời gian. Gói Hobby dành cho dùng cá nhân, phi thương mại.

## Lưu ý

- Ai biết mã cặp đôi và link đều vào được. Hãy đặt mã dài và đừng đăng link công khai.
- Hai người phải chọn khác nhau (A và B). Mỗi người ra một đề mỗi ngày.
- Web hỏi lại server mỗi 6 giây để cập nhật, không phải realtime.
- Đổi múi giờ bằng biến `TZ_OFFSET_HOURS` nếu không ở Việt Nam.
