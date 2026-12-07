# Kiến trúc lát cắt đầu

Một website Next.js (`apps/web`) cho Studio, màn chiếu và máy học sinh. API NestJS (`apps/api`) giữ REST `/v1` và Socket.IO. Worker BullMQ (`apps/worker`) ghi báo cáo và đọc PDF, DOCX, PPTX hoặc gọi nhà cung cấp AI khi giáo viên yêu cầu. Postgres là nguồn sự thật của sự kiện; Redis giữ hạn mức, pub/sub và hàng đợi. AI không nằm trên đường realtime.

Luật chơi nằm trong `packages/game-core`: reducer thuần, không đọc đồng hồ client, không nhận sát thương hay điểm từ payload. `commitCommand` kiểm tra `commandId` và `expectedRevision` trong transaction trước khi ACK. Projection theo vai trò được dựng từng trường, không rải nguyên state.

`packages/game-templates` khai báo manifest (chế độ, loại câu, schema cấu hình, assetManifest, renderer). Mười mẫu có luật: đấu võ, đua xe, boss, leo núi, vương quốc, tower defense, escape room, startup, ghép hình, phòng thí nghiệm. 54 mẫu còn lại nằm trong catalog với `available: false`.

Ranh giới module trên API: Auth, Content, Templates, Games, Sessions, Assessment, Reports, Audit. `AiModule`, `ClassesModule`, `AssetsModule`, `SharingModule` được gắn vào app nhưng chưa có hành vi — xem `docs/ROADMAP.md`.
