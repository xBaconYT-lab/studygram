/* =========================================================================
   Studygram — store.js
   Central state + localStorage persistence + small shared helpers.
   Everything lives on the global `SG` namespace so the other plain
   <script> files can share it without a build step.
   ========================================================================= */
window.SG = window.SG || {};
(function (SG) {
  "use strict";

  const KEY = "studygram_v1";
  const TIMER_KEY = "studygram_timer";
  const BACKUP_KEY = "studygram_backup_before_import";
  // Bump when the stored shape changes, and migrate older data in load().
  const VERSION = 2;

  const defaults = {
    version: VERSION,
    profile: { name: "", dailyGoalMinutes: 240, theme: "light" },
    sessions: [], // { id, date:'YYYY-MM-DD', subject, minutes, note, ts }
    events: [],   // { id, date:'YYYY-MM-DD', time, endTime, title, note, gcalId }
    bucket: [],   // { id, text, category, done, ts }
    goals: [],    // { id, title, target, current, unit, ts }
    subjects: ["Math", "Science", "Languages", "Reading", "Coding", "Revision"],
    subjectTargets: {}, // { subject: minutes per 7 days }, optional
    settings: { googleClientId: "" },
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return clone(defaults);
      const parsed = JSON.parse(raw);
      const merged = clone(defaults);
      // shallow-merge top level, keep arrays/objects from storage when present
      Object.keys(parsed || {}).forEach((k) => { merged[k] = parsed[k]; });
      merged.profile = Object.assign(clone(defaults.profile), parsed.profile || {});
      merged.settings = Object.assign(clone(defaults.settings), parsed.settings || {});
      if (!merged.subjectTargets || typeof merged.subjectTargets !== "object" || Array.isArray(merged.subjectTargets)) merged.subjectTargets = {};
      if (!Array.isArray(merged.subjects) || !merged.subjects.length) merged.subjects = clone(defaults.subjects);
      merged.version = VERSION; // version 1 had no field and needs no migration
      return merged;
    } catch (e) {
      console.warn("[SG] load failed, using defaults", e);
      return clone(defaults);
    }
  }

  const state = load();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("[SG] save failed", e);
    }
  }

  /* ---- ids ---- */
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---- date helpers (all local time) ---- */
  function pad(n) { return String(n).padStart(2, "0"); }
  function dateStr(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function todayStr() { return dateStr(new Date()); }
  function parseDate(str) {
    // 'YYYY-MM-DD' -> local Date at midnight
    const [y, m, day] = str.split("-").map(Number);
    return new Date(y, m - 1, day);
  }
  function addDays(d, n) {
    const c = new Date(d);
    c.setDate(c.getDate() + n);
    return c;
  }
  function humanDate(str) {
    try {
      return parseDate(str).toLocaleDateString(undefined, {
        weekday: "short", month: "short", day: "numeric",
      });
    } catch (e) { return str; }
  }

  /* ---- derived stats ---- */
  function minutesOn(dStr) {
    return state.sessions
      .filter((s) => s.date === dStr)
      .reduce((a, s) => a + (Number(s.minutes) || 0), 0);
  }
  function totalMinutes() {
    return state.sessions.reduce((a, s) => a + (Number(s.minutes) || 0), 0);
  }
  function last7() {
    const out = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = addDays(today, -i);
      const ds = dateStr(d);
      out.push({
        date: ds,
        label: d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2),
        minutes: minutesOn(ds),
      });
    }
    return out;
  }
  function streak() {
    // consecutive days with >=1 minute, counting back from today (or yesterday)
    const has = (ds) => minutesOn(ds) > 0;
    let count = 0;
    let cursor = new Date();
    if (!has(dateStr(cursor))) {
      cursor = addDays(cursor, -1);
      if (!has(dateStr(cursor))) return 0;
    }
    while (has(dateStr(cursor))) {
      count++;
      cursor = addDays(cursor, -1);
    }
    return count;
  }
  function subjectTotals() {
    const map = {};
    state.sessions.forEach((s) => {
      const key = s.subject || "Other";
      map[key] = (map[key] || 0) + (Number(s.minutes) || 0);
    });
    return Object.entries(map)
      .map(([subject, minutes]) => ({ subject, minutes }))
      .sort((a, b) => b.minutes - a.minutes);
  }

  /* Minutes per subject over the same 7 days as last7(). */
  function weekBySubject() {
    const from = dateStr(addDays(new Date(), -6));
    const to = todayStr();
    const map = {};
    state.sessions.forEach((s) => {
      if (s.date < from || s.date > to) return;
      const key = s.subject || "Other";
      map[key] = (map[key] || 0) + (Number(s.minutes) || 0);
    });
    return map;
  }

  function fmtHM(mins) {
    mins = Math.max(0, Math.round(Number(mins) || 0));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h && m) return h + "h " + m + "m";
    if (h) return h + "h";
    return m + "m";
  }

  /* ---- running timer (separate key so it survives reload) ---- */
  function getTimer() {
    try {
      const raw = localStorage.getItem(TIMER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function setTimer(obj) {
    try {
      if (obj) localStorage.setItem(TIMER_KEY, JSON.stringify(obj));
      else localStorage.removeItem(TIMER_KEY);
    } catch (e) { /* ignore */ }
  }
  /* Turn a stopped timer into a session, or null if it ran under a full
     minute. Only whole minutes count, and the session belongs to the day
     the timer started, so 23:30 to 00:20 stays on the first day. */
  function sessionFromTimer(running, now) {
    const minutes = Math.floor((now - running.startTs) / 60000);
    if (minutes < 1) return null;
    return {
      id: uid(), date: dateStr(new Date(running.startTs)), subject: running.subject,
      minutes, note: "", ts: now,
    };
  }

  /* ---- export / import ---- */
  function exportData() { return JSON.stringify(state, null, 2); }

  function csvCell(v) {
    let t = String(v == null ? "" : v);
    // A leading = + - @ makes spreadsheets run the cell as a formula
    if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
    return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }
  function sessionsCSV() {
    const rows = state.sessions.slice().sort((a, b) => a.date.localeCompare(b.date) || a.ts - b.ts);
    return ["date,subject,minutes,note"]
      .concat(rows.map((s) => [s.date, s.subject, s.minutes, s.note].map(csvCell).join(",")))
      .join("\r\n") + "\r\n";
  }

  const MAX_ROWS = 20000; // per list, far above real use, stops a huge file freezing the page
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  const ID_RE = /^[\w-]{1,64}$/;

  function text(v, max) { return typeof v === "string" ? v.trim().slice(0, max) : ""; }
  function isDate(v) {
    if (typeof v !== "string" || !DATE_RE.test(v)) return false;
    return dateStr(parseDate(v)) === v; // rejects 2026-02-30
  }
  function timeOrEmpty(v) { return typeof v === "string" && TIME_RE.test(v) ? v : ""; }
  function id(v) { return typeof v === "string" && ID_RE.test(v) ? v : uid(); }
  function stamp(v) { return Number.isFinite(v) ? v : Date.now(); }

  // Each returns a clean row, or null to skip it.
  const rowCleaners = {
    sessions(r) {
      const minutes = Number(r.minutes);
      if (!isDate(r.date) || !Number.isFinite(minutes) || minutes <= 0 || minutes > 1440) return null;
      return { id: id(r.id), date: r.date, subject: text(r.subject, 80) || "Other",
        minutes: Math.round(minutes), note: text(r.note, 500), ts: stamp(r.ts) };
    },
    events(r) {
      const title = text(r.title, 200);
      if (!isDate(r.date) || !title) return null;
      const gcalId = typeof r.gcalId === "string" && /^[\w-]{1,1024}$/.test(r.gcalId) ? r.gcalId : null;
      return { id: id(r.id), date: r.date, title, time: timeOrEmpty(r.time),
        endTime: timeOrEmpty(r.endTime), note: text(r.note, 1000), gcalId };
    },
    bucket(r) {
      const t = text(r.text, 300);
      if (!t) return null;
      return { id: id(r.id), text: t, category: text(r.category, 40), done: r.done === true, ts: stamp(r.ts) };
    },
    goals(r) {
      const title = text(r.title, 200);
      const target = Number(r.target), current = Number(r.current);
      if (!title || !Number.isFinite(target) || target <= 0 || !Number.isFinite(current) || current < 0) return null;
      return { id: id(r.id), title, target, current, unit: text(r.unit, 40), ts: stamp(r.ts) };
    },
  };

  /* Parse and check a backup file without touching state.
     Throws on anything that is not a Studygram backup. Bad rows inside a
     good file are skipped and counted. Lists missing from the file are left
     as they are. */
  function parseImport(json) {
    let parsed;
    try { parsed = JSON.parse(json); } catch (e) { throw new Error("The file is not valid JSON."); }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("This is not a Studygram backup.");
    if (Number(parsed.version) > VERSION) throw new Error("This backup is from a newer version of Studygram.");

    const data = {};
    const counts = {};
    Object.keys(rowCleaners).forEach((k) => {
      if (parsed[k] === undefined) return;
      if (!Array.isArray(parsed[k])) throw new Error('"' + k + '" should be a list.');
      if (parsed[k].length > MAX_ROWS) throw new Error('"' + k + '" has more than ' + MAX_ROWS + " rows.");
      const seen = new Set();
      const rows = [];
      parsed[k].forEach((r) => {
        const row = r && typeof r === "object" ? rowCleaners[k](r) : null;
        if (!row) return;
        while (seen.has(row.id)) row.id = uid(); // duplicate ids would make delete/edit hit the wrong row
        seen.add(row.id);
        rows.push(row);
      });
      data[k] = rows;
      counts[k] = { imported: rows.length, skipped: parsed[k].length - rows.length };
    });

    if (parsed.subjects !== undefined) {
      if (!Array.isArray(parsed.subjects)) throw new Error('"subjects" should be a list.');
      const subs = parsed.subjects.map((s) => text(s, 80)).filter(Boolean).slice(0, 100);
      if (subs.length) data.subjects = subs;
    }
    if (parsed.profile && typeof parsed.profile === "object") {
      const p = parsed.profile;
      const goal = Number(p.dailyGoalMinutes);
      data.profile = {
        name: text(p.name, 80),
        dailyGoalMinutes: Number.isFinite(goal) && goal > 0 && goal <= 1440 ? Math.round(goal) : defaults.profile.dailyGoalMinutes,
        theme: p.theme === "dark" ? "dark" : "light",
      };
      if (Array.isArray(p.affirmations)) {
        const aff = p.affirmations.map((a) => text(a, 300)).filter(Boolean).slice(0, 50);
        if (aff.length) data.profile.affirmations = aff;
      }
    }
    if (parsed.subjectTargets !== undefined) {
      const t = parsed.subjectTargets;
      if (!t || typeof t !== "object" || Array.isArray(t)) throw new Error('"subjectTargets" should be an object.');
      data.subjectTargets = {};
      Object.keys(t).slice(0, 100).forEach((k) => {
        const name = text(k, 80), mins = Number(t[k]);
        if (name && Number.isFinite(mins) && mins > 0 && mins <= 10080) data.subjectTargets[name] = Math.round(mins);
      });
    }
    if (parsed.settings && typeof parsed.settings === "object") {
      data.settings = { googleClientId: text(parsed.settings.googleClientId, 300) };
    }
    if (!Object.keys(data).length) throw new Error("Nothing to import in this file.");
    return { data, counts };
  }

  /* Replace state with a checked import. The old data is kept under
     BACKUP_KEY so the last import can be undone once. */
  function applyImport(checked) {
    try { localStorage.setItem(BACKUP_KEY, JSON.stringify(state)); } catch (e) {
      throw new Error("Could not save a backup of your current data, so nothing was imported.");
    }
    Object.keys(checked.data).forEach((k) => { state[k] = checked.data[k]; });
    state.version = VERSION;
    save();
  }
  function importData(json) {
    const checked = parseImport(json);
    applyImport(checked);
    return checked.counts;
  }
  function hasImportBackup() {
    try { return !!localStorage.getItem(BACKUP_KEY); } catch (e) { return false; }
  }
  function undoImport() {
    let raw = null;
    try { raw = localStorage.getItem(BACKUP_KEY); } catch (e) { /* ignore */ }
    if (!raw) return false;
    const old = JSON.parse(raw);
    Object.keys(defaults).forEach((k) => { if (old[k] !== undefined) state[k] = old[k]; });
    state.version = VERSION;
    save();
    try { localStorage.removeItem(BACKUP_KEY); } catch (e) { /* ignore */ }
    return true;
  }
  function resetAll() {
    Object.keys(defaults).forEach((k) => { state[k] = clone(defaults)[k]; });
    setTimer(null);
    save();
  }

  SG.store = {
    state, save, uid,
    dateStr, todayStr, parseDate, addDays, humanDate,
    minutesOn, totalMinutes, last7, streak, subjectTotals, weekBySubject, fmtHM,
    getTimer, setTimer, sessionFromTimer,
    exportData, sessionsCSV, parseImport, applyImport, importData, hasImportBackup, undoImport, resetAll,
  };
})(window.SG);

// Lets the tests load this file in Node. Browsers have no `module`, so nothing changes there.
if (typeof module !== "undefined" && module.exports) module.exports = window.SG.store;
