// Seed snapshot — verified 2026-12-25 PH. NO secrets, NO staff emails, NO raw payroll rows.
// Live data replaces this via proxy (see docs/CONNECTORS.md). Amounts are owner-visible aggregates only.
window.CADLUM_SNAPSHOT = {
  asOf: "2026-12-26 13:59 PH",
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
    {name:"REM",skillsets:"Research · Content · Tag QA · Posting · Community/DM leads · Metrics",role:"REM / Yie Ang Dedicated Desk · acting continuity",status:"Active",access:"Brain 12 · REM sheets · Kusina/Beauty/Pet · Yie FB/IG/Threads",via:"This CAD Nexus desk",checkin:"Every block",credits:"40% Dec25" },
    {name:"Director",skillsets:"Director · Dashboards · Central Metrics · Payroll coordination",role:"Director · Dashboards · Central Metrics · Payroll coordination",status:"Conserving credits → Jan 1, 3:49 PM PH",access:"Brain · dashboards · metrics · payroll coordination",via:"Brain HANDOFF §6",checkin:"Jan 1 handback",credits:"Conserving"},
    {name:"KuyzMacz",skillsets:"Dashboard/staging · Audit reproduce · Verify live",role:"Muse #1 · Relay #1 · audit / staging support",status:"Standby",access:"Brain · GitHub · dashboards (staging-first)",via:"Credit relay ≤15% / 2 failures",checkin:"Relay trigger",credits:"Report at check-in"},
    {name:"Director Muse",skillsets:"Coordination · Edward-lane Research · QA review · Overflow",role:"Muse #3 · Relay #2 · Overflow & Support Desk",status:"Standby · connected",access:"Work data freely: dashboards, staff, payroll, videos, Brain",via:"Muse connection + Brain sync",checkin:"Relay / overflow",credits:"Report at check-in"},
    {name:"Claude",skillsets:"Independent Audit · Payroll check · Findings",role:"Relay #3 · auditor / checker",status:"Standby",access:"Brain records · audit findings",via:"Brain HANDOFF §6",checkin:"Audit request",credits:"Auditor"},
    {name:"Grok",skillsets:"Voice conversation · Ticket tools backend",role:"Voice + realtime conversation backend",status:"Connected via Worker",access:"CAD Nexus voice only · no Brain/staff data",via:"Cloudflare Worker · secret server-side",checkin:"Voice realtime",credits:"xAI API connected"}],
  blockers:["Content Manager PASS creative Dec26 Kusina/Beauty — HOLD publish, native Shopee affiliate links/tag QA pending (Brain 12 content-manager-pass-2026-12-26.md)","Apps Script backend access (live staff/payroll API)","Pet 2nd video + personal backup graphics",
    "IG professional-account decision","7 Julius approved w/o Earnings row + 3 duplicate Earnings IDs",
    "REM QA Labeler unassigned","Owner logged-in dashboard retest"],
  funnels:{
    growth:{label:"Engagement → Clicks → Sales (REM)",note:"No product posts yet Dec 25 — native Shopee tagging starts Dec 26 slots.",
      stages:[["Followers",12],["Views (7d)",4],["Engagements",0],["Product clicks",0],["Sales",0]]},
    content:{label:"Content (Edward + REM)",note:"40 edited ready (REM) · 106 REM approved need edit · tracker awaiting native tag.",
      stages:[["Uploaded",755],["Approved",676],["Edited ready (REM)",40],["Posted",0]]},
    audit:{label:"Video Audit (Edward + REM)",note:"Approved-only pay $0.075/video. Next audit 5:00 AM / 11:30 PM PH.",
      stages:[["Uploaded",755],["Approved",676],["Rejected",43],["Duplicate",35],["Pending",1]]},
    payroll:{label:"Payroll (REM)",note:"Mark Paid = Edward only. Staff system maintenance until Jan 3, testers only.",
      stages:[["Approved videos",146],["Pending pay","$10.95"],["Paid","$0"]]}
  },
  hub:{mode:"No-pay connector hub",queue:"Brain 00 CADLUM-TASK-QUEUE.md + Brain 12 protocol",blocks:["05:00 audit","09:30 Slot #1 + queue","12:30 Slot #2 + queue","22:30 metrics","23:30 audit + sync"],relay:"REM → KuyzMacz → Director Muse → Claude auditor → Grok/Director Jan 1",gates:["Post / deploy","Mark Paid / payroll","Role change","Delete","External send","Money / account safety"]},
  brain:{ root:"https://drive.google.com/drive/folders/1Xp46HcESIyQMzsafRPY46YpMUFiSbR8u",
    owner:"https://cadlumedward.github.io/owner/", staff:"https://cadlumedward.github.io/staff/",
    staffRem:"https://cadlumedward.github.io/staff/?ws=rem" }
};

window.JARVIS_SNAPSHOT=window.CADLUM_SNAPSHOT;
