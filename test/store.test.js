const { test, beforeEach, mock } = require("node:test");
const assert = require("node:assert/strict");
require("./setup");
const S = require("../assets/js/store.js");

function at(y, m, d, h = 12) { return new Date(y, m - 1, d, h).getTime(); }
function freeze(ms) { mock.timers.enable({ apis: ["Date"], now: ms }); }
function session(date, minutes, subject = "Math") {
  S.state.sessions.push({ id: S.uid(), date, subject, minutes, note: "", ts: 1 });
}

beforeEach(() => {
  mock.timers.reset();
  localStorage.clear();
  S.resetAll();
});

test("dateStr and parseDate round-trip in local time", () => {
  assert.equal(S.dateStr(new Date(2026, 0, 5)), "2026-01-05");
  const d = S.parseDate("2026-03-01");
  assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()], [2026, 2, 1, 0]);
});

test("fmtHM", () => {
  assert.equal(S.fmtHM(0), "0m");
  assert.equal(S.fmtHM(59), "59m");
  assert.equal(S.fmtHM(60), "1h");
  assert.equal(S.fmtHM(61), "1h 1m");
  assert.equal(S.fmtHM(-5), "0m");
  assert.equal(S.fmtHM("abc"), "0m");
});

test("minutesOn and subjectTotals", () => {
  session("2026-12-10", 30, "Math");
  session("2026-12-10", 15, "Bio");
  session("2026-12-11", 45, "Math");
  assert.equal(S.minutesOn("2026-12-10"), 45);
  assert.equal(S.minutesOn("2026-12-12"), 0);
  assert.deepEqual(S.subjectTotals(), [{ subject: "Math", minutes: 75 }, { subject: "Bio", minutes: 15 }]);
});

test("streak counts from yesterday when today is empty", () => {
  freeze(at(2026, 12, 16));
  session("2026-12-15", 20);
  session("2026-12-14", 20);
  assert.equal(S.streak(), 2);
});

test("streak is 0 when neither today nor yesterday has time", () => {
  freeze(at(2026, 12, 16));
  session("2026-12-14", 20);
  assert.equal(S.streak(), 0);
});

test("streak runs across a month boundary", () => {
  freeze(at(2026, 3, 2));
  ["2026-03-02", "2026-03-01", "2026-02-28", "2026-02-27"].forEach((d) => session(d, 10));
  assert.equal(S.streak(), 4);
});

test("last7 on the first of a month covers the previous month", () => {
  freeze(at(2026, 3, 1));
  session("2026-02-23", 99); // 6 days before, outside the window
  session("2026-02-24", 10);
  session("2026-03-01", 5);
  const days = S.last7();
  assert.equal(days.length, 7);
  assert.equal(days[0].date, "2026-02-23");
  assert.equal(days[6].date, "2026-03-01");
  assert.deepEqual(days.map((d) => d.minutes), [99, 10, 0, 0, 0, 0, 5]);
});

test("a timer that crosses midnight logs to the start date", () => {
  const s = S.sessionFromTimer({ startTs: new Date(2026, 11, 31, 23, 30).getTime(), subject: "Math" },
    new Date(2027, 0, 1, 0, 20).getTime());
  assert.equal(s.date, "2026-12-31");
  assert.equal(s.minutes, 50);
});

test("timer only logs whole minutes", () => {
  const run = { startTs: 0, subject: "Math" };
  assert.equal(S.sessionFromTimer(run, 30 * 1000), null);
  assert.equal(S.sessionFromTimer(run, 59 * 1000), null);
  assert.equal(S.sessionFromTimer(run, 119 * 1000).minutes, 1);
});

test("malformed import is refused and state is untouched", () => {
  session("2026-12-01", 30);
  const before = JSON.stringify(S.state);
  for (const bad of ['{"sessions":"x"}', '{"goals":{}}', "not json", "[]", "null", '{"version":99,"sessions":[]}', "{}"]) {
    assert.throws(() => S.importData(bad), undefined, bad);
  }
  assert.equal(JSON.stringify(S.state), before);
  assert.equal(S.hasImportBackup(), false);
});

test("import skips bad rows, cleans ids and counts what it did", () => {
  const counts = S.importData(JSON.stringify({
    sessions: [
      { id: "ok", date: "2026-12-02", minutes: 15, subject: "Bio" },
      { id: '"><img src=x onerror=alert(1)>', date: "2026-12-03", minutes: "20" },
      { id: "ok", date: "2026-12-04", minutes: 5 },
      { date: "2026-02-30", minutes: 10 },
      { date: "2026-12-04", minutes: 0 },
      { date: "12/04/2026", minutes: 10 },
      null,
    ],
    goals: [{ title: "Read", target: 12, current: 3 }, { title: "Bad", target: "x", current: 0 }],
  }));
  assert.deepEqual(counts.sessions, { imported: 3, skipped: 4 });
  assert.deepEqual(counts.goals, { imported: 1, skipped: 1 });
  const ids = S.state.sessions.map((s) => s.id);
  assert.ok(ids.every((id) => /^[\w-]+$/.test(id)));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(S.state.sessions[1].minutes, 20);
});

test("import keeps lists that are missing from the file", () => {
  S.state.bucket.push({ id: "b1", text: "Visit Kyoto", category: "Adventure", done: false, ts: 1 });
  S.importData(JSON.stringify({ sessions: [] }));
  assert.equal(S.state.bucket.length, 1);
});

test("undo restores the data from before the last import", () => {
  session("2026-12-01", 30);
  S.importData(JSON.stringify({ sessions: [{ date: "2026-12-05", minutes: 10 }] }));
  assert.equal(S.state.sessions[0].date, "2026-12-05");
  assert.equal(S.undoImport(), true);
  assert.equal(S.state.sessions.length, 1);
  assert.equal(S.state.sessions[0].date, "2026-12-01");
  assert.equal(S.undoImport(), false);
});

test("exports carry a version", () => {
  assert.equal(JSON.parse(S.exportData()).version, 2);
});

test("sessionsCSV quotes fields and defuses formulas", () => {
  S.state.sessions.push(
    { id: "a", date: "2026-12-02", subject: "Math", minutes: 30, note: 'ch 1, "hard"', ts: 2 },
    { id: "b", date: "2026-12-01", subject: "=HYPERLINK(\"x\")", minutes: 15, note: "line1\nline2", ts: 1 },
  );
  assert.equal(S.sessionsCSV(),
    "date,subject,minutes,note\r\n" +
    "2026-12-01,\"'=HYPERLINK(\"\"x\"\")\",15,\"line1\nline2\"\r\n" +
    "2026-12-02,Math,30,\"ch 1, \"\"hard\"\"\"\r\n");
});

test("weekBySubject covers the same 7 days as last7", () => {
  freeze(at(2026, 12, 16));
  session("2026-12-16", 30, "Math");
  session("2026-12-10", 20, "Math");
  session("2026-12-09", 99, "Math"); // 7 days back, outside
  session("2026-12-12", 15, "Bio");
  assert.deepEqual(S.weekBySubject(), { Math: 50, Bio: 15 });
});

test("import keeps valid subject targets only", () => {
  S.importData(JSON.stringify({ subjectTargets: { Math: 300, Bio: -5, Art: "x", Code: 99999 } }));
  assert.deepEqual(S.state.subjectTargets, { Math: 300 });
  assert.throws(() => S.importData('{"subjectTargets":[1]}'));
});
