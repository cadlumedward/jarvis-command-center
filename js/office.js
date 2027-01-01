/* Hydrate Jarvis — AI Office from the shared snapshot and registry. */
(function () {
  var S = window.CADLUM_SNAPSHOT || {};
  var R = window.AI_OFFICE_REGISTRY || { PROJECTS: [], AGENTS: [] };
  function setText(sel, text) {
    var el = document.querySelector(sel);
    if (el) el.textContent = text;
  }
  function html(el, markup) { if (el) el.innerHTML = markup; }
  function esc(v) { return String(v).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }

  function answer(raw) {
    var q = String(raw || "").trim();
    var low = q.toLowerCase();
    if (!q) return "I did not catch that. Please say it again.";
    var hits = R.projectsIn ? R.projectsIn(q) : [];
    if (hits.length > 1) return "That names more than one project: " + hits.map(function (p) { return p.name; }).join(", ") + ". Which one?";
    if (hits.length === 1) {
      var p = hits[0];
      return p.name + " — owner " + p.owner + ". " + p.status + " " + p.goal + " Data date: " + (S.asOf || "unknown") + ".";
    }
    if (/\b(goal|commission|sales|orders|100,?000)\b/.test(low)) return (S.goal && S.goal.text) + ". " + (S.goal && S.goal.note);
    if (/\b(payroll|salary|mark paid)\b/.test(low)) return "Payroll " + S.payroll.reconciled + ". " + S.payroll.holdNote + " " + S.payroll.edwardPending + " " + S.payroll.remPending;
    if (/\b(ticket|ci0)\b/.test(low)) {
      var st = window.Cadlum && Cadlum.syncState ? Cadlum.syncState() : null;
      return (st && st.ok ? "Tickets are synced. " : "Tickets are not confirmed synced. ") + ((S.tickets && S.tickets.definition) || "");
    }
    if (/\b(post|posting|slot)\b/.test(low)) return S.posting.lastCompleted + ". " + S.posting.range + ". " + S.posting.jan1 + " Slots " + S.posting.slots + ".";
    if (/\b(hello|hi|hey|kumusta)\b/.test(low)) {
      var synced = window.Cadlum && Cadlum.syncState && Cadlum.syncState().ok;
      return "Hello Edward. Jarvis — AI Office is online. " + (synced ? "Tickets are synced." : "Ticket sync is not confirmed yet.");
    }
    if (/\b(who are you|your name)\b/.test(low)) return "I am Jarvis, the AI Office command center. I only cover the registered projects.";
    return "I do not have a verified answer for that. Ask about one project, the affiliate goal, payroll hold, posting, or tickets.";
  }
  window.nexusReply = answer;
  window.jarvisAnswer = answer;

  function renderProjects() {
    var box = document.querySelector("#view-projects .cards");
    if (!box) return;
    var rows = R.PROJECTS.map(function (p) {
      return '<div class="row"><span>' + esc(p.name) + " · " + esc(p.owner) + '</span><b>' + esc(p.status) + "</b></div>";
    }).join("");
    var blockers = (S.blockers || []).map(function (b) { return "<div class=\"row\"><span>" + esc(b) + "</span></div>"; }).join("");
    box.innerHTML = '<div class="panel"><div class="label">Projects · one owner each</div><div class="sub">' + rows +
      '</div></div><div class="panel"><div class="label">Blockers · snapshot ' + esc(S.asOf) + ' — not live</div><div class="sub">' + blockers +
      '</div><div class="sub"><a href="' + esc(S.links.owner) + '">Owner</a> · <a href="' + esc(S.links.staff) + '">Staff</a> · <a href="' + esc(S.links.staffRem) + '">REM staff</a></div></div>';
  }
  function renderPages() {
    var box = document.querySelector("#view-pages .cards");
    if (!box) return;
    var budol = R.projectById("budol");
    var rem = R.projectById("rem");
    box.innerHTML = '<div class="panel"><div class="label">Budol Shopee affiliate · Muse #1</div><div class="sub">' +
      budol.channels.map(function (c) { return '<div class="row"><span>' + esc(c) + "</span><b>" + esc(String(S.followers.pages[c.split("Budol")[0]] || S.followers.edwardBudol)) + "</b></div>"; }).join("") +
      '<div class="row"><span>Edward Budol followers</span><b>' + esc(String(S.followers.edwardBudol)) + " · " + esc(S.followers.asOf) + "</b></div></div></div>" +
      '<div class="panel"><div class="label">Yie Ang / REM · Muse #2</div><div class="sub">' +
      '<div class="row"><span>Kusina / Beauty / Pet</span><b>' + S.followers.pages.Kusina + " / " + S.followers.pages.Beauty + " / " + S.followers.pages.Pet + "</b></div>" +
      '<div class="row"><span>Tracker</span><b>' + esc(S.remTracker) + "</b></div>" +
      '<div class="row"><span>Edited ready / needs edit</span><b>' + S.uploads.rem.editedReady + " / " + S.uploads.rem.needsEdit + "</b></div></div></div>";
  }
  function renderAgents() {
    var panel = document.querySelector("#view-agents .panel .sub");
    if (!panel) return;
    panel.innerHTML = R.AGENTS.map(function (a) {
      return '<div class="row"><span>' + esc(a.name) + " · " + esc(a.handle) + "</span><b>" + esc(a.role) + "</b></div>";
    }).join("") + '<div class="row"><span>Legacy aliases</span><b>REM, KuyzMacz, Claude, Director Muse stay readable on old tickets. Director Muse is not treated as Muse #3.</b></div>' +
      '<div class="row"><span>Credits</span><b>' + esc(S.credits.note) + "</b></div>";
  }
  function renderStatic() {
    var posting = document.querySelector("#view-posting .cards");
    if (posting) posting.innerHTML =
      '<div class="panel"><div class="label">Last completed day · Dec 31</div><div class="big">14/18</div><div class="sub">' + esc(S.posting.range) + ". " + esc(S.posting.jan1) + " Slots " + esc(S.posting.slots) + ".</div></div>" +
      '<div class="panel"><div class="label">Native tagging</div><div class="big">Exact</div><div class="sub">' + esc(S.posting.tagging) + "</div></div>";
    var goals = document.querySelector("#view-goals .cards");
    if (goals) goals.innerHTML =
      '<div class="panel"><div class="label">' + esc(S.goal.label) + '</div><div class="big">1.41%</div><div class="sub">' + esc(S.goal.text) + "</div><div class=\"sub\">Exact confirmed portion: ₱307.50 / 6 orders (Dec 8–21). Remaining ≈₱98,592.50. " + esc(S.goal.note) + '</div><div class="bar"><div class="fill" style="width:1.41%"></div></div></div>' +
      '<div class="panel"><div class="label">REM separate target</div><div class="big">₱50K/mo</div><div class="sub">' + esc(S.goal.remSeparate) + " Edited ready " + S.uploads.rem.editedReady + ", needs edit " + S.uploads.rem.needsEdit + ".</div></div>" +
      '<div class="panel"><div class="label">Followers · Dec 31 UNVERIFIED</div><div class="big">' + S.followers.edwardBudol + '</div><div class="sub">Edward Budol Pages. Target 400 by Jan 4 stays a checkpoint, not a live count.</div></div>';
    var staff = document.querySelector("#view-staff .cards");
    if (staff) staff.innerHTML =
      '<div class="panel"><div class="label">Payroll · workspace aggregates</div><div class="big">' + esc(S.payroll.reconciled) + '</div><div class="sub">Mark Paid HELD. ' + esc(S.payroll.holdNote) + " " + esc(S.payroll.edwardPending) + " " + esc(S.payroll.remPending) + " Individual pay is not published.</div></div>" +
      '<div class="panel"><div class="label">Uploads · Dec 31</div><div class="sub">' + S.uploads.staffUploads.map(function (s) {
        return '<div class="row"><span>' + esc(s.label) + " uploads</span><b>" + s.uploads + "</b></div>";
      }).join("") + '<div class="row"><span>Combined approved</span><b>' + S.uploads.combinedApproved + "</b></div><div class=\"row\"><span>Pending audits</span><b>0 pending audits (Dec 31)</b></div></div></div>";
    renderTickets(null);
    renderProjects();
    renderPages();
    renderAgents();
    var plat = document.querySelector("#view-platforms .cards");
    if (plat) plat.innerHTML = '<div class="panel"><div class="label">Platforms · each channel under one project</div><div class="sub">' +
      R.PROJECTS.filter(function (p) { return p.channels && p.channels.length; }).map(function (p) {
        return '<div class="row"><span>' + esc(p.name) + "</span><b>" + esc(p.channels.join(", ")) + "</b></div>";
      }).join("") + "</div></div>";
    var kpis = document.querySelectorAll("#view-reports .rep-kpi");
    if (kpis[0]) { kpis[0].querySelector(".big").textContent = "≈₱1,407.50"; kpis[0].querySelector(".sub").textContent = "31 orders · 1.41% of ₱100K · through Dec 28 · December 2026 · NOT ON TRACK"; }
    if (kpis[1]) { kpis[1].querySelector(".label").textContent = "Week Dec 22–28"; kpis[1].querySelector(".big").textContent = "≈₱1,100"; kpis[1].querySelector(".sub").textContent = "259 clicks · 25 orders · Dec 19–25 is an overlapping comparison only"; }
    if (kpis[2]) { kpis[2].querySelector(".big").textContent = "114"; kpis[2].querySelector(".sub").textContent = "Dec 31 UNVERIFIED · Talyer 43 · Bahay 28 · Gadget 27 · Regalo 16"; }
    var note = document.querySelector("#view-reports .rep-note");
    if (note) note.textContent = "Graphs use recorded data only. ? means unknown, not zero. December 2026 affiliate progress is ≈₱1,407.50 through Dec 28. Dec 29–31 are unknown. Dec 19–25 overlaps and is not added.";
    var paySub = document.querySelector("#view-reports .rep-card:last-child .rep-sub");
    if (paySub) paySub.textContent = "Workspace totals only. Reconciled ₱1,331.89 held. Individual staff earnings are not published.";
    var staffSub = document.querySelector("#repStaffChart") && document.querySelector("#repStaffChart").parentNode.querySelector(".rep-sub");
    if (staffSub) staffSub.textContent = "Julius 378 · Irizze 162 · Mimipot 133 · Maica 37 uploads. Not pay.";
  }
  function renderTickets(sync) {
    var box = document.querySelector("#view-tickets .cards");
    if (!box) return;
    var standing = (S.tickets && S.tickets.standing) || [];
    var label = sync && sync.ok ? "Tickets synced from Brain" : "Snapshot — not live";
    box.innerHTML = '<div class="panel"><div class="label">' + esc(label) + '</div><div class="big">57</div><div class="sub">' + esc(S.tickets.definition) + " " + esc(sync && !sync.ok ? sync.message : S.tickets.checked) + "</div></div>" +
      '<div class="panel"><div class="label">Checked statuses</div><div class="sub">' + standing.map(function (t) {
        return '<div class="row"><span>' + esc(t.id + " " + t.note) + "</span><b>" + esc(t.status + (t.priority ? " " + t.priority : "")) + "</b></div>";
      }).join("") + "</div></div>";
  }

  function askOwnerToken() {
    var have = "";
    try { have = localStorage.getItem("jarvisOwnerToken") || ""; } catch (e) {}
    if (have || document.getElementById("ownerToken")) return;
    var bar = document.createElement("div");
    bar.id = "ownerToken";
    bar.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:20;background:#0b1238;border:1px solid #818cf8;border-radius:12px;padding:8px;max-width:320px";
    bar.innerHTML = '<label style="font-size:12px">Owner token for tickets and voice<input id="ownerTokenInput" type="password" autocomplete="off" style="display:block;width:100%;margin-top:4px"></label><button type="button" id="ownerTokenSave">Save on this browser</button>';
    document.body.appendChild(bar);
    document.getElementById("ownerTokenSave").onclick = function () {
      var v = document.getElementById("ownerTokenInput").value.trim();
      if (!v) return;
      try { localStorage.setItem("jarvisOwnerToken", v); } catch (e) {}
      bar.remove();
      if (window.Cadlum) Cadlum.readEvents().then(renderTickets);
    };
  }

  renderStatic();
  askOwnerToken();
  if (window.Cadlum && Cadlum.readEvents) {
    Cadlum.readEvents().then(function (sync) { renderTickets(sync); });
    var blocks = ["05:00", "12:00", "22:30"];
    setInterval(function () {
      var hm = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit" });
      if (blocks.indexOf(hm) >= 0) Cadlum.readEvents().then(renderTickets);
    }, 30000);
  }
})();
