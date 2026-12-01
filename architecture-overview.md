# Architecture overview

## Priorities

1. Clear split between **client** (React SPA) and **server** (Node API).
2. A coherent document + sharing product slice within a 4–6 hour timebox.
3. Server-enforced access rules and durable persistence.
4. Depth in a few important areas over shallow coverage everywhere.

## Stack

| Layer | Choice |
| --- | --- |
| Client | Vite + React + TypeScript |
| Server | Node.js + Express + TypeScript |
| Data | SQLite (`better-sqlite3`), local file under `server/data/` |
| Editor | Rich-text library chosen during the editing step |
| Auth | Seeded users + session-based login (API next) |

## Code shape

```
Browser (React) ── /api ──▶ Express routes ──▶ services ──▶ database
```

- Route handlers stay thin: validate input, call a service, return JSON.
- Access checks live in one place so owned vs shared behavior stays consistent.
- Document content will be stored in a structured form so formatting survives reopen.

## Intentional non-goals (initial scope)

- Real-time CRDT collaboration and live cursors
- Self-serve signup and password reset
- Comments, folders, search, PDF export

These can be revisited if time remains after the core slice is solid.
