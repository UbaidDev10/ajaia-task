# Ajaia Task — Submission

Lightweight collaborative document editor (React + TypeScript / Express + SQLite).

## Live links

| Item | URL |
| --- | --- |
| Live product (Vercel) | https://ajaia-task-orcin.vercel.app/ |
| API health (Railway) | https://server-production-99e6c331.up.railway.app/api |
| Walkthrough (Loom) | https://www.loom.com/share/120f377ae74441c583299beda4f0f403 |

Repo layout: `client/` (Vite SPA), `server/` (Express API).

## Demo accounts

| Name | Email | Password |
| --- | --- | --- |
| Maya Chen | maya@example.com | workspace24 |
| Jordan Lee | jordan@example.com | workspace24 |
| Sam Okonkwo | sam@example.com | workspace24 |

## What works

- Auth with seeded users (HTTP-only JWT cookie)
- Create / rename / delete / open documents
- TipTap rich text + **live Yjs sync** (~1s HTTP polling); concurrent edits merge
- Presence avatars for who else has a document open
- Import `.txt` / `.md` (max 2 MB); export Markdown
- Share by email (`viewer` / `editor`); dashboard: My documents vs Shared with me
- Viewers read-only (still receive live updates); only owners manage shares / delete
- Empty / loading / error states with retry
- Tests: `npm test` (access, import, export, sync/presence)
- Deployed: Vercel (client) + Railway (API + SQLite volume)

## Local setup

```bash
npm install
npm run db:setup
npm run dev:server   # :4000
npm run dev:client   # :5173
```

Requires Node.js 22+.

## Architecture (short)

- Client: Vite + React Router + TipTap Collaboration bound to Yjs
- Server: Express routes → services → SQLite (`node:sqlite`)
- Access: owner / editor / viewer enforced on the server (missing access → 404)
- Collab: `POST /api/documents/:id/sync` merges Yjs updates + presence heartbeats
- Docs: `README.md`, `architecture-overview.md`, `ai-native-notes.md`

## Reviewer path

1. Open live app (or run locally as above)
2. Sign in as Maya → edit Welcome → Share with jordan@example.com as editor
3. Sign in as Jordan → open from Shared with me → edit side by side (presence badges)
4. Sign in as Sam after sharing as viewer → confirm read-only + live updates
5. `npm test`

## Out of scope

Live cursors, signup, public links, folders/search, images/tables, PDF/docx, version history UI.
