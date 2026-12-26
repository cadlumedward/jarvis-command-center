# CAD Nexus Tickets → Brain (LIVE 2026-12-26)

Voice/text flag/command in CAD Nexus creates ticket **CI00001, CI00002, …**
sequential, routed to the right agent pipeline, auto-submitted to Worker
`POST /tickets`, written into Brain 00 as `CIxxxxx.md`. Agents check/respond
at 05:00 / 09:30 / 12:30 / 22:30 / 23:30 PH blocks. Export/Copy fallback stays.

## Live route (verified 2026-12-26 ~01:46 PH)
CAD Nexus (voice/text) → Cloudflare Worker `cadlum-grok-voice` `POST /tickets`
→ Apps Script `cadlum-ticket-writer` web app (Execute as owner, Anyone,
shared-token validated in script) → Drive Brain 00 Index & Master Map
(folder `1Yiy7i4_IAsAtpdAqJZj8ebboC2F1DkZo`) `CIxxxxx.md`, duplicate-safe.

- Worker health: `https://cadlum-grok-voice.cadlume.workers.dev/health`
  → `{"ok":true,"grokConfigured":true,"driveConfigured":true}`
- Proof ticket: **CI00003** [open] P2 voice-ticket test, Source: voice,
  Created 2026-12-26 01:45 PH, file `CI00003.md` in Brain 00 verified by listing + read.
- Edward authorized the Apps Script Drive access himself (phone Yes + Allow).
  No Google service-account key copy needed; that path is retired.

## Worker secrets (Cloudflare only, never repo/chat/Brain)
- `XAI_API_KEY` — voice backend
- `BRAIN_TICKET_WEBHOOK` — Apps Script web-app URL
- `BRAIN_TICKET_TOKEN` — shared token, must match script property
- Optional: `TICKET_WRITE_TOKEN`, var `BRAIN_TICKETS_FOLDER_ID`, `ALLOWED_ORIGIN`

Repo `proxy/grok-worker.js` mirrors the live webhook route. If Worker code is
ever re-pasted, keep the secrets above; do not re-add Google private-key secrets.

## Security
Origin check is not auth. Shared token lives only in Worker secret + Apps
Script property. Add Cloudflare rate-limit/Access before heavy use.
Never put webhook URL+token, keys, or staff emails in repo/chat/Brain.
