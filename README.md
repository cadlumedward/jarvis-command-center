# Jarvis — AI Office

Command center for Edward's AI Office projects. It reads Muse Brain only and accepts only projects in `data/registry.js`.

This public repo stores dated aggregates. It does not store secrets, staff emails, or individual staff pay.

## Run locally
`python3 -m http.server 8080` → http://localhost:8080

## Live data
`data/snapshot.js` is the dated public snapshot. Ticket reads and writes, paid voice, and `/api/summary` require the owner token after the Worker is redeployed. See `docs/TICKETS-BRAIN.md` and `docs/GROK-VOICE.md`.

The older `/api/metrics`, `/api/brain`, `/api/agents`, and `/api/schedule` routes are not deployed. The Drive service-account path is retired.

## Voice
Grok Live goes through the Cloudflare Worker. The xAI key stays a Worker secret.
