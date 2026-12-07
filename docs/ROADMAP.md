# Lộ trình so với đặc tả 22 phần

Trạng thái của lát cắt này. Không phải lịch thời gian.

| Phần | Trạng thái | Ghi chú |
| --- | --- | --- |
| 01 Định vị | Một phần | Web-only, giáo viên dẫn nhịp, học tách khỏi thắng thua. Chưa có mọi cấp học như một sản phẩm hoàn chỉnh. |
| 02 Vai trò | Một phần | Thêm quản trị nền tảng: ẩn mẫu, sự cố, nhật ký, xem metadata phòng có lý do và audit. Chưa có vận hành đa vùng. |
| 03 Chế độ lớp | Một phần | Thêm giải liên lớp, thế giới lưu, phòng lai (tạm dừng và chỉnh giờ), máy chiếu ngoại tuyến có xuất và đồng bộ. |
| 04 Learning engine | Một phần | MC, đúng/sai, trả lời ngắn, sắp xếp, ghép cặp, chọn vùng ảnh, tự luận chờ rubric, câu có biến. Chưa có vẽ, nói, code. |
| 05–08 Danh mục 64 game | Xong cho lát này | Cả 64 mẫu đều có luật riêng, chơi được ở máy chiếu, cá nhân, đội và phòng lai. Tranh đã duyệt đã cài đủ, gồm lô 5 cho 34 mẫu cuối. |
| 09 Đấu võ | Xong cho lát này | HP, năng lượng, khiên trước sát thương, combo chuỗi 3, hồi máu khi sửa sai, hòa xử lý đồng thời. |
| 09 Boss Raid | Xong cho lát này | Cả lớp trừ máu boss: đúng 120, một phần 50, sửa sai 40, không âm. |
| 10 Đua xe | Xong cho lát này | +10/+5/+3, nitro một lần ở bài khó, server tính vị trí. |
| 10 Leo núi | Xong cho lát này | Lên theo câu đúng, trượt khi sai, không dưới 0. |
| 10 Tower Defense | Xong cho lát này | Vàng theo câu, mũi tên hoặc đại bác trừ máu đợt quái. |
| 11 Vương quốc | Xong cho lát này | Chọn lương, gỗ hoặc đá sau câu có điểm. |
| 12 Escape, startup, lab, roleplay | Xong cho lát này | Các mẫu nhập vai, mô phỏng và câu đố còn lại đều chơi được, gồm đảo hoang, tàu vũ trụ, thám tử, tự luận nhập vai và thành phố công dân. |
| 13 Teacher Studio | Một phần | Dashboard, thư viện, CSV, nhập PDF/DOCX/PPTX qua worker, duyệt trước khi vào bản nháp, xuất bản bất biến, mở phòng, host console, báo cáo, gói avatar. Chưa preview 2–4 người, lớp, chia sẻ. |
| 14 AI | Một phần | Adapter OpenAI-compatible, JSON có schema, giáo viên duyệt trước khi câu vào bộ. Không gọi trong vòng realtime. Tắt khi không có `AI_API_KEY`. Chưa rubric tự luận, chưa moderation. |
| 15 Điều hướng | Một phần | Thêm `/studio/admin`, `/studio/classes`, `/practice/:token`. |
| 16 Kiến trúc | Một phần | Đúng monorepo và stack đã chọn. Chưa S3, OpenTelemetry, Nginx TLS production. Compose local có Nginx. |
| 17 Runtime | Một phần | State machine, vòng câu, commandId, revision, idempotency, projection, reconnect qua snapshot, đồng hồ server, tạm dừng và chỉnh giờ. Chuyển chủ cho giáo viên cùng trường có audit. Chưa lease fencing nhiều worker. |
| 18 Dữ liệu | Một phần | Lớp, mã nội bộ, bài tự luyện, đồng tác giả, refresh token, retention. Thêm thế giới lưu (tiến độ, chụp, đặt lại, đóng), giải liên lớp, đồng bộ ngoại tuyến. Chưa sổ cái tổng quát. |
| 19 API | Một phần | Thêm quản trị trường, chia sẻ, bài tự luyện. OpenAPI sinh từ route đang chạy tại `/v1/docs`. |
| 20 Bảo mật | Một phần | Refresh rotation, CSP, từ chối macro/upload sai, thu hồi token học sinh. Thêm nhà cung cấp bí mật (env, file, Vault KV v2), backup Postgres mã hóa đã restore thử, và `scripts/authz-check.mjs`. Chưa pentest độc lập. Xem `docs/security-review.md`. |
| 21 Báo cáo | Một phần | Tách đúng lần đầu, sửa sai, mục tiêu, câu sai, và HP/vị trí. Chưa xuất file, chưa so nhiều buổi, chưa SLO đo p95. |
| 22 Nghiệm thu | Một phần | 100 người p95 296 ms, 40 người p95 66 ms. Playwright + axe trên Chromium, Firefox, WebKit, kể cả 390px. Mất gói `tc netem` không có trên kernel này; toxiproxy độ trễ và cắt gói giữ reconnect và lệnh trùng. Chưa kiểm thử độc lập bên ngoài. |

## Checklist mục 22

- [x] Một bộ nội dung, hai template khác cơ chế, xuất bản, mở phòng không viết code.
- [x] Máy chiếu / host-only chơi được. Học sinh dùng trình duyệt, không tài khoản.
- [x] Script `scripts/load-room.mjs` chạy một phòng 40 người (p95 66 ms) và 100 người (p95 296 ms) trong đồng hồ câu hỏi: reconnect, lệnh trùng, lệnh muộn, pause/resume, chuyển chủ. Số liệu trong `docs/load-test.md`. `scripts/netem-room.mjs` thêm độ trễ qua toxiproxy; kernel này không có qdisc `netem`.
- [x] Đáp án không nằm trong projection người chơi / màn chiếu trước khi mở.
- [ ] RBAC trường, XSS/upload/CSRF pentest, prompt injection. Đã có `scripts/authz-check.mjs` (chéo tổ chức, token sai, từ chối exe/macro, giới hạn đăng nhập). Chưa pentest và chưa thử prompt injection.
- [x] Reducer theo seed, lệnh trùng không cộng đòn hai lần, HP không âm.
- [x] Ma trận trình duyệt tự động: `pnpm a11y` với axe (WCAG 2.1 A/AA, không còn serious/critical) trên studio, join, player, display, report, admin, rồi luồng vào phòng / chơi / báo cáo trên Chromium, Firefox và WebKit, desktop và 390×844. Nút sắp xếp nhận mũi tên. Reduced-motion tắt animation. Chưa có kiểm thử độc lập bên ngoài.
- [x] Báo cáo tách lần đầu / sửa sai / kết quả game.
- [x] Không có khóa AI thì nút soạn AI tắt, kèm câu giải thích. Nội dung tay, CSV và tệp đã duyệt vẫn chơi được.
- [x] AI không chạy trong reducer hay Socket.IO. Giáo viên duyệt câu AI trước khi chúng vào bản nháp.
