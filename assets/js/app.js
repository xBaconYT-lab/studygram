/* =========================================================================
   Studygram — app.js
   UI wiring for every tab: dashboard, timer, calendar, bucket list, goals,
   plus navigation, settings, theme, toasts and modals.
   ========================================================================= */
window.SG = window.SG || {};
(function (SG) {
  "use strict";

  const S = SG.store;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const icon = (name) => '<svg class="i" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const esc = (str) =>
    String(str == null ? "" : str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));

  /* ----------------------------------------------------------------- toast */
  let toastTimer = null;
  function toast(msg, kind) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.className = "toast show " + (kind || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = "toast"; }, 3200);
  }

  /* ---------------------------------------------------------------- modal */
  let modalOpener = null;
  // Keep keyboard and screen reader users inside the dialog while it is open.
  function setPageInert(on) {
    ["header.topbar", "nav.nav", "main"].forEach((sel) => { const el = $(sel); if (el) el.inert = on; });
  }
  function modalFocusables() {
    return $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', $(".modal"))
      .filter((el) => !el.disabled && el.offsetParent !== null);
  }
  function openModal(title, bodyHTML, footerHTML) {
    const back = $("#modal-backdrop");
    // A modal re-opened from inside itself keeps the original opener.
    if (!back.classList.contains("show")) modalOpener = document.activeElement;
    $("#modal-title").textContent = title;
    $("#modal-body").innerHTML = bodyHTML;
    $("#modal-footer").innerHTML = footerHTML || "";
    back.classList.add("show");
    setPageInert(true);
    const first = $("#modal-body").querySelector("input,textarea,select,button") || back.querySelector("button");
    if (first) setTimeout(() => first.focus(), 60);
  }
  function closeModal() {
    const back = $("#modal-backdrop");
    if (!back.classList.contains("show")) return;
    back.classList.remove("show");
    setPageInert(false);
    if (modalOpener && document.contains(modalOpener)) modalOpener.focus();
    modalOpener = null;
  }

  /* --------------------------------------------------------------- quotes */
  const QUOTES = [
    ["The secret of getting ahead is getting started.", "Mark Twain"],
    ["Don't watch the clock; do what it does. Keep going.", "Sam Levenson"],
    ["Small steps every day add up to big results.", "—"],
    ["Discipline is choosing between what you want now and what you want most.", "—"],
    ["You don't have to be great to start, but you have to start to be great.", "Zig Ziglar"],
    ["Focus on progress, not perfection.", "—"],
    ["A little progress each day adds up to big results.", "—"],
    ["Study now, shine later.", "—"],
    ["Your future is created by what you do today, not tomorrow.", "—"],
    ["Dream big. Study hard. Stay humble.", "—"],
    ["The expert in anything was once a beginner.", "Helen Hayes"],
    ["Success is the sum of small efforts repeated day in and day out.", "R. Collier"],
  ];
  function quoteOfDay() {
    const day = Math.floor(Date.now() / 864e5);
    return QUOTES[day % QUOTES.length];
  }

  /* --------------------------------------------------------------- charts */
  function barChart(data, opts) {
    opts = opts || {};
    const max = Math.max(1, ...data.map((d) => d.value));
    const goal = opts.goal || 0;
    const summary = data.map((d) => d.label + " " + S.fmtHM(d.value)).join(", ");
    return (
      '<div class="bars" role="img" aria-label="' + esc((opts.title || "Minutes per day") + ": " + summary) + '">' +
      data.map((d) => {
        const h = Math.round((d.value / max) * 100);
        const isGoal = goal && d.value >= goal;
        return (
          '<div class="bar-col">' +
            '<div class="bar-track">' +
              '<div class="bar-fill' + (isGoal ? " goal-hit" : "") + '" style="height:' + Math.max(2, h) + '%">' +
                '<span class="bar-val">' + (d.value ? S.fmtHM(d.value) : "") + "</span>" +
              "</div>" +
            "</div>" +
            '<div class="bar-label">' + esc(d.label) + "</div>" +
          "</div>"
        );
      }).join("") +
      "</div>"
    );
  }

  function ring(pct, label, sub, aria) {
    pct = Math.max(0, Math.min(100, Math.round(pct)));
    const r = 52, c = 2 * Math.PI * r;
    const off = c - (pct / 100) * c;
    const desc = aria || ((label || "Progress") + ": " + pct + "%" + (sub ? ", " + sub : ""));
    return (
      '<div class="ring" role="img" aria-label="' + esc(desc) + '">' +
      '<svg viewBox="0 0 120 120">' +
        '<circle class="ring-bg" cx="60" cy="60" r="' + r + '"></circle>' +
        '<circle class="ring-fg" cx="60" cy="60" r="' + r + '" ' +
          'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"></circle>' +
      "</svg>" +
      '<div class="ring-center"><b>' + pct + '%</b><span>' + esc(sub || "") + "</span></div>" +
      '<div class="ring-label">' + esc(label) + "</div>" +
      "</div>"
    );
  }

  /* ============================================================ DASHBOARD */
  function renderDashboard() {
    const name = S.state.profile.name;
    $("#greet").textContent = greeting() + (name ? ", " + name : "") + " ✨";

    const todayMin = S.minutesOn(S.todayStr());
    const goal = S.state.profile.dailyGoalMinutes || 240;
    const pct = (todayMin / goal) * 100;

    $("#stat-today").textContent = S.fmtHM(todayMin);
    $("#stat-streak").textContent = S.streak() + (S.streak() === 1 ? " day" : " days");
    $("#stat-total").textContent = S.fmtHM(S.totalMinutes());
    const weekMin = S.last7().reduce((a, d) => a + d.minutes, 0);
    $("#stat-week").textContent = S.fmtHM(weekMin);

    $("#today-ring").innerHTML = ring(pct, "Today's goal", S.fmtHM(todayMin) + " / " + S.fmtHM(goal));

    const wk = S.last7().map((d) => ({ label: d.label, value: d.minutes }));
    $("#dash-week-chart").innerHTML = barChart(wk, { goal, title: "Study time, last 7 days" });

    // today's plans
    const today = S.todayStr();
    const plans = S.state.events
      .filter((e) => e.date === today)
      .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
    $("#dash-today-plans").innerHTML = plans.length
      ? plans.map(planRow).join("")
      : '<p class="empty">No plans today. Add one in the Calendar tab 🗓️</p>';

    // goals mini
    const goals = S.state.goals.slice(0, 3);
    $("#dash-goals").innerHTML = goals.length
      ? goals.map((g) => {
          const p = g.target ? (g.current / g.target) * 100 : 0;
          return (
            '<div class="mini-goal">' +
              '<div class="mini-goal-top"><span>' + esc(g.title) + "</span><small>" +
                esc(g.current) + "/" + esc(g.target) + " " + esc(g.unit || "") + "</small></div>" +
              '<div class="progress"><div class="progress-fill" style="width:' + Math.min(100, p) + '%"></div></div>' +
            "</div>"
          );
        }).join("")
      : '<p class="empty">Set a goal in the Goals tab 🎯</p>';

    // bucket preview
    const pending = S.state.bucket.filter((b) => !b.done).slice(0, 4);
    $("#dash-bucket").innerHTML = pending.length
      ? pending.map((b) => '<li>✦ ' + esc(b.text) + "</li>").join("")
      : '<li class="empty">Your bucket list is empty — dream big! 🌟</li>';

    const q = quoteOfDay();
    $("#dash-quote").innerHTML = "&ldquo;" + esc(q[0]) + "&rdquo;<span>— " + esc(q[1]) + "</span>";
  }

  function planRow(e) {
    return (
      '<div class="plan-row">' +
        '<div class="plan-time">' + esc(e.time || "all-day") + "</div>" +
        '<div class="plan-body"><b>' + esc(e.title) + "</b>" +
          (e.note ? "<small>" + esc(e.note) + "</small>" : "") + "</div>" +
        (e.gcalId ? '<span class="chip gcal" title="Synced to Google Calendar">G</span>' : "") +
      "</div>"
    );
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  }

  /* ================================================================ TIMER */
  let tick = null;
  function renderTimer() {
    // subject options
    const sel = $("#timer-subject");
    sel.innerHTML = S.state.subjects.map((s) => '<option>' + esc(s) + "</option>").join("");

    const running = S.getTimer();
    updateTimerDisplay();
    $("#timer-start").classList.toggle("hidden", !!running);
    $("#timer-stop").classList.toggle("hidden", !running);
    if (running) {
      sel.value = running.subject;
      sel.disabled = true;
      if (!tick) tick = setInterval(updateTimerDisplay, 1000);
    } else {
      sel.disabled = false;
      if (tick) { clearInterval(tick); tick = null; }
    }
    renderSessions();
    renderSubjectBreakdown();
    // weekly chart on timer tab too
    const wk = S.last7().map((d) => ({ label: d.label, value: d.minutes }));
    $("#timer-week-chart").innerHTML = barChart(wk, { goal: S.state.profile.dailyGoalMinutes, title: "Study time, last 7 days" });
  }

  function updateTimerDisplay() {
    const running = S.getTimer();
    const el = $("#timer-clock");
    if (!running) { el.textContent = "00:00:00"; return; }
    let secs = Math.floor((Date.now() - running.startTs) / 1000);
    if (secs < 0) secs = 0;
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    el.textContent = [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
  }

  function startTimer() {
    S.setTimer({ startTs: Date.now(), subject: $("#timer-subject").value });
    renderTimer();
    toast("Timer started — focus time! 🎧");
  }
  function stopTimer() {
    const running = S.getTimer();
    if (!running) return;
    const session = S.sessionFromTimer(running, Date.now());
    S.setTimer(null);
    if (session) {
      S.state.sessions.push(session);
      S.save();
      toast("Logged " + S.fmtHM(session.minutes) + " of " + running.subject + " 🌱", "ok");
    } else {
      toast("Session under a minute — not logged.");
    }
    renderTimer();
    renderDashboard();
  }

  /* Log time by hand, or edit an existing session when one is passed in. */
  function addManual(existing) {
    const cur = existing || { subject: S.state.subjects[0], minutes: 60, date: S.todayStr(), note: "" };
    const subjects = S.state.subjects.indexOf(cur.subject) === -1 ? S.state.subjects.concat(cur.subject) : S.state.subjects;
    openModal(existing ? "Edit session" : "Log study time", (
      '<label>Subject<select id="m-subject">' +
        subjects.map((s) => "<option" + (s === cur.subject ? " selected" : "") + ">" + esc(s) + "</option>").join("") +
      "</select></label>" +
      '<div class="row">' +
        '<label>Hours<input id="m-h" type="number" min="0" max="24" value="' + Math.floor(cur.minutes / 60) + '"></label>' +
        '<label>Minutes<input id="m-m" type="number" min="0" max="59" value="' + (cur.minutes % 60) + '"></label>' +
      "</div>" +
      '<label>Date<input id="m-date" type="date" value="' + esc(cur.date) + '"></label>' +
      '<label>Note (optional)<input id="m-note" type="text" placeholder="e.g. finished chapter 4" value="' + esc(cur.note) + '"></label>'
    ),
    '<button class="btn ghost" data-close>Cancel</button><button class="btn" id="m-save">Save</button>');
    $("#m-save").onclick = () => {
      const mins = (parseInt($("#m-h").value, 10) || 0) * 60 + (parseInt($("#m-m").value, 10) || 0);
      if (mins <= 0) { toast("Enter some time first."); return; }
      const fields = {
        date: $("#m-date").value || S.todayStr(),
        subject: $("#m-subject").value, minutes: mins,
        note: $("#m-note").value.trim(),
      };
      if (existing) Object.assign(existing, fields);
      else S.state.sessions.push(Object.assign({ id: S.uid(), ts: Date.now() }, fields));
      S.save();
      closeModal();
      renderTimer();
      renderDashboard();
      toast(existing ? "Session updated." : "Logged " + S.fmtHM(mins) + " 🌟", "ok");
    };
  }

  function renderSessions() {
    const list = S.state.sessions.slice().sort((a, b) => b.ts - a.ts).slice(0, 25);
    $("#session-list").innerHTML = list.length
      ? list.map((s) => (
          '<div class="session-row" data-id="' + esc(s.id) + '">' +
            '<span class="dot"></span>' +
            '<div class="session-main"><b>' + esc(s.subject) + "</b>" +
              '<small>' + esc(S.humanDate(s.date)) + (s.note ? " · " + esc(s.note) : "") + "</small></div>" +
            '<span class="session-mins">' + S.fmtHM(s.minutes) + "</span>" +
            '<button class="icon-btn" title="Edit" aria-label="Edit session" data-edit="' + esc(s.id) + '">' + icon("edit") + "</button>" +
            '<button class="icon-btn del" title="Delete" aria-label="Delete session" data-del="' + esc(s.id) + '">' + icon("x") + "</button>" +
          "</div>"
        )).join("")
      : '<p class="empty">No sessions yet. Start the timer above! ⏱️</p>';

    $$("#session-list [data-del]").forEach((b) => {
      b.onclick = () => {
        const id = b.getAttribute("data-del");
        S.state.sessions = S.state.sessions.filter((x) => x.id !== id);
        S.save(); renderTimer(); renderDashboard();
      };
    });
    $$("#session-list [data-edit]").forEach((b) => {
      b.onclick = () => {
        const s = S.state.sessions.find((x) => x.id === b.getAttribute("data-edit"));
        if (s) addManual(s);
      };
    });
  }

  function renderSubjectBreakdown() {
    const totals = S.subjectTotals();
    const targets = S.state.subjectTargets || {};
    const week = S.weekBySubject();
    // Subjects with a target show even before they have any time logged
    Object.keys(targets).forEach((k) => { if (!totals.some((t) => t.subject === k)) totals.push({ subject: k, minutes: 0 }); });
    const grand = totals.reduce((a, t) => a + t.minutes, 0) || 1;
    $("#subject-breakdown").innerHTML = totals.length
      ? totals.map((t, i) => {
          const goal = targets[t.subject];
          const done = week[t.subject] || 0;
          return (
            '<div class="subj-row">' +
              '<span class="subj-name">' + esc(t.subject) + "</span>" +
              '<div class="progress"><div class="progress-fill c' + (i % 6) + '" style="width:' +
                ((t.minutes / grand) * 100).toFixed(0) + '%"></div></div>' +
              '<span class="subj-min">' + S.fmtHM(t.minutes) + "</span>" +
            "</div>" +
            (goal
              ? '<div class="subj-week">' +
                  '<div class="progress" role="img" aria-label="' + esc(t.subject + " last 7 days: " + S.fmtHM(done) + " of " + S.fmtHM(goal)) + '">' +
                    '<div class="progress-fill c' + (i % 6) + '" style="width:' + Math.min(100, (done / goal) * 100).toFixed(0) + '%"></div></div>' +
                  '<span class="subj-min">' + S.fmtHM(done) + " / " + S.fmtHM(goal) + "</span>" +
                "</div>"
              : "")
          );
        }).join("") +
        (Object.keys(targets).length ? '<p class="hint">Bars with a target show the last 7 days.</p>' : "")
      : '<p class="empty">Log some sessions to see your subject breakdown.</p>';
  }

  function editSubjectTargets() {
    const targets = S.state.subjectTargets || {};
    const names = S.state.subjects.concat(Object.keys(targets).filter((k) => S.state.subjects.indexOf(k) === -1));
    openModal("Weekly targets", (
      '<p class="hint">Hours per subject over the last 7 days. Leave empty for no target.</p>' +
      names.map((n, i) => (
        '<label>' + esc(n) + '<input type="number" min="0" max="168" step="0.5" data-target="' + i + '" value="' +
          (targets[n] ? +(targets[n] / 60).toFixed(2) : "") + '"></label>'
      )).join("")
    ),
    '<button class="btn ghost" data-close>Cancel</button><button class="btn" id="tg-save">Save</button>');
    $("#tg-save").onclick = () => {
      const next = {};
      $$("#modal-body [data-target]").forEach((inp) => {
        const mins = Math.round((parseFloat(inp.value) || 0) * 60);
        if (mins > 0) next[names[Number(inp.getAttribute("data-target"))]] = Math.min(mins, 10080);
      });
      S.state.subjectTargets = next;
      S.save();
      closeModal();
      renderSubjectBreakdown();
      toast("Targets saved.", "ok");
    };
  }

  /* ============================================================= CALENDAR */
  let calCursor = new Date(); calCursor.setDate(1);

  function renderCalendar() {
    const year = calCursor.getFullYear();
    const month = calCursor.getMonth();
    $("#cal-title").textContent = calCursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

    const first = new Date(year, month, 1);
    const startDow = first.getDay(); // 0 Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayS = S.todayStr();

    const dows = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    let html = dows.map((d) => '<div class="cal-dow">' + d + "</div>").join("");

    for (let i = 0; i < startDow; i++) html += '<div class="cal-cell empty"></div>';

    for (let day = 1; day <= daysInMonth; day++) {
      const ds = S.dateStr(new Date(year, month, day));
      const evts = S.state.events.filter((e) => e.date === ds)
        .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
      const isToday = ds === todayS;
      html +=
        '<div class="cal-cell' + (isToday ? " today" : "") + '" data-date="' + ds + '" role="button" tabindex="0"' +
          ' aria-label="' + esc(S.humanDate(ds) + (evts.length ? ", " + evts.length + (evts.length === 1 ? " plan" : " plans") : ", no plans")) + '"' +
          (isToday ? ' aria-current="date"' : "") + ">" +
          '<div class="cal-num">' + day + "</div>" +
          '<div class="cal-evts">' +
            evts.slice(0, 3).map((e) => (
              '<div class="cal-evt' + (e.gcalId ? " synced" : "") + '" title="' + esc(e.title) + '">' +
                (e.time ? '<b>' + esc(e.time) + "</b> " : "") + esc(e.title) +
              "</div>"
            )).join("") +
            (evts.length > 3 ? '<div class="cal-more">+' + (evts.length - 3) + " more</div>" : "") +
          "</div>" +
        "</div>";
    }
    $("#cal-grid").innerHTML = html;
    $$("#cal-grid .cal-cell[data-date]").forEach((c) => {
      c.onclick = () => openDay(c.getAttribute("data-date"));
      c.onkeydown = (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDay(c.getAttribute("data-date")); }
      };
    });

    renderUpcoming();
    renderGcalStatus();
  }

  function renderUpcoming() {
    const today = S.todayStr();
    const up = S.state.events
      .filter((e) => e.date >= today)
      .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")))
      .slice(0, 8);
    $("#upcoming-list").innerHTML = up.length
      ? up.map((e) => (
          '<div class="up-row">' +
            '<div class="up-date"><b>' + S.parseDate(e.date).getDate() + "</b><small>" +
              S.parseDate(e.date).toLocaleDateString(undefined, { month: "short" }) + "</small></div>" +
            '<div class="up-body"><b>' + esc(e.title) + "</b><small>" +
              (e.time ? esc(e.time) + " · " : "") + esc(S.humanDate(e.date)) + "</small></div>" +
            (e.gcalId ? '<span class="chip gcal">G</span>' : "") +
          "</div>"
        )).join("")
      : '<p class="empty">No upcoming plans yet.</p>';
  }

  function openDay(ds, editId) {
    const evts = S.state.events.filter((e) => e.date === ds)
      .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
    const listHTML = evts.length
      ? evts.map((e) => (
          '<div class="day-evt" data-id="' + esc(e.id) + '">' +
            '<div><b>' + (e.time ? esc(e.time) + " " : "") + esc(e.title) + "</b>" +
              (e.note ? "<small>" + esc(e.note) + "</small>" : "") +
              (e.gcalId ? '<small class="synced-txt">✓ on Google Calendar</small>' : "") + "</div>" +
            '<button class="icon-btn" title="Edit" aria-label="Edit plan" data-edit="' + esc(e.id) + '">' + icon("edit") + "</button>" +
            '<button class="icon-btn del" title="Delete" aria-label="Delete plan" data-del="' + esc(e.id) + '">' + icon("x") + "</button>" +
          "</div>"
        )).join("")
      : '<p class="empty">Nothing planned. Add something below 👇</p>';

    const editing = editId ? S.state.events.find((x) => x.id === editId) : null;
    const f = editing || { title: "", time: "", endTime: "", note: "" };
    const syncBox = editing && editing.gcalId
      ? '<p class="hint">' + (SG.gcal.connected()
          ? "Changes to the title and time also update the Google Calendar event."
          : "This plan is on Google Calendar. Connect Google to update it there too, or changes stay in this browser only.") + "</p>"
      : '<label class="check"><input type="checkbox" id="e-gcal" ' +
          (SG.gcal.connected() ? "checked" : "") + '> Also add to Google Calendar' +
          (SG.gcal.connected() ? "" : ' <small>(connect below)</small>') + "</label>";

    openModal("📅 " + S.humanDate(ds), (
      '<div class="day-evts">' + listHTML + "</div>" +
      '<hr class="soft">' +
      '<h4 class="mini-h">' + (editing ? "Edit plan" : "Add a plan") + "</h4>" +
      '<label>Title<input id="e-title" type="text" placeholder="e.g. Revise biology" value="' + esc(f.title) + '"></label>' +
      (editing ? '<label>Date<input id="e-date" type="date" value="' + esc(editing.date) + '"></label>' : "") +
      '<div class="row">' +
        '<label>Start<input id="e-time" type="time" value="' + esc(f.time) + '"></label>' +
        '<label>End<input id="e-end" type="time" value="' + esc(f.endTime) + '"></label>' +
      "</div>" +
      '<label>Notes<input id="e-note" type="text" placeholder="optional" value="' + esc(f.note) + '"></label>' +
      syncBox
    ),
    (editing ? '<button class="btn ghost" id="e-cancel">Cancel edit</button>' : '<button class="btn ghost" data-close>Close</button>') +
      '<button class="btn" id="e-save">' + (editing ? "Save changes" : "Add plan") + "</button>");

    const refresh = (day) => { openDay(day); renderCalendar(); renderDashboard(); };

    $$("#modal-body [data-del]").forEach((b) => {
      b.onclick = async () => {
        const id = b.getAttribute("data-del");
        const ev = S.state.events.find((x) => x.id === id);
        if (ev && ev.gcalId && SG.gcal.connected()) {
          try { await SG.gcal.deleteEvent(ev.gcalId); } catch (e) { /* ignore */ }
        }
        S.state.events = S.state.events.filter((x) => x.id !== id);
        S.save();
        refresh(ds);
      };
    });
    $$("#modal-body [data-edit]").forEach((b) => {
      b.onclick = () => openDay(ds, b.getAttribute("data-edit"));
    });
    if ($("#e-cancel")) $("#e-cancel").onclick = () => openDay(ds);

    $("#e-save").onclick = async () => {
      const title = $("#e-title").value.trim();
      if (!title) { toast("Give your plan a title."); return; }
      const fields = {
        title, time: $("#e-time").value, endTime: $("#e-end").value,
        note: $("#e-note").value.trim(),
        date: editing ? ($("#e-date").value || editing.date) : ds,
      };
      const evt = editing ? Object.assign(editing, fields) : Object.assign({ id: S.uid(), gcalId: null }, fields);
      const wantSync = !!($("#e-gcal") && $("#e-gcal").checked);

      if (editing && evt.gcalId) {
        if (SG.gcal.connected()) {
          try { await SG.gcal.updateEvent(evt.gcalId, evt); toast("Plan and Google event updated.", "ok"); }
          catch (err) { toast("Saved here, Google update failed: " + err.message, "warn"); }
        } else {
          toast("Saved in this browser only. Connect Google to update the calendar event.", "warn");
        }
      } else if (wantSync && SG.gcal.connected()) {
        try {
          const res = await SG.gcal.pushEvent(evt);
          evt.gcalId = res.id;
          toast("Added & synced to Google Calendar ✓", "ok");
        } catch (err) {
          toast("Saved locally, Google sync failed: " + err.message, "warn");
        }
      } else if (wantSync && !SG.gcal.connected()) {
        toast("Saved locally. Connect Google to sync.", "warn");
      } else {
        toast(editing ? "Plan updated." : "Plan added 🗓️", "ok");
      }
      if (!editing) S.state.events.push(evt);
      S.save();
      refresh(evt.date);
    };
  }

  /* ------------------------------------------------------- google status */
  function renderGcalStatus() {
    const box = $("#gcal-status");
    if (!box) return;
    if (!SG.gcal.configured()) {
      box.innerHTML =
        '<span class="gcal-dot off"></span> Google Calendar not set up. ' +
        '<button class="link-btn" id="gcal-setup">Add Client ID</button>';
      $("#gcal-setup").onclick = openSettings;
      return;
    }
    if (SG.gcal.connected()) {
      box.innerHTML =
        '<span class="gcal-dot on"></span> Connected to Google Calendar. ' +
        '<button class="link-btn" id="gcal-pull">Import upcoming</button> · ' +
        '<button class="link-btn" id="gcal-dc">Disconnect</button>';
      $("#gcal-dc").onclick = () => { SG.gcal.disconnect(); };
      $("#gcal-pull").onclick = importUpcoming;
    } else {
      box.innerHTML =
        '<span class="gcal-dot idle"></span> Google Calendar ready. ' +
        '<button class="link-btn" id="gcal-connect">Connect account</button>';
      $("#gcal-connect").onclick = connectGoogle;
    }
  }

  async function connectGoogle() {
    try {
      toast("Opening Google sign-in…");
      await SG.gcal.connect();
      toast("Connected to Google Calendar ✓", "ok");
    } catch (err) {
      toast(err.message || "Could not connect.", "warn");
    }
  }

  async function importUpcoming() {
    try {
      toast("Fetching from Google…");
      const items = await SG.gcal.pullUpcoming(45);
      let added = 0;
      items.forEach((it) => {
        const exists = S.state.events.some((e) => e.gcalId === it.gcalId);
        if (!exists) {
          S.state.events.push({
            id: S.uid(), date: it.date, title: it.title,
            time: it.time, endTime: "", note: it.note, gcalId: it.gcalId,
          });
          added++;
        }
      });
      S.save();
      renderCalendar();
      renderDashboard();
      toast(added ? "Imported " + added + " event(s) ✓" : "Already up to date.", "ok");
    } catch (err) {
      toast(err.message || "Import failed.", "warn");
    }
  }

  /* =========================================================== BUCKET LIST */
  const BUCKET_CATS = ["Academic", "Career", "Personal", "Adventure", "Health", "Creative"];
  function renderBucket() {
    const groups = {};
    BUCKET_CATS.forEach((c) => (groups[c] = []));
    S.state.bucket.forEach((b) => {
      const c = groups[b.category] ? b.category : "Personal";
      groups[c].push(b);
    });
    const done = S.state.bucket.filter((b) => b.done).length;
    const total = S.state.bucket.length;
    $("#bucket-progress").innerHTML =
      '<div class="progress big"><div class="progress-fill" style="width:' +
      (total ? (done / total) * 100 : 0) + '%"></div></div>' +
      "<span>" + done + " / " + total + " dreams achieved</span>";

    $("#bucket-groups").innerHTML = BUCKET_CATS.map((cat) => {
      const items = groups[cat];
      return (
        '<div class="bucket-cat">' +
          '<h4>' + catIcon(cat) + " " + cat + "</h4>" +
          (items.length
            ? items.map((b) => (
                '<label class="bucket-item' + (b.done ? " done" : "") + '">' +
                  '<input type="checkbox" data-toggle="' + esc(b.id) + '"' + (b.done ? " checked" : "") + ">" +
                  "<span>" + esc(b.text) + "</span>" +
                  '<button class="icon-btn del" title="Delete" aria-label="Delete item" data-del="' + esc(b.id) + '">' + icon("x") + "</button>" +
                "</label>"
              )).join("")
            : '<p class="empty small">Nothing here yet.</p>') +
        "</div>"
      );
    }).join("");

    $$("#bucket-groups [data-toggle]").forEach((c) => {
      c.onchange = () => {
        const it = S.state.bucket.find((x) => x.id === c.getAttribute("data-toggle"));
        if (it) { it.done = c.checked; S.save(); renderBucket(); renderDashboard();
          if (it.done) toast("Dream achieved! 🎉", "ok"); }
      };
    });
    $$("#bucket-groups [data-del]").forEach((b) => {
      b.onclick = () => {
        S.state.bucket = S.state.bucket.filter((x) => x.id !== b.getAttribute("data-del"));
        S.save(); renderBucket(); renderDashboard();
      };
    });
  }
  function catIcon(c) {
    return { Academic: "🎓", Career: "💼", Personal: "💖", Adventure: "🌍", Health: "🌿", Creative: "🎨" }[c] || "✦";
  }
  function addBucket() {
    const text = $("#bucket-input").value.trim();
    if (!text) return;
    S.state.bucket.push({
      id: S.uid(), text, category: $("#bucket-cat").value, done: false, ts: Date.now(),
    });
    S.save();
    $("#bucket-input").value = "";
    renderBucket();
    renderDashboard();
    toast("Added to your bucket list 🌟", "ok");
  }

  /* ================================================================ GOALS */
  function renderGoals() {
    $("#goals-grid").innerHTML = S.state.goals.length
      ? S.state.goals.map((g) => {
          const p = g.target ? Math.min(100, (g.current / g.target) * 100) : 0;
          return (
            '<div class="goal-card" data-id="' + esc(g.id) + '">' +
              '<button class="icon-btn del corner" title="Delete" aria-label="Delete goal" data-del="' + esc(g.id) + '">' + icon("x") + "</button>" +
              ring(p, "", "", g.title + ": " + g.current + " of " + g.target + " " + (g.unit || "") + ", " + Math.round(p) + "%") +
              '<h4>' + esc(g.title) + "</h4>" +
              '<p class="goal-nums">' + esc(g.current) + " / " + esc(g.target) + " " + esc(g.unit || "") + "</p>" +
              '<div class="goal-actions">' +
                '<button class="btn tiny ghost" data-dec="' + esc(g.id) + '">−</button>' +
                '<button class="btn tiny" data-inc="' + esc(g.id) + '">+ progress</button>' +
              "</div>" +
            "</div>"
          );
        }).join("")
      : '<p class="empty">No goals yet — click “New goal” to set your first target 🎯</p>';

    $$("#goals-grid [data-inc]").forEach((b) => b.onclick = () => bumpGoal(b.getAttribute("data-inc"), 1));
    $$("#goals-grid [data-dec]").forEach((b) => b.onclick = () => bumpGoal(b.getAttribute("data-dec"), -1));
    $$("#goals-grid [data-del]").forEach((b) => b.onclick = () => {
      S.state.goals = S.state.goals.filter((x) => x.id !== b.getAttribute("data-del"));
      S.save(); renderGoals(); renderDashboard();
    });

    // affirmations
    $("#affirmations").innerHTML = (S.state.profile.affirmations || defaultAffirmations())
      .map((a) => '<div class="affirm">“' + esc(a) + '”</div>').join("");
  }
  function defaultAffirmations() {
    return [
      "I am capable of amazing things.",
      "Every study session brings me closer to my dreams.",
      "I show up for myself, even on hard days.",
      "Consistency is my superpower.",
    ];
  }
  function bumpGoal(id, dir) {
    const g = S.state.goals.find((x) => x.id === id);
    if (!g) return;
    if (dir > 0) {
      openModal("Add progress to “" + g.title + "”",
        '<label>How much to add? (' + esc(g.unit || "units") + ')<input id="g-amt" type="number" value="1" min="0"></label>',
        '<button class="btn ghost" data-close>Cancel</button><button class="btn" id="g-add">Add</button>');
      $("#g-add").onclick = () => {
        g.current = Math.max(0, (Number(g.current) || 0) + (Number($("#g-amt").value) || 0));
        S.save(); closeModal(); renderGoals(); renderDashboard();
        if (g.target && g.current >= g.target) toast("Goal complete! You did it! 🏆", "ok");
      };
    } else {
      g.current = Math.max(0, (Number(g.current) || 0) - 1);
      S.save(); renderGoals(); renderDashboard();
    }
  }
  function newGoal() {
    openModal("🎯 New goal", (
      '<label>Goal<input id="ng-title" type="text" placeholder="e.g. Read 12 books this year"></label>' +
      '<div class="row">' +
        '<label>Target<input id="ng-target" type="number" min="1" value="10"></label>' +
        '<label>Unit<input id="ng-unit" type="text" placeholder="books, hours, pages…"></label>' +
      "</div>" +
      '<label>Starting progress<input id="ng-cur" type="number" min="0" value="0"></label>'
    ),
    '<button class="btn ghost" data-close>Cancel</button><button class="btn" id="ng-save">Create</button>');
    $("#ng-save").onclick = () => {
      const title = $("#ng-title").value.trim();
      if (!title) { toast("Name your goal first."); return; }
      S.state.goals.push({
        id: S.uid(), title,
        target: Number($("#ng-target").value) || 1,
        current: Number($("#ng-cur").value) || 0,
        unit: $("#ng-unit").value.trim(), ts: Date.now(),
      });
      S.save(); closeModal(); renderGoals(); renderDashboard();
      toast("Goal set — go get it! 🎯", "ok");
    };
  }

  /* ============================================================= SETTINGS */
  function openSettings() {
    const p = S.state.profile;
    openModal("⚙️ Settings", (
      '<label>Your name<input id="set-name" type="text" value="' + esc(p.name) + '" placeholder="what should we call you?"></label>' +
      '<div class="row">' +
        '<label>Daily goal (hours)<input id="set-goalh" type="number" min="0" max="24" value="' +
          Math.floor((p.dailyGoalMinutes || 240) / 60) + '"></label>' +
        '<label>+ minutes<input id="set-goalm" type="number" min="0" max="59" value="' +
          ((p.dailyGoalMinutes || 240) % 60) + '"></label>' +
      "</div>" +
      '<label>Subjects (comma separated)<input id="set-subjects" type="text" value="' +
        esc(S.state.subjects.join(", ")) + '"></label>' +
      '<hr class="soft">' +
      '<h4 class="mini-h">Google Calendar</h4>' +
      '<label>OAuth Client ID<input id="set-gcid" type="text" placeholder="xxxx.apps.googleusercontent.com" value="' +
        esc(S.state.settings.googleClientId) + '"></label>' +
      '<p class="hint">Free two-way sync with your own Google account. Full step-by-step guide is in ' +
        '<b>SETUP.md</b> in your repo. Add your site URL to “Authorized JavaScript origins”.</p>' +
      '<hr class="soft">' +
      '<h4 class="mini-h">Your data</h4>' +
      '<p class="hint">Everything is stored privately in this browser. Back it up here.</p>' +
      '<div class="row">' +
        '<button class="btn ghost tiny" id="set-export">⬇ Export</button>' +
        '<button class="btn ghost tiny" id="set-csv">⬇ Sessions CSV</button>' +
        '<button class="btn ghost tiny" id="set-import">⬆ Import</button>' +
        '<button class="btn ghost tiny danger" id="set-reset">Reset all</button>' +
      "</div>" +
      (S.hasImportBackup()
        ? '<p class="hint"><button class="link-btn" id="set-undo">Undo last import</button></p>'
        : "")
    ),
    '<button class="btn ghost" data-close>Cancel</button><button class="btn" id="set-save">Save</button>');

    $("#set-save").onclick = () => {
      p.name = $("#set-name").value.trim();
      p.dailyGoalMinutes = (parseInt($("#set-goalh").value, 10) || 0) * 60 + (parseInt($("#set-goalm").value, 10) || 0);
      if (p.dailyGoalMinutes <= 0) p.dailyGoalMinutes = 240;
      const subs = $("#set-subjects").value.split(",").map((x) => x.trim()).filter(Boolean);
      if (subs.length) S.state.subjects = subs;
      S.state.settings.googleClientId = $("#set-gcid").value.trim();
      S.save();
      closeModal();
      renderAll();
      toast("Settings saved ✓", "ok");
    };
    $("#set-export").onclick = () => download(S.exportData(), "application/json", "studygram-backup-" + S.todayStr() + ".json");
    $("#set-csv").onclick = () => download(S.sessionsCSV(), "text/csv", "studygram-sessions-" + S.todayStr() + ".csv");
    $("#set-import").onclick = () => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = "application/json";
      inp.onchange = () => {
        const f = inp.files[0]; if (!f) return;
        if (f.size > 10 * 1024 * 1024) { toast("That file is too big to be a Studygram backup.", "warn"); return; }
        const rd = new FileReader();
        rd.onload = () => {
          let checked;
          try { checked = S.parseImport(rd.result); }
          catch (e) { toast(e.message || "Invalid backup file.", "warn"); return; }
          confirmImport(checked);
        };
        rd.readAsText(f);
      };
      inp.click();
    };
    if ($("#set-undo")) {
      $("#set-undo").onclick = () => {
        try {
          if (S.undoImport()) { closeModal(); applyTheme(S.state.profile.theme || "light"); renderAll(); toast("Last import undone.", "ok"); }
        } catch (e) { toast("Could not read the saved backup.", "warn"); }
      };
    }
    $("#set-reset").onclick = () => {
      openModal("Reset everything?",
        '<p>This permanently clears all your sessions, plans, goals and bucket list in this browser. This cannot be undone.</p>',
        '<button class="btn ghost" data-close>Cancel</button><button class="btn danger" id="set-reset2">Yes, reset</button>');
      $("#set-reset2").onclick = () => { S.resetAll(); closeModal(); renderAll(); toast("Everything reset."); };
    };
  }

  function download(text, type, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function confirmImport(checked) {
    const names = { sessions: "Sessions", events: "Plans", bucket: "Bucket list", goals: "Goals" };
    const rows = Object.keys(checked.counts).map((k) => {
      const c = checked.counts[k];
      return "<li>" + names[k] + ": " + c.imported + " to import" +
        (c.skipped ? ", " + c.skipped + " skipped (missing or invalid fields)" : "") + "</li>";
    }).join("");
    openModal("Replace your data?", (
      "<p>This replaces what is in this browser with the backup file.</p>" +
      (rows ? '<ul class="import-summary">' + rows + "</ul>" : "") +
      '<p class="hint">Your current data is kept so you can undo this once from Settings.</p>'
    ),
    '<button class="btn ghost" data-close>Cancel</button><button class="btn" id="imp-go">Replace</button>');
    $("#imp-go").onclick = () => {
      try { S.applyImport(checked); }
      catch (e) { toast(e.message || "Import failed.", "warn"); return; }
      closeModal();
      applyTheme(S.state.profile.theme || "light");
      renderAll();
      toast("Data imported.", "ok");
    };
  }

  /* =============================================================== THEME */
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    S.state.profile.theme = t;
    S.save();
    const btn = $("#theme-toggle");
    if (btn) {
      btn.innerHTML = icon(t === "dark" ? "sun" : "moon");
      btn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
    }
  }
  function toggleTheme() {
    applyTheme(S.state.profile.theme === "dark" ? "light" : "dark");
  }

  /* ============================================================ NAV / INIT */
  function showTab(name) {
    $$(".tab").forEach((t) => t.classList.toggle("active", t.id === "tab-" + name));
    $$(".nav-link").forEach((n) => {
      const on = n.dataset.tab === name;
      n.classList.toggle("active", on);
      if (on) n.setAttribute("aria-current", "page"); else n.removeAttribute("aria-current");
    });
    // re-render the tab we're entering (keeps data fresh)
    if (name === "dashboard") renderDashboard();
    if (name === "timer") renderTimer();
    if (name === "calendar") renderCalendar();
    if (name === "bucket") renderBucket();
    if (name === "goals") renderGoals();
    const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
    try { location.hash = name; } catch (e) {}
  }

  function renderAll() {
    renderDashboard(); renderTimer(); renderCalendar(); renderBucket(); renderGoals();
  }

  function bind() {
    $$(".nav-link").forEach((n) => (n.onclick = () => showTab(n.dataset.tab)));
    $$("[data-goto]").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.goto)));
    $("#theme-toggle").onclick = toggleTheme;
    $("#settings-btn").onclick = openSettings;

    $("#timer-start").onclick = startTimer;
    $("#timer-stop").onclick = stopTimer;
    $("#timer-manual").onclick = () => addManual();

    $("#cal-prev").onclick = () => { calCursor.setMonth(calCursor.getMonth() - 1); renderCalendar(); };
    $("#cal-next").onclick = () => { calCursor.setMonth(calCursor.getMonth() + 1); renderCalendar(); };
    $("#cal-today").onclick = () => { calCursor = new Date(); calCursor.setDate(1); renderCalendar(); };
    $("#cal-add").onclick = () => openDay(S.todayStr());

    $("#bucket-cat").innerHTML = BUCKET_CATS.map((c) => "<option>" + c + "</option>").join("");
    $("#bucket-add").onclick = addBucket;
    $("#bucket-input").addEventListener("keydown", (e) => { if (e.key === "Enter") addBucket(); });

    $("#goals-new").onclick = newGoal;
    $("#subject-targets").onclick = editSubjectTargets;

    // modal close handlers
    $("#modal-backdrop").addEventListener("click", (e) => {
      if (e.target.id === "modal-backdrop" || e.target.hasAttribute("data-close")) closeModal();
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
    $("#modal-backdrop").addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const items = modalFocusables();
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    SG.gcal.setOnChange(() => { renderGcalStatus(); renderCalendar(); renderDashboard(); });
  }

  function init() {
    applyTheme(S.state.profile.theme || "light");
    bind();
    renderAll();
    const hash = (location.hash || "").replace("#", "");
    showTab(["dashboard", "timer", "calendar", "bucket", "goals"].includes(hash) ? hash : "dashboard");

    // gentle onboarding for first-time users
    if (!S.state.profile.name && !S.state.sessions.length && !S.state.bucket.length) {
      setTimeout(() => toast("Welcome! Tap ⚙️ to add your name & daily goal 💫"), 800);
    }
  }

  document.addEventListener("DOMContentLoaded", init);

  // Offline support. Registered relative to the page so it works under a GitHub Pages subpath.
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch((e) => console.warn("[SG] service worker failed", e));
    });
  }
  SG.app = { showTab, toast };
})(window.SG);
