# Jarvis tickets → Muse Brain

New ticket IDs are allocated by Apps Script under a lock, starting after the current highest ID. CI00001–CI00005 are never reused. An existing file is never overwritten by a create. Updates append history and keep the stored lane.

`GET /tickets/events` reads `_TICKET_INDEX.json`. Run `rebuildTicketIndex()` once after deploying the script, then deploy a new Apps Script version.

Duplicate open commands are shown back to Edward instead of creating a second ticket. Void needs a reason. Files are never deleted.

## Auth
Origin is not authentication. After redeploy, ticket reads and writes need header `X-Cadlum-Owner-Token` matching Worker secret `OWNER_TOKEN` (or `TICKET_WRITE_TOKEN`). The Apps Script still checks `BRAIN_TICKET_TOKEN`.

## Secrets (Worker only)
- `XAI_API_KEY`
- `BRAIN_TICKET_WEBHOOK`
- `BRAIN_TICKET_TOKEN`
- `OWNER_TOKEN`
