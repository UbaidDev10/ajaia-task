# Submission contents

## Links

| Item | Where |
| --- | --- |
| Live product | https://ajaia-task-orcin.vercel.app/ |
| API | https://server-production-99e6c331.up.railway.app/api |
| Walkthrough video | https://www.loom.com/share/120f377ae74441c583299beda4f0f403 |

## Test accounts

| Name | Email | Password |
| --- | --- | --- |
| Maya Chen | `maya@example.com` | `workspace24` |
| Jordan Lee | `jordan@example.com` | `workspace24` |
| Sam Okonkwo | `sam@example.com` | `workspace24` |

## What is in this folder

| File or folder | What it is |
| --- | --- |
| `README.md` | Overview, setup, limits, what works / cut / next |
| `architecture-overview.md` | Architecture and prioritization note |
| `ai-native-notes.md` | AI usage and verification note |
| `SUBMISSION.md` | This file |
| `walkthrough-url.txt` | Walkthrough video URL |
| `docs/previews/` | Screenshots and demo assets (add when recording) |
| `client/` | React + TypeScript SPA (Vite) |
| `server/` | Node.js + Express + TypeScript API + Vitest |

## Status of each requirement

| Requirement | Status |
| --- | --- |
| Document create / rename / edit / save / reopen | Working (live Yjs sync) |
| Rich text formatting | Working (TipTap: headings, bold/italic/underline, lists) |
| File upload | Working (`.txt` / `.md`, 2 MB max) |
| Markdown export | Working (`Export .md` on the document page) |
| Sharing (owner, grant access, owned vs shared) | Working (`viewer` / `editor`) |
| Live presence (who is viewing) | Working (avatar badges) |
| Persistence | Working (SQLite) |
| Setup instructions | Included in `README.md` |
| Live deployment | Working (Vercel client + Railway API) |
| Automated tests | Working (`npm test` — access, import, export, sync/presence) |
| Architecture + AI notes | Included |
| Walkthrough video | Included in `walkthrough-url.txt` |

## What is incomplete

- Screenshots in `docs/previews/` (optional polish)

## Suggested reviewer path

1. `npm install && npm run db:setup`
2. `npm run dev:server` and `npm run dev:client`
3. Sign in as Maya → edit Welcome doc → Share with `jordan@example.com`
4. Sign in as Jordan → open from **Shared with me** → confirm role behavior
5. `npm test` for automated coverage
