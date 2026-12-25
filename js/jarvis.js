/* Cadlum AI — minimalist galaxy command center. Read-only, separate from owner/staff dashboards. */
const S = window.CADLUM_SNAPSHOT || window.JARVIS_SNAPSHOT;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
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

let taskDrafts=[]; try{taskDrafts=JSON.parse(localStorage.getItem("cadlumTaskDrafts")||"[]")}catch(e){}
if(!Array.isArray(taskDrafts))taskDrafts=[];
function saveTasks(){try{localStorage.setItem("cadlumTaskDrafts",JSON.stringify(taskDrafts.slice(0,30)))}catch(e){}}
function assignAgent(q){q=q.toLowerCase(); if(/audit|check|verify|payroll|claude/.test(q)&&/audit|verify|check/.test(q))return"Claude auditor"; if(/rem|kusina|beauty|pet|yie/.test(q))return"REM"; if(/dashboard|metric|director|grok/.test(q))return"Director / Grok"; if(/staging|bug|fix|code/.test(q))return"KuyzMacz"; return"REM";}
function approvalGate(q){return /post|deploy|mark paid|payroll|role|delete|send|email|message|buy|pay /.test(q.toLowerCase())?"Edward approval required":"Read-only / prepare only";}
function createTaskDraft(q){const t={id:"CAD-"+Date.now().toString(36).toUpperCase(),command:q.slice(0,240),agent:assignAgent(q),status:"Draft — export to Brain queue",gate:approvalGate(q),created:new Date().toLocaleString("en-PH",{timeZone:"Asia/Manila",hour12:true})};taskDrafts.unshift(t);taskDrafts=taskDrafts.slice(0,30);saveTasks();return t;}
function taskMarkdown(){return "# Cadlum Task Queue Export\n\n"+taskDrafts.map(t=>`## ${t.id} — ${t.status}\n- Command: ${t.command}\n- Assigned: ${t.agent}\n- Gate: ${t.gate}\n- Created: ${t.created} PH\n- Next: Agent checks Brain queue at next block, verifies live, writes result + trace to Brain.\n`).join("\n");}
const VIEWS = {
  overview: () => `
    <div class="grid reveal">
      ${card(S.credits.remRemainingPct+"%","REM credits remaining","reset "+S.credits.reset)}
      ${card(S.lanes.rem.approved+S.lanes.edward.approved,"Approved videos","Edward "+S.lanes.edward.approved+" · REM "+S.lanes.rem.approved)}
      ${card(S.lanes.rem.pending+S.lanes.edward.pending,"Pending audit","next 5:00 AM / 11:30 PM PH")}
      ${card(S.blockers.length,"Open blockers","see Brain tab")}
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
    <p class="muted reveal">Cadlum AI registry — every agent working behind Cadlum AI. Status is registry/sync state, not a live ping.</p>
    <div class="grid">${S.agents.map(a=>
      `<div class="card reveal"><b>${esc(a.name)}</b><br>${esc(a.role)}<br><span class="muted">${esc(a.status)}</span><br><span class="muted">Access: ${esc(a.access||"—")}</span><br><span class="muted">Via: ${esc(a.via||"Brain")}</span><br><span class="muted">Check-in: ${esc(a.checkin||"—")} · Credits: ${esc(a.credits||"—")}</span></div>`).join("")}
    </div>
    ${sec("No-pay connector hub")}
    <p class="reveal"><b>${esc(S.hub.mode)}</b> · Queue: ${esc(S.hub.queue)}<br>Blocks PH: ${S.hub.blocks.map(esc).join(" · ")}<br>Relay: ${esc(S.hub.relay)}</p>
    ${sec("Local task drafts")}
    ${taskDrafts.length?table(["ID","Command","Agent","Gate","Status"],taskDrafts.map(t=>[t.id,t.command,t.agent,t.gate,t.status])):`<p class="muted reveal">No drafts yet. Say “task: audit REM videos” or any unknown command creates a draft.</p>`}
    <div class="reveal"><button type="button" onclick="Cadlum.exportTasks()">Export queue .md</button> <button type="button" onclick="Cadlum.copyTasks()">Copy queue</button> <button type="button" onclick="Cadlum.clearTasks()">Clear drafts</button></div>
    ${sec("Approval gates")}
    <p class="reveal">${S.hub.gates.map(g=>`<span class="chip">${esc(g)}</span>`).join("")}<br><span class="muted">Read-only auto. Actions above stop for Edward yes.</span></p>
    ${sec("How Cadlum AI reaches them")}
    <p class="reveal">No direct Muse / Claude API exists. Cadlum AI coordinates through the shared Brain:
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

  trace: () => `
    <p class="muted reveal">How Cadlum AI built each reply — input → intent → data source → model → answer. Green ok · red failed · amber fallback. Stored only in this browser.</p>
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
    ${S.blockers.map(b=>`<div class="card reveal" style="margin:8px 0"><span class="warn">⚠</span> ${esc(b)}</div>`).join("")}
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
  openTab = name;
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
$$("#tabs button").forEach(b => b.onclick = () => showTab(b.dataset.tab));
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
  if(q.startsWith("task")||q.includes("assign")||q.includes("queue")){const t=createTaskDraft(heard);return{tab:"agents",text:`Task draft ${t.id} created for ${t.agent}. ${t.gate}. Export it from Agents tab to Brain queue.`};}
  if(q.includes("rem") && (q.includes("pay") || q.includes("salary")))
    return {tab:"staff", text:`REM pending $${S.lanes.rem.pendingPayUSD.toFixed(2)} — Mimipot $8.70, Maica $2.25. Approved-only $0.075/video. Mark Paid = Edward only.`};
  if(q.includes("funnel") || q.includes("sales") || q.includes("click"))
    return {tab:"funnels", text:"Funnels open — engagement → clicks → sales, plus content, audit, payroll. No product posts yet Dec 25; native tagging starts Dec 26."};
  if(q.includes("pending") || q.includes("audit"))
    return {tab:"funnels", text:"Pending audit: REM 0, Edward 1. Next audit 5:00 AM / 11:30 PM PH."};
  if(q.includes("next post") || q.includes("posting") || q.includes("schedule"))
    return {tab:"channels", text:"Dec 26 Slot #1 9:30 AM: Kusina Egg Whisk, Beauty Simple Refreshing, Pet Wassupet. Slot #2 12:30 PM, Pet hold."};
  if(q.includes("blocker"))
    return {tab:"brain", text:S.blockers.join(" · ")};
  if(q.includes("credit") || q.includes("agent"))
    return {tab:"agents", text:`REM credits ${S.credits.remRemainingPct}% remaining, reset ${S.credits.reset}. Director handback ${S.credits.grokHandback}.`};
  if(q.includes("staff"))
    return {tab:"staff", text:"Staff system maintenance until Jan 3, 2027 — testers only login. REM: Mimipot 116 approved, Maica 30. Edward: Julius 342, Irizze 150."};
  if(q.includes("brain"))
    return {tab:"brain", text:"Brain tab open — Drive Brain, dashboards, blockers."};
  if(q.includes("overview") || q.includes("status"))
    return {tab:"overview", text:`676 approved videos total, 1 pending audit, ${S.blockers.length} blockers, REM credits ${S.credits.remRemainingPct}%.`};
  if(q.includes("home") || q.includes("close"))
    return {tab:null, text:"Home."};
  if(/\b(hi|hello|hey|kumusta|kamusta|good morning|good afternoon|good evening)\b/.test(q))
    return {tab:null, text:"Hello Edward. Cadlum AI here — ask me about payroll, funnels, posting, staff, or blockers."};
  if(/who are you|your name|ano ka|sino ka/.test(q))
    return {tab:null, text:"I’m Cadlum AI, your command center for Edward and REM operations."};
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
  const t=createTaskDraft(heard); return {tab:"agents", text:`I heard “${heard}”. Task draft ${t.id} queued locally for ${t.agent} — export from Agents tab to Brain. ${t.gate}.`};
}
/* ---------- step trace (Kalmex-style reply visualization) ---------- */
let traceLog = [];
try{ traceLog = JSON.parse(localStorage.getItem("cadlumTraceLog") || "[]"); }catch(e){ traceLog = []; }
if(!Array.isArray(traceLog)) traceLog = [];
let traceSeq = 0;
const wait = ms => new Promise(r => setTimeout(r, reduced ? 0 : ms));
function classify(q, a){
  if(/task|assign|queue/.test(q)) return {intent:"Create task draft", source:"Brain task queue protocol"};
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
    {label:"Model", detail:grokWanted ? "Cadlum AI Live" : "Browser", status:"pending"}
  ];
  if(grokWanted && !worker) steps.push({label:"Fallback", detail:"Browser voice", status:"pending"});
  steps.push({label:"Queue", detail:meta.intent==="unknown"||/task/i.test(meta.intent)?"local draft":"—", status:"pending"});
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
  saveTrace(run);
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
    const handled = await CadlumVoice.sendText(q).catch(()=>false);
    if(handled){
      const steps=[{label:"Input",detail:"text",status:"ok"},{label:"Intent",detail:"Cadlum AI",status:"ok"},
        {label:"Data",detail:"Cadlum context",status:"ok"},{label:"Model",detail:"Cadlum AI Live",status:"ok"},
        {label:"Answer",detail:"voice",status:"run"}];
      renderTrace(steps);
      saveTrace({query:q.slice(0,120),input:"text",intent:"Cadlum AI Live",
        time:new Date().toLocaleString("en-PH",{hour12:true}),steps,answer:"Cadlum AI Live voice reply"});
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
window.Cadlum = {answer, taskDrafts:()=>taskDrafts, createTaskDraft,
  exportTasks:()=>{const b=new Blob([taskMarkdown()],{type:"text/markdown"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="cadlum-task-queue.md";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);},
  copyTasks:async()=>{try{await navigator.clipboard.writeText(taskMarkdown());}catch(e){}},
  clearTasks:()=>{taskDrafts=[];saveTasks();if(openTab==="agents")showTabRefresh("agents");}, showTab, closePanel, runTrace, send, traceLog:()=>traceLog,
  traceFail:traceVoiceFail, clearTrace:()=>{ traceLog=[]; try{localStorage.removeItem("cadlumTraceLog");}catch(e){} if(openTab==="trace") showTabRefresh("trace"); }};
$("#traceStrip").onclick = () => { if(openTab!=="trace") showTab("trace"); };
$("#micBtn").onclick = () => {
  RobotFx.wake();
  if(window.CadlumVoice && CadlumVoice.toggleMic) CadlumVoice.toggleMic();
};
