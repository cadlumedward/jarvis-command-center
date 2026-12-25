const S=window.JARVIS_SNAPSHOT,$=s=>document.querySelector(s);
$("#enterBtn").onclick=()=>{$("#authGate").hidden=true;$("#app").hidden=false;render("all")};
function laneCard(k,l){return `<section class="panel lane" data-lane="${k}"><h2>${l.label}</h2><p class="muted">${l.goal}</p>
<div class="grid"><div class="card"><div class="big">${l.approved}</div>Approved</div>
<div class="card"><div class="big">${l.pending}</div>Pending audit</div>
<div class="card"><div class="big">${l.uploads}</div>Uploads</div>
${l.pendingPayUSD?`<div class="card"><div class="big">$${l.pendingPayUSD.toFixed(2)}</div>Pending pay (approved-only)</div>`:""}</div>
<table><tr><th>Staff</th><th>Uploads</th><th>Approved</th><th>Pending</th></tr>
${l.staff.map(s=>`<tr><td>${s.name}</td><td>${s.uploads}</td><td>${s.approved}</td><td>${s.pendingUSD?"$"+s.pendingUSD.toFixed(2):"—"}</td></tr>`).join("")}</table>
<p class="muted">${l.channels.join(" · ")}</p></section>`}
function render(lane){$("#asOf").textContent="Snapshot "+S.asOf+" · read-only connectors · separate from owner/staff dashboards";
$("#coreStats").innerHTML=`<div class="grid"><div class="card"><div class="big">${S.credits.remRemainingPct}%</div>REM credits remaining<br><span class="muted">reset ${S.credits.reset}</span></div>
<div class="card"><div class="big">${S.lanes.rem.approved+S.lanes.edward.approved}</div>Total approved videos</div>
<div class="card"><div class="big warn">${S.blockers.length}</div>Open blockers</div></div>`;
$("#lanes").innerHTML=Object.entries(S.lanes).filter(([k])=>lane==="all"||lane===k).map(([k,l])=>laneCard(k,l)).join("");
$("#agentGrid").innerHTML=S.agents.map(a=>`<div class="card"><b>${a.name}</b><br>${a.role}<br><span class="muted">${a.status}</span></div>`).join("");
$("#sched").innerHTML="<table>"+S.schedule.map(s=>`<tr><td>${s.time} PH</td><td>${s.task}</td></tr>`).join("")+"</table>";
$("#dec26").innerHTML="<table><tr><th>Slot</th><th>Kusina</th><th>Beauty</th><th>Pet</th></tr>"+
S.dec26.map(d=>`<tr><td>${d.slot}</td><td>${d.kusina}</td><td>${d.beauty}</td><td>${d.pet}</td></tr>`).join("")+"</table>";
$("#blockers").innerHTML=S.blockers.map(b=>`<div class="card warn">⚠ ${b}</div>`).join("");
$("#links").innerHTML=Object.entries(S.brain).map(([k,v])=>`<a href="${v}" target="_blank" rel="noopener">${k}</a>`).join("");}
document.querySelectorAll(".laneToggle button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".laneToggle button").forEach(x=>x.classList.remove("on"));b.classList.add("on");render(b.dataset.lane)});
$("#search").oninput=e=>{const q=e.target.value.toLowerCase();document.querySelectorAll(".card,.lane").forEach(c=>c.style.display=c.textContent.toLowerCase().includes(q)?"":"none")};
function answer(q){q=q.toLowerCase();
if(q.includes("rem")&&q.includes("pay"))return `REM pending $${S.lanes.rem.pendingPayUSD} — Mimipot $8.70, Maica $2.25. Approved-only $0.075. Mark Paid = Edward only.`;
if(q.includes("pending")||q.includes("audit"))return `Pending audit: REM 0, Edward 1. Next audit 5:00 AM / 11:30 PM PH.`;
if(q.includes("next post")||q.includes("posting"))return `Dec 26 Slot #1 9:30 AM: Kusina Egg Whisk, Beauty Simple Refreshing, Pet Wassupet. Slot #2 12:30 PM, Pet hold.`;
if(q.includes("blocker"))return S.blockers.join(" · ");
if(q.includes("credit"))return `REM credits ${S.credits.remRemainingPct}% remaining, reset ${S.credits.reset}. Grok handback ${S.credits.grokHandback}.`;
return "Try: rem payroll · pending audit · next post · blockers · credits";}
function send(){const a=answer($("#cmd").value);$("#answer").textContent=a;
if(window.speechSynthesis&&$("#cmd").dataset.voice){speechSynthesis.speak(new SpeechSynthesisUtterance(a))}}
$("#sendBtn").onclick=send;$("#cmd").onkeydown=e=>{if(e.key==="Enter")send()};
$("#micBtn").onclick=()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
if(!SR){$("#voiceState").textContent="Voice not supported — use Chrome";return}
const r=new SR();r.lang="en-PH";$("#voiceState").textContent="Listening…";
r.onresult=e=>{$("#cmd").value=e.results[0][0].transcript;$("#cmd").dataset.voice=1;send()};
r.onend=()=>$("#voiceState").textContent="Voice standby";r.start()};
