# Connectors

Deployed today:
- `GET /health` — configuration flags only. Ticket sync is reported by `/tickets/events`.
- `GET /api/summary` — owner token required. Sanitized Muse Brain aggregates only.
- Ticket routes — owner token required. Apps Script allocates IDs and serves a ticket index.

Not deployed: `/api/metrics`, `/api/brain`, `/api/agents`, `/api/schedule`.
The Drive service-account connector is retired. Grok Bot syncs Muse Brain at 23:30 PH.

Rules: no staff emails, no individual pay, Mark Paid only by Edward.
