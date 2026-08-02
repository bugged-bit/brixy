<h1 align="center">BRIXY</h1>

<p align="center"><strong>BRIXY is a context-aware resident assistant inside a nostalgic browser desktop. It plans with NVIDIA Nemotron, acts through permissioned local tools, previews changes, remembers approved patterns, survives offline, and can undo its work.</strong></p>

<p align="center">
  <a href="https://brixy-oc.vercel.app">Try BRIXY</a> ·
  <a href="#90-second-judge-demo">Judge demo</a> ·
  <a href="docs/submission.md">Submission media</a> ·
  <a href="docs/technical.md">Technical notes</a>
</p>

<p align="center">
  <img src="docs/assets/banner-5x4.jpg" alt="BRIXY arranging a working Fogdeck desktop" width="100%" />
</p>

## The problem

Most assistants live in a chat box beside the work. They can suggest what to do, but they rarely understand the state of the workspace, act through the same controls as the user, or make their changes easy to inspect and reverse.

## The solution

BRIXY lives inside Fogdeck, a persistent browser desktop where files, windows, apps, settings, workspaces, and activity all share one world. It notices useful context, offers a small next step, previews consequential changes, and acts only through Fogdeck's permissioned runtime.

- **Contextual:** BRIXY reacts to the active window, selected files, and recent activity.
- **Accountable:** cleanups and workspace changes use editable previews, explicit approval, ordered events, and bounded undo.
- **Useful offline:** deterministic commands, permissions, persistence, and recovery do not depend on a model connection.
- **Out of the way:** dismiss BRIXY and Fogdeck remains a complete desktop.

<p align="center">
  <img src="docs/assets/brixy-ascii.gif" alt="Animated ASCII portrait of BRIXY" width="300" />
</p>

## NVIDIA integration

With `NVIDIA_API_KEY` configured, BRIXY uses **`nvidia/nemotron-3-super-120b-a12b`** for streamed conversation and bounded operation planning. A same-origin Vercel function keeps the key server-side, validates and limits requests, and returns either natural-language output or a plan of at most three supported Fogdeck operations.

The model proposes; Fogdeck decides. Local capability checks, permission prompts, editable previews, execution, event history, and undo remain authoritative. BRIXY sends filenames and non-content workspace context—not virtual file contents—and falls back cleanly to its local router when NVIDIA is unavailable.

## 90-second judge demo

1. Open the [live demo](https://brixy-oc.vercel.app), choose **Power on**, then **Show me the useful bit**.
2. Open **Downloads**. BRIXY identifies the mess and offers a cleanup without blocking exploration.
3. Review the proposed moves, leave anything you want untouched, and approve the rest.
4. Choose **Undo the cleanup** and watch the same world return to its prior state.
5. Choose **Make something** or **Keep organizing** to arrange a working multi-window desk, then ask BRIXY to open Terminal or change a setting to see the permission boundary.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/01-desktop-intro.jpg" alt="BRIXY greeting the user on the Fogdeck desktop" /></td>
    <td width="50%"><img src="docs/assets/02-cleanup-review.jpg" alt="BRIXY cleanup preview with editable file moves" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Context first, interruption second.</sub></td>
    <td align="center"><sub>Every consequential move is visible before it runs.</sub></td>
  </tr>
</table>

## Built for trust

Fogdeck is not a static mockup. Explorer, Notes, Music, Terminal, Settings, Workspaces, and BRIXY operate on the same normalized file system, window manager, action coordinator, event stream, persistence layer, and undo history. Corrupt saved state is rejected safely, keyboard and reduced-motion paths are supported, and the NVIDIA boundary never bypasses local permissions.

**Stack:** React 19 · TypeScript · Zustand · Zod · Vite · NVIDIA Nemotron · Vercel

Architecture, local setup, verification commands, deployment notes, and directory responsibilities are collected in [docs/technical.md](docs/technical.md).

## Run locally

Requires Node.js 22 or newer.

```powershell
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. BRIXY works locally without a model key. To enable NVIDIA conversation, copy `NVIDIA_API_KEY.example.txt` to `NVIDIA_API_KEY.txt`, add your key, and restart Vite; the populated file is ignored by Git and Vercel.

## License

Code and original audio are available under the [MIT License](LICENSE). Wallpaper terms and interface credits are recorded in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
