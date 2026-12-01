# AI-native workflow notes

## Tools used

- Cursor for scaffolding, implementation support, and documentation drafts alongside local development

## Where AI speeds up the work

- Project wiring: monorepo layout, Express/Vite setup, TypeScript configuration
- Generating routine route handlers, service stubs, and UI shells from a clear brief
- Expanding test coverage around access control and file import
- Drafting README and submission notes from the finished implementation

## What stays human-owned

- Product scope and prioritization within the assignment timebox
- Architecture choices: client/server split, TipTap + autosave (not CRDT), SQLite persistence, cookie sessions
- Access-control policy (owner vs editor vs viewer; non-access returns 404)
- Sharing UX, visual design, and demo account experience
- Reviewing generated code for correctness, security, and fit to the brief
- End-to-end verification across seeded users

## Verification

**Automated**

```bash
npm run lint
npm test
npm run build
```

**Manual checklist**

1. Sign in as Maya → create / edit / autosave → refresh still shows content
2. Upload a `.txt` and a `.md` file; reject an oversized or unsupported type
3. Export a document with **Export .md** and confirm headings/lists survive
4. Share with Jordan as viewer → Jordan sees **Shared with me**, read-only editor
5. Change Jordan to editor → Jordan can edit; still cannot open Share or delete
6. Revoke access → document disappears from Jordan’s list and opens as unavailable
7. Narrow viewport: dashboard actions, doc rows, toolbar, and share dialog remain usable
