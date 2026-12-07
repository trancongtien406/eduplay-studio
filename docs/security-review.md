# Rà soát bảo mật và vận hành

Lần này chạy trên máy compose local, không phải pentest độc lập và không phải môi trường production.

## Đã kiểm và sửa

- `scripts/authz-check.mjs`: giáo viên trường khác không đọc được bộ nội dung (403), danh sách không lộ id sang tổ chức khác, khách không có phiên không xem phòng (401), giáo viên không vào `/v1/platform/overview` (403), token giả không xem báo cáo (401). Upload `.exe` và DOCX có `vbaProject.bin` bị từ chối (400). Đăng nhập sai cùng một email bị chặn ở lần thứ 12 trong một phút, trong khi giáo viên khác vẫn đăng nhập được.
- Giới hạn đăng nhập: 10 lần mỗi email và 40 lần mỗi IP trong 60 giây. Đăng ký: 10 lần mỗi IP trong 60 giây. API đứng sau một proxy (`trust proxy` = 1) để `req.ip` là địa chỉ Nginx thấy, không phải địa chỉ client tự khai.
- CSRF cookie vẫn bắt buộc cho phiên giáo viên khi không dùng Bearer. CSP, `X-Content-Type-Options`, `X-Frame-Options` và `Referrer-Policy` ở Nginx.
- `pnpm a11y`: axe-core, thẻ WCAG 2.1 A/AA, không còn vi phạm serious hoặc critical trên login, studio, join, player, display, report và admin. Luồng vào phòng, chơi và mở báo cáo chạy trên Chromium, Firefox và WebKit, cả 1280×800 và 390×844. Liên kết “Bỏ qua tới nội dung” là điểm dừng Tab đầu tiên. Câu sắp xếp nhận mũi tên lên/xuống. `prefers-reduced-motion` tắt animation.

## Bí mật

`SECRETS_PROVIDER` chọn cách điền biến môi trường còn trống, trước khi API và worker lắng nghe.

| Giá trị | Cách hoạt động |
| --- | --- |
| `env` (mặc định) | Dùng biến đã có. Không gọi ra ngoài. |
| `file` | Đọc object JSON tại `SECRETS_FILE`. |
| `vault` | HTTP KV v2: `GET $VAULT_ADDR/v1/$VAULT_KV_MOUNT/data/$VAULT_SECRET_PATH` với header `X-Vault-Token`. Mount mặc định `secret`, path mặc định `eduplay`. Không kèm máy chủ Vault. |

`pnpm secrets:check` đã thử provider file và một máy chủ KV v2 giả trên localhost.

## Backup

`scripts/pg-backup.sh` chạy `pg_dump` rồi mã hóa AES-256-CBC với PBKDF2 bằng `BACKUP_PASSPHRASE`. `scripts/pg-restore.sh` giải mã vào database `eduplay_restore`, không đè database đang chạy, rồi kiểm tra còn dòng `giao.vien@eduplay.local`. Lần chạy này: file mã hóa 8.9 MB, restore đúng email đó.

## OpenAPI

`GET /v1/docs` là trang HTML. `GET /v1/docs/openapi.json` là OpenAPI 3 sinh từ bảng route của process đang chạy. Lần này có 64 path.

## Phụ thuộc

Ngày 2026-12-07 toàn bộ thư viện đã lên bản ổn định mới nhất (Next.js 16.5.1, Prisma 7.10.1, Zod 4.6.7, NestJS 12.6.3, Node 26 LTS...). Chi tiết trong `docs/UPGRADE.md`.

`pnpm audit` sau khi nâng: 0 critical, 0 high, 0 moderate, 0 low. Hai lỗ hổng high còn lại ở phụ thuộc gián tiếp được ghim bằng `overrides` trong `pnpm-workspace.yaml`:

- `effect` < 3.22.1 (GHSA-7589-6fvf-x4pw), đi vào qua `@prisma/config`; ghim 3.22.6.
- `ws` < 8.23.0 (GHSA-37g9-w4hg-h9qr), đi vào qua `socket.io-client`; ghim 8.23.1.

Trước khi nâng, `pnpm audit` báo 85 lỗ hổng (7 critical, 29 high). CI giờ chặn khi có high hoặc critical.

## Mạng kém

Kernel của máy này từ chối qdisc `netem` (`Specified qdisc kind is unknown`), nên `tc` không giả lập mất gói được. `scripts/netem-room.mjs` chuyển sang toxiproxy: trễ 250 ms ± 80 ms và cắt gói nhỏ. Học sinh ngắt socket, nối lại bằng snapshot, gửi cùng `commandId` hai lần. Lần thứ hai là bản trùng và revision không tăng (dừng ở revision 4).

## ZAP baseline

`zap-baseline.py` vào `http://127.0.0.1:8080`: 0 FAIL, 6 WARN, 62 PASS. Đã tắt phiên bản Nginx, giấu `X-Powered-By`, và thêm `Permissions-Policy`. Các cảnh báo còn lại: CSP `unsafe-inline` (Next cần để chạy), thiếu COEP và SRI (font Google sẽ vỡ nếu bật COEP), cache của trang tĩnh, và URL do chính ZAP gắn `password` trên query string. Form đăng nhập và đăng ký là POST, ứng dụng không tạo những URL đó.

## Chưa làm được ở đây

- Pentest thủ công, XSS có người duyệt, và thử prompt injection vào luồng soạn AI.
- Kiểm thử WCAG bởi một bên độc lập. Kết quả trên là bộ tự động của repo.
- `tc netem` mất gói thật. Kernel báo qdisc `netem` không tồn tại.
- TLS production, máy chủ Vault thật, backup đưa ra ngoài máy, và nhiều vùng.
- Nâng Next.js và các gói critical ở trên mà chưa chạy lại toàn bộ giao diện.
