# Submission contents

## Links

| Item | Where |
| --- | --- |
| Live product | To be added after deployment |
| Walkthrough video | See [walkthrough-url.txt](walkthrough-url.txt) |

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
| Document create / rename / edit / save / reopen | Working (autosave) |
| Rich text formatting | Working (TipTap: headings, bold/italic/underline, lists) |
| File upload | Working (`.txt` / `.md`, 2 MB max) |
| Sharing (owner, grant access, owned vs shared) | Working (`viewer` / `editor`) |
| Persistence | Working (SQLite) |
| Setup instructions | Included in `README.md` |
| Live deployment | Pending (env example ready; URL TBD) |
| Automated tests | Working (`npm test` — access + import) |
| Architecture + AI notes | Included |

## What is incomplete

- Live deployment URL and screenshots in `docs/previews/`
- Walkthrough video URL in `walkthrough-url.txt`
- Stretch features (realtime collab, signup, public links, export/history) intentionally out of core scope

## Suggested reviewer path

1. `npm install && npm run db:setup`
2. `npm run dev:server` and `npm run dev:client`
3. Sign in as Maya → edit Welcome doc → Share with `jordan@example.com`
4. Sign in as Jordan → open from **Shared with me** → confirm role behavior
5. `npm test` for automated coverage
