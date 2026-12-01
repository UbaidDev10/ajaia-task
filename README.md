# Ajaia Task

A lightweight collaborative document editor for the Ajaia AI-Native Full Stack assignment.

**Stack:** React + TypeScript (Vite) client · Node.js + Express + TypeScript server

## Layout

```
ajaia-task/
├── client/                     React + TypeScript (Vite)
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── lib/
│       └── styles/
├── server/                     Node.js + Express + TypeScript
│   └── src/
│       ├── config/
│       ├── routes/
│       ├── middleware/
│       ├── services/
│       ├── db/
│       └── types/
├── docs/previews/              Screenshots and demo assets
├── architecture-overview.md
├── ai-native-notes.md
├── SUBMISSION.md
└── walkthrough-url.txt
```

## Prerequisites

- Node.js 20+ (22 recommended)
- npm 10+

## Local setup

```bash
npm install
npm run dev:server    # http://localhost:4000
npm run dev:client    # http://localhost:5173
```

The Vite app proxies `/api` to the server.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev:client` | Start the React app |
| `npm run dev:server` | Start the API |
| `npm run build` | Build both workspaces |
| `npm run lint` | Lint / typecheck workspaces |

## Project docs

- [architecture-overview.md](architecture-overview.md) — priorities and technical approach
- [ai-native-notes.md](ai-native-notes.md) — AI tooling workflow
- [SUBMISSION.md](SUBMISSION.md) — deliverables checklist
- [walkthrough-url.txt](walkthrough-url.txt) — walkthrough video link
