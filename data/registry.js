/* Jarvis — AI Office project registry. One project per channel. No secrets. */
(function (root) {
  var PROJECTS = [
    { id: "budol", name: "Budol Shopee affiliate", owner: "Muse #1", agent: "Muse #1",
      aliases: ["budol affiliate", "budol shopee", "gadget budol", "gadgetbudol", "talyer", "talyerbudol", "bahay", "bahaybudol", "regalo", "regalobudol", "gadget"],
      channels: ["GadgetBudol PH", "TalyerBudol PH", "BahayBudol PH", "RegaloBudol PH"],
      folder: "1qDCy50-910JghCCKEAl9pfPRPGQL6I99",
      status: "Dec 31 Edward Budol followers 114, UNVERIFIED backfill. Goal counts affiliate commissions only.",
      goal: "Part of the ₱100,000 affiliate goal: Talyer 35k / Gadget 25k / Bahay 25k / Regalo 15k." },
    { id: "rem", name: "Yie Ang / REM", owner: "Muse #2", agent: "Muse #2", staffSupply: "Muse #3",
      aliases: ["yie ang", "yie", "kusina", "beauty budol", "beauty", "pet budol", "pet", "rem"],
      channels: ["Kusina Budol PH", "Beauty Budol PH", "Pet Budol PH", "Yie Ang FB", "Yie Ang IG", "Yie Ang Threads"],
      folder: "1uC55UXhIrMVF3iXxzR-MDE7FXyt1MUeY",
      status: "REM separate target. Tracker 152 · Needs Link 146 · HOLD draft 3 · published personal 3. Pet Budol 1/day is a flagged discrepancy; restore 2/day unless Edward confirms.",
      goal: "REM separate target ₱50,000/month. Not added to the ₱100,000 affiliate goal." },
    { id: "rental", name: "Rental Partner PH", owner: "Muse #1", agent: "Muse #1",
      aliases: ["rental partner", "rental partner ph", "rental"],
      channels: ["The Rental Partner PH"],
      folder: "1bB_a1QeI4swHiecBtnA_BTHYbb94OiYd",
      status: "28 followers, 0 owners / 0 renters, last recorded Dec 25, UNVERIFIED / stale.",
      goal: "Not counted in the ₱100,000 affiliate goal." },
    { id: "mindset", name: "Rich Mindset Daily", owner: "Grok Bot", agent: "Grok Bot",
      aliases: ["rich mindset daily", "rich mindset", "mindset daily"],
      channels: ["Rich Mindset Daily"],
      folder: "1w-wwJe27iQZjWLktMEK_pC28D8T-TV5d",
      status: "Mostly historical, last noted Dec 17. Publishing desk UNVERIFIED. Grok Bot confirms before new work.",
      goal: "Not counted in the ₱100,000 affiliate goal." },
    { id: "ayessa", name: "Ayessa Kids Prints", owner: "Muse #1", agent: "Muse #1",
      aliases: ["ayessa kids prints", "ayessa kids", "ayessa"],
      channels: ["Ayessa Kids Prints"],
      folder: "1sqWOiNEtF_54StagMCMLNpQ_zlqQrLkb",
      status: "13 followers, 0 sales, last recorded Dec 25, UNVERIFIED / stale.",
      goal: "Not counted in the ₱100,000 affiliate goal." },
    { id: "paycheck", name: "Same Paycheck", owner: "Muse #1", agent: "Muse #1",
      aliases: ["same paycheck", "same paycheck usd"],
      channels: ["Same Paycheck USD"],
      folder: "1AIOenFAkQ8EtxQT9gnxuEM_ZQFfclj-n",
      status: "Experiment. Last public figure ₱0 is historical.",
      goal: "Not counted in the ₱100,000 affiliate goal." },
    { id: "kwento", name: "Kwento ni Bituin at Kidlat", owner: "Muse #1", agent: "Muse #1",
      aliases: ["kwento ni bituin at kidlat", "kwento ni bituin", "kwento"],
      channels: ["Kwento ni Bituin at Kidlat"],
      folder: "",
      folderNote: "No dedicated root folder recorded. Use Muse Brain root and mark folder as not recorded.",
      status: "Own lane. Jan 1 poster skipped it because that lane had already scheduled it.",
      goal: "Not counted in the ₱100,000 affiliate goal." },
    { id: "personal", name: "Personal brand", owner: "Muse #1", agent: "Muse #1",
      aliases: ["personal brand", "personal fb", "personal facebook"],
      channels: ["Personal FB", "Personal IG", "Personal Threads"],
      folder: "1sGjzQOL4OXhPQ2AeR18RAO4RHHMzAIQG",
      status: "Public positioning: Project Manager and AI Automation Specialist. No client-hunting lane. Dec 31 personal FB 188, IG 2, Threads 1, UNVERIFIED.",
      goal: "Not counted in the ₱100,000 affiliate goal." },
    { id: "dashboards", name: "Staff & Owner dashboards", owner: "Grok Bot", agent: "Grok Bot",
      aliases: ["staff dashboard", "owner dashboard", "staff and owner", "dashboards"],
      channels: [],
      folder: "1YNC_fN04S1c8dxG70acVSVY1VSnv7E4z",
      folderRem: "1uC55UXhIrMVF3iXxzR-MDE7FXyt1MUeY",
      status: "Grok Bot coordinates. REM owner sees the REM workspace.",
      goal: "Operations, not a revenue project." },
    { id: "affiliatehub", name: "AffiliateHub PH", owner: "Grok Bot", agent: "Grok Bot", secondary: true,
      aliases: ["affiliatehub", "affiliate hub"],
      channels: ["AffiliateHub PH"],
      folder: "1pb_1Hu7CeEAQFVWck7Ng-j-Tlt2W2MPX",
      status: "Staging. Kept separate from Budol.",
      goal: "Not counted in the ₱100,000 affiliate goal." },
    { id: "alaga", name: "Alaga ni Remi", owner: "Grok Bot", agent: "Grok Bot", secondary: true,
      aliases: ["alaga ni remi", "alaga"],
      channels: ["Alaga ni Remi"],
      folder: "1XjS-nllBnEB2r0q05B9Yd9eaMbJ8cEV2",
      status: "Secondary project. Kept separate from Budol.",
      goal: "Not counted in the ₱100,000 affiliate goal." }
  ];

  var AGENTS = [
    { id: "grok-bot", name: "Grok Bot", handle: "Grok Bot", role: "Director: assigns, routes, owns GitHub and Muse Brain, audits.", status: "Director (active). Control returned Jan 1, 2027, 4:15 PM PH.", aliases: ["Director", "Grok"] },
    { id: "muse-1", name: "Muse #1", handle: "kuysmacz", role: "Edward's 4 Budol Pages and personal FB/IG/Threads, plus Rental, Ayessa, Same Paycheck, Kwento.", status: "Active desk", aliases: ["KuyzMacz", "kuysmacz"] },
    { id: "muse-2", name: "Muse #2", handle: "appleogo01", role: "REM: Yie Ang Pages and Kusina/Beauty/Pet.", status: "REM desk. Standby/support for continuity; Grok Bot runs the 23:30 sync.", aliases: ["REM"] },
    { id: "muse-3", name: "Muse #3", handle: "hr.remblockchain", role: "REM Ops and staff supply. Same shared workspace as Muse #2.", status: "Staff supply", aliases: [] },
    { id: "claude-1", name: "Claude #1", handle: "cadlume", role: "Code and SOP audit.", status: "Auditor", aliases: [] },
    { id: "claude-2", name: "Claude #2", handle: "hr.remblockchain", role: "Payroll and numbers audit.", status: "Auditor", aliases: ["Claude"] },
    { id: "claude-3", name: "Claude #3", handle: "kuysmacz", role: "Pre-post tag and image audit.", status: "Auditor", aliases: [] }
  ];

  var LEGACY_ALIASES = {
    "REM": "Muse #2",
    "KuyzMacz": "Muse #1",
    "Claude": "Claude #2",
    "Director": "Grok Bot",
    "Director Muse": "legacy alias — mapping not confirmed; new unassigned work goes to Grok Bot"
  };

  var ALLOWED = {
    "Muse #1": ["budol", "rental", "ayessa", "paycheck", "kwento", "personal"],
    "Muse #2": ["rem"],
    "Muse #3": ["rem", "dashboards"],
    "Claude #1": ["*"],
    "Claude #2": ["*"],
    "Claude #3": ["*"],
    "Grok Bot": ["*"]
  };

  function norm(text) {
    return String(text || "").toLowerCase().replace(/[^a-z0-9+]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function hasPhrase(text, phrase) {
    var p = norm(phrase);
    if (!p) return false;
    return (" " + text + " ").indexOf(" " + p + " ") >= 0;
  }
  function projectsIn(text) {
    var q = norm(text);
    var hits = [];
    PROJECTS.forEach(function (p) {
      var matched = p.aliases.some(function (a) { return hasPhrase(q, a); });
      if (matched) hits.push(p);
    });
    /* "pet" alone is too short and collides with other words; require pet budol or a REM cue already covered. */
    return hits;
  }
  function auditKind(text) {
    var q = norm(text);
    if (/\b(payroll|earnings|mark paid)\b/.test(q) && /\b(audit|check|verify)\b/.test(q)) return "payroll";
    if (/\b(code|sop|backend|script)\b/.test(q) && /\b(audit|review)\b/.test(q)) return "code";
    if (/\b(pre post|tag qa|image audit|before posting)\b/.test(q) || (/\b(audit)\b/.test(q) && /\b(tag|image)\b/.test(q))) return "prepost";
    return "";
  }
  function canonicalAgent(name) {
    var n = String(name || "").trim();
    if (!n) return "";
    if (LEGACY_ALIASES[n] && LEGACY_ALIASES[n].indexOf("legacy") !== 0) return LEGACY_ALIASES[n];
    var hit = AGENTS.filter(function (a) { return a.name === n || a.handle === n || a.aliases.indexOf(n) >= 0; })[0];
    return hit ? hit.name : n;
  }
  function agentAllowed(agent, projectId) {
    var list = ALLOWED[agent];
    if (!list) return false;
    return list.indexOf("*") >= 0 || list.indexOf(projectId) >= 0;
  }

  function routeInstruction(text, explicitAgent) {
    var hits = projectsIn(text);
    if (hits.length > 1) {
      return { ok: false, clarify: true, projects: hits.map(function (p) { return p.id; }),
        message: "This names more than one project (" + hits.map(function (p) { return p.name; }).join(", ") + "). Which one should I use?" };
    }
    var project = hits[0] || null;
    var kind = auditKind(text);
    var agent = "Grok Bot";
    if (kind === "payroll") agent = "Claude #2";
    else if (kind === "code") agent = "Claude #1";
    else if (kind === "prepost") agent = "Claude #3";
    else if (project) agent = project.agent;
    var wanted = canonicalAgent(explicitAgent);
    if (wanted === "Director Muse" || String(explicitAgent || "") === "Director Muse") {
      return { ok: true, project: project ? project.id : "", projectName: project ? project.name : "", agent: "Grok Bot",
        note: "Director Muse is a legacy alias. New work goes to Grok Bot until Edward confirms the mapping." };
    }
    if (wanted && AGENTS.some(function (a) { return a.name === wanted; })) {
      if (project && !agentAllowed(wanted, project.id) && kind === "") {
        return { ok: false, clarify: true, project: project.id,
          message: wanted + " is not allowed on " + project.name + ". Send this to " + agent + ", or tell me which agent Edward wants." };
      }
      if (!project && wanted !== "Grok Bot" && kind === "") {
        return { ok: true, project: "", projectName: "", agent: "Grok Bot",
          note: "No project named. Grok Bot will sort it." };
      }
      agent = wanted;
    }
    if (!project && !kind) {
      return { ok: true, project: "", projectName: "", agent: "Grok Bot", note: "Unknown instruction. Grok Bot will sort it." };
    }
    return { ok: true, project: project ? project.id : "", projectName: project ? project.name : "", agent: agent, lane: project ? project.name : "AI Office" };
  }

  function projectById(id) {
    return PROJECTS.filter(function (p) { return p.id === id; })[0] || null;
  }

  var api = { PROJECTS: PROJECTS, AGENTS: AGENTS, LEGACY_ALIASES: LEGACY_ALIASES, routeInstruction: routeInstruction, projectById: projectById, projectsIn: projectsIn, canonicalAgent: canonicalAgent };
  root.AI_OFFICE_REGISTRY = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : global);
