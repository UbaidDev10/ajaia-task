# Server

Node.js + Express + TypeScript API for Ajaia Task (SQLite, JWT cookie sessions).

```bash
# from repo root
npm run db:setup
npm run dev:server
npm test
```

Listens on `http://localhost:4000`. SQLite defaults to `server/data/ajaia.db`.

See the root [README.md](../README.md) for demo accounts, env vars (`server/.env.example`), and product limits.
