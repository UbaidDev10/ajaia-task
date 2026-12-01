# Architecture overview

## Priorities

1. Clear split between **client** (React SPA) and **server** (Node API).
2. A coherent document + sharing product slice within a 4–6 hour timebox.
3. Server-enforced access rules and durable persistence.
4. Depth in a few important areas over shallow coverage everywhere.

## Stack

| Layer | Choice |
| --- | --- |
| Client | Vite + React + TypeScript, TipTap editor, React Router |
| Server | Node.js + Express + TypeScript |
| Data | SQLite (`node:sqlite`), local file under `server/data/` |
| Auth | Seeded users + HTTP-only JWT session cookie (`jose`) |
| Import | Multer upload + `marked` for Markdown → TipTap JSON |

## Code shape

```
Browser (React) ── /api ──▶ Express routes ──▶ services ──▶ SQLite
                              │
                              └── access helpers (owner / editor / viewer)
```

- Route handlers stay thin: parse input, call a service, return JSON.
- Access checks live in `server/src/services/access.ts` so owned vs shared behavior stays consistent. Missing access returns **404** (not 403) so document existence is not leaked.
- Document body is TipTap/ProseMirror JSON, validated before save so formatting survives reopen.
- Sharing is owner-only: grant by email (`viewer` | `editor`), change role, or revoke. List endpoints separate **owned** and **shared**.
- Collaboration model is **Yjs over short HTTP polling** (same approach as the Ajaia reference): merges concurrent edits, presence heartbeats, and avatar badges for who is in the document.

## Main surfaces

| Surface | Responsibility |
| --- | --- |
| Auth routes | Login / logout / me; cookie session middleware |
| Documents routes | List, create, get, patch, sync (Yjs + presence), delete, import, Markdown export |
| Shares routes | Nested under `/api/documents/:id/shares` |
| Client pages | Login, dashboard, document editor, share dialog, Markdown download |

## Persistence and deploy notes

- Local default: file SQLite at `DATABASE_PATH` (default `./data/ajaia.db`).
- For hosted APIs, prefer a durable volume for SQLite, or swap to Postgres/Turso later without changing the service boundaries much.
- Client can deploy separately (e.g. Vercel); set `CLIENT_ORIGIN` and proxy or point the SPA at the API origin with credentials.

## Intentional non-goals

- Live cursors / selection awareness
- Self-serve signup and password reset
- Comments, folders, search, public links, PDF / `.docx`, version history UI

These remain stretch or follow-up once the core slice is solid.
