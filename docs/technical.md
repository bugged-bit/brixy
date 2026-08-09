# BRIXY technical notes

[Back to the project overview](../README.md)

## System shape

BRIXY runs inside Fogdeck's React client and uses the same action coordinator as every manual control and terminal command. The model boundary can suggest supported operations, but only the local runtime can validate, authorize, execute, persist, and undo them.

Guide planning uses the same boundary with a smaller contract. The client sends only the active app, current folder, selected filenames and kinds, recent event types, completed discoveries, and currently mounted target IDs. NVIDIA may choose up to four IDs from a fixed registry; it cannot return selectors, commands, DOM text, or file contents. Unknown or unavailable targets are rejected, and a matching local plan takes over immediately on timeout or invalid output.

```text
person → BRIXY → local router or NVIDIA planner
                         ↓
                 bounded operation plan
                         ↓
permission / preview → action coordinator → stores → ordered events → undo
```

The main repository areas have separate responsibilities:

- `src/` contains the browser desktop, apps, shared domain logic, state, and unit/component tests.
- `api/brixy.ts` is the thin Vercel request adapter: same-origin checks, rate limiting, response transport, and environment access.
- `server/brixy.ts` is the shared NVIDIA gateway used by both the Vercel adapter and the local Vite proxy.
- `tests/e2e/` contains the Playwright judge journey and responsive browser checks.
- `public/` contains runtime media, the install manifest, and the Fogdeck mark.

Keeping `api/` and `server/` separate avoids copying model logic between local development and production. Keeping tests beside `src/` and under `tests/e2e/` separates fast domain/component coverage from full-browser journeys.

## Local development

Requires Node.js 22 or newer.

```powershell
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`.

BRIXY's deterministic local behavior works without a network key. To enable NVIDIA conversation locally, copy `NVIDIA_API_KEY.example.txt` to `NVIDIA_API_KEY.txt`, replace the placeholder, and restart Vite. The populated file is ignored by Git and Vercel.

## Verification

```powershell
npm run check
npm audit --audit-level=high
npm run test:e2e -- --project=chromium
```

`npm run check` runs lint, TypeScript, unit/component tests, and the production build. The Playwright configuration also includes installed Chrome, Edge, and Firefox projects. GitHub Actions repeats the release gate and Chromium journey on pushes to `main` and on pull requests.

## Deployment

Fogdeck builds to `dist/`; Vercel serves the Vite client and the function in `api/brixy.ts`.

```powershell
npx vercel deploy --prod
```

Set `NVIDIA_API_KEY` in the Vercel production environment to enable hosted conversation. The key remains server-side. `vercel.json` carries the production security headers, while `.vercelignore` excludes local tooling, tests, reports, logs, and secrets from the upload.

## Data and trust boundaries

- The virtual file system, windows, settings, memories, and undo history are stored locally in a versioned Zod-validated snapshot.
- BRIXY can send recent conversation, app names, selected filenames, window state, event types, and approved memory summaries to NVIDIA.
- Virtual file contents are not sent.
- Notes guide requests never contain note contents.
- Active guide sessions are session-only; only completed or dismissed lesson keys persist as discoveries.
- A guide advances from verified store, proposal, or world-event state—not from spotlight clicks.
- Model output cannot mutate state directly; every operation passes through the same capability and permission checks as local actions.
- “Do it for me” still uses the existing preview, permission, approval, and undo path.
- If the model endpoint is missing or unavailable, the three core lessons use behaviorally equivalent local plans.
