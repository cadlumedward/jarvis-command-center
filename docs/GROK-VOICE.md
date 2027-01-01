# Jarvis — AI Office Grok voice

The xAI API key stays in the Cloudflare Worker.

After the Worker source in this repo is deployed, `POST /realtime/token` and `POST /tts` require the owner token. Enter that token once in the page. It stays in the browser, not in the repo.

Session instructions come from the project registry and the dated snapshot. The assistant must name the data date and say UNVERIFIED when a value is missing.

Voice does not mark payroll paid and does not delete tickets.
