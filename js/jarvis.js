/* CAD Nexus — minimalist galaxy command center. Read-only, separate from owner/staff dashboards. */
const S = window.CADLUM_SNAPSHOT || window.JARVIS_SNAPSHOT;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let liveBlockers=null; /* CI00047: live Brain blocked tickets, replaces stale snapshot blockers */
async function refreshLiveBlockers(){const cfg=window.CADLUM_CONFIG||{};if(!cfg.grokWorkerUrl)return;
 try{const r=await fetch(cfg.grokWorkerUrl.replace(/\/$/,"")+"/tickets/events");const d=await r.json().catch(()=>({}));
  if(r.ok&&d.ok&&Array.isArray(d.events)){liveBlockers=d.events.filter(e=>String(e.status).toLowerCase()==="blocked")
   .map(e=>`${e.ticket_id||e.id} (${e.agent||e.assigned_agent||"unassigned"}): ${String(e.response||e.command||"blocked").slice(0,220)}`);
   if(openTab==="overview"||openTab==="brain")showTabRefresh(openTab);}}catch(e){}}
const esc = v => String(v).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* ---------- galaxy canvas: capped DPR, low particle count, pauses when hidden/panel open ---------- */
(function galaxy(){
  const cv = $("#stars"), ctx = cv.getContext("2d", {alpha:true});
  const robot = $("#robotWrap"), layers = $$(".nebula,.planet");
  const mobile = matchMedia("(max-width:820px)").matches;
  const coarse = matchMedia("(pointer:coarse)").matches;
  let W, H, stars = [], parts = [], px = 0, py = 0, tx = 0, ty = 0;
  let raf = 0, last = 0, pointerQueued = false, resizeTimer = 0;
  const sats = [[".s1",255,72,400,26000],[".s2",205,56,430,18000],[".s3",285,88,368,38000]]
    .map(([sel,rx,ry,cy,per]) => ({el:$(sel),rx,ry,cy,per})).filter(o=>o.el);
  function size(){
    const dpr = Math.min(devicePixelRatio || 1, mobile ? 1 : 1.25);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const n = Math.min(mobile?70:150, Math.floor(W*H/(mobile?16000:14000)));
    stars = Array.from({length:n}, () => ({
      x: Math.random()*W, y: Math.random()*H, r: Math.random()*1.3+.3,
      d: Math.random()*.9+.15, tw: Math.random()*Math.PI*2, sp: Math.random()*.02+.004
    }));
    parts = Array.from({length:mobile?6:14}, () => ({
      x: Math.random()*W, y: Math.random()*H, r: Math.random()*2+.6,
      vx: (Math.random()-.5)*.16, vy: -Math.random()*.22-.05, a: Math.random()*.5+.15
    }));
  }
  function running(){ return !document.hidden && !document.body.classList.contains("panelOpen"); }
  function draw(t){
    raf = 0;
    if(!running()) return; /* paused: visibilitychange / closePanel restarts */
    if(t - last < 33){ raf = requestAnimationFrame(draw); return; } /* ~30fps cap */
    last = t;
    ctx.clearRect(0,0,W,H);
    px += (tx-px)*.04; py += (ty-py)*.04;
    /* flying through stars: slow drift idle, parallax streaks while talking/listening */
    const voice = document.body.dataset.voice || "idle";
    const flying = ["listening","speaking","thinking","connecting"].includes(voice);
    const speed = reduced ? 0 : flying ? 1.15 : .22;
    ctx.strokeStyle = "#cfeaff"; ctx.fillStyle = "#cfeaff"; ctx.lineCap = "round";
    for(const s of stars){
      if(!reduced){ s.x -= speed*s.d; s.y += speed*.28*s.d;
        if(s.x < -24){ s.x = W+24; s.y = Math.random()*H; }
        if(s.y > H+24){ s.y = -24; s.x = Math.random()*W; } }
      const sx = s.x + px*26*s.d, sy = s.y + py*18*s.d;
      ctx.globalAlpha = .35 + .65*Math.abs(Math.sin(s.tw + t*s.sp));
      if(flying && s.d > .55){ /* streak opposite flight direction */
        ctx.lineWidth = s.r; ctx.beginPath();
        ctx.moveTo(sx, sy); ctx.lineTo(sx + 16*s.d, sy - 4.5*s.d); ctx.stroke();
      } else { ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, 7); ctx.fill(); }
    }
    ctx.fillStyle = "#54d8ff"; /* no shadowBlur: expensive per-particle */
    for(const p of parts){
      ctx.globalAlpha = p.a;
      ctx.beginPath(); ctx.arc(p.x + px*44, p.y + py*30, p.r, 0, 7); ctx.fill();
      if(!reduced){ p.x += p.vx*(flying?3:1); p.y += p.vy*(flying?2:1);
        if(p.y < -6){ p.y = H+6; p.x = Math.random()*W; }
        if(p.x < -6) p.x = W+6; if(p.x > W+6) p.x = -6; }
    }
    ctx.globalAlpha = 1;
    if(!reduced) for(const o of sats){
      const a = (t/o.per)*Math.PI*2;
      o.el.setAttribute("cx", 300 + Math.cos(a)*o.rx);
      o.el.setAttribute("cy", o.cy + Math.sin(a)*o.ry);
    }
    if(!reduced) raf = requestAnimationFrame(draw);
  }
  function start(){ if(!raf && running()) raf = requestAnimationFrame(draw); }
  window.__cadlumGalaxyStart = start;
  size();
  addEventListener("resize", () => { clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { size(); start(); }, 180); }, {passive:true});
  document.addEventListener("visibilitychange", start);
  if(!reduced && !coarse) addEventListener("pointermove", e => {
    tx = e.clientX/innerWidth - .5; ty = e.clientY/innerHeight - .5;
    if(pointerQueued) return; pointerQueued = true; /* throttle to one rAF */
    requestAnimationFrame(() => { pointerQueued = false;
      if(document.body.classList.contains("panelOpen")) return;
      robot.style.translate = `${tx*-14}px ${ty*-9}px`;
      layers.forEach((el,i)=>{ const f=(i+1)*7;
        el.style.translate = `${tx*f}px ${ty*f*.7}px`; });
    });
  }, {passive:true});
  start();
})();


/* ---------- robot effects: emotion, greet, celebrate, sleep/wake ---------- */
const RobotFx = (() => {
  let emotionTimer=0, sleepTimer=0;
  const body=document.body;
  function pulse(cls,ms){ if(reduced) return; body.classList.remove(cls); void body.offsetWidth;
    body.classList.add(cls); setTimeout(()=>body.classList.remove(cls),ms); }
  function emotion(name,ms=2600){ body.dataset.emotion=name; clearTimeout(emotionTimer);
    emotionTimer=setTimeout(()=>delete body.dataset.emotion,ms); }
  function success(){ emotion("success"); pulse("nod",1500); pulse("shoot",1250); }
  function celebrate(){ emotion("success",3200); pulse("celebrate",2600); pulse("shoot",1250); pulse("nod",1500); }
  function fail(){ emotion("fail"); pulse("shake",1200); }
  function warn(){ emotion("warn"); pulse("shake",1200); }
  function greet(){ emotion("success",2600); pulse("greeting",2400); pulse("shoot",1250); wake(); }
  function wake(){ body.classList.remove("sleep"); armSleep(); }
  function armSleep(){ clearTimeout(sleepTimer); if(reduced) return;
    sleepTimer=setTimeout(()=>{ const v=body.dataset.voice||"idle";
      if(v==="idle" && !body.classList.contains("panelOpen")) body.classList.add("sleep"); else armSleep(); },45000); }
  ["pointerdown","keydown"].forEach(ev=>addEventListener(ev,wake,{passive:true}));
  armSleep();
  return {success,celebrate,fail,warn,greet,wake,emotion};
})();
window.CadlumRobotFx = RobotFx;

/* ---------- panel content builders (data hidden until tab opened) ---------- */
const card = (big,label,sub="") =>
  `<div class="card reveal"><div class="big">${esc(big)}</div>${esc(label)}${sub?`<br><span class="muted">${esc(sub)}</span>`:""}</div>`;
const sec = t => `<h3 class="sec reveal">${esc(t)}</h3>`;
const table = (head,rows) =>
  `<div class="reveal"><table><tr>${head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr>${
    rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table></div>`;


/* CI00022 notification badges: unseen count per tab, persisted, cleared on view */
let tabBadges={}; try{tabBadges=JSON.parse(localStorage.getItem("cadlumTabBadges")||"{}")}catch(e){}
function saveBadges(){try{localStorage.setItem("cadlumTabBadges",JSON.stringify(tabBadges))}catch(e){}}
function renderBadges(){document.querySelectorAll("#tabs button").forEach(b=>{let el=b.querySelector(".tabBadge");const n=tabBadges[b.dataset.tab]||0;if(!el){el=document.createElement("span");el.className="tabBadge";b.appendChild(el);}el.textContent=n>99?"99+":String(n);el.hidden=!n;b.setAttribute("aria-label",b.dataset.tab+(n?`, ${n} unseen updates`:""));});}
function bumpBadge(tab,n=1){if(openTab===tab)return;tabBadges[tab]=(tabBadges[tab]||0)+n;saveBadges();renderBadges();}
function clearBadge(tab){if(tabBadges[tab]){tabBadges[tab]=0;saveBadges();}renderBadges();}
function funnelHTML(f){
  const max = Math.max(...f.stages.map(s=>parseFloat(String(s[1]).replace(/[^0-9.]/g,""))||0), 1);
  return `<div class="funnel reveal"><h4>${esc(f.label)}</h4>${
    f.stages.map(([label,val],i)=>{
      const num = parseFloat(String(val).replace(/[^0-9.]/g,""))||0;
      const w = Math.max(34, Math.round(100 - i*(66/Math.max(f.stages.length-1,1))));
      const pct = i===0 ? "" : ` · ${max?Math.round(num/max*100):0}% of top`;
      return `<div class="fstage" data-w="${w}" style="width:${w}%"><span class="fv">${esc(val)}</span> <span class="fl">${esc(label)}${pct}</span></div>`;
    }).join("")}<p class="fnote">${esc(f.note)}</p></div>`;
}

/* ---------- Cadlum tickets: flag/command -> ticket -> right agent checks/responds ---------- */
let tickets=[]; try{tickets=JSON.parse(localStorage.getItem("cadlumTickets")||"[]")}catch(e){}
if(!Array.isArray(tickets))tickets=[];
if(!tickets.length){try{const old=JSON.parse(localStorage.getItem("cadlumTaskDrafts")||"[]");if(Array.isArray(old))tickets=old.map(t=>({id:t.id,command:t.command,lane:"CAD Nexus",agent:t.agent,priority:"P2",status:"open",gate:t.gate,source:"migrated draft",created:t.created,response:"",history:[{status:"open",note:"Migrated task draft",time:t.created}]}));}catch(e){}}
const TICKET_STATUSES=["open","checking","responded","done","blocked"];
/* Ticket codes: CI00001, CI00002, ... sequential, never reused in this browser.
   Existing local tickets migrate oldest -> newest, preserving all data + legacy ID. */
let ticketSeq=0; try{ticketSeq=parseInt(localStorage.getItem("cadlumTicketSeq")||"0",10)||0}catch(e){}
function ticketCode(n){return "CI"+String(n).padStart(5,"0");}
function saveTickets(){try{localStorage.setItem("cadlumTickets",JSON.stringify(tickets.slice(0,100)));localStorage.setItem("cadlumTicketSeq",String(ticketSeq));}catch(e){}}
(function migrateTicketCodes(){
  tickets.forEach(t=>{const m=/^CI(\d+)$/.exec(t.id||"");if(m)ticketSeq=Math.max(ticketSeq,parseInt(m[1],10));});
  [...tickets].reverse().forEach(t=>{ /* list is newest-first; assign oldest first */
    if(!/^CI\d+$/.test(t.id||"")){t.legacyId=t.legacyId||t.id||"";t.id=ticketCode(++ticketSeq);
      t.history=Array.isArray(t.history)?t.history:[];t.history.push({status:t.status||"open",note:`Ticket code migrated ${t.legacyId||"(no legacy ID)"} → ${t.id}`,time:new Date().toLocaleString("en-PH",{timeZone:"Asia/Manila",hour12:true})});}
  });
  if(tickets.length)saveTickets();
})();
function nextTicketCode(){return ticketCode(++ticketSeq);}
function nowPH(){return new Date().toLocaleString("en-PH",{timeZone:"Asia/Manila",hour12:true});}
function detectLane(q){q=q.toLowerCase();if(/rem|kusina|beauty|pet|yie/.test(q))return"REM";if(/edward|gadget|bahay|talyer|regalo|julius|irizze/.test(q))return"Edward";if(/staff|payroll|login|tester/.test(q))return"Staff";if(/post|channel|facebook|instagram|threads|shopee/.test(q))return"Channels";if(/cadlum|nexus|robot|voice|ticket|dashboard|brain/.test(q))return"CAD Nexus";return"Operations";}
const AGENT_PIPELINES={
 "REM":["Intake","Content / Tag QA","Schedule","Post / Measure","Respond"],
 "Director Muse":["Intake","Coordinate","QA Review","Approval Gate","Respond"],
 "KuyzMacz":["Intake","Audit / Reproduce","Staging Fix","Verify Live","Respond"],
 "Director":["Intake","Direct","Voice / Metrics / Payroll Coord","Sync","Respond"],
 "Claude":["Intake","Audit","Payroll Check","Findings","Respond"]};
function assignAgent(q){q=q.toLowerCase();
 if(/payroll check|payroll audit|verify payroll|claude|independent audit|audit findings/.test(q))return"Claude";
 if(/research|trend|competitor|community|dm lead|inbox|channel metrics|content manager|graphic quality|ugly|upload audit|video audit/.test(q))return"REM";
 if(/voice|grok|central metrics|metrics sync|payroll coord|director decision|handback/.test(q))return"Director";
 if(/staging|dashboard|bug|fix|code|deploy|backend|login|api/.test(q))return"KuyzMacz";
 if(/coordina|assign|qa review|schedule proof|edward lane|gadget|bahay|talyer|regalo/.test(q))return"Director Muse";
 if(/rem|kusina|beauty|pet|yie|tag qa|tagging|posting|content|channel metrics|comment|dm/.test(q))return"REM";
 if(/audit|verify|check/.test(q))return"Claude";
 return"Director Muse";}
function ticketStage(t){const stages=AGENT_PIPELINES[t.agent]||AGENT_PIPELINES["Director Muse"];
 return t.status==="blocked"?"Blocked":stages[{open:0,checking:1,responded:3,done:4}[t.status]??0];}
function approvalGate(q){return /post|deploy|mark paid|payroll|role|delete|send|email|message|buy|pay |login|password/.test(q.toLowerCase())?"Edward approval required":"Read-only / prepare only";}
function detectPriority(q){q=q.toLowerCase();if(/urgent|p0|money|delete|password|security|account safety|mark paid/.test(q))return"P0";if(/post|audit|payroll|blocker|bug|fix|login|today|flag/.test(q))return"P1";return"P2";}
/* Explicit ticket command ONLY: "flag: …" / "ticket: …" / "task: …" (colon optional).
   Normal conversation, questions, and words like assign/queue mid-sentence NEVER ticket. */
function isExplicitTicket(text){return /^\s*(please\s+)?(flag|ticket|task)\s*[:\-]/i.test(String(text||""))||/^\s*(flag|ticket|task)\s+(this|that|it)\b/i.test(String(text||""));}
function cleanTicketCommand(command){return String(command||"").replace(/^\s*(please\s+)?(flag|ticket|task)\s*[:\-]\s*/i,"").replace(/^\s*(flag|ticket|task)\s+(this|that|it)\s*[:\-]?\s*/i,"").trim().slice(0,4000);}
function createTicket(command,source="command",opts={}){
  const clean=cleanTicketCommand(command); if(!clean)return null;
  /* Dedupe prefix fallback + create_ticket tool for same instruction (60s). */
  const dup=tickets.find(t=>cleanTicketCommand(t.command).toLowerCase()===clean.toLowerCase()&&Date.now()-(t.createdMs||0)<60000);
  if(dup)return dup;
  const agent=AGENT_PIPELINES[opts.agent]?opts.agent:assignAgent(clean);
  const t={id:nextTicketCode(),command:clean,lane:opts.lane||detectLane(clean),agent,priority:["P0","P1","P2"].includes(opts.priority)?opts.priority:detectPriority(clean),status:"open",gate:approvalGate(clean),source,created:nowPH(),createdMs:Date.now(),createdBy:"Edward via CAD Nexus",completedBy:"",updatedAt:nowPH(),dispatch:"Brain queue auto-dispatch to "+agent,response:"",history:[{status:"open",note:`Created via ${source}; assigned ${agent}; pipeline ${(AGENT_PIPELINES[agent]||[]).join(" → ")}`,time:nowPH()}]};
  t.brainSync="pending";tickets.unshift(t);tickets=tickets.slice(0,100);saveTickets();
  t.brainPromise=submitTicketToBrain(t); return t;
}
/* Actual callable tool backend for Grok realtime create_ticket. Awaits Brain sync. */
async function createTicketTool(args={}){
  const command=cleanTicketCommand(args.command||args.title||args.task||"");
  if(!command)return {ok:false,error:"command required"};
  const t=createTicket(command,"voice tool",{agent:args.agent,priority:args.priority,lane:args.lane});
  if(!t)return {ok:false,error:"command required"};
  const brain=await (t.brainPromise||submitTicketToBrain(t)).catch(()=>({ok:false}));
  return {ok:!!brain.ok,ticket_id:t.id,command:t.command,assigned_agent:t.agent,priority:t.priority,status:t.status,gate:t.gate,brain_sync:t.brainSync,
    message:brain.ok?`Ticket ${t.id} created in Brain, assigned ${t.agent}.`:`Ticket ${t.id} created locally, Brain sync pending/export fallback.`};
}
async function submitTicketToBrain(t){
  const cfg=window.CADLUM_CONFIG||{};
  if(!cfg.grokWorkerUrl){t.brainSync="export fallback";saveTickets();return {ok:false,fallback:true};}
  try{
    const headers={"Content-Type":"application/json"};
    const tok=localStorage.getItem("cadlumTicketToken"); if(tok)headers["X-Cadlum-Ticket-Token"]=tok;
    const r=await fetch(cfg.grokWorkerUrl.replace(/\/$/,"")+"/tickets",
      {method:"POST",headers,body:JSON.stringify({ticket:t})});
    const d=await r.json().catch(()=>({}));
    t.brainSync=r.ok?"synced Brain "+(d.fileId||""):"export fallback ("+(d.error||r.status)+")";
    saveTickets(); if(openTab==="tickets")showTabRefresh("tickets");
    return {ok:r.ok,...d};
  }catch(e){t.brainSync="export fallback (network)";saveTickets();return {ok:false,fallback:true};}
}
const TICKET_STATUS_LABEL={open:"open",checking:"in progress",responded:"responded",done:"resolved",blocked:"blocked",void:"void"};
/* Actual callable tool backend for Grok realtime get_ticket_status. Brain first, local fallback. */
async function getTicketStatusTool(args={}){
  const id=String(args.ticket_id||args.id||"").toUpperCase().match(/CI\d{5,}/)?.[0]||"";
  if(!id)return {ok:false,error:"ticket_id must be CI00001 format"};
  const cfg=window.CADLUM_CONFIG||{};let brain=null;
  if(cfg.grokWorkerUrl){try{const r=await fetch(cfg.grokWorkerUrl.replace(/\/$/,"")+"/tickets/"+id);
    const d=await r.json().catch(()=>({})); if(r.ok&&d.ok)brain=d;}catch(e){}}
  const local=tickets.find(t=>t.id===id)||null;
  const src=brain||local;
  if(!src)return {ok:false,ticket_id:id,error:"ticket not found in Brain or this browser"};
  const status=String(src.status||"open").toLowerCase();
  return {ok:true,ticket_id:id,status,status_label:TICKET_STATUS_LABEL[status]||status,
    command:src.command||"",assigned_agent:src.agent||src.assigned_agent||"",priority:src.priority||"",
    response:src.response||"",source:brain?"Brain":"local",
    message:`Ticket ${id} is ${TICKET_STATUS_LABEL[status]||status}${src.agent||src.assigned_agent?`, assigned ${src.agent||src.assigned_agent}`:""}.`};
}

/* CI00006: actual callable tool list_tickets. Brain events first, local merge, summary rundown. */
async function listTicketsTool(args={}){
  const cfg=window.CADLUM_CONFIG||{}; let brain=[];
  if(cfg.grokWorkerUrl){try{const r=await fetch(cfg.grokWorkerUrl.replace(/\/$/,"")+"/tickets/events");
    const d=await r.json().catch(()=>({})); if(r.ok&&d.ok&&Array.isArray(d.events))brain=d.events;}catch(e){}}
  const byId=new Map();
  for(const t of tickets)byId.set(t.id,{ticket_id:t.id,status:String(t.status||"open").toLowerCase(),command:t.command||"",assigned_agent:t.agent||"",priority:t.priority||"",response:t.response||"",source:"local"});
  for(const e of brain){const id=e.ticket_id||e.id; if(!id||/^CI0000[1-5]$/.test(id))continue;
    byId.set(id,{ticket_id:id,status:String(e.status||"open").toLowerCase(),command:e.command||"",assigned_agent:e.agent||e.assigned_agent||"",priority:e.priority||"",response:e.response||"",source:"Brain"});}
  let all=[...byId.values()].filter(t=>!/^CI0000[1-5]$/.test(t.ticket_id))
    .sort((a,b)=>b.ticket_id.localeCompare(a.ticket_id));
  const counts={}; for(const t of all)counts[t.status]=(counts[t.status]||0)+1;
  const wantStatus=args.status?STATUS_ALIASES[String(args.status).toLowerCase().trim()]||String(args.status).toLowerCase():"";
  if(wantStatus)all=all.filter(t=>t.status===wantStatus);
  if(args.agent)all=all.filter(t=>t.assigned_agent.toLowerCase()===String(args.agent).toLowerCase());
  const limit=Math.min(50,Math.max(1,parseInt(args.limit)||20));
  const list=all.slice(0,limit).map(t=>({...t,status_label:TICKET_STATUS_LABEL[t.status]||t.status,command:String(t.command).slice(0,200)}));
  const open=all.filter(t=>t.status!=="done");
  const summary=Object.entries(counts).map(([k,v])=>`${v} ${TICKET_STATUS_LABEL[k]||k}`).join(", ")||"no tickets";
  return {ok:true,total:Object.values(counts).reduce((a,b)=>a+b,0),counts,tickets:list,source:brain.length?"Brain":"local",
    message:`${Object.values(counts).reduce((a,b)=>a+b,0)} tickets: ${summary}.`+(open.length?` Latest open: ${open.slice(0,5).map(t=>t.ticket_id+" "+(TICKET_STATUS_LABEL[t.status]||t.status)+" "+t.assigned_agent).join("; ")}.`:"")};
}
let ticketNotifications=[];try{ticketNotifications=JSON.parse(localStorage.getItem("cadlumTicketNotifications")||"[]")}catch(e){}
function saveTicketNotifications(){try{localStorage.setItem("cadlumTicketNotifications",JSON.stringify(ticketNotifications.slice(0,30)))}catch(e){}}
function notifyTicket(t,note){ticketNotifications.unshift({id:t.id,status:t.status,agent:t.agent,note:note||t.response||"",time:nowPH(),seen:false});saveTicketNotifications();}
const STATUS_ALIASES={open:"open",checking:"checking","in progress":"checking",in_progress:"checking",responded:"responded",done:"done",resolved:"done",closed:"done",blocked:"blocked",blocker:"blocked",void:"void",voided:"void",retract:"void",retracted:"void"};
/* Actual callable tool: update_ticket_status. Agents/Edward report finished/blocker; Brain updated, blocker routed to assigned agent. */
async function updateTicketTool(args={}){
  const id=String(args.ticket_id||args.id||"").toUpperCase().match(/CI\d{5,}/)?.[0]||"";
  const status=STATUS_ALIASES[String(args.status||"").toLowerCase().trim()];
  if(!id||!status)return {ok:false,error:"ticket_id CIxxxxx and valid status required"};
  let t=tickets.find(x=>x.id===id);
  if(!t){const cur=await getTicketStatusTool({ticket_id:id});
    t={id,command:cur.command||args.command||"(Brain ticket)",lane:args.lane||detectLane(cur.command||""),agent:args.agent||cur.assigned_agent||assignAgent(cur.command||""),priority:cur.priority||"P2",status:"open",gate:approvalGate(cur.command||""),source:"Brain",created:nowPH(),createdMs:Date.now(),response:"",history:[]};
    tickets.unshift(t);}
  const prev=t.status; t.status=status; t.updatedAt=nowPH(); if(status==="done")t.completedBy=args.completed_by||t.agent; if(status==="void"&&!String(args.blocker||args.response||args.note||"").trim())return {ok:false,error:"void requires reason; never delete tickets"};
  if(args.agent&&AGENT_PIPELINES[args.agent])t.agent=args.agent;
  const note=String(args.blocker||args.response||args.note||"").slice(0,1000);
  if(note)t.response=(status==="blocked"?"BLOCKER for "+t.agent+": ":"")+note;
  t.history.push({status,note:(status==="blocked"?"Blocker routed to assigned agent "+t.agent+": ":"")+ (note||"Status updated"),time:nowPH()});
  saveTickets(); bumpBadge("tickets"); bumpBadge("agents"); notifyTicket(t,note);
  const brain=await submitTicketToBrain(t).catch(()=>({ok:false}));
  if(openTab==="tickets")showTabRefresh("tickets");
  return {ok:!!brain.ok,ticket_id:id,previous_status:prev,status,status_label:TICKET_STATUS_LABEL[status],assigned_agent:t.agent,
    blocker:status==="blocked"?note:"",brain_sync:t.brainSync,
    message:status==="blocked"?`Ticket ${id} blocked. Blocker passed to ${t.agent}.`:`Ticket ${id} updated to ${TICKET_STATUS_LABEL[status]}. Edward notified.`};
}
/* CI00009: auto-sync local tickets whose Brain copy is missing/placeholder.
   Runs on load, so Edward hard-refresh pushes CI00006/CI00007 command text
   without manual export. Deleted CI00001-CI00005 never resync. */
let autoSyncRunning=false;
async function autoSyncPendingTickets(){
  if(autoSyncRunning)return; autoSyncRunning=true;
  try{
    for(const t of tickets.slice(0,20)){
      if(!t.command||/^CI0000[1-5]$/.test(t.id))continue;
      if(/^synced Brain/.test(t.brainSync||""))continue;
      const cur=await getTicketStatusTool({ticket_id:t.id}).catch(()=>null);
      if(cur&&cur.ok&&cur.source==="Brain"&&cur.command){t.brainSync="synced Brain";saveTickets();continue;}
      await submitTicketToBrain(t).catch(()=>null);
    }
  }finally{autoSyncRunning=false;}
}
setTimeout(autoSyncPendingTickets,1500);
/* Poll Brain statuses at check blocks 05:00/09:30/12:30/22:30/23:30 PH + on load; notify Edward on change. */
async function pollTicketStatuses(){
  for(const t of tickets.filter(x=>x.status!=="done").slice(0,20)){
    const cur=await getTicketStatusTool({ticket_id:t.id}).catch(()=>null);
    if(cur&&cur.ok&&cur.source==="Brain"&&cur.status!==t.status){
      t.status=cur.status;if(cur.response)t.response=cur.response;
      t.history.push({status:cur.status,note:"Brain status poll",time:nowPH()});bumpBadge("tickets"); bumpBadge("agents"); notifyTicket(t,cur.response);saveTickets();
    }
  }
  if(openTab==="tickets")showTabRefresh("tickets");
}
(function ticketPolling(){
  const blocks=["05:00","09:30","12:30","22:30","23:30"];let last="";
  setTimeout(pollTicketStatuses,3000);
  /* SSE-ish status-flip watcher while Cadlum open: 30s poll Worker /tickets/events,
     flip -> notification + inject into active Grok session (or queue for next session). */
  let lastEventAt=Number(localStorage.getItem("cadlumTicketEventAt")||0)||Date.now();
  async function pollTicketEvents(){
    const cfg=window.CADLUM_CONFIG||{}; if(!cfg.grokWorkerUrl)return;
    try{const r=await fetch(cfg.grokWorkerUrl.replace(/\/$/,"")+"/tickets/events?since="+lastEventAt);
      const d=await r.json().catch(()=>({})); if(!r.ok||!d.ok)return;
      for(const ev of d.events||[]){
        lastEventAt=Math.max(lastEventAt,ev.updated||0);
        let t=tickets.find(x=>x.id===ev.ticket_id);
        if(t&&t.status===ev.status)continue;
        if(!t){t={id:ev.ticket_id,command:ev.command,lane:detectLane(ev.command||""),agent:ev.agent||assignAgent(ev.command||""),priority:ev.priority||"P2",status:ev.status,gate:approvalGate(ev.command||""),source:"Brain watcher",created:nowPH(),createdMs:Date.now(),response:ev.response||"",history:[]};tickets.unshift(t);}
        t.status=ev.status;if(ev.response)t.response=ev.response;if(ev.agent)t.agent=ev.agent;
        t.history.push({status:ev.status,note:"Brain watcher status flip",time:nowPH()});saveTickets();bumpBadge("tickets"); bumpBadge("agents"); notifyTicket(t,ev.response);
        if(window.CadlumVoice&&CadlumVoice.notifyTicketUpdate)CadlumVoice.notifyTicketUpdate(t);
      }
      localStorage.setItem("cadlumTicketEventAt",String(lastEventAt));
      if(openTab==="tickets")showTabRefresh("tickets");
    }catch(e){}
  }
  setInterval(pollTicketEvents,30000); setTimeout(pollTicketEvents,6000);
  setInterval(()=>{const hm=new Date().toLocaleTimeString("en-GB",{timeZone:"Asia/Manila",hour:"2-digit",minute:"2-digit"});
    if(blocks.includes(hm)&&last!==hm){last=hm;pollTicketStatuses();}},30000);
})();
/* Actual callable tool: get_credit_balance via Worker (keys server-side only). */
async function getCreditBalanceTool(args={}){
  const cfg=window.CADLUM_CONFIG||{}; if(!cfg.grokWorkerUrl)return {ok:false,error:"Worker not configured"};
  try{const r=await fetch(cfg.grokWorkerUrl.replace(/\/$/,"")+"/credits"+(args.provider?"?provider="+encodeURIComponent(args.provider):""));
    const d=await r.json().catch(()=>({})); if(!r.ok||!d.ok)return {ok:false,error:d.error||("credits "+r.status)};
    const parts=Object.entries(d.providers||{}).map(([k,v])=>v.available
      ?(v.balance_usd!=null?`${k} balance $${Number(v.balance_usd).toFixed(2)}`:`${k} month spend $${Number(v.month_spend_usd||0).toFixed(2)} (no balance API)`)
      :`${k} unavailable (${v.error})`);
    return {ok:true,providers:d.providers,checked_at:d.checked_at,message:"Credits: "+parts.join("; ")+"."};
  }catch(e){return {ok:false,error:"credits unreachable — Worker /credits deployment may be pending"};}
}
function updateTicket(id,status,response){
  const t=tickets.find(x=>x.id===id);if(!t||!TICKET_STATUSES.includes(status))return null;
  t.status=status;if(response!==undefined)t.response=String(response).slice(0,1000);
  t.history.push({status,note:t.response||"Status updated",time:nowPH()});saveTickets();
  if(openTab==="tickets")showTabRefresh("tickets");return t;
}
function ticketMarkdown(){return "# CAD Nexus Tickets — Brain Queue\n\nTicket codes: CI00001, CI00002, … sequential, never reused. Legacy CAD-… IDs migrate to CI codes (legacy ID kept below). Agents: check assigned tickets at 05:00 / 09:30 / 12:30 / 22:30 / 23:30 PH. Move open → checking → responded/done/blocked. Write result + trace to Brain. Approval gates stop for Edward. Next local code: "+ticketCode(ticketSeq+1)+".\n\n"+tickets.map(t=>`## ${t.id} [${t.status}] ${t.priority} — ${t.command}\n${t.legacyId?`- Legacy ID: ${t.legacyId}\n`:""}- Lane: ${t.lane}\n- Assigned: ${t.agent}\n- Pipeline: ${(AGENT_PIPELINES[t.agent]||[]).join(" → ")} · Stage: ${ticketStage(t)}\n- Gate: ${t.gate}\n- Source: ${t.source} · Created: ${t.created} PH · Brain sync: ${t.brainSync||"pending"}\n- Response: ${t.response||"(waiting agent check)"}\n- History: ${t.history.map(h=>`${h.time} ${h.status}: ${h.note}`).join(" | ")}\n`).join("\n");}
function ticketHTML(t){
  return `<details class="ticket reveal" ${t.status==="open"?"open":""}><summary><b>${esc(t.id)}</b> <span class="chip status-${esc(t.status)}">${esc(t.status)}</span> <span class="chip">${esc(t.priority)}</span> ${esc(t.command)}<br><span class="muted">${esc(t.lane)} · ${esc(t.agent)} · Stage: ${esc(ticketStage(t))} · ${esc(t.created)} PH · ${esc(t.gate)}</span></summary>
  <p class="muted">${t.legacyId?`Legacy ${esc(t.legacyId)} · `:""}Brain: ${esc(t.brainSync||"pending")} · Source: ${esc(t.source)} · Response: ${esc(t.response||"Waiting for assigned agent to check at next block.")}</p>
  <div class="ticketActions"><label>Status <select id="status-${esc(t.id)}">${TICKET_STATUSES.map(x=>`<option ${x===t.status?"selected":""}>${x}</option>`).join("")}</select></label>
  <input id="response-${esc(t.id)}" placeholder="Agent response / blocker" value="${esc(t.response)}">
  <button type="button" onclick="Cadlum.saveTicket('${esc(t.id)}')">Save response</button> <button type="button" onclick="Cadlum.retryTicket('${esc(t.id)}')">Sync Brain</button></div>
  <p class="muted">${t.history.map(h=>`${esc(h.time)} · ${esc(h.status)} · ${esc(h.note)}`).join("<br>")}</p></details>`;
}
const VIEWS = {
  overview: () => `
    <div class="grid reveal">
      ${card(S.credits.remRemainingPct+"%","REM credits remaining","reset "+S.credits.reset)}
      ${card(S.lanes.rem.approved+S.lanes.edward.approved,"Approved videos","Edward "+S.lanes.edward.approved+" · REM "+S.lanes.rem.approved)}
      ${card(S.lanes.rem.pending+S.lanes.edward.pending,"Pending audit","next 5:00 AM / 11:30 PM PH")}
      ${card(liveBlockers?liveBlockers.length:S.blockers.length,"Open blockers (live Brain)","see Brain tab")}
    </div>
    ${sec("Lanes")}
    ${table(["Lane","Goal","Uploads","Approved","Pending"],
      Object.values(S.lanes).map(l=>[l.label,l.goal,l.uploads,l.approved,l.pending]))}
    ${sec("Mission timeline (PH)")}
    ${table(["Time","Task"], S.schedule.map(s=>[s.time,s.task]))}
    <p class="muted reveal">Staff system maintenance until Jan 3, 2027 — testers only login. Director handback ${esc(S.credits.grokHandback)}.</p>`,

  funnels: () => `
    <p class="muted reveal">Engagement → clicks → sales.</p>
    ${Object.values(S.funnels).map(funnelHTML).join("")}`,

  staff: () => `
    <p class="muted reveal">Maintenance until Jan 3, 2027 — only testers can log in. Approved-only pay $0.075/video.</p>
    ${Object.values(S.lanes).map(l=>`
      ${sec(l.label)}
      <div class="grid reveal">
        ${card(l.uploads,"Uploads")}${card(l.approved,"Approved")}${card(l.pending,"Pending audit")}
        ${l.pendingPayUSD?card("$"+l.pendingPayUSD.toFixed(2),"Pending pay","Mark Paid = Edward only"):""}
      </div>
      ${table(["Staff","Uploads","Approved","Pending"],
        l.staff.map(s=>[s.name,s.uploads,s.approved,s.pendingUSD?"$"+s.pendingUSD.toFixed(2):"—"]))}
    `).join("")}`,

  channels: () => `
    ${sec("REM · Yie Ang")}
    <div class="reveal">${S.lanes.rem.channels.map(c=>`<span class="chip">${esc(c)}</span>`).join("")}</div>
    <p class="muted reveal">Followers — Kusina ${S.lanes.rem.followers.Kusina} · Beauty ${S.lanes.rem.followers.Beauty} · Pet ${S.lanes.rem.followers.Pet}. 2 posts/day/channel, graphic always, native Shopee tagging, no manual links.</p>
    ${sec("Edward")}
    <div class="reveal">${S.lanes.edward.channels.map(c=>`<span class="chip">${esc(c)}</span>`).join("")}</div>
    ${sec("Dec 26 posting allocation")}
    ${table(["Slot PH","Kusina","Beauty","Pet"],
      S.dec26.map(d=>[d.slot,d.kusina,d.beauty,d.pet]))}
    <p class="muted reveal">QA: 40% leniency Kusina/Pet/personal · Beauty 100% exact · mismatch = hold, no post.</p>`,

  agents: () => `
    <p class="muted reveal">CAD Nexus registry — every agent working behind CAD Nexus. Status is registry/sync state, not a live ping.</p>
    <div class="grid">${S.agents.map(a=>
      `<div class="card reveal"><b>${esc(a.name)}</b><br>${esc(a.role)}<br><span class="muted">${esc(a.status)}</span><br><span class="muted">Skillsets: ${esc(a.skillsets||"—")}</span><br><span class="muted">Access: ${esc(a.access||"—")}</span><br><span class="muted">Via: ${esc(a.via||"Brain")}</span><br><span class="muted">Check-in: ${esc(a.checkin||"—")} · Credits: ${esc(a.credits||"—")}</span></div>`).join("")}
    </div>
    ${sec("No-pay connector hub")}
    <p class="reveal"><b>${esc(S.hub.mode)}</b> · Queue: ${esc(S.hub.queue)}<br>Blocks PH: ${S.hub.blocks.map(esc).join(" · ")}<br>Relay: ${esc(S.hub.relay)}</p>
    ${sec("Tickets")}
    <p class="reveal">${tickets.filter(t=>t.status==="open").length} open · ${tickets.filter(t=>t.status==="checking").length} checking · ${tickets.filter(t=>t.status==="blocked").length} blocked. Say “flag: …” or “ticket: …”.</p>
    <div class="reveal"><button type="button" onclick="Cadlum.showTab('tickets')">Open Tickets</button> <button type="button" onclick="Cadlum.exportTickets()">Export Brain queue .md</button></div>
    ${sec("Approval gates")}
    <p class="reveal">${S.hub.gates.map(g=>`<span class="chip">${esc(g)}</span>`).join("")}<br><span class="muted">Read-only auto. Actions above stop for Edward yes.</span></p>
    ${sec("How CAD Nexus reaches them")}
    <p class="reveal">No direct Muse / Claude API exists. CAD Nexus coordinates through the shared Brain:
    <b>HANDOFF.md §6</b> (exact state) + <b>05_Credit_Handoff_Log</b> (3-line handover) + Muse connection sync records.
    Voice runs through the Cloudflare Worker; the API secret stays server-side, never in this page or repo.</p>
    ${sec("Task handoff protocol")}
    ${table(["Step","Rule"],[
      ["1 · Write state","Owner agent writes status / blockers / next step to Brain HANDOFF §6"],
      ["2 · Log handover","Append 3-line row to 05_Credit_Handoff_Log"],
      ["3 · Relay order","REM → KuyzMacz → Director Muse → Claude → Director (Jan 1)"],
      ["4 · Trigger","Credits ≤15% or 2 consecutive failures · max 2 retries, then blocked"],
      ["5 · Guardrails","Free-only · no secrets/staff emails in Brain or repos · Mark Paid = Edward only · never delete Sheet rows"],
      ["6 · Verify","Receiving agent reads Brain first, verifies live, reports done / blocked / decision needed"]])}
    ${sec("Credit relay")}
    <p class="reveal">REM credits <b>${S.credits.remRemainingPct}%</b> remaining, reset ${esc(S.credits.reset)}.
    At ≤15% or 2 failures → HANDOFF.md §6 + 05_Credit_Handoff_Log → KuyzMacz → Director Muse → Claude → Director Jan 1.</p>`,

  tickets: () => `
    <p class="muted reveal">Flag or command a task → ticket CI00001, CI00002… created → right agent checks at next block and responds. Export to Brain queue for all agents.</p>
    <div class="grid reveal">
      ${card(tickets.filter(t=>t.status==="open").length,"Open")}${card(tickets.filter(t=>t.status==="checking").length,"Checking")}
      ${card(tickets.filter(t=>t.status==="responded").length,"Responded")}${card(tickets.filter(t=>t.status==="blocked").length,"Blocked")}
      ${card(tickets.filter(t=>t.status==="done").length,"Done")}
    </div>
    ${sec("Agent pipelines")}
    ${Object.entries(AGENT_PIPELINES).map(([agent,stages])=>`<div class="pipeline reveal"><b>${esc(agent)}</b> <span class="muted">${tickets.filter(t=>t.agent===agent&&t.status!=="done").length} active</span><div>${stages.map((st,i)=>`<span class="chip ${tickets.some(t=>t.agent===agent&&ticketStage(t)===st)?"stageOn":""}">${i+1}. ${esc(st)}</span>`).join(" → ")}</div></div>`).join("")}
    <div class="reveal ticketActions"><input id="newTicket" placeholder="Flag a task…"><button type="button" onclick="Cadlum.newTicket()">Create ticket</button>
    <button type="button" onclick="Cadlum.exportTickets()">Export Brain queue .md</button><button type="button" onclick="Cadlum.copyTickets()">Copy queue</button></div>
    ${tickets.length?tickets.map(ticketHTML).join(""):`<div class="card reveal">No tickets yet. Say “flag: check REM posting”.</div>`}`,

  trace: () => `
    <p class="muted reveal">How CAD Nexus built each reply — input → intent → data source → model → answer. Green ok · red failed · amber fallback. Stored only in this browser.</p>
    ${traceLog.length ? traceLog.map(r=>`
      <div class="traceRun reveal"><h4>“${esc(r.query)}”</h4>
      <span class="muted">${esc(r.time)} · ${esc(r.input)} · intent: ${esc(r.intent)}</span>
      <div class="traceSteps">${r.steps.map(st=>
        `<span class="traceChip ${esc(st.status)}">${st.status==="ok"?"●":st.status==="fail"?"●":"●"} ${esc(st.label)}${st.detail?" — "+esc(st.detail):""}</span>`).join("")}</div>
      <p class="muted" style="margin:10px 0 0">${esc(r.answer)}</p></div>`).join("")
      : `<div class="card reveal">No commands yet. Ask “rem payroll” and watch the pipeline.</div>`}
    ${traceLog.length?`<button type="button" class="reveal" onclick="Cadlum.clearTrace()">Clear trace log</button>`:""}`,

  brain: () => `
    ${sec("Blockers")}
    ${(liveBlockers||S.blockers).map(b=>`<div class="card reveal" style="margin:8px 0"><span class="warn">⚠</span> ${esc(b)}</div>`).join("")}
    ${sec("Brain + dashboards")}
    <div class="reveal">
      <a class="linkBtn" href="${S.brain.root}" target="_blank" rel="noopener">Drive Brain — system of record ↗</a>
      <a class="linkBtn" href="${S.brain.owner}" target="_blank" rel="noopener">Owner dashboard ↗</a>
      <a class="linkBtn" href="${S.brain.staff}" target="_blank" rel="noopener">Staff dashboard (Edward) ↗</a>
      <a class="linkBtn" href="${S.brain.staffRem}" target="_blank" rel="noopener">Staff dashboard (REM) ↗</a>
    </div>
    <p class="muted reveal">Muse accounts connect via Brain HANDOFF §6 + credit handoff log — no direct Muse API. Nothing here modifies owner/staff code.</p>`
};

/* ---------- tabs ---------- */
let openTab = null;
const io = ("IntersectionObserver" in window && !reduced)
  ? new IntersectionObserver(es => es.forEach(e => {
      if(e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); }
    }), {root: $("#panelBody"), threshold: .12})
  : null;

function showTab(name){
  const panel = $("#panel");
  if(openTab === name){ closePanel(); return; }
  openTab = name; clearBadge(name);
  try{ localStorage.setItem("cadlumOpenTab", name); }catch(e){}
  $$("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === name));
  $("#panelTitle").textContent = name;
  $("#panelBody").innerHTML = VIEWS[name]();
  $("#panelBody").scrollTop = 0;
  panel.hidden = false;
  document.body.classList.add("panelOpen");
  RobotFx.wake(); RobotFx.success();
  panel.classList.remove("opening"); void panel.offsetWidth; panel.classList.add("opening");
  $$("#panelBody .reveal").forEach((el,i)=>{
    el.style.transitionDelay = Math.min(i*55, 440) + "ms";
    if(io) io.observe(el); else el.classList.add("in");
  });
  /* funnel stages grow when scrolled into view */
  $$("#panelBody .fstage").forEach(el=>{
    if(reduced) return;
    const grow = () => { el.classList.add("grow"); };
    if(io){ const o = new IntersectionObserver(es=>es.forEach(e=>{
      if(e.isIntersecting){ grow(); o.disconnect(); } }), {root:$("#panelBody"), threshold:.3});
      o.observe(el);
    } else grow();
  });
}
function closePanel(){
  openTab = null;
  try{ localStorage.removeItem("cadlumOpenTab"); }catch(e){}
  $("#panel").hidden = true;
  document.body.classList.remove("panelOpen");
  $$("#tabs button").forEach(b => b.classList.remove("on"));
  if(window.__cadlumGalaxyStart) window.__cadlumGalaxyStart();
}
$$("#tabs button").forEach(b => b.onclick = () => showTab(b.dataset.tab)); renderBadges();
/* snapshot change = unseen update for data tabs */
(function(){const v=String((window.CADLUM_SNAPSHOT||{}).generatedAt||"");let old="";try{old=localStorage.getItem("cadlumSnapshotSeen")||"";localStorage.setItem("cadlumSnapshotSeen",v);}catch(e){}if(old&&v&&old!==v)["overview","funnels","staff","channels","agents","brain"].forEach(t=>bumpBadge(t));})();
$("#panelClose").onclick = closePanel;
$("#homeBtn").onclick = closePanel;
addEventListener("keydown", e => { if(e.key === "Escape") closePanel(); });

/* scroll movement: rAF-throttled, transform only (no layout props) */
(function(){
  const body = $("#panelBody"), robot = $("#robotWrap"), nebs = $$(".nebula");
  let queued = false;
  body.addEventListener("scroll", () => {
    if(reduced || queued) return; queued = true;
    requestAnimationFrame(() => { queued = false;
      const y = body.scrollTop;
      robot.style.transform = `translateY(${y*-0.06}px) scale(${Math.max(.94, 1 - y*0.00004)})`;
      nebs.forEach((el,i)=>{ el.style.transform = `translateY(${y*(0.03+i*0.02)}px)`; });
    });
  }, {passive:true});
})();

/* ---------- enter gate: persisted entered state + open tab (preview only, NOT security) ---------- */
function enterApp(restoreTab){
  $("#authGate").hidden = true;
  $("#app").hidden = false;
  if(restoreTab && VIEWS[restoreTab] && openTab !== restoreTab) showTab(restoreTab);
}
$("#enterBtn").onclick = () => {
  try{ localStorage.setItem("cadlumEntered", "1"); }catch(e){}
  let saved = null; try{ saved = localStorage.getItem("cadlumOpenTab"); }catch(e){}
  enterApp(saved);
  RobotFx.greet();
};
$("#lockBtn").onclick = () => {
  try{ localStorage.removeItem("cadlumEntered"); localStorage.removeItem("cadlumOpenTab"); }catch(e){}
  closePanel();
  $("#app").hidden = true;
  $("#authGate").hidden = false;
};
/* refresh restore: skip gate, reopen last tab */
(function restoreEntered(){
  let entered = null, saved = null;
  try{ entered = localStorage.getItem("cadlumEntered"); saved = localStorage.getItem("cadlumOpenTab"); }catch(e){}
  if(entered === "1") enterApp(saved);
})();

/* ---------- commands: text + voice ---------- */
function answer(raw){
  const heard = String(raw||"").trim();
  const q = heard.toLowerCase();
  if(isExplicitTicket(heard)){const t=createTicket(heard,"flag/command");return{tab:"tickets",ticket:t,text:`Ticket ${t.id} created, ${t.priority}, assigned ${t.agent}. Status open. ${t.gate}.`};}
  if(q.includes("rem") && (q.includes("pay") || q.includes("salary")))
    return {tab:"staff", text:`REM pending $${S.lanes.rem.pendingPayUSD.toFixed(2)} — Mimipot $8.70, Maica $2.25. Approved-only $0.075/video. Mark Paid = Edward only.`};
  if(q.includes("funnel") || q.includes("sales") || q.includes("click"))
    return {tab:"funnels", text:"Funnels open — engagement → clicks → sales, plus content, audit, payroll. No product posts yet Dec 25; native tagging starts Dec 26."};
  if(q.includes("pending") || q.includes("audit"))
    return {tab:"funnels", text:"Pending audit: REM 0, Edward 1. Next audit 5:00 AM / 11:30 PM PH."};
  if(q.includes("next post") || q.includes("posting") || q.includes("schedule"))
    return {tab:"channels", text:"Dec 26 Slot #1 9:30 AM: Kusina Egg Whisk, Beauty Simple Refreshing, Pet Wassupet. Slot #2 12:30 PM, Pet hold."};
  if(q.includes("blocker"))
    return {tab:"brain", text:(liveBlockers||S.blockers).join(" · ")||"No blocked tickets in live Brain."};
  if(q.includes("credit") || q.includes("agent"))
    return {tab:"agents", text:`REM credits ${S.credits.remRemainingPct}% remaining, reset ${S.credits.reset}. Director handback ${S.credits.grokHandback}.`};
  if(q.includes("staff"))
    return {tab:"staff", text:"Staff system maintenance until Jan 3, 2027 — testers only login. REM: Mimipot 116 approved, Maica 30. Edward: Julius 342, Irizze 150."};
  if(q.includes("brain"))
    return {tab:"brain", text:"Brain tab open — Drive Brain, dashboards, blockers."};
  if(q.includes("overview") || q.includes("status"))
    return {tab:"overview", text:`676 approved videos total, 1 pending audit, ${liveBlockers?liveBlockers.length:S.blockers.length} blockers, REM credits ${S.credits.remRemainingPct}%.`};
  if(q.includes("home") || q.includes("close"))
    return {tab:null, text:"Home."};
  if(/\b(hi|hello|hey|kumusta|kamusta|good morning|good afternoon|good evening)\b/.test(q))
    return {tab:null, text:"Hello Edward. CAD Nexus here — ask me about payroll, funnels, posting, staff, or blockers."};
  if(/still using grok|using grok|are you grok|grok ba|voice.*grok/.test(q))
    return {tab:null, text:"Yes Edward — voice conversation is still Grok, labeled CAD Nexus on screen. Normal talk stays conversation; only flag:, ticket:, or task: creates a ticket."};
  if(/who are you|your name|ano ka|sino ka/.test(q))
    return {tab:null, text:"I’m CAD Nexus, your command center for Edward and REM operations."};
  if(/thank|salamat/.test(q))
    return {tab:null, text:"You’re welcome, Edward."};
  if(/what time|anong oras|time now/.test(q))
    return {tab:null, text:"Philippine time is "+new Date().toLocaleTimeString("en-PH",{timeZone:"Asia/Manila",hour:"numeric",minute:"2-digit"})+"."};
  if(/what.*(can you do|do you do)|help|tulong/.test(q))
    return {tab:null, text:"I can check payroll, pending audit, funnels, next posts, staff, credits, and blockers, and open each tab for you."};
  if(/how are you|kamusta ka/.test(q))
    return {tab:null, text:"Online and listening, Edward. What should we check first?"};
  if(/^(yes|yeah|ok|okay|sige|oo)$/.test(q))
    return {tab:null, text:"Got it. What next?"};
  if(/^(no|hindi|wala)$/.test(q))
    return {tab:null, text:"Okay, I’ll stay here. Tap the mic when you’re ready."};
  return {tab:null, text:`I heard “${heard.slice(0,90)}”. I can answer that conversationally — ask me about payroll, posting, staff, funnels, or blockers. Say “flag: …” only if you want a ticket created.`};
}
/* ---------- step trace (Kalmex-style reply visualization) ---------- */
let traceLog = [];
try{ traceLog = JSON.parse(localStorage.getItem("cadlumTraceLog") || "[]"); }catch(e){ traceLog = []; }
if(!Array.isArray(traceLog)) traceLog = [];
let traceSeq = 0;
const wait = ms => new Promise(r => setTimeout(r, reduced ? 0 : ms));
function classify(q, a){
  if(isExplicitTicket(q)) return {intent:"Create ticket", source:"Brain ticket queue"};
  if(/rem.*(pay|salary)/.test(q)) return {intent:"REM payroll", source:"Sheets snapshot · Staff"};
  if(/funnel|sales|click/.test(q)) return {intent:"Funnels", source:"Funnels"};
  if(/pending|audit/.test(q)) return {intent:"Pending audit", source:"Sheets snapshot · Audit"};
  if(/next post|posting|schedule/.test(q)) return {intent:"Posting schedule", source:"Brain · Dec 26 allocation"};
  if(/blocker/.test(q)) return {intent:"Blockers", source:"Brain HANDOFF · snapshot"};
  if(/credit|agent/.test(q)) return {intent:"Credits / agents", source:"Brain · credit relay"};
  if(/staff/.test(q)) return {intent:"Staff status", source:"Sheets snapshot · Staff"};
  if(/brain/.test(q)) return {intent:"Brain links", source:"Drive Brain"};
  if(/overview|status/.test(q)) return {intent:"Overview", source:"All lanes"};
  if(/home|close/.test(q)) return {intent:"Home", source:"—"};
  return {intent:"unknown", source:"no source matched"};
}
function renderTrace(steps){
  const strip = $("#traceStrip"); if(!strip) return;
  strip.hidden = false;
  strip.innerHTML = steps.map(st =>
    `<span class="tstep ${esc(st.status)}" title="${esc(st.label)}${st.detail?" — "+esc(st.detail):""}"></span>`).join("");
}
function saveTrace(run){
  traceLog.unshift(run); traceLog = traceLog.slice(0,20);
  try{ localStorage.setItem("cadlumTraceLog", JSON.stringify(traceLog)); }catch(e){}
  if(openTab === "trace") showTabRefresh("trace");
}
function showTabRefresh(name){ const t=openTab; openTab=null; showTab(name); }
async function runTrace(q, inputKind, voice){
  const seq = ++traceSeq;
  const heardBox = $("#heard"); if(heardBox){ heardBox.hidden=false; heardBox.textContent="“"+q+"”"; }
  const a = answer(q);
  const meta = classify(q.toLowerCase(), a);
  const mode = (window.CadlumVoice && CadlumVoice.mode) || "browser";
  const worker = !!(window.CADLUM_CONFIG && CADLUM_CONFIG.grokWorkerUrl);
  const grokWanted = mode !== "browser";
  const steps = [
    {label:"Input", detail:inputKind, status:"pending"},
    {label:"Intent", detail:meta.intent, status:"pending"},
    {label:"Data", detail:meta.source, status:"pending"},
    {label:"Model", detail:grokWanted ? "CAD Nexus Live" : "Browser", status:"pending"}
  ];
  if(grokWanted && !worker) steps.push({label:"Fallback", detail:"Browser voice", status:"pending"});
  steps.push({label:"Ticket", detail:a.ticket?a.ticket.id+" → "+a.ticket.agent:"—", status:"pending"});
  steps.push({label:"Answer", detail:a.tab ? "open "+a.tab : "reply", status:"pending"});
  renderTrace(steps);
  const set = async (i,status) => { if(seq!==traceSeq) return false;
    steps[i].status="run"; renderTrace(steps); await wait(240);
    if(seq!==traceSeq) return false; steps[i].status=status; renderTrace(steps); return true; };
  if(!await set(0,"ok")) return null;
  if(!await set(1, meta.intent==="unknown" ? "fail" : "ok")) return null;
  if(!await set(2, meta.intent==="unknown" ? "fail" : "ok")) return null;
  let idx = 3;
  if(grokWanted && !worker){
    if(!await set(idx++,"fail")) return null;      /* red: Grok not configured */
    if(!await set(idx++,"fallback")) return null;  /* amber: browser takes over */
  } else if(!await set(idx++,"ok")) return null;
  if(!await set(idx++,"ok")) return null; /* queue */
  /* answer/action */
  const box = $("#answer"); box.hidden = false; box.textContent = a.text;
  if(a.tab) showTab(a.tab); else if(/home|close/i.test(q)) closePanel();
  if(voice){
    if(window.CadlumVoice) CadlumVoice.speak(a.text,()=>{ if(CadlumVoice.resumeListening)CadlumVoice.resumeListening(); });
    else if(window.speechSynthesis){ speechSynthesis.cancel();
      speechSynthesis.speak(new SpeechSynthesisUtterance(a.text)); }
  }
  if(!await set(idx, meta.intent==="unknown" ? "fallback" : "ok")) return null;
  const run = {query:q.slice(0,120), input:inputKind, intent:meta.intent,
    time:new Date().toLocaleString("en-PH",{hour12:true}), steps, answer:a.text};
  if(meta.intent==="unknown") RobotFx.warn(); else RobotFx.celebrate();
  saveTrace(run); bumpBadge("trace");
  return run;
}
function traceVoiceFail(detail){
  RobotFx.fail();
  const steps=[{label:"Input",detail:"voice",status:"fail"},
    {label:"Intent",detail:"—",status:"pending"},{label:"Data",detail:"—",status:"pending"},
    {label:"Model",detail:"Browser",status:"pending"},{label:"Answer",detail:"try text",status:"fallback"}];
  renderTrace(steps);
  saveTrace({query:"(voice input failed)",input:"voice",intent:"unknown",
    time:new Date().toLocaleString("en-PH",{hour12:true}),steps,
    answer:"Voice input failed: "+detail+". Type the command instead."});
}
async function send(voice, inputKind){
  const q = $("#cmd").value.trim(); if(!q) return null;
  if(!voice && window.CadlumVoice && CadlumVoice.sendText){
    const ticket = isExplicitTicket(q) ? createTicket(q,"flag/command") : null; /* ticket + Grok conversation together */
    const handled = await CadlumVoice.sendText(q).catch(()=>false);
    if(handled){
      const steps=[{label:"Input",detail:"text",status:"ok"},{label:"Intent",detail:"CAD Nexus",status:"ok"},
        {label:"Data",detail:"Cadlum context",status:"ok"},{label:"Model",detail:"CAD Nexus Live",status:"ok"},
        {label:"Ticket",detail:ticket?ticket.id+" → "+ticket.agent:"— conversation only",status:"ok"},
        {label:"Answer",detail:"voice",status:"run"}];
      renderTrace(steps);
      saveTrace({query:q.slice(0,120),input:"text",intent:"CAD Nexus Live",
        time:new Date().toLocaleString("en-PH",{hour12:true}),steps,answer:"CAD Nexus Live voice reply"});
      $("#cmd").value=""; return true;
    }
  }
  return runTrace(q, inputKind || (voice ? "voice" : "text"), voice);
}
$("#textToggle").onclick = () => {
  const bar = $("#cmdBar"), open = bar.hidden;
  bar.hidden = !open;
  $("#textToggle").setAttribute("aria-expanded", String(open));
  if(open) $("#cmd").focus();
};
$("#sendBtn").onclick = () => send(false);
$("#cmd").onkeydown = e => { if(e.key === "Enter") send(false); };
/* Compact captions: reveal box when transcript/answer updates, keep latest visible */
(function(){
  const box=$("#captionBox"), body=$("#captionBody"), toggle=$("#captionToggle");
  if(!box||!body||!toggle) return;
  toggle.onclick=()=>{
    const collapsed=box.classList.toggle("collapsed");
    toggle.setAttribute("aria-expanded",String(!collapsed));
    toggle.title=collapsed?"Expand captions":"Collapse captions";
  };
  const sync=()=>{
    const has=["#heard","#answer"].some(sel=>{const el=$(sel);return el&&!el.hidden&&el.textContent.trim();});
    box.hidden=!has;
    if(has) requestAnimationFrame(()=>{body.scrollTop=body.scrollHeight;});
  };
  ["#heard","#answer"].forEach(sel=>{const el=$(sel);if(el)new MutationObserver(sync).observe(el,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:["hidden"]});});
  sync();
})();
window.Cadlum = {badges:()=>({...tabBadges}), bumpBadge, answer, isExplicitTicket, tickets:()=>tickets, ticketSeq:()=>ticketSeq, nextTicketCode:()=>ticketCode(ticketSeq+1), createTicket, updateTicket, pipelines:AGENT_PIPELINES, assignAgent,
  createTicketFromVoice:(text)=>{if(isExplicitTicket(text))return createTicket(text,"voice prefix fallback");return null;}, createTicketTool, getTicketStatusTool, listTicketsTool, updateTicketTool, getCreditBalanceTool, pollTicketStatuses, ticketNotifications:()=>ticketNotifications,
  newTicket:()=>{const el=$("#newTicket");if(el&&el.value.trim()){createTicket(el.value,"flag");showTabRefresh("tickets");}},
  retryTicket:(id)=>{const t=tickets.find(x=>x.id===id);if(t)submitTicketToBrain(t);},
  submitTicketToBrain,
  saveTicket:(id)=>updateTicket(id,$("#status-"+CSS.escape(id)).value,$("#response-"+CSS.escape(id)).value),
  exportTickets:()=>{const b=new Blob([ticketMarkdown()],{type:"text/markdown"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="cadlum-tickets-brain-queue.md";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);},
  copyTickets:async()=>{try{await navigator.clipboard.writeText(ticketMarkdown());}catch(e){}},
  showTab, closePanel, runTrace, send, traceLog:()=>traceLog,
  traceFail:traceVoiceFail, clearTrace:()=>{ traceLog=[]; try{localStorage.removeItem("cadlumTraceLog");}catch(e){} if(openTab==="trace") showTabRefresh("trace"); }};
refreshLiveBlockers(); setInterval(refreshLiveBlockers,60000);
$("#traceStrip").onclick = () => { if(openTab!=="trace") showTab("trace"); };
$("#micBtn").onclick = () => {
  RobotFx.wake();
  if(window.CadlumVoice && CadlumVoice.toggleMic) CadlumVoice.toggleMic();
};
