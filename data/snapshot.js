/* Dated public snapshot for Jarvis — AI Office. Aggregates only. No secrets, no staff emails, no individual pay. */
window.CADLUM_SNAPSHOT = {
  asOf: "2026-12-31 PH",
  checked: "Audit checked Jan 1, 2027. Figures marked UNVERIFIED keep their last-checked date.",
  name: "Jarvis — AI Office",
  brainRoot: "1Xp46HcESIyQMzsafRPY46YpMUFiSbR8u",
  goal: {
    label: "December 2026 affiliate progress",
    text: "≈₱1,407.50 / ₱100,000 · 1.41% · 31 orders · through Dec 28, 2026 · NOT ON TRACK",
    amount: 1407.50,
    confirmedExact: 307.50,
    confirmedOrders: 6,
    confirmedRange: "Dec 8–21",
    orders: 31,
    pct: 1.41,
    remaining: 98592.50,
    through: "Dec 28, 2026",
    status: "NOT ON TRACK",
    note: "₱100,000 counts affiliate commissions only. January 2027 is a new month. Dec 29–31 Shopee data are missing, not zero. Dec 19–25 overlaps and is never added to the total.",
    remSeparate: "REM separate target ₱50,000/month. Not added to the ₱100,000 goal."
  },
  weeks: [
    { id: "dec8", label: "Dec 8–14", commission: 16.70, clicks: null, orders: 3, followers: null, views: null },
    { id: "dec15", label: "Dec 15–21", commission: 290.80, clicks: 163, orders: 3, followers: 108, views: null },
    { id: "dec19", label: "Dec 19–25 overlap", commission: 1100, clicks: 202, orders: 15, followers: null, views: 20693, overlap: true },
    { id: "dec22", label: "Dec 22–28", commission: 1100, clicks: 259, orders: 25, followers: null, views: null },
    { id: "dec29", label: "Dec 29–31", commission: null, clicks: null, orders: null, followers: null, views: null }
  ],
  payroll: {
    reconciled: "₱1,331.89",
    held: true,
    holdNote: "Mark Paid HELD on both workspaces until the Jan 3, 2027 reopen. Only Edward can Mark Paid.",
    edwardPending: "487 pending rows = $36.525, including 3 duplicate Julius IDs. Raw pending total, not converted.",
    remPending: "146 pending = $10.95. Raw pending total, not converted.",
    lastChecked: "Central Metrics, checked in the Jan 1, 2027 audit"
  },
  uploads: {
    edward: { uploads: 585, approved: 531, duplicate: 23, rejected: 31, pending: 0 },
    rem: { uploads: 170, approved: 146, pending: 0, editedReady: 146, needsEdit: 0 },
    combinedApproved: 677,
    pendingAudits: 0,
    staffUploads: [
      { label: "Julius", uploads: 378, approved: 342 },
      { label: "Irizze", uploads: 162, approved: 150 },
      { label: "Mimipot (REM)", uploads: 133, approved: 116 },
      { label: "Maica (REM)", uploads: 37, approved: 30 }
    ],
    note: "0 pending audits (Dec 31). Upload counts are not pay."
  },
  posting: {
    lastCompleted: "Dec 31: 14/18 core posts, 4 blank slots",
    range: "Dec 26–31: 81/108 core posts, 27 blank slots",
    jan1: "Jan 1: 8/8 Edward Pages scheduled for Slot 1. Scheduled is not live.",
    slots: "11:30 AM and 8:00 PM PH",
    tagging: "Native Shopee tag only — exact product match (full title and same Shopee item ID). No close variants, no manual links, no fake prices."
  },
  followers: {
    asOf: "Dec 31, UNVERIFIED backfill",
    edwardBudol: 114,
    pages: { Talyer: 43, Bahay: 28, Gadget: 27, Regalo: 16, Kusina: 12, Beauty: 2, Pet: 0, Rental: 28, Ayessa: 13 },
    personal: { fb: 188, ig: 2, threads: 1 },
    rentalNote: "Rental 28 and Ayessa 13 last recorded Dec 25, stale.",
    edwardViews: "Edward four Budol Pages, Dec 3–30: 27,429 views and 409 engagements."
  },
  remTracker: "152 · Needs Link 146 · HOLD draft 3 · published personal 3",
  schedule: [
    { block: "Morning", task: "Includes 05:00 audit" },
    { block: "Midday", task: "Posting slots 11:30 AM PH" },
    { block: "Evening", task: "8:00 PM posting · 22:30 metrics · 23:30 Grok Bot sync" }
  ],
  ticketChecker: "Separate 15-minute ticket checker, approved Dec 27. Exception to the three daily blocks. Confirm with Edward before changing it.",
  credits: { note: "Credit figures UNVERIFIED / last recorded Dec 25 unless newly checked.", remRemainingPct: 40, reset: "Dec 27 5:40 PM PH" },
  blockers: [
    "Payroll held on both workspaces. 3 duplicate Julius earnings IDs. Canonical payroll audit CI00040 stays open; CI00007 is the linked duplicate.",
    "Exact Shopee commission and Dec 29–31 (and later) data missing.",
    "REM needs approved affiliate-dashboard Shopee links. 146 of 152 REM tracker rows Needs Link (CI00057).",
    "Jan 3 readiness CI00044: blocked, not ready. Last checked with the ticket record.",
    "Yie Ang FB insights 403 (Dec 31 sync).",
    "Central Metrics access errors on the executive sheet. Edward needs to allow access."
  ],
  tickets: {
    definition: "52 active-history tickets (CI00006–CI00057); CI00001–CI00005 retired. All 57 files still exist in Drive.",
    checked: "Statuses below checked Jan 1, 2027. Full live counts stay UNVERIFIED until a Brain read succeeds.",
    standing: [
      { id: "CI00044", status: "blocked", priority: "P0", agent: "KuyzMacz", note: "Jan 3 staff resume readiness, not ready." },
      { id: "CI00047", status: "done", priority: "P0", agent: "REM", note: "Completed." },
      { id: "CI00019", status: "checking", priority: "", agent: "Director Muse", lane: "AI Office / Jarvis", note: "Global data-sync task." },
      { id: "CI00024", status: "done", priority: "", agent: "REM", note: "Completed access work, not an active dependency." },
      { id: "CI00057", status: "open", priority: "P1", agent: "Director Muse", note: "REM Shopee links." },
      { id: "CI00040", status: "open", priority: "P1", agent: "Claude", note: "Canonical payroll audit." },
      { id: "CI00007", status: "void", priority: "P1", agent: "Claude", note: "Linked duplicate of CI00040. File kept." },
      { id: "CI00037", status: "void", priority: "P0", agent: "Director Muse", note: "Superseded by done CI00036. File kept." },
      { id: "CI00036", status: "done", priority: "P0", agent: "Director Muse", note: "Edward Pages restore completed Dec 27." }
    ]
  },
  links: {
    owner: "https://cadlumedward.github.io/owner/",
    staff: "https://cadlumedward.github.io/staff/",
    staffRem: "https://cadlumedward.github.io/staff/?ws=rem",
    brain: "https://drive.google.com/drive/folders/1Xp46HcESIyQMzsafRPY46YpMUFiSbR8u"
  }
};
window.JARVIS_SNAPSHOT = window.CADLUM_SNAPSHOT;
