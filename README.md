<p align="center">
  <img src="docs/banner.jpg" alt="Fogdeck desktop running the Late Shift workspace with BRIXY" width="100%" />
</p>

<h1 align="center">Fogdeck + BRIXY</h1>

<p align="center">
  A tactile browser desktop built around a real shared world—and a resident assistant that works inside it.
</p>

<p align="center">
  <a href="https://brixy-oc.vercel.app">Live demo</a> ·
  <a href="#the-five-minute-demo">Demo path</a> ·
  <a href="#run-locally">Run locally</a>
</p>

Fogdeck brings the useful weirdness of late-2000s desktop software into a modern browser. Explorer, Notes, Music, Terminal, Settings, Workspaces, and a finite internal network share one persistent virtual world. BRIXY is the collapsible resident assistant—not the operating system—and Fogdeck remains fully usable when it is dismissed or offline.

## The five-minute demo

1. Choose **Power on**. Fogdeck requests fullscreen from that click, waits for the display transition, and runs the complete startup sequence. It continues windowed if fullscreen is unavailable.
2. Open **Downloads**. BRIXY notices the mess without blocking free exploration.
3. Choose **Review**, edit the proposed cleanup, and approve the visible file moves.
4. Use **Undo last action** in BRIXY.
5. Ask BRIXY to `open Late Shift` and watch Notes, Music, Browser, and Explorer return as one saved workspace.
6. Change the theme or wallpaper, reload to verify persistence, then use Reset to restore the deterministic seed.

<table>
  <tr>
    <td><img src="docs/screenshots/03-desktop.jpg" alt="Fresh Fogdeck desktop" /></td>
    <td><img src="docs/screenshots/04-explorer.jpg" alt="Explorer showing the Downloads folder" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/05-cleanup.jpg" alt="Editable BRIXY cleanup preview" /></td>
    <td><img src="docs/screenshots/06-workspace.jpg" alt="Late Shift multi-window workspace" /></td>
  </tr>
</table>

## What is real

- A normalized virtual file system with stable IDs, nested paths, collisions, cycle protection, search, recents, hidden items, trash, restore, duplication, and sorting.
- A window manager with focus and z-index, cascade placement, drag, resize, minimize, maximize, restore, snapping, keyboard controls, and saved layouts.
- Explorer, Notes, Music, Terminal, Settings, Internal Browser, and Workspace Manager operating on the same state.
- One validated action coordinator. Manual controls, terminal commands, and BRIXY all use the same mutations, ordered events, permissions, previews, and bounded undo history.
- A versioned Zod-validated snapshot in local storage with debounced persistence, corrupt-state recovery, migration entrypoint, and deterministic reset.
- A deterministic BRIXY router that remains complete offline, plus optional streamed NVIDIA conversation and bounded tool execution.
- A user-activated fullscreen entry, install manifest, reduced-motion path, mobile explanation, keyboard operation, and zero forced audio.

```text
UI / Terminal / BRIXY
          │
          ▼
   WorldAction coordinator
          │
    validate + mutate
          │
          ▼
 focused Zustand stores ──► ordered WorldEvents
          │                         │
          └────────► persistence ◄──┘
                                    └──► BRIXY reactions
```

## BRIXY and NVIDIA

BRIXY's local commands, previews, permissions, memories, and undo never depend on a network model. When `NVIDIA_API_KEY` is configured, conversational requests use `nvidia/nemotron-3-super-120b-a12b` through a same-origin server endpoint. The browser never receives the key.

Fogdeck sends the current prompt, recent conversation, app names, selected filenames, window state, recent event types, and approved memory summaries. It does not send virtual file contents. NVIDIA receives prompts and generated outputs under its own service terms. Conversation stays session-only unless **Remember recent conversation** is enabled.

The endpoint validates origin and content type, bounds input and output, rate-limits best-effort by IP, fixes the model server-side, and treats world context as untrusted data. Deterministic permissions, editable previews, and undo remain authoritative even when the model is active.

## Run locally

Requires Node.js 22 or newer.

```powershell
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. Fogdeck is desktop-first at 768px and above; smaller screens receive a dedicated explanation instead of a crushed desktop.

For optional NVIDIA conversation, copy `NVIDIA_API_KEY.example.txt` to `NVIDIA_API_KEY.txt`, replace the placeholder, and restart the dev server. The populated file is ignored by Git and Vercel.

## Verification

```powershell
npm run check
npm run test:e2e -- --project=chromium
```

The full release flow is also configured for installed Chrome, Edge, and Playwright Firefox. CI runs install, lint, typecheck, unit tests, production build, production dependency audit, and the Chromium journey.

## Deploy

Fogdeck builds to a static `dist/` directory. On Vercel:

1. Import the repository or run `npx vercel deploy --prod`.
2. Keep the default Vite build command (`npm run build`) and output directory (`dist`).
3. Add `NVIDIA_API_KEY` as a production environment variable if hosted conversation is wanted.

Without that variable—or on a purely static host—the complete deterministic BRIXY experience remains available.

## Project map

```text
api/             Vercel NVIDIA endpoint
public/          wallpapers, audio, manifest, icons
server/          local NVIDIA proxy
src/app/         desktop shell and error boundary
src/apps/        deep applications
src/components/  reusable interface primitives
src/core/        domain, runtime, stores, persistence, terminal, BRIXY
src/features/    boot, desktop, taskbar, assistant
tests/           unit, component, and end-to-end coverage
```

## Credits and license

Code and original audio are available under the [MIT License](LICENSE). Wallpapers are project-owner-supplied submission assets and are not relicensed by MIT. See [third-party notices](THIRD_PARTY_NOTICES.md) for interface references and dependency credits.
