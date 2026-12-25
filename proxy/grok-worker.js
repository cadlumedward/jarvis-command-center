// Cadlum AI Grok voice proxy — Cloudflare Worker. XAI_API_KEY is a Worker secret, never in repo/browser.
// Paid Grok subscription != xAI API key. Get API key + credits at console.x.ai (separate billing).
// Routes: GET /health · POST /tts {text,voice_id,language} -> mp3 · POST /realtime/token -> ephemeral token
// Env: XAI_API_KEY (secret, required) · ALLOWED_ORIGIN (default https://cadlumedward.github.io)
// NOTE: origin check is not auth. Put Cloudflare Access / rate-limit rule in front before heavy use.
const VOICES = ["ara","eve","leo","rex","sal"];
export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const allowed = env.ALLOWED_ORIGIN || "https://cadlumedward.github.io";
    const cors = {
      "Access-Control-Allow-Origin": origin === allowed ? origin : allowed,
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (req.method === "OPTIONS") return new Response(null, {headers: cors});
    const url = new URL(req.url);
    const json = (o, s = 200) => Response.json(o, {status: s, headers: cors});
    if (url.pathname === "/health")
      return json({ok: true, grokConfigured: Boolean(env.XAI_API_KEY)});
    if (!env.XAI_API_KEY)
      return json({error: "XAI_API_KEY secret not set on Worker"}, 503);
    const auth = {Authorization: `Bearer ${env.XAI_API_KEY}`, "Content-Type": "application/json"};

    if (url.pathname === "/tts" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const text = String(b.text || "").slice(0, 2000).trim();
      if (!text) return json({error: "text required"}, 400);
      const voice = VOICES.includes(String(b.voice_id || "").toLowerCase())
        ? String(b.voice_id).toLowerCase() : "eve";
      const r = await fetch("https://api.x.ai/v1/tts", {method: "POST", headers: auth,
        body: JSON.stringify({text, voice_id: voice, language: b.language || "en"})});
      if (!r.ok) return json({error: "xAI TTS failed", status: r.status}, 502);
      return new Response(r.body, {headers: {...cors,
        "Content-Type": r.headers.get("Content-Type") || "audio/mpeg"}});
    }
    if (url.pathname === "/realtime/token" && req.method === "POST") {
      const r = await fetch("https://api.x.ai/v1/realtime/client_secrets",
        {method: "POST", headers: auth,
         body: JSON.stringify({expires_after: {seconds: 300}})});
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return json({error: "xAI token mint failed", status: r.status}, 502);
      return json(data); // ephemeral only; long-lived key stays here
    }
    return json({error: "not found"}, 404);
  }
};
