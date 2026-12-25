# DesignProof

DesignProof is where a design team and its clients review work together. The team uploads a design, the client marks spots on it and asks for changes, and every version keeps its own feedback and decision. It was built for the BASIXERA TECH web development internship, assignment 02.

**Live demo:** https://designproof.onrender.com. Select **View as client** or **View as team**. The first visit can take about a minute while the free server wakes up.

![Review page](docs/review.png)

## What it does

- **Review:** open a PNG, JPG, WebP, GIF or PDF design, zoom in and select a spot to leave a comment or a change request there. Others can reply.
- **Decide:** the client approves a version, requests changes or rejects it with a reason. The status is Pending review, Changes requested, Approved or Rejected.
- **Versions:** the team marks requests as addressed and uploads the next version. Older versions stay readable with their feedback.
- **Projects and clients:** projects belong to a client, and the team chooses which client accounts can open each one.
- **Activity and notifications:** each upload, comment, reply and decision is recorded, and the people involved are notified.
- **Dashboard and reports:** figures come from the database. The review report downloads as CSV or PDF.
- **Roles:** admins manage the team and accounts, team members run projects, and clients see only what is shared with them. The server checks this on every request.

| Dashboard | Designs |
| --- | --- |
| ![Dashboard](docs/dashboard.png) | ![Designs](docs/designs.png) |

## Built with

React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query, Recharts and PDF.js on the frontend. Express 5, Prisma 6, PostgreSQL, JWT sign-in, sharp and PDFKit on the backend.

## Run it on your computer

You need Node.js 22.12 or newer and Docker. Without Docker, use any PostgreSQL database and put its address in `server/.env`.

```bash
docker compose up -d
```

```bash
cd server && cp .env.example .env && npm install && npm run db:deploy && npm run db:seed && npm run dev
```

In a second terminal:

```bash
cd client && npm install && npm run dev
```

Open http://localhost:5190 and select **View as client** or **View as team**.

| Account | Role |
| --- | --- |
| `admin@designproof.test` | Admin |
| `kiran@designproof.test` | Team member |
| `priya@designproof.test`, `dev@designproof.test` | Clients at Saffron & Salt |
| `jonas@designproof.test` | Client at Northbank Cycles |
| `leela@designproof.test` | Client at Fern Clinic |

All of them use the password `designproof-demo`. The companies and designs are invented samples. Seeding only runs on an empty database.

## Settings

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL address |
| `JWT_SECRET` | Signs the sign-in tokens. Use a long random value |
| `DEMO_LOGIN` | `true` shows the two demo buttons on the sign-in page. Leave it out for private use |
| `DEMO_PASSWORD` | Password given to the sample accounts by the first seed |
| `STORAGE_LIMIT_MB` | Uploads stop when all stored files reach this size |
| `APP_TIMEZONE` | Decides what "today" means in dates and reports |
| `CORS_ORIGIN` | Needed only when the frontend is on another address |

One file can be up to 10 MB. Files are stored in the database, so they survive a restart.

## Tests

The tests run the API against the PostgreSQL database in the Docker container.

```bash
cd server && npm test
```

## Database

The schema is in [server/prisma/schema.prisma](server/prisma/schema.prisma) and its migration is in [server/prisma/migrations](server/prisma/migrations).

```mermaid
erDiagram
  Client ||--o{ User : employs
  Client ||--o{ Project : has
  Project ||--o{ ProjectAccess : shares
  User ||--o{ ProjectAccess : gets
  Project ||--o{ Design : has
  Design ||--o{ Version : has
  Version ||--o{ Feedback : receives
  Feedback ||--o{ Reply : has
  Project ||--o{ Activity : records
  User ||--o{ Notification : receives
```

## Deploy on Render

1. Push this folder to a GitHub repository.
2. In Render choose **New**, then **Blueprint**, and select the repository. Render reads [render.yaml](render.yaml).

One service runs the API and sends the built frontend. Migrations run each time it starts. It uses an existing Render database, `leadscope-demo-db`, and keeps its tables in a separate `designproof` schema. To use another database, change its name in `render.yaml`. The free service sleeps when idle.

## Design credit

The interface is built from components listed on [21st.dev](https://21st.dev):

- [Dashboard 3](https://21st.dev/@shaban/templates/dashboard-3) by Efferd (free template): dashboard layout and cards
- shadcn/ui (MIT): sidebar, tables, tabs, dialogs and form controls
- AffectUI by flohoeller (MIT): comment thread and decision inbox
- Ruixen UI (MIT): notification inbox
- blocks.so by ephraimduncan (MIT): file upload
- ReUI (MIT): activity timeline

Each adapted file names its source at the top.
