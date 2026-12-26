# CAD Nexus

Separate read-only command layer over Edward/REM owner+staff dashboards, Brain, metrics.
**Does not modify owner/staff dashboard code. No secrets/staff emails/raw payroll in repo.**
Former names Cadlum AI / Jarvis Command Center are historical aliases only (CI00021/CI00043).

## Run locally
`python3 -m http.server 8080` → http://localhost:8080 (Enter = local preview placeholder gate)

## Private deploy (choose one)
- **Cloudflare Pages + Cloudflare Access** (recommended): private repo → Pages, Access policy owner email only.
- **Vercel + Auth**: import private repo, enable deployment protection / SSO.
- GitHub Pages: private Pages needs paid plan + still no per-user auth for data — do NOT publish data publicly.

## Live data
Static seed in `data/snapshot.js` (Dec 25 verified aggregates). Live via serverless proxy — see `docs/CONNECTORS.md`, `proxy/worker.example.js`. Proxy holds secrets server-side, returns aggregates only, owner-auth required.

## Muse accounts
No direct Muse API. Integration = shared records: Brain `00/HANDOFF.md` §6, Central Metrics `05_Credit_Handoff_Log`, Muse connection sync. Each Muse writes status/blockers there; CAD Nexus reads via proxy/Drive.

## Grok voice
Browser voice default. Grok TTS + Grok Live realtime via Cloudflare Worker proxy — see `docs/GROK-VOICE.md`.
Paid Grok subscription ≠ xAI API key; key is a Worker secret (`XAI_API_KEY`), never in repo.

## Step trace
Every text/voice command shows an animated pipeline — Input → Intent → Data source → Model → Answer (green ok, red failed, amber fallback, e.g. Grok not configured → browser voice). Full audit log in the Trace tab, stored only in the browser.
