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

  const defaults = {
    profile: { name: "", dailyGoalMinutes: 240, theme: "light" },
    sessions: [], // { id, date:'YYYY-MM-DD', subject, minutes, note, ts }
    events: [],   // { id, date:'YYYY-MM-DD', time, endTime, title, note, gcalId }
    bucket: [],   // { id, text, category, done, ts }
    goals: [],    // { id, title, target, current, unit, ts }
    subjects: ["Math", "Science", "Languages", "Reading", "Coding", "Revision"],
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
      if (!Array.isArray(merged.subjects) || !merged.subjects.length) merged.subjects = clone(defaults.subjects);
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

  /* ---- export / import ---- */
  function exportData() { return JSON.stringify(state, null, 2); }
  function importData(json) {
    const parsed = JSON.parse(json);
    Object.keys(defaults).forEach((k) => {
      if (parsed[k] !== undefined) state[k] = parsed[k];
    });
    save();
  }
  function resetAll() {
    Object.keys(defaults).forEach((k) => { state[k] = clone(defaults)[k]; });
    setTimer(null);
    save();
  }

  SG.store = {
    state, save, uid,
    dateStr, todayStr, parseDate, addDays, humanDate,
    minutesOn, totalMinutes, last7, streak, subjectTotals, fmtHM,
    getTimer, setTimer,
    exportData, importData, resetAll,
  };
})(window.SG);
