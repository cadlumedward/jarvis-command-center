const assert = require("assert");
const registry = require("../data/registry.js");
const fs = require("fs");
const path = require("path");

function route(text, agent) { return registry.routeInstruction(text, agent); }

const cases = [
  ["Rental Partner PH posting plan", "rental", "Muse #1"],
  ["Ayessa Kids Prints content", "ayessa", "Muse #1"],
  ["Gadget Budol research", "budol", "Muse #1"],
  ["hire admin for personal brand", "personal", "Muse #1"],
  ["Remove old Talyer post", "budol", "Muse #1"],
  ["repeat Same Paycheck post", "paycheck", "Muse #1"],
  ["Rich Mindset Daily caption", "mindset", "Grok Bot"],
  ["Kwento episode notes", "kwento", "Muse #1"],
  ["Kusina Budol PH link check", "rem", "Muse #2"]
];
for (const [text, project, agent] of cases) {
  const got = route(text);
  assert.equal(got.ok, true, text);
  assert.equal(got.project, project, text + " project");
  assert.equal(got.agent, agent, text + " agent");
}
const both = route("Rental Partner PH and Ayessa Kids Prints");
assert.equal(both.clarify, true);
const unknown = route("please look at the weather");
assert.equal(unknown.agent, "Grok Bot");
const payroll = route("payroll audit for the missing earnings rows");
assert.equal(payroll.agent, "Claude #2");
const denied = route("Kusina Budol PH posting", "Muse #1");
assert.equal(denied.clarify, true);

const snap = fs.readFileSync(path.join(__dirname, "../data/snapshot.js"), "utf8");
assert.match(snap, /≈₱1,407\.50/);
assert.match(snap, /1\.41%/);
assert.match(snap, /₱1,331\.89/);
assert.doesNotMatch(snap, /609\.84|722\.69|1,332\.53/);
assert.match(snap, /Rich Mindset Daily|pending audits/);
const page = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert.match(page, /Jarvis — AI Office/);
assert.match(page, /data\/snapshot\.js/);
assert.match(page, /js\/tickets\.js/);
assert.doesNotMatch(page, /js\/jarvis\.js/);
assert.doesNotMatch(page, /609\.84|722\.69|1,332\.53|exact\/close/);
assert.doesNotMatch(page, /AutoQA|Atlas/);
const repoScan = ["index.html", "data/snapshot.js", "data/registry.js", "js/office.js", "js/tickets.js", "js/grok-voice.js"].map(f => fs.readFileSync(path.join(__dirname, "..", f), "utf8")).join("\n");
assert.doesNotMatch(repoScan, /AutoQA|Atlas Capture/);
console.log("office tests passed");
