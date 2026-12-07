# Tải phòng

Cùng một script, không cộng giờ. Đồng hồ câu hỏi là 20 giây. p95 ACK phải không quá 300 ms.

Lệnh được gom theo phòng, trong một transaction, và đáp án cũ hơn revision hiện tại được áp lại nếu câu vẫn mở. Học sinh không kéo cả dòng trạng thái chỉ để kiểm tra quyền.

## 40 người

Chạy `node scripts/load-room.mjs 40` lúc 2026-12-07T09:50:03.062Z.

| Chỉ số | Giá trị |
| --- | --- |
| Người chơi mô phỏng | 40 |
| Vào phòng p50 | 29 ms |
| Vào phòng p95 | 51 ms |
| Gửi đáp án p50 | 64 ms |
| Gửi đáp án p95 | 66 ms |
| Lệnh trùng bị chặn hoặc không cộng lần hai | true |
| Reconnect nhận revision | 81 |
| Pause HTTP | 201 |
| Resume HTTP | 201 |
| Lock HTTP | 201 |
| Lệnh muộn | INVALID_STATE |
| Chuyển chủ HTTP | 201 |

## 100 người

Chạy `node scripts/load-room.mjs 100` lúc 2026-12-07T09:50:00.851Z.

| Chỉ số | Giá trị |
| --- | --- |
| Người chơi mô phỏng | 100 |
| Vào phòng p50 | 35 ms |
| Vào phòng p95 | 48 ms |
| Gửi đáp án p50 | 181 ms |
| Gửi đáp án p95 | 296 ms |
| Lệnh trùng bị chặn hoặc không cộng lần hai | true |
| Reconnect nhận revision | 201 |
| Pause HTTP | 201 |
| Resume HTTP | 201 |
| Lock HTTP | 201 |
| Lệnh muộn | INVALID_STATE |
| Chuyển chủ HTTP | 201 |

Script nhận số người từ 40 đến 100. Không cộng giờ: đáp án phải kịp đồng hồ câu hỏi. p95 ACK phải không quá 300 ms. Lệnh muộn sau khi chốt phải bị từ chối. Chuyển chủ chỉ dành cho giáo viên cùng trường.
