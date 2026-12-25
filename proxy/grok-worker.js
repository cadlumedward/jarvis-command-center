// Cadlum AI Worker — voice proxy + ticket-to-Brain writer. Secrets only in Worker, never repo/browser.
// Routes: GET /health · POST /tts · POST /realtime/token · POST /tickets {ticket} · GET /tickets/CIxxxxx
// Secrets: XAI_API_KEY · BRAIN_TICKET_WEBHOOK (Apps Script web-app URL) · BRAIN_TICKET_TOKEN (shared token)
// Vars: ALLOWED_ORIGIN · BRAIN_TICKETS_FOLDER_ID (default Brain 00) · TICKET_WRITE_TOKEN (optional, recommended)
// Live route (2026-12-26): POST /tickets -> this Worker -> Apps Script cadlum-ticket-writer
// (Execute as owner, Anyone, token-validated) -> Brain 00 CIxxxxx.md. No Google key in Worker/repo.
const VOICES = ["ara","eve","leo","rex","sal"];
const BRAIN00 = "1Yiy7i4_IAsAtpdAqJZj8ebboC2F1DkZo";
function ticketMd(t){
  const s=(v,n=500)=>String(v??"").slice(0,n);
  return `# ${s(t.id,20)} [${s(t.status,20)}] ${s(t.priority,5)} — ${s(t.command,300)}\n\n`+
  (t.legacyId?`- Legacy ID: ${s(t.legacyId,60)}\n`:"")+
  `- Lane: ${s(t.lane,40)}\n- Assigned: ${s(t.agent,40)}\n- Gate: ${s(t.gate,80)}\n`+
  `- Source: ${s(t.source,40)} · Created: ${s(t.created,60)} PH\n- Response: ${s(t.response,1000)||"(waiting agent check)"}\n\n`+
  `Agents: check at 05:00 / 09:30 / 12:30 / 22:30 / 23:30 PH. Move open → checking → responded/done/blocked in Brain queue. Approval gates stop for Edward.\n`;
}
export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const allowed = env.ALLOWED_ORIGIN || "https://cadlumedward.github.io";
    const cors = {"Access-Control-Allow-Origin": origin===allowed?origin:allowed,
      "Access-Control-Allow-Methods":"GET,POST,OPTIONS",
      "Access-Control-Allow-Headers":"Content-Type, X-Cadlum-Ticket-Token"};
    if (req.method==="OPTIONS") return new Response(null,{headers:cors});
    const url = new URL(req.url);
    const json = (o,s=200)=>Response.json(o,{status:s,headers:cors});
    const driveConfigured = Boolean(env.BRAIN_TICKET_WEBHOOK);
    if (url.pathname==="/health")
      return json({ok:true,grokConfigured:Boolean(env.XAI_API_KEY),driveConfigured,
        ticketsEndpoint:"POST /tickets · GET /tickets/CIxxxxx",brainFolder:env.BRAIN_TICKETS_FOLDER_ID||BRAIN00});
    if (url.pathname==="/tickets" && req.method==="POST") {
      if (origin && origin!==allowed) return json({error:"origin not allowed"},403);
      if (env.TICKET_WRITE_TOKEN &&
          req.headers.get("X-Cadlum-Ticket-Token")!==env.TICKET_WRITE_TOKEN)
        return json({error:"ticket token required"},401);
      if (!driveConfigured)
        return json({error:"Brain ticket webhook not configured",setup:"docs/TICKETS-BRAIN.md"},503);
      const b = await req.json().catch(()=>({}));
      const t = b.ticket||b;
      if (!/^CI\d{5,}$/.test(String(t.id||""))) return json({error:"ticket id must be CI00001 format"},400);
      if (!String(t.command||"").trim()) return json({error:"command required"},400);
      try{
        const r=await fetch(env.BRAIN_TICKET_WEBHOOK,{method:"POST",
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify({token:env.BRAIN_TICKET_TOKEN||"",ticket:t,markdown:ticketMd(t),
            folderId:env.BRAIN_TICKETS_FOLDER_ID||BRAIN00})});
        const d=await r.json().catch(()=>({}));
        if(!r.ok||d.ok===false) return json({error:"Brain webhook write failed",status:r.status,detail:String(d.error||"").slice(0,200)},502);
        return json({ok:true,id:t.id,fileId:d.fileId||d.id||"",name:d.name||(t.id+".md"),duplicate:Boolean(d.duplicate)});
      }catch(e){ return json({error:"ticket write failed",detail:String(e.message||e).slice(0,200)},502); }
    }
    if (url.pathname==="/tickets/events" && req.method==="GET") {
      if (origin && origin!==allowed) return json({error:"origin not allowed"},403);
      if (!driveConfigured) return json({error:"Brain ticket webhook not configured"},503);
      try{const u=new URL(env.BRAIN_TICKET_WEBHOOK);
        u.searchParams.set("action","events");u.searchParams.set("since",url.searchParams.get("since")||"0");
        u.searchParams.set("token",env.BRAIN_TICKET_TOKEN||"");
        u.searchParams.set("folderId",env.BRAIN_TICKETS_FOLDER_ID||BRAIN00);
        const r=await fetch(u.toString(),{redirect:"follow"});const d=await r.json().catch(()=>({}));
        if(!r.ok||d.ok===false)return json({ok:false,error:String(d.error||"events read failed — Apps Script doGet update needed").slice(0,240)},502);
        return json({ok:true,events:d.events||[],server_time:d.server_time||Date.now()});
      }catch(e){return json({ok:false,error:"events read failed"},502);}
    }
    const ticketMatch=url.pathname.match(/^\/tickets\/(CI\d{5,})$/i);
    if (ticketMatch && req.method==="GET") {
      if (origin && origin!==allowed) return json({error:"origin not allowed"},403);
      if (!driveConfigured) return json({error:"Brain ticket webhook not configured"},503);
      const id=ticketMatch[1].toUpperCase();
      try{
        const u=new URL(env.BRAIN_TICKET_WEBHOOK);
        u.searchParams.set("action","status");u.searchParams.set("id",id);
        u.searchParams.set("token",env.BRAIN_TICKET_TOKEN||"");
        u.searchParams.set("folderId",env.BRAIN_TICKETS_FOLDER_ID||BRAIN00);
        const r=await fetch(u.toString(),{method:"GET",redirect:"follow"});
        const d=await r.json().catch(()=>({}));
        if(!r.ok||d.ok===false) return json({ok:false,ticket_id:id,error:String(d.error||"Brain ticket read failed — Apps Script doGet deployment update may be needed").slice(0,240),status:r.status},502);
        return json({ok:true,ticket_id:id,status:d.status||"open",command:d.command||"",
          agent:d.agent||d.assigned_agent||"",priority:d.priority||"",response:d.response||"",source:"Brain"});
      }catch(e){ return json({ok:false,ticket_id:id,error:"ticket read failed",detail:String(e.message||e).slice(0,200)},502); }
    }
    if (!env.XAI_API_KEY) return json({error:"XAI_API_KEY secret not set on Worker"},503);
    const auth={Authorization:`Bearer ${env.XAI_API_KEY}`,"Content-Type":"application/json"};
    if (url.pathname==="/tts" && req.method==="POST") {
      const b=await req.json().catch(()=>({}));
      const text=String(b.text||"").slice(0,2000).trim();
      if(!text) return json({error:"text required"},400);
      const voice=VOICES.includes(String(b.voice_id||"").toLowerCase())?String(b.voice_id).toLowerCase():"eve";
      const r=await fetch("https://api.x.ai/v1/tts",{method:"POST",headers:auth,
        body:JSON.stringify({text,voice_id:voice,language:b.language||"en"})});
      if(!r.ok) return json({error:"xAI TTS failed",status:r.status},502);
      return new Response(r.body,{headers:{...cors,"Content-Type":r.headers.get("Content-Type")||"audio/mpeg"}});
    }
    if (url.pathname==="/realtime/token" && req.method==="POST") {
      const r=await fetch("https://api.x.ai/v1/realtime/client_secrets",
        {method:"POST",headers:auth,body:JSON.stringify({expires_after:{seconds:300}})});
      const data=await r.json().catch(()=>({}));
      if(!r.ok) return json({error:"xAI token mint failed",status:r.status},502);
      return json(data);
    }
    return json({error:"not found"},404);
  }
};
