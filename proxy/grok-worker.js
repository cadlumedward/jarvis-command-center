// CAD Nexus Worker — voice proxy + ticket-to-Brain writer. Secrets only in Worker, never repo/browser.
// Routes: GET /health · POST /tts · POST /realtime/token · POST /tickets {ticket} · GET /tickets/CIxxxxx
// Secrets: XAI_API_KEY · BRAIN_TICKET_WEBHOOK (Apps Script web-app URL) · BRAIN_TICKET_TOKEN (shared token)
// Vars: ALLOWED_ORIGIN · BRAIN_TICKETS_FOLDER_ID (default Brain 00) · TICKET_WRITE_TOKEN (optional, recommended)
// Live route (2026-12-26): POST /tickets -> this Worker -> Apps Script cadlum-ticket-writer
// (Execute as owner, Anyone, token-validated) -> Brain 00 CIxxxxx.md. No Google key in Worker/repo.
const VOICES = ["ara","eve","leo","rex","sal"];
const BRAIN00 = "1Yiy7i4_IAsAtpdAqJZj8ebboC2F1DkZo";
function ticketMd(t){
  const s=(v,n=4000)=>String(v??"").slice(0,n);
  const hist=Array.isArray(t.history)?t.history.map(h=>`- ${s(h.time,60)} ${s(h.status,20)}: ${s(h.note,1000)}`).join("\n"):"";
  return `# ${s(t.id,20)} [${s(t.status,20)}] ${s(t.priority,5)} — ${s(t.command,4000).split("\n")[0]}\n\n`+
  (t.legacyId?`- Legacy ID: ${s(t.legacyId,60)}\n`:"")+
  `- Lane: ${s(t.lane,40)}\n- Assigned: ${s(t.agent,40)}\n- Creator: ${s(t.creator||t.source,60)}\n- Completer: ${s(t.completedBy||t.completer,60)}\n- Gate: ${s(t.gate,80)}\n`+
  `- Source: ${s(t.source,40)} · Created: ${s(t.created,60)} PH · Updated: ${s(t.updatedAt||t.updated,60)} PH\n- Response: ${s(t.response,4000)||"(waiting agent check)"}\n`+
  (t.status==="void"?`- Void reason: ${s(t.voidReason||t.response,1000)}\n`:"")+
  `\n## Command (full, no truncation)\n${s(t.command,4000)}\n\n## History\n${hist||"- (none)"}\n\n`+
  `Agents: auto-dispatch via Brain queue + watcher; check assigned tickets, move open → checking → responded/done/blocked/void (void needs reason, never delete). Approval gates stop for Edward.\n`;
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
    if (url.pathname==="/tickets" && req.method==="GET") {
      const u2=new URL(req.url); u2.pathname="/tickets/events"; // list = all events
      // fall through via events handler by rewriting search since=0
      url.searchParams.set("since","0");
    }
    if ((url.pathname==="/tickets/events"||url.pathname==="/tickets") && req.method==="GET") {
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
          agent:d.agent||d.assigned_agent||"",priority:d.priority||"",response:d.response||"",creator:d.creator||"",completer:d.completer||"",void_reason:d.void_reason||"",history:d.history||[],source:"Brain"});
      }catch(e){ return json({ok:false,ticket_id:id,error:"ticket read failed",detail:String(e.message||e).slice(0,200)},502); }
    }
    if (url.pathname==="/credits" && req.method==="GET") {
      if (origin && origin!==allowed) return json({error:"origin not allowed"},403);
      const now=new Date(), monthStart=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1);
      const providers={};
      /* xAI: real prepaid balance, Management key + team id (server-side secrets only) */
      if(env.XAI_MANAGEMENT_KEY&&env.XAI_TEAM_ID){try{
        const r=await fetch(`https://management-api.x.ai/v1/billing/teams/${encodeURIComponent(env.XAI_TEAM_ID)}/prepaid/balance`,
          {headers:{Authorization:`Bearer ${env.XAI_MANAGEMENT_KEY}`}});
        const d=await r.json().catch(()=>({}));
        providers.xai=r.ok?{available:true,balance_usd:Number(d.total?.val??d.total??0)/100,unit:"USD prepaid"}
          :{available:false,error:"xAI billing "+r.status};
      }catch(e){providers.xai={available:false,error:"xAI billing unreachable"};}}
      else providers.xai={available:false,error:"needs Worker secrets XAI_MANAGEMENT_KEY + XAI_TEAM_ID"};
      /* OpenAI: no balance API; Admin key costs this month */
      if(env.OPENAI_ADMIN_KEY){try{
        const r=await fetch(`https://api.openai.com/v1/organization/costs?start_time=${Math.floor(monthStart/1000)}&bucket_width=1d&limit=31`,
          {headers:{Authorization:`Bearer ${env.OPENAI_ADMIN_KEY}`}});
        const d=await r.json().catch(()=>({}));let total=0;
        for(const b of d.data||[])for(const x of b.results||[])total+=Number(x.amount?.value||0);
        providers.openai=r.ok?{available:true,month_spend_usd:total,balance_usd:null,note:"OpenAI exposes spend, not remaining balance"}
          :{available:false,error:"OpenAI costs "+r.status};
      }catch(e){providers.openai={available:false,error:"OpenAI unreachable"};}}
      else providers.openai={available:false,error:"needs Worker secret OPENAI_ADMIN_KEY"};
      /* Anthropic: no balance API; Admin key cost report this month (cents string) */
      if(env.ANTHROPIC_ADMIN_KEY){try{
        const qs=new URLSearchParams({starting_at:new Date(monthStart).toISOString(),ending_at:now.toISOString()});
        const r=await fetch(`https://api.anthropic.com/v1/organizations/cost_report?${qs}`,
          {headers:{"x-api-key":env.ANTHROPIC_ADMIN_KEY,"anthropic-version":"2023-06-01"}});
        const d=await r.json().catch(()=>({}));let cents=0;
        const walk=o=>{if(!o||typeof o!=="object")return;if(o.amount!==undefined&&typeof o.amount!=="object")cents+=Number(o.amount)||0;Object.values(o).forEach(walk);};
        walk(d.data||d);
        providers.anthropic=r.ok?{available:true,month_spend_usd:cents/100,balance_usd:null,note:"Anthropic exposes spend, not remaining balance"}
          :{available:false,error:"Anthropic cost "+r.status};
      }catch(e){providers.anthropic={available:false,error:"Anthropic unreachable"};}}
      else providers.anthropic={available:false,error:"needs Worker secret ANTHROPIC_ADMIN_KEY"};
      providers.muse={available:false,error:"No Muse credit-balance API; check Muse subscription/usage in app"};
      return json({ok:true,providers,checked_at:now.toISOString()});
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
