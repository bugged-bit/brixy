```text
 ____  ____  _____  ____   __
| __ )|  _ \|_ _\ \/ /\ \ / /
|  _ \| |_) || | \  /  \ V /
| |_) |  _ < | | /  \   | |
|____/|_| \_\___/_/\_\  |_|
```

<h1 align="center">BRIXY</h1>

<p align="center"><strong>BRIXY is the classic desktop assistant rebuilt for today. It follows your context, teaches through real controls, safely acts when invited, remembers what you have learned, and disappears when told.</strong></p>

<p align="center">
  <a href="https://brixy-oc.vercel.app">Try BRIXY</a> ·
  <a href="#90-second-judge-demo">Judge demo</a> ·
  <a href="docs/submission.md">Submission media</a> ·
  <a href="docs/technical.md">Technical notes</a>
</p>

<p align="center">
  <img src="docs/assets/banner-5x4.jpg" alt="BRIXY guiding a real task inside Fogdeck" width="100%" />
</p>

## The problem

Clippy tried to make unfamiliar computers approachable, but it guessed, interrupted, and could not work with the interface it described. Modern assistants moved into chat boxes, where they still sit beside the work instead of helping inside it.

## The solution

BRIXY lives inside Fogdeck, a working early-2000s-inspired browser desktop. It can point at the real control, do the task through the same permissioned runtime, or leave the user alone. Every lesson follows one calm choice: **Show me · Do it for me · Not now**.

- **Teaches in place:** BRIXY spotlights real controls and advances only after the real action succeeds.
- **Acts safely:** consequential work uses editable previews, explicit permission, ordered events, and undo.
- **Adapts without trapping:** completed and dismissed lessons stay remembered locally.
- **Works offline:** bounded fallback guides cover the same three core lessons without a model connection.

<p align="center">
  <img src="docs/assets/brixy-ascii.gif" alt="Animated ASCII portrait of BRIXY" width="300" />
</p>

## NVIDIA integration

With `NVIDIA_API_KEY` configured, BRIXY uses **`nvidia/nemotron-3-super-120b-a12b`** for streamed conversation, bounded operation planning, and live guide planning. The model may choose only from nine registered controls across three lessons; it never returns selectors or clicks arbitrary UI.

The model proposes; Fogdeck decides. Local capability checks, permission prompts, editable previews, execution, event history, and undo remain authoritative. BRIXY sends filenames and non-content workspace context—not virtual file contents—and falls back cleanly to its local router when NVIDIA is unavailable.

## 90-second judge demo

1. Open the [live demo](https://brixy-oc.vercel.app), choose **Power on**, then **Guide me**.
2. Choose **Show me**. BRIXY spotlights Downloads and waits for the real control.
3. Ask BRIXY to tidy, exclude one proposed move, approve the rest, then use **Undo**.
4. Let BRIXY guide you through a new locally autosaved note.
5. Choose **Do it for me** for workspace setup, approve once, and watch the full Late Shift desk return.
6. Dismiss BRIXY. Fogdeck keeps working, and BRIXY stays gone after reload.

[Watch the 60-second product demo](docs/assets/brixy-demo.webm).

<table>
  <tr>
    <td width="50%"><img src="docs/assets/01-first-hello.jpg" alt="BRIXY offering Guide me and Let me explore on the Fogdeck desktop" /></td>
    <td width="50%"><img src="docs/assets/04-cleanup-undo.jpg" alt="BRIXY spotlighting approval in an editable cleanup review" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Help is opt-in from the first hello.</sub></td>
    <td align="center"><sub>Every consequential move is editable, approved, and undoable.</sub></td>
  </tr>
</table>

## Built for trust

Fogdeck is not a static mockup. Explorer, Notes, Music, Terminal, Settings, Workspaces, and BRIXY share one filesystem, window manager, action coordinator, event stream, persistence layer, and undo history. The guide observes those real events, while model output stays bounded by local validation and permissions.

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
