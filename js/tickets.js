/* Ticket adapter for Jarvis — AI Office. Does not define page-level $ or answer. */
(function (root) {
  var cfg = function () { return root.CADLUM_CONFIG || {}; };
  var sync = { ok: false, at: "", message: "Tickets not read yet." };
  function ownerHeaders(extra) {
    var h = extra || {};
    var tok = "";
    try { tok = localStorage.getItem("jarvisOwnerToken") || ""; } catch (e) {}
    if (tok) {
      h["X-Cadlum-Owner-Token"] = tok;
      h["X-Cadlum-Ticket-Token"] = tok;
    }
    return h;
  }
  function withTimeout(url, opts, ms) {
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || 9000);
    opts = opts || {};
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (res) {
      clearTimeout(timer);
      return res;
    }, function (err) {
      clearTimeout(timer);
      throw err;
    });
  }
  async function readEvents() {
    var base = String(cfg().grokWorkerUrl || "").replace(/\/$/, "");
    if (!base) {
      sync = { ok: false, at: new Date().toISOString(), message: "UNVERIFIED — fallback data from snapshot. Worker URL missing." };
      return sync;
    }
    var lastErr = "ticket read failed";
    for (var attempt = 0; attempt < 3; attempt++) {
      try {
        var res = await withTimeout(base + "/tickets/events?since=0", { headers: ownerHeaders() }, 9000);
        var data = await res.json().catch(function () { return {}; });
        if (res.ok && data.ok && Array.isArray(data.events)) {
          sync = { ok: true, at: new Date().toISOString(), events: data.events, message: "Tickets synced from Brain." };
          return sync;
        }
        lastErr = data.error || ("HTTP " + res.status);
      } catch (e) {
        lastErr = e && e.name === "AbortError" ? "ticket read timed out" : "ticket read failed";
      }
    }
    var snap = root.CADLUM_SNAPSHOT || {};
    sync = { ok: false, at: (snap.tickets && snap.tickets.checked) || snap.asOf || "", message: "UNVERIFIED — fallback data from " + ((snap.tickets && snap.tickets.checked) || "snapshot") + ". " + lastErr, events: [] };
    return sync;
  }
  function similar(a, b) {
    var n = function (s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); };
    return n(a) && n(a) === n(b);
  }
  async function createTicketTool(args) {
    args = args || {};
    var command = String(args.command || "").trim();
    if (!command) return { ok: false, error: "command required" };
    var route = root.AI_OFFICE_REGISTRY.routeInstruction(command, args.agent);
    if (!route.ok) return { ok: false, clarify: true, message: route.message, projects: route.projects || [] };
    if (args.project && route.project && args.project !== route.project) {
      return { ok: false, clarify: true, message: "The named project does not match the instruction. Which project should this ticket use?" };
    }
    var current = await readEvents();
    if (current.ok) {
      var open = (current.events || []).filter(function (e) {
        var st = String(e.status || "").toLowerCase();
        return st !== "done" && st !== "void" && st !== "resolved";
      });
      var hit = open.filter(function (e) { return similar(e.command, command); })[0];
      if (hit) return { ok: false, duplicate: true, ticket_id: hit.ticket_id, message: "An open ticket already covers this: " + hit.ticket_id + ". I did not create another." };
    }
    var base = String(cfg().grokWorkerUrl || "").replace(/\/$/, "");
    if (!base) return { ok: false, error: "Worker URL missing" };
    var body = { action: "create", ticket: { command: command, project: route.project, lane: route.lane || route.projectName || "AI Office", agent: route.agent, priority: args.priority || "P2", source: "voice tool" } };
    var res = await withTimeout(base + "/tickets", { method: "POST", headers: ownerHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(body) }, 9000);
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok || !data.ok || !data.created) {
      return { ok: false, error: data.error || "Brain did not create a ticket", message: data.error || "Ticket was not created." };
    }
    return { ok: true, ticket_id: data.id, assigned_agent: route.agent, project: route.project, message: "Ticket " + data.id + " created, assigned " + route.agent + "." };
  }
  async function getTicketStatusTool(args) {
    var id = String((args && (args.ticket_id || args.id)) || "").toUpperCase();
    var m = id.match(/CI\d{5,}/);
    if (!m) return { ok: false, error: "ticket_id must be CI00001 format" };
    id = m[0];
    var base = String(cfg().grokWorkerUrl || "").replace(/\/$/, "");
    try {
      var res = await withTimeout(base + "/tickets/" + id, { headers: ownerHeaders() }, 9000);
      var data = await res.json().catch(function () { return {}; });
      if (res.ok && data.ok) return { ok: true, ticket_id: id, status: data.status, assigned_agent: data.agent, lane: data.lane, command: data.command, message: "Ticket " + id + " is " + data.status + "." };
      return { ok: false, ticket_id: id, error: data.error || "ticket read failed" };
    } catch (e) {
      return { ok: false, ticket_id: id, error: "ticket read timed out" };
    }
  }
  async function listTicketsTool(args) {
    var current = await readEvents();
    var rows = current.ok ? current.events : ((root.CADLUM_SNAPSHOT || {}).tickets || {}).standing || [];
    rows = rows.filter(function (t) {
      var st = String(t.status || "").toLowerCase();
      return st !== "void";
    });
    if (args && args.status) rows = rows.filter(function (t) { return String(t.status).toLowerCase() === String(args.status).toLowerCase(); });
    var open = rows.filter(function (t) { return String(t.status).toLowerCase() !== "done"; });
    return { ok: current.ok, source: current.ok ? "Brain" : "fallback", tickets: rows.slice(0, (args && args.limit) || 20),
      message: (current.ok ? "" : current.message + " ") + rows.length + " tickets shown. Latest open: " + open.slice(0, 5).map(function (t) { return (t.ticket_id || t.id) + " " + t.status; }).join("; ") };
  }
  async function updateTicketTool(args) {
    args = args || {};
    var id = String(args.ticket_id || "").toUpperCase().match(/CI\d{5,}/);
    if (!id) return { ok: false, error: "ticket_id required" };
    if (String(args.status || "").toLowerCase() === "void" && !String(args.response || args.blocker || args.reason || "").trim()) {
      return { ok: false, error: "void requires a reason; nothing was changed" };
    }
    var before = await getTicketStatusTool({ ticket_id: id[0] });
    if (!before.ok) return { ok: false, error: "Brain ticket not found. Update refused." };
    var base = String(cfg().grokWorkerUrl || "").replace(/\/$/, "");
    var res = await withTimeout(base + "/tickets", { method: "POST", headers: ownerHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ action: "update", ticket: { id: id[0], status: args.status, response: args.response || args.blocker || "", agent: args.agent || "", revision: before.status } }) }, 9000);
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok || !data.ok) return { ok: false, error: data.error || "update failed" };
    var after = await getTicketStatusTool({ ticket_id: id[0] });
    return { ok: true, ticket_id: id[0], status: after.status, lane: after.lane, message: "Ticket " + id[0] + " updated to " + after.status + "." };
  }
  function nextBlockDelay() {
    var blocks = ["05:00", "12:00", "22:30"];
    return blocks;
  }
  root.Cadlum = {
    readEvents: readEvents,
    syncState: function () { return sync; },
    createTicketTool: createTicketTool,
    getTicketStatusTool: getTicketStatusTool,
    listTicketsTool: listTicketsTool,
    updateTicketTool: updateTicketTool,
    getCreditBalanceTool: async function () { return { ok: false, error: "Credit check needs the owner token and Worker." }; },
    ticketNotifications: function () { return []; },
    ownerHeaders: ownerHeaders,
    blocks: nextBlockDelay
  };
})(window);
