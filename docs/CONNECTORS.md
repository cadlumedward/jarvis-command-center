# Connectors (read-only)
Proxy (Cloudflare Worker/Vercel Function) endpoints, owner-auth, aggregates only:
- GET /api/summary -> lanes/staff counts, approved-only pay totals (Sheets/Apps Script server-side)
- GET /api/metrics -> FB/IG/Threads followers/views/engagement/clicks (Meta tokens server-side)
- GET /api/brain -> HANDOFF.md S6 + latest metrics file names (Drive service account, read-only)
- GET /api/agents -> 05_Credit_Handoff_Log latest rows + GitHub commits/PRs (fine-grained PAT server-side)
- GET /api/schedule -> cron/slot state exported by REM desk
Rules: no staff emails, no password hashes, no raw payroll rows, Mark Paid never from CAD Nexus, actions require Edward approval in Muse chat.
Apps needed from Edward: share Edward+REM Apps Script projects (Editor) or publish read-only summary endpoint; Meta app/token if live metrics; Drive folder share to service account.
