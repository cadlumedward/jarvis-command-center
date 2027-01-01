// Jarvis — AI Office Worker. Secrets stay in the Worker. Origin is not authentication.
const VOICES = ["ara", "eve", "leo", "rex", "sal"];
const BRAIN00 = "1Yiy7i4_IAsAtpdAqJZj8ebboC2F1DkZo";
const SUMMARY = {
  asOf: "2026-12-31 PH",
  goal: "≈₱1,407.50 / ₱100,000 · 1.41% · 31 orders · through Dec 28, 2026 · NOT ON TRACK",
  goalScope: "December 2026 affiliate commissions only",
  payroll: "Reconciled ₱1,331.89, Mark Paid HELD. Edward pending $36.525. REM pending $10.95.",
  uploads: "Combined approved 677. Pending audits 0 (Dec 31).",
  posting: "Dec 26–31 core posts 81/108. Jan 1 Edward Pages scheduled, not confirmed live.",
  source: "Muse Brain aggregates only"
};

function ownerToken(req) {
  return req.headers.get("X-Cadlum-Owner-Token") || req.headers.get("X-Cadlum-Ticket-Token") || "";
}
function ownerOk(req, env) {
  const expected = env.OWNER_TOKEN || env.TICKET_WRITE_TOKEN || "";
  return Boolean(expected) && ownerToken(req) === expected;
}
async function fetchBrain(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms || 9000);
  try { return await fetch(url, { redirect: "follow", signal: ctrl.signal }); }
  finally { clearTimeout(timer); }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const allowed = env.ALLOWED_ORIGIN || "https://cadlumedward.github.io";
    const cors = {
      "Access-Control-Allow-Origin": origin === allowed ? origin : allowed,
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Cadlum-Ticket-Token, X-Cadlum-Owner-Token"
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(req.url);
    const json = (o, s = 200) => Response.json(o, { status: s, headers: cors });
    const driveConfigured = Boolean(env.BRAIN_TICKET_WEBHOOK);
    const authConfigured = Boolean(env.OWNER_TOKEN || env.TICKET_WRITE_TOKEN);

    if (url.pathname === "/health") {
      return json({
        ok: true,
        grokConfigured: Boolean(env.XAI_API_KEY),
        driveConfigured,
        authConfigured,
        ticketSync: "separate — GET /tickets/events reports its own ok flag",
        brainFolder: env.BRAIN_TICKETS_FOLDER_ID || BRAIN00
      });
    }

    const needsOwner = url.pathname === "/tickets" || url.pathname.startsWith("/tickets/") ||
      url.pathname === "/tts" || url.pathname === "/realtime/token" || url.pathname === "/credits" ||
      url.pathname === "/api/summary";
    if (needsOwner) {
      if (origin && origin !== allowed) return json({ error: "origin not allowed" }, 403);
      if (!authConfigured) return json({ error: "owner auth not configured" }, 503);
      if (!ownerOk(req, env)) return json({ error: "owner token required" }, 401);
    }

    if (url.pathname === "/api/summary" && req.method === "GET") return json({ ok: true, summary: SUMMARY });

    if (url.pathname === "/tickets" && req.method === "POST") {
      if (!driveConfigured) return json({ error: "Brain ticket webhook not configured" }, 503);
      const b = await req.json().catch(() => ({}));
      const t = b.ticket || b;
      if (b.action !== "update" && !String(t.command || "").trim()) return json({ error: "command required" }, 400);
      if (b.action === "update" && !/^CI\d{5,}$/.test(String(t.id || ""))) return json({ error: "ticket id required for update" }, 400);
      if (b.action === "update" && String(t.status || "").toLowerCase() === "void" && !String(t.response || t.voidReason || "").trim())
        return json({ error: "void requires a reason" }, 400);
      try {
        const payload = { token: env.BRAIN_TICKET_TOKEN || "", action: b.action === "update" ? "update" : "create", ticket: t, folderId: env.BRAIN_TICKETS_FOLDER_ID || BRAIN00 };
        if (payload.action === "create") delete payload.ticket.id;
        const posted = await fetch(env.BRAIN_TICKET_WEBHOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        const d = await posted.json().catch(() => ({}));
        if (!posted.ok || d.ok === false) return json({ ok: false, error: String(d.error || "Brain webhook write failed").slice(0, 200) }, 502);
        if (payload.action === "create" && !d.created) return json({ ok: false, error: "Brain did not confirm a new ticket" }, 502);
        return json({ ok: true, created: Boolean(d.created), updated: Boolean(d.updated), id: d.id || t.id, fileId: d.fileId || "", lane: d.lane || t.lane || "" });
      } catch (e) {
        return json({ ok: false, error: "ticket write failed" }, 502);
      }
    }

    if ((url.pathname === "/tickets/events" || url.pathname === "/tickets") && req.method === "GET") {
      if (!driveConfigured) return json({ ok: false, error: "Brain ticket webhook not configured" }, 503);
      try {
        const u = new URL(env.BRAIN_TICKET_WEBHOOK);
        u.searchParams.set("action", "events");
        u.searchParams.set("since", url.searchParams.get("since") || "0");
        u.searchParams.set("offset", url.searchParams.get("offset") || "0");
        u.searchParams.set("limit", url.searchParams.get("limit") || "30");
        u.searchParams.set("token", env.BRAIN_TICKET_TOKEN || "");
        u.searchParams.set("folderId", env.BRAIN_TICKETS_FOLDER_ID || BRAIN00);
        const r = await fetchBrain(u.toString(), 9000);
        const d = await r.json().catch(() => ({}));
        if (!r.ok || d.ok === false) return json({ ok: false, error: String(d.error || "events read failed").slice(0, 240) }, 502);
        return json({ ok: true, events: d.events || [], next: d.next || null, server_time: d.server_time || Date.now() });
      } catch (e) {
        return json({ ok: false, error: e && e.name === "AbortError" ? "events read timed out" : "events read failed" }, 504);
      }
    }

    const ticketMatch = url.pathname.match(/^\/tickets\/(CI\d{5,})$/i);
    if (ticketMatch && req.method === "GET") {
      if (!driveConfigured) return json({ error: "Brain ticket webhook not configured" }, 503);
      const id = ticketMatch[1].toUpperCase();
      try {
        const u = new URL(env.BRAIN_TICKET_WEBHOOK);
        u.searchParams.set("action", "status");
        u.searchParams.set("id", id);
        u.searchParams.set("token", env.BRAIN_TICKET_TOKEN || "");
        u.searchParams.set("folderId", env.BRAIN_TICKETS_FOLDER_ID || BRAIN00);
        const r = await fetchBrain(u.toString(), 9000);
        const d = await r.json().catch(() => ({}));
        if (!r.ok || d.ok === false) return json({ ok: false, ticket_id: id, error: String(d.error || "Brain ticket read failed").slice(0, 240) }, 502);
        return json({ ok: true, ticket_id: id, status: d.status || "open", command: d.command || "", agent: d.agent || "", lane: d.lane || "", priority: d.priority || "", response: d.response || "", history: d.history || [], source: "Brain" });
      } catch (e) {
        return json({ ok: false, ticket_id: id, error: "ticket read failed" }, 502);
      }
    }

    if (url.pathname === "/credits" && req.method === "GET") {
      return json({ ok: true, providers: { muse: { available: false, error: "No Muse credit-balance API" } }, checked_at: new Date().toISOString(), note: "Credit figures stay UNVERIFIED unless a billing secret is configured." });
    }

    if (!env.XAI_API_KEY) return json({ error: "XAI_API_KEY secret not set on Worker" }, 503);
    const auth = { Authorization: `Bearer ${env.XAI_API_KEY}`, "Content-Type": "application/json" };
    if (url.pathname === "/tts" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const text = String(b.text || "").slice(0, 2000).trim();
      if (!text) return json({ error: "text required" }, 400);
      const voice = VOICES.includes(String(b.voice_id || "").toLowerCase()) ? String(b.voice_id).toLowerCase() : "eve";
      const r = await fetch("https://api.x.ai/v1/tts", { method: "POST", headers: auth, body: JSON.stringify({ text, voice_id: voice, language: b.language || "en" }) });
      if (!r.ok) return json({ error: "xAI TTS failed", status: r.status }, 502);
      return new Response(r.body, { headers: { ...cors, "Content-Type": r.headers.get("Content-Type") || "audio/mpeg" } });
    }
    if (url.pathname === "/realtime/token" && req.method === "POST") {
      const r = await fetch("https://api.x.ai/v1/realtime/client_secrets", { method: "POST", headers: auth, body: JSON.stringify({ expires_after: { seconds: 300 } }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return json({ error: "xAI token mint failed", status: r.status }, 502);
      return json(data);
    }
    return json({ error: "not found" }, 404);
  }
};
