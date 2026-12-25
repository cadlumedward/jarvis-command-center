# Cadlum AI — Grok Voice setup

## Important: subscription ≠ API key
A paid Grok subscription (grok.com / X Premium / SuperGrok) does **not** give API access.
Grok voice in Cadlum AI uses the **xAI API**, billed separately:
1. Go to https://console.x.ai → sign in → create team/project.
2. Add credits / payment method (API billing is separate from subscription).
3. API Keys → create key. Copy it once; never paste it in chat or commit it.

## Deploy the proxy (key stays server-side)
```bash
cd proxy
cp wrangler.toml.example wrangler.toml
npx wrangler login
npx wrangler secret put XAI_API_KEY   # paste key at prompt
npx wrangler deploy
```
Worker URL looks like `https://cadlum-grok-voice.<account>.workers.dev`.
Check: open `<worker>/health` → `{"ok":true,"grokConfigured":true}`.

## Connect Cadlum AI
Edit `data/config.js`: set `grokWorkerUrl` to the Worker URL, commit/push.
Then in Cadlum AI tap the voice-mode button to cycle:
- **Browser fallback voice** — free Chrome speech (default, always works)
- **Grok voice** — mic = browser recognition, answer spoken by Grok TTS (`POST /tts` → xAI `/v1/tts`)
- **Grok Live** — mic = realtime speech-to-speech (`wss://api.x.ai/v1/realtime?model=grok-voice-latest`,
  ephemeral token minted by Worker `POST /realtime/token` → xAI `/v1/realtime/client_secrets`;
  Grok can open tabs via `open_tab` tool). Tap mic again to stop.

Any Grok failure (no Worker, no credits, network) falls back to browser voice automatically.
Commands/tabs work in every mode.

## Cost / safety
- xAI voice is usage-billed (realtime per minute, TTS per character) — check console.x.ai pricing.
- Worker origin check is not authentication: add Cloudflare Access or a rate-limit rule
  before sharing the URL widely. Rotate the API key in console if leaked.
- Voice is read-only: it opens tabs/answers from snapshot; it never marks payroll paid or edits data.


UI: mic-only orb. Tap mic = Grok Live default; keyboard toggle reveals text. Browser voice only on Grok setup/error.
