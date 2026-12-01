# Ajaia Task

A lightweight collaborative document editor for the Ajaia AI-Native Full Stack assignment.

**Stack:** React + TypeScript (Vite) client · Node.js + Express + TypeScript API · SQLite

## Live links

| Item | URL |
| --- | --- |
| App | https://ajaia-task-orcin.vercel.app/ |
| API | https://server-production-99e6c331.up.railway.app/api |
| Walkthrough | https://www.loom.com/share/120f377ae74441c583299beda4f0f403 |

## What works

- Sign in with seeded demo accounts (HTTP-only JWT cookie)
- Create, rename, delete, and open documents
- TipTap rich text (headings, bold/italic/underline, lists) with **live Yjs sync** (~1s HTTP polling)
- Presence avatars for who else has the document open
- Import `.txt` / `.md` (max 2 MB) into a new document
- Share by email with `viewer` or `editor` roles; dashboard splits **My documents** / **Shared with me**
- Viewers are read-only (but still see live updates); editors can edit but cannot manage shares or delete
- Empty, loading, and error states with retry
- Export any accessible document as Markdown (`.md` download)
- Automated server tests for sharing, import, export, and live sync/presence (`npm test`)

## What was cut / next

| Out of scope for this submission | Notes |
| --- | --- |
| Live cursors / selection awareness | Live app + walkthrough linked above |
| Signup, public links, folders, search | See `SUBMISSION.md` |
| Images / tables / PDF / `.docx` import / version history | — |

## Layout

```
ajaia-task/
├── client/                  React + TypeScript (Vite)
├── server/                  Express + TypeScript + SQLite
├── docs/previews/           Screenshots (add when recording)
├── architecture-overview.md
├── ai-native-notes.md
├── SUBMISSION.md
└── walkthrough-url.txt
```

## Prerequisites

- Node.js 22+ (uses built-in `node:sqlite`)
- npm 10+

## Local setup

```bash
npm install
npm run db:setup      # creates server/data/ajaia.db, schema, demo users
npm run dev:server    # http://localhost:4000
npm run dev:client    # http://localhost:5173
```

The Vite app proxies `/api` to the API. Copy `server/.env.example` to `server/.env` if you need to override defaults (`PORT`, `CLIENT_ORIGIN`, `DATABASE_PATH`, `SESSION_SECRET`).

Local data lives in SQLite at `server/data/ajaia.db` (gitignored). Delete that folder and re-run `npm run db:setup` for a clean database.

### Demo accounts

| Name | Email | Password |
| --- | --- | --- |
| Maya Chen | `maya@example.com` | `workspace24` |
| Jordan Lee | `jordan@example.com` | `workspace24` |
| Sam Okonkwo | `sam@example.com` | `workspace24` |

Maya owns a seeded **Welcome to Ajaia Task** document. Use Share in the editor to invite Jordan or Sam by email.

### Limits

| Limit | Value |
| --- | --- |
| Upload types | `.txt`, `.md` |
| Upload size | 2 MB |
| Title length | 200 characters |
| Document JSON size | ~1 MB serialized |
| Session | 7-day HTTP-only cookie |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev:client` | Start the React app |
| `npm run dev:server` | Start the API |
| `npm run db:setup` | Migrate schema and seed demo data |
| `npm test` | Run server Vitest suite |
| `npm run build` | Build both workspaces |
| `npm run lint` | Lint / typecheck workspaces |

## Deploy notes (API on Railway)

The API uses Node’s built-in SQLite (`node:sqlite`) — no native addon — via the root `Dockerfile` (Node 22).

1. Service root: repo root (not `server/`)
2. Builder: Dockerfile (`railway.toml` sets this)
3. Clear custom Build/Start overrides in the Railway UI (use image defaults)
4. Volume mount: `/data`
5. Env: `NODE_ENV=production`, `SESSION_SECRET=…`, `DATABASE_PATH=/data/ajaia.db`, `CLIENT_ORIGIN=<vercel-url>`
6. Health check: `/api`

## Deploy notes (client on Vercel)

1. Import the GitHub repo → set **Root Directory** to `client`
2. Framework preset: Vite (default build `npm run build`, output `dist`)
3. **Do not set `VITE_API_BASE` on Vercel.** `client/vercel.json` proxies `/api/*` to the Railway API so session cookies stay first-party (needed for Chrome / Incognito).
4. Deploy, copy the `*.vercel.app` URL
5. On Railway, set `CLIENT_ORIGIN` to that exact URL (no trailing slash) and redeploy the API

Local Vite still proxies `/api` to `localhost:4000`. Only set `VITE_API_BASE` if you intentionally call the API on another origin.

## Project docs

- [architecture-overview.md](architecture-overview.md) — priorities and technical approach
- [ai-native-notes.md](ai-native-notes.md) — AI tooling workflow
- [SUBMISSION.md](SUBMISSION.md) — deliverables checklist
- [walkthrough-url.txt](walkthrough-url.txt) — walkthrough video link
