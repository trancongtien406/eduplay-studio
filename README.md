# EduPlay Studio

Web app for teachers to publish a question set and run it as two different games: **Đấu võ học đường** (attack or shield after a correct answer) and **Đua xe tri thức** (track position and one nitro boost). Students join from a phone browser with a room code and an alias. No student account.

The interface is Vietnamese. Strings live in `apps/web/src/lib/i18n.tsx` so English can be switched on.

## Run with Docker

```bash
docker compose up --build
```

Open http://localhost:8080

Seeded teacher (created on API startup):

- Email: `giao.vien@eduplay.local`
- Password: `EduPlay123!`
- Content set: **Việt Nam quanh em** (already published)

Flow: sign in → open the content set → **Mở phòng chơi** → pick a template and **Máy chiếu** or **Mỗi học sinh một máy** → host screen shows the code and QR. Open **Màn chiếu** on a projector. Students go to `/join`, pick an alias, then an avatar.

## Avatars

Two packs:

- `avatar-pack-eduplay` is always on. It reuses the fox mascots and the four cars.
- `avatar-pack-cartoon` is optional, on by default. A school admin turns it off for the organization. A teacher can still turn it off for one room while that room is in the lobby. Faces already taken in that room are dimmed. If every face is taken, duplicates are allowed. The server rejects an avatar id that is not in an enabled pack.

## Roles

Seeded accounts, same password `EduPlay123!`:

- Teacher: `giao.vien@eduplay.local`
- School admin: `hieu.truong@eduplay.local`
- Platform admin: `nen.tang@eduplay.local`

The admin manages teachers, co-authors, classes, the retention window, internal content sharing, aggregated class reports, and the organization avatar pack. A co-author can edit a content set only when granted, and cannot publish or open a room unless that grant says so. Class rosters store a display name and an internal code. They do not store email, phone, or date of birth.

Assignments are self-practice links with an optional deadline and per-student feedback.

Access cookies last 15 minutes. `POST /v1/auth/refresh` rotates the refresh cookie. Reusing an old refresh token revokes that login family.

## Document import and AI

On a content set, upload a PDF, DOCX, or PPTX. The worker extracts paragraphs into a review batch. Nothing is added to the set until the teacher edits the rows and clicks **Đưa vào bản nháp**. Publishing is still a separate step. CSV import is unchanged and writes items directly.

AI drafting uses the same review batch. It stays hidden until `AI_API_KEY` is set. The model is never called from the live game loop.

| Variable | Role |
| --- | --- |
| `AI_PROVIDER` | `openai` for the Chat Completions API. `none` turns the feature off. Default `openai`. |
| `AI_API_KEY` | Secret. Empty hides AI in Studio. |
| `AI_BASE_URL` | Optional. Default `https://api.openai.com/v1`. Point this at another Chat Completions host if needed. |
| `AI_MODEL` | Optional. Default `gpt-4o-mini`. |

## What is running

| Service | Role |
| --- | --- |
| nginx :8080 | Same-origin gateway for the site, `/v1`, and Socket.IO |
| web | Next.js Studio, Display, Play |
| api | NestJS REST + Socket.IO |
| worker | BullMQ report materialization, document import, AI drafts |
| postgres | Source of truth |
| redis | Rate limit, pub/sub, queue |

## Local checks

```bash
pnpm install   # Node 26 LTS, pnpm 12.26.0 (see docs/UPGRADE.md)
pnpm test
pnpm --filter @eduplay/api exec tsc -p tsconfig.json --noEmit
```

## Artwork

Placeholders only. Keys, intended art, pixel size, aspect ratio and format are in `docs/ASSETS.md`. Drop files into `apps/web/public/assets/<templateId>/<key>.<format>` and run `pnpm assets:index`.

## Scope

`docs/ROADMAP.md` maps this slice to the 22 sections of the product spec. `docs/ARCHITECTURE.md` is the short layout note.
