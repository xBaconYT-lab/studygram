// Runs west of UTC, where new Date("YYYY-MM-DD") lands on the previous day.
process.env.TZ = "America/Los_Angeles";
const { test } = require("node:test");
const assert = require("node:assert/strict");
require("./setup");
require("../assets/js/store.js");
require("../assets/js/gcal.js");
const G = window.SG.gcal;

test("an all-day event ends the next day (end date is exclusive)", () => {
  assert.deepEqual(G.toDateTimes({ date: "2026-12-31" }), {
    start: { date: "2026-12-31" }, end: { date: "2027-01-01" },
  });
});

test("a timed event defaults to one hour", () => {
  const t = G.toDateTimes({ date: "2026-12-16", time: "09:00" });
  assert.equal(new Date(t.end.dateTime) - new Date(t.start.dateTime), 3600000);
});

test("an end time after midnight rolls to the next day", () => {
  const t = G.toDateTimes({ date: "2026-12-16", time: "23:00", endTime: "00:30" });
  assert.equal(new Date(t.end.dateTime) - new Date(t.start.dateTime), 90 * 60000);
});

test("imported all-day events keep their date west of UTC", () => {
  const e = G.fromGoogle({ id: "a", summary: "Exam", start: { date: "2026-12-20" } });
  assert.equal(e.date, "2026-12-20");
  assert.equal(e.time, "");
});
