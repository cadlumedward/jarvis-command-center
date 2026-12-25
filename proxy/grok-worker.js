// Cadlum AI Worker — voice proxy + ticket-to-Brain writer. Secrets only in Worker, never repo/browser.
// Routes: GET /health · POST /tts · POST /realtime/token · POST /tickets {ticket}
// Secrets: XAI_API_KEY · GOOGLE_SERVICE_ACCOUNT_EMAIL · GOOGLE_PRIVATE_KEY (PEM, \n escaped ok)
// Vars: ALLOWED_ORIGIN · BRAIN_TICKETS_FOLDER_ID (default Brain 00) · TICKET_WRITE_TOKEN (optional, recommended)
const VOICES = ["ara","eve","leo","rex","sal"];
const BRAIN00 = "1Yiy7i4_IAsAtpdAqJZj8ebboC2F1DkZo";
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const b64urlStr = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
async function googleToken(env){
  const now = Math.floor(Date.now()/1000);
  const head = b64urlStr(JSON.stringify({alg:"RS256",typ:"JWT"}));
  const claim = b64urlStr(JSON.stringify({iss:env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    scope:"https://www.googleapis.com/auth/drive.file",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600}));
  const pem = String(env.GOOGLE_PRIVATE_KEY||"").replace(/\\n/g,"\n")
    .replace(/-----BEGIN PRIVATE KEY-----/,"").replace(/-----END PRIVATE KEY-----/,"").replace(/\s/g,"");
  const der = Uint8Array.from(atob(pem), c=>c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der.buffer,
    {name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"}, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key,
    new TextEncoder().encode(head+"."+claim));
  const jwt = head+"."+claim+"."+b64url(sig);
  const r = await fetch("https://oauth2.googleapis.com/token",{method:"POST",
    headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:jwt})});
  const d = await r.json().catch(()=>({}));
  if(!r.ok||!d.access_token) throw new Error("google token "+r.status);
  return d.access_token;
}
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
    const driveConfigured = Boolean(env.GOOGLE_SERVICE_ACCOUNT_EMAIL && env.GOOGLE_PRIVATE_KEY);
    if (url.pathname==="/health")
      return json({ok:true,grokConfigured:Boolean(env.XAI_API_KEY),driveConfigured,
        ticketsEndpoint:"POST /tickets",brainFolder:env.BRAIN_TICKETS_FOLDER_ID||BRAIN00});
    if (url.pathname==="/tickets" && req.method==="POST") {
      if (origin && origin!==allowed) return json({error:"origin not allowed"},403);
      if (env.TICKET_WRITE_TOKEN &&
          req.headers.get("X-Cadlum-Ticket-Token")!==env.TICKET_WRITE_TOKEN)
        return json({error:"ticket token required"},401);
      if (!driveConfigured)
        return json({error:"Drive service account not configured",setup:"docs/TICKETS-BRAIN.md"},503);
      const b = await req.json().catch(()=>({}));
      const t = b.ticket||b;
      if (!/^CI\d{5,}$/.test(String(t.id||""))) return json({error:"ticket id must be CI00001 format"},400);
      if (!String(t.command||"").trim()) return json({error:"command required"},400);
      try{
        const token = await googleToken(env);
        const folder = env.BRAIN_TICKETS_FOLDER_ID||BRAIN00;
        const name = `ticket-${t.id}.md`;
        const q = encodeURIComponent(`name='${name}' and '${folder}' in parents and trashed=false`);
        const found = await (await fetch(
          `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
          {headers:{Authorization:`Bearer ${token}`}})).json().catch(()=>({}));
        if (found.files&&found.files.length)
          return json({ok:true,duplicate:true,id:t.id,fileId:found.files[0].id,name});
        const boundary="cadlum"+Date.now();
        const meta=JSON.stringify({name,parents:[folder],mimeType:"text/markdown"});
        const body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: text/markdown\r\n\r\n${ticketMd(t)}\r\n--${boundary}--`;
        const r=await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
          {method:"POST",headers:{Authorization:`Bearer ${token}`,
           "Content-Type":`multipart/related; boundary=${boundary}`},body});
        const d=await r.json().catch(()=>({}));
        if(!r.ok) return json({error:"Drive write failed",status:r.status,detail:d.error?.message||""},502);
        return json({ok:true,id:t.id,fileId:d.id,name:d.name,webViewLink:d.webViewLink||""});
      }catch(e){ return json({error:"ticket write failed",detail:String(e.message||e).slice(0,200)},502); }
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
