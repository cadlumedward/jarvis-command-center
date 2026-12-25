// Seed snapshot — verified 2026-12-25 PH. NO secrets, NO staff emails, NO raw payroll rows.
// Live data replaces this via proxy (see docs/CONNECTORS.md). Amounts are owner-visible aggregates only.
window.JARVIS_SNAPSHOT = {
  asOf: "2026-12-25 23:40 PH",
  credits: { remRemainingPct: 40, reset: "Dec 27 5:40 PM PH", grokHandback: "Jan 1, 2027 3:49 PM PH" },
  lanes: {
    rem: { label:"Yie Ang / REM", goal:"₱50,000/mo by Jun 2027", uploads:170, approved:146, rejected:12, duplicate:12, pending:0,
      editedReady:40, needsEdit:106, pendingPayUSD:10.95,
      staff:[{name:"Mimipot",uploads:133,approved:116,pendingUSD:8.70},{name:"Maica",uploads:37,approved:30,pendingUSD:2.25}],
      channels:["Kusina Budol PH","Beauty Budol PH","Pet Budol PH","Yie Ang FB","Yie Ang IG","Yie Ang Threads"],
      followers:{Kusina:12,Beauty:0,Pet:0} },
    edward: { label:"Edward Cadlum", goal:"₱100,000 Dec17–Jan16", uploads:585, approved:530, rejected:31, duplicate:23, pending:1,
      staff:[{name:"Julius",uploads:378,approved:342},{name:"Irizze",uploads:162,approved:150}],
      channels:["Gadget Budol PH","Bahay Budol PH","Talyer Budol PH","Regalo Budol PH"] }
  },
  schedule:[
    {time:"05:00",task:"Upload audit Edward+REM"},{time:"09:30",task:"Slot #1 posting + inbox/queue"},
    {time:"12:30",task:"Slot #2 posting"},{time:"22:30",task:"Metrics drop Brain 07"},
    {time:"23:30",task:"Upload audit + full sync"}],
  dec26:[{slot:"09:30",kusina:"Egg Whisk",beauty:"Simple Refreshing Facial Wash",pet:"Wassupet Dry Shampoo"},
         {slot:"12:30",kusina:"Wooden Kitchen Utensil Set",beauty:"Celeteque Brightening Facial Wash",pet:"HOLD — no 2nd video"}],
  agents:[
    {name:"REM Muse",role:"Acting Continuity Desk (Grok takeover)",status:"Active"},
    {name:"Grok Bot",role:"Director / Dashboards / Metrics / Payroll",status:"Conserving credits → Jan 1"},
    {name:"KuyzMacz (Muse #1)",role:"Relay #1 at ≤15% credits",status:"Standby"},
    {name:"Director Muse (Muse #3)",role:"Relay #2",status:"Standby"},
    {name:"Claude (cadlume)",role:"Relay #3",status:"Standby"}],
  blockers:["Apps Script backend access (live staff/payroll API)","Pet 2nd video + personal backup graphics",
    "IG professional-account decision","7 Julius approved w/o Earnings row + 3 duplicate Earnings IDs",
    "REM QA Labeler unassigned","Owner logged-in dashboard retest"],
  brain:{ root:"https://drive.google.com/drive/folders/1Xp46HcESIyQMzsafRPY46YpMUFiSbR8u",
    owner:"https://cadlumedward.github.io/owner/", staff:"https://cadlumedward.github.io/staff/",
    staffRem:"https://cadlumedward.github.io/staff/?ws=rem" }
};
