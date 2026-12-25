# Cadlum Tickets → Brain (Worker POST /tickets)

Ticket codes **CI00001, CI00002, …** sequential. Existing local tickets migrate
oldest→newest, legacy `CAD-…` ID preserved. Frontend auto-submits each new
ticket to Worker `POST /tickets`; Worker writes `ticket-CIxxxxx.md` into
Brain 00 Index & Master Map (folder `1Yiy7i4_IAsAtpdAqJZj8ebboC2F1DkZo`).
Duplicate code = no second file. Any failure → ticket stays local,
`Brain: export fallback`, Export/Copy Brain queue .md still works.

## Edward setup (one time, no secrets in chat/repo)
1. Google Cloud Console → create/select project → enable **Google Drive API**.
2. IAM → Service Accounts → create `cadlum-tickets` → Keys → Add key → JSON.
   Note its email (`…@….iam.gserviceaccount.com`). Keep JSON private.
3. Drive → Brain **00 Index & Master Map** folder → Share → add service
   account email as **Editor/Writer**.
4. Cloudflare → Workers → `cadlum-grok-voice` → Edit code → paste latest
   `proxy/grok-worker.js` → Deploy.
5. Worker Settings → Variables and Secrets → add secrets:
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL` = service account email
   - `GOOGLE_PRIVATE_KEY` = `private_key` value from JSON (paste as-is)
   - Optional recommended: `TICKET_WRITE_TOKEN` = long random token;
     then in Cadlum browser console once:
     `localStorage.setItem("cadlumTicketToken","<same token>")`
   - Optional var `BRAIN_TICKETS_FOLDER_ID` (default Brain 00 above).
6. Verify `https://cadlum-grok-voice.cadlume.workers.dev/health`
   → `driveConfigured:true`. Create ticket in Cadlum → Brain 00 gets
   `ticket-CIxxxxx.md`, ticket shows `Brain: synced Brain …`.

## Security
Origin check is not auth. Set `TICKET_WRITE_TOKEN` + Cloudflare rate-limit.
Service account scope `drive.file`; share only Brain 00 folder, nothing else.
Never put JSON key, private key, or token in repo/chat/Brain.
