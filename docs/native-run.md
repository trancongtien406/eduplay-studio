# Chạy không cần Docker (native), 2026-12-07

Máy thử: Debian 13 (trixie), kernel 6.12, 8 vCPU, 15 GB RAM. Dịch vụ cài trực tiếp từ kho chính thức:

| Thành phần | Phiên bản | Nguồn |
| --- | --- | --- |
| PostgreSQL | 19.0 (Debian 19.0-2.pgdg13+1) | apt.postgresql.org (PGDG) |
| Redis | 8.12.1 | packages.redis.io |
| Node.js / pnpm | 26.14.0 / 12.26.0 | tarball chính thức |
| nginx | gói Debian, cấu hình `infra/nginx.conf` | apt |
| toxiproxy | 2.13.0 | GitHub release Shopify/toxiproxy |
| OWASP ZAP | 2.17.1 (OpenJDK 21) | GitHub release zaproxy |

## Chạy

```bash
pnpm install --frozen-lockfile && pnpm build
pnpm db:migrate && node apps/api/dist/seed.js
NODE_ENV=production node apps/api/dist/main.js &
NODE_ENV=production node apps/worker/dist/main.js &
(cd apps/web && pnpm start) &
nginx -c <thư mục>/nginx.conf   # proxy :8080 -> web :3000, /v1 và /socket.io -> api :4000
```

## Sao lưu / khôi phục

`pnpm ops:backup` và `pnpm ops:restore` dùng container Postgres khi có Docker; nếu không có (hoặc
`PG_NATIVE=1`) thì gọi `pg_dump`/`psql` bản mới nhất trong `/usr/lib/postgresql/*/bin` (đặt `PG_BIN`
để chọn) với `DATABASE_URL`. Tham số riêng của Prisma (`connection_limit`, `pool_timeout`) được bỏ
trước khi đưa cho libpq. Vai trò DB cần quyền `CREATEDB` để tạo cơ sở `eduplay_restore`.

## Mạng chập chờn

Kernel của máy thử không có `sch_netem` ("Specified qdisc kind is unknown"), và áp netem lên `lo`
sẽ làm chậm cả máy. `scripts/netem-room.mjs` khi không có Docker dùng toxiproxy cục bộ
(`TOXIPROXY_URL`, mặc định `http://127.0.0.1:8474`) đặt trước `API_UPSTREAM` (mặc định
`127.0.0.1:4000`): trễ 250±80 ms chiều về, 120±60 ms chiều đi, cắt gói 80±40 byte, băng thông 64 KB/s.
Không mô phỏng được mất gói thật.

## Kết quả

| Kiểm tra | Kết quả |
| --- | --- |
| `pnpm typecheck` | 14/14 |
| `pnpm test` | 59/59 (contracts 9, game-core 45, game-templates 4, testing 1) |
| `pnpm build` | 9/9 |
| migrate + seed trên Postgres 19 | 5 migration, seed ok |
| `scripts/e2e.mjs` | ok |
| `scripts/authz-check.mjs` | cross-org 403, upload bị chặn, khóa đăng nhập ở lần 12 |
| `scripts/load-room.mjs 100` | join p95 27 ms, submit p95 249 ms (mục tiêu 300 ms) |
| `scripts/load-room.mjs 40` | join p95 33 ms, submit p95 57 ms |
| `scripts/a11y.mjs` | axe ok 7 trang; luồng ok Chromium, Firefox, WebKit ở 1280×800 và 390×844 |
| `pnpm ops:backup` → `pnpm ops:restore` | 32 bảng, 814 dòng, khớp từng bảng; sai passphrase bị từ chối |
| `scripts/netem-room.mjs` (toxiproxy) | reconnect nhận snapshot, lệnh trùng giữ nguyên revision |
| ZAP 2.17.1 (spider + passive scan) | 0 High, 2 Medium (CSP `style-src 'unsafe-inline'`, thiếu SRI cho Google Fonts), 2 Info |
| `pnpm secrets:check` | ok |
| `pnpm audit` | 0 lỗ hổng |

Ghi chú: chạy `authz-check` (thử đăng nhập sai 12 lần) ngay trước `a11y` sẽ làm `a11y` hụt vì giới hạn
10 lần đăng nhập/phút/email. Chạy cách nhau một phút.
