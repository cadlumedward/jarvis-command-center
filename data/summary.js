/* Sanitized aggregates the Worker can return from GET /api/summary. No individual pay. */
(function (root) {
  var summary = {
    asOf: "2026-12-31 PH",
    goal: "≈₱1,407.50 / ₱100,000 · 1.41% · 31 orders · through Dec 28, 2026 · NOT ON TRACK",
    goalScope: "December 2026 affiliate commissions only",
    payroll: "Reconciled ₱1,331.89, Mark Paid HELD. Edward pending $36.525. REM pending $10.95.",
    uploads: "Combined approved 677. Pending audits 0 (Dec 31).",
    posting: "Dec 26–31 core posts 81/108. Jan 1 Edward Pages scheduled, not confirmed live.",
    source: "Muse Brain aggregates only"
  };
  root.AI_OFFICE_SUMMARY = summary;
  if (typeof module !== "undefined" && module.exports) module.exports = summary;
})(typeof window !== "undefined" ? window : global);
