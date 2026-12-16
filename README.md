# Hẹn Hò Bí Mật

Web nhỏ cho hai người, có hai phần:

- **Xưng hô mặc định:** Người A là "vợ iu", Người B là "chồng". Chữ "bạn" trong giao diện tự đổi thành vai của người đang dùng ("Hôm nay vợ iu chưa check-in"), còn "người ấy" đổi thành tên đã đặt (chưa đặt thì dùng vai của người kia). Các chữ "mình" nghĩa là "tôi" hoặc "chúng mình" giữ nguyên. Lời nhắn do người dùng gõ không bị đổi.
- **Tổng quan:** trang mở đầu sau khi đăng nhập, gom kết quả của các tab vào một chỗ (đề đang chờ đoán, sao và quà, check-in của hai người kèm so sánh tuần, nhật ký của riêng bạn, tin chưa đọc, sự kiện sắp tới). Mỗi thẻ có nút Mở để vào tab chi tiết. Trang chỉ dùng dữ liệu mà bạn vốn được xem, nên nhật ký của người kia và check-in chưa được chia sẻ không hiện ở đây.
- **Hẹn hò:** mỗi người ra đề hẹn hò theo từng ngày trong tuần, web tự sinh 5 gợi ý, người kia mở dần từng gợi ý để đoán. Đoán càng sớm càng nhiều sao, đoán trúng thì nhận phần thưởng.
- **Tâm trạng:** phiếu check-in mỗi ngày, gồm lo lắng, suy nghĩ lặp lại, tập trung, hứng thú với từng sở thích (nghe nhạc, xem phim, mua sắm, đi dạo, du lịch, gọi cho gia đình), hứng thú với dự định sắp tới, năng lượng, giấc ngủ, ăn uống, thèm ăn, cơ thể, yếu tố kích hoạt (chọn nhiều), cảm giác được lắng nghe và câu an toàn. Có thêm **bánh xe tâm trạng** theo ngày (mỗi đỉnh là một thành phần, cánh càng dài càng tốt, nét đứt là trung bình 7 ngày trước đó, kèm dòng tóm tắt thành phần cao hoặc thấp hơn thường lệ). Biểu đồ 30 ngày có một đường cho mỗi thành phần (bấm tên ở chú thích để ẩn hoặc hiện, chạm một ngày để xem điểm từng thành phần), so sánh 7 ngày gần nhất với 7 ngày trước, và gửi lời động viên kèm mức thay đổi so với lần check-in trước.
- **Lời nhắn:** hai người nhắn cho nhau (tối đa 300 ký tự), có câu gợi ý sẵn, có huy hiệu tin chưa đọc.
- **Cài đặt:** đặt tên cho Người A và Người B, bật tự động chia sẻ check-in cho người kia theo dõi, chỉnh sửa toàn bộ câu hỏi và các mức trả lời.

- **Pop-up khi vào:** mỗi lần nhập mã, web hiện pop-up đếm ngược sự kiện sắp tới (do người kia thêm trong Cài đặt, có thể kèm giờ) và phát một bài hát nghe thử, mỗi lần truy cập một bài khác nhau, theo chủ đề sự kiện (không có sự kiện thì chủ đề tình yêu).

## Nhạc hằng ngày

Dùng **iTunes Search API** của Apple (kho nhạc US, chọn theo gu EDM, house Âu Mỹ, thể loại lấy ngẫu nhiên từ danh sách `TASTES` ở `api/ideas.js`): miễn phí, không cần khoá, có bản nghe thử 30 giây, giới hạn khoảng 20 lượt mỗi phút. Máy chủ (`api/ideas.js`, hàm `music`) gọi API này, lưu bộ nhớ đệm 12 giờ và chọn bài theo số ngẫu nhiên mà trình duyệt gửi lên mỗi lần vào web. Theo điều khoản của Apple, bản nghe thử chỉ được phát trực tuyến (không tải về), phải ghi nguồn "iTunes" và nên dẫn link nghe đầy đủ. Pop-up hiện không còn dòng ghi nguồn theo yêu cầu của chủ dự án, hãy thêm lại nếu bạn công khai web. Trình duyệt có thể chặn tự phát nhạc khi mở lại web đã lưu mã, lúc đó bấm nút "Phát nhạc". Nếu iTunes không trả về bài nào, pop-up vẫn hiện bình thường, không có nhạc.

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

- Mỗi check-in mặc định chỉ người điền xem được. Người kia chỉ thấy check-in mà người điền tick **Chia sẻ**, hoặc khi người điền bật tự động chia sẻ trong Cài đặt. Quyền chia sẻ luôn thuộc về người điền.
- Câu an toàn và ghi chú của câu đó có ô tick riêng. Không tick thì người kia không thấy, kể cả khi đã chia sẻ phần còn lại.
- Việc che giấu nằm ở server, nên nó chỉ đáng tin khi mỗi người có mã riêng. Nếu chỉ đặt `COUPLE_CODE` dùng chung, tab Tâm trạng bị khoá và báo cần cài `CODE_A`, `CODE_B`.
- Dữ liệu lưu trong Redis không mã hoá. Ai vào được tài khoản Vercel hoặc Upstash của bạn đều đọc được. Hãy bảo vệ các tài khoản đó bằng xác thực hai bước.
- Câu an toàn không được tính vào chỉ số cải thiện. Khi ai đó chọn "có suy nghĩ thoáng qua", "lặp lại" hoặc "có ý định hoặc kế hoạch", web hiện ngay thông tin hỗ trợ: 115 (cấp cứu), Ngày Mai 096 306 1414, HOPE 0865 044 400. Giờ hoạt động của các đường dây có thể thay đổi, hãy kiểm tra lại định kỳ và sửa trong `index.html` (hằng `LINES`) nếu cần.
- Công cụ này giúp hai người quan sát và trao đổi. Nó không chẩn đoán và không thay thế bác sĩ hay chuyên gia sức khỏe tâm thần.

## Tư vấn bằng AI sau check-in (tuỳ chọn)

- Thêm biến môi trường `OPENAI_API_KEY` trên Vercel (khoá của bạn từ platform.openai.com, **không** ghi vào mã nguồn hay GitHub) rồi Redeploy. Có thể đặt thêm `OPENAI_MODEL` (mặc định `gpt-4o-mini`). Không có khoá thì tính năng ẩn hoàn toàn.
- Mỗi người tự bật trong **Cài đặt → Tư vấn bằng AI**, hoặc ngay trên thẻ gợi ý sau check-in. Mặc định tắt.
- Sau khi lưu check-in, AI đưa ra **nhận xét tình trạng, nguyên nhân có thể và gợi ý nên thử**. Đây chỉ là gợi ý tham khảo, không phải chẩn đoán.
- Dữ liệu gửi tới OpenAI chỉ gồm điểm số các thành phần (0 đến 4), trung bình 7 ngày trước và tên các yếu tố kích hoạt. Không gửi tên, ghi chú, câu an toàn hay lời nhắn. Khoá API chỉ nằm ở máy chủ.
- Nếu câu an toàn có dấu hiệu nguy cơ, web **không dùng AI** mà hiện hướng dẫn tìm hỗ trợ trực tiếp.
- Kết quả lưu lại theo từng ngày và chỉ người check-in xem được, kể cả khi đã chia sẻ check-in. Mỗi người tối đa 5 lượt mỗi ngày để kiểm soát chi phí. Có `vercel.json` đặt thời gian tối đa cho hàm là 30 giây.

## Thời tiết và chất lượng không khí

- Mỗi người vào **Cài đặt → Vị trí thời tiết**, nhập tên thành phố. Thẻ thời tiết hiện ở đầu mọi tab: nhiệt độ, độ ẩm, khả năng mưa, giờ địa phương của nơi đó và chỉ số AQI. Tự làm mới mỗi 15 phút khi đang mở web.
- Thời tiết và tìm địa điểm dùng **Open-Meteo** (miễn phí, không cần khoá). AQI dùng **IQAir AirVisual**: tạo khoá miễn phí (gói Community) rồi thêm biến môi trường `IQAIR_KEY` trên Vercel và Redeploy. Có thể thêm nguồn thứ hai là **OpenWeatherMap** (Air Pollution API, gói miễn phí): thêm biến `OPENWEATHER_KEY`. Vì OpenWeatherMap chỉ trả thang 1 đến 5 kèm nồng độ bụi, web đổi PM2.5 sang AQI thang US để cùng thang với nguồn khác. Thứ tự ưu tiên: IQAir, OpenWeatherMap, Open-Meteo. Nguồn nào thiếu khoá hoặc lỗi thì tự chuyển sang nguồn kế tiếp, tên nguồn đang dùng hiện khi rê chuột vào chỉ số AQI.
- Máy chủ lưu bộ nhớ đệm 15 phút theo toạ độ để không vượt giới hạn lượt gọi của gói miễn phí.
- Vị trí chỉ là tên thành phố và toạ độ làm tròn, mỗi người một vị trí riêng, bỏ vị trí bất cứ lúc nào trong Cài đặt.

## Nhật ký khuyết điểm (tab Nhật ký)

- Mỗi người ghi lỗi của mình: mô tả, nhóm, tần suất lặp lại, mức độ lỗi, bài học rút ra và trạng thái (chưa khắc phục, đang sửa, đã khắc phục).
- **Riêng tư tuyệt đối**: server chỉ trả nhật ký cho đúng người viết, người kia không thấy. Cũng cần `CODE_A` và `CODE_B` riêng như tab Tâm trạng.
- Ô **Lỗi hôm nay** là dropdown gồm các lỗi bạn đã từng ghi (lỗi hay gặp lên đầu) và mục **Khác (tự điền)**. Lỗi mới điền xong sẽ tự thêm vào danh sách cho những lần sau. Có thêm ô **Mô tả lỗi**. Form không còn ô trạng thái (mặc định là chưa khắc phục); đổi sang đang sửa hoặc đã khắc phục ngay trên từng mục trong danh sách nhật ký.
- Tần suất có mục **Khác (tự điền)**: gõ tần suất của bạn (ví dụ "2 lần mỗi tuần") và chọn mức gần nhất để tính điểm. Mỗi lỗi có thể ghi thêm **hình phạt** (chọn sẵn hoặc tự điền).
- Sau khi ghi lỗi, ghi ngày không mắc lỗi hoặc đổi lỗi sang "đã khắc phục", web hiện pop-up động viên (lời viết sẵn của ứng dụng, không phải của người ấy), kèm so sánh với tuần trước.
- **Lịch 30 ngày** (heatmap) màu theo ngày: xanh là dưới 3 lỗi nhẹ hoặc ngày không mắc lỗi; vàng là 1 lỗi mức vừa hoặc từ 3 lỗi nhẹ; cam là từ 2 lỗi mức vừa; đỏ là có lỗi nặng. Lỗi nhẹ nhưng lặp lại thường xuyên được tính là mức vừa. Có thống kê số ngày mỗi màu. Bấm một ngày, hoặc chọn ngày trong ô lọc ở phần Nhật ký, để xem chi tiết lỗi của ngày đó. Danh sách mặc định chỉ hiện 8 mục mới nhất, có nút Xem thêm.
- Điểm mỗi lỗi = (tần suất + 1) × (mức độ + 1), điểm cả ngày = tổng × 4, tối đa 100. Thấp hơn là tốt hơn.
- Ngày không ghi gì **không** được tính là ngày tốt. Nếu thật sự không mắc lỗi, bấm "Hôm nay không mắc lỗi" để ngày đó được tính là 0 điểm.
- So sánh tuần này với tuần trước chỉ hiện khi mỗi tuần có ít nhất 3 ngày đã ghi. Chênh từ 10 điểm trở lên mới tính là cải thiện hoặc nặng hơn.

## Cách tính chỉ số

- Mọi câu thang điểm đều xếp từ tiêu cực (mức 0) đến tích cực (mức 4), nên điểm càng cao càng tốt. Khi chỉnh câu hỏi hãy giữ đúng thứ tự này, nếu không chỉ số sẽ sai.
- Các câu cùng nhóm được gộp thành một "mặt": 6 sở thích là một mặt "Hứng thú", ăn uống và thèm ăn là một mặt "Ăn uống". Nhờ vậy nhiều câu cùng chủ đề không lấn át các mặt khác. Câu bạn tự thêm có thể xếp vào nhóm bằng trường `g` khi lưu qua API, mặc định là một mặt riêng.
- Chỉ số ngày = trung bình các mặt đã trả lời, quy về 0–100. Bỏ qua câu nào cũng được. Yếu tố kích hoạt và câu an toàn không tính điểm.
- So sánh tuần cần ít nhất 3 ngày check-in ở mỗi tuần. Thay đổi từ 7 điểm trở lên mới tính là tốt lên hay kém đi (từng mặt: từ 0,3 điểm trên thang 0–4). Lời động viên dùng ngưỡng 5 điểm so với lần check-in có điểm gần nhất.
- Nếu trong 14 ngày gần nhất có ít nhất 7 ngày check-in và chỉ số trung bình dưới 50, web nhắc nên cân nhắc gặp chuyên gia. Đây chỉ là gợi ý, không phải chẩn đoán. Ngưỡng nằm trong hàm `lowStretch` ở `index.html`.
- Check-in thử đã lưu trước bản này dùng chiều điểm cũ (câu lo lắng, suy nghĩ lặp lại, tập trung, cơ thể đảo ngược) và mã câu cũ, nên hãy xoá chúng trước khi dùng thật.

## Lưu ý khác

- Hai người mỗi ngày chỉ ra một đề hẹn hò. Check-in tâm trạng cũng một lần mỗi ngày, có thể điền bù cho ngày đã qua.
- Web hỏi lại server mỗi 15 giây khi đang mở, không phải realtime. Việc này giữ số lượt gọi Redis ở mức thấp cho gói miễn phí.
- Đổi múi giờ bằng biến `TZ_OFFSET_HOURS` nếu không ở Việt Nam.
