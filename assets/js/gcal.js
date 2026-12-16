/* =========================================================================
   Studygram — gcal.js
   Client-side Google Calendar integration for a *static* site.

   Uses Google Identity Services (token flow) + gapi client. No backend and
   no client secret required — the user creates an OAuth "Web application"
   Client ID in Google Cloud, adds their GitHub Pages origin, and pastes the
   Client ID into Settings. See SETUP.md.

   The access token lives only in memory (never persisted), so the user
   re-connects once per browsing session. That keeps it safe on a public host.
   ========================================================================= */
window.SG = window.SG || {};
(function (SG) {
  "use strict";

  const SCOPE = "https://www.googleapis.com/auth/calendar.events";
  const DISCOVERY = "https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest";

  let gapiReady = false;
  let gisReady = false;
  let tokenClient = null;
  let accessToken = null;
  let onChange = function () {};

  function clientId() {
    return (SG.store.state.settings.googleClientId || "").trim();
  }
  function configured() { return !!clientId(); }
  function connected() { return !!accessToken; }

  function setOnChange(fn) { onChange = fn || function () {}; }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src="' + src + '"]');
      if (existing) {
        if (existing.dataset.loaded) return resolve();
        existing.addEventListener("load", () => resolve());
        existing.addEventListener("error", reject);
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.defer = true;
      s.onload = () => { s.dataset.loaded = "1"; resolve(); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function ensureLibs() {
    if (!gapiReady) {
      await loadScript("https://apis.google.com/js/api.js");
      await new Promise((res) => window.gapi.load("client", res));
      await window.gapi.client.init({ discoveryDocs: [DISCOVERY] });
      gapiReady = true;
    }
    if (!gisReady) {
      await loadScript("https://accounts.google.com/gsi/client");
      gisReady = true;
    }
  }

  /* Ask Google for an access token (opens the account popup). */
  async function connect() {
    if (!configured()) {
      throw new Error("Add your Google Client ID in Settings first.");
    }
    await ensureLibs();

    return new Promise((resolve, reject) => {
      try {
        tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId(),
          scope: SCOPE,
          callback: (resp) => {
            if (resp && resp.access_token) {
              accessToken = resp.access_token;
              window.gapi.client.setToken({ access_token: accessToken });
              onChange();
              resolve(true);
            } else {
              reject(new Error("No access token returned."));
            }
          },
          error_callback: (err) => {
            reject(new Error((err && err.message) || "Google sign-in was cancelled."));
          },
        });
        tokenClient.requestAccessToken({ prompt: connected() ? "" : "consent" });
      } catch (e) {
        reject(e);
      }
    });
  }

  function disconnect() {
    try {
      if (accessToken && window.google && window.google.accounts) {
        window.google.accounts.oauth2.revoke(accessToken, () => {});
      }
    } catch (e) { /* ignore */ }
    accessToken = null;
    if (window.gapi && window.gapi.client) window.gapi.client.setToken(null);
    onChange();
  }

  /* Build RFC3339 start/end from an event's date + time strings. */
  function toDateTimes(evt) {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!evt.time) {
      // all-day event: Google treats end.date as exclusive, so a one-day event ends the next day
      const next = SG.store.dateStr(SG.store.addDays(SG.store.parseDate(evt.date), 1));
      return {
        start: { date: evt.date },
        end: { date: next },
      };
    }
    const start = evt.date + "T" + (evt.time.length === 5 ? evt.time : evt.time + ":00");
    let endTime = evt.endTime;
    if (!endTime) {
      // default +1h
      const [h, m] = evt.time.split(":").map(Number);
      const d = new Date(2000, 0, 1, h, (m || 0) + 60);
      endTime = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    }
    const end = evt.date + "T" + (endTime.length === 5 ? endTime : endTime + ":00");
    const startD = new Date(start);
    const endD = new Date(end);
    // 23:00 to 00:30 means it ends after midnight; Google rejects an end before the start
    if (endD <= startD) endD.setDate(endD.getDate() + 1);
    return {
      start: { dateTime: startD.toISOString(), timeZone: tz },
      end: { dateTime: endD.toISOString(), timeZone: tz },
    };
  }

  async function pushEvent(evt) {
    if (!connected()) throw new Error("Not connected to Google Calendar.");
    const times = toDateTimes(evt);
    const resource = {
      summary: evt.title,
      description: (evt.note || "") + "\n\n— added from Studygram",
      start: times.start,
      end: times.end,
    };
    const resp = await window.gapi.client.calendar.events.insert({
      calendarId: "primary",
      resource: resource,
    });
    return resp.result; // has .id, .htmlLink
  }

  async function updateEvent(gcalId, evt) {
    if (!connected()) throw new Error("Not connected to Google Calendar.");
    const times = toDateTimes(evt);
    // Only title and time are sent. The description is left alone so events imported from Google keep their text.
    const resp = await window.gapi.client.calendar.events.patch({
      calendarId: "primary",
      eventId: gcalId,
      resource: { summary: evt.title, start: times.start, end: times.end },
    });
    return resp.result;
  }

  async function deleteEvent(gcalId) {
    if (!connected() || !gcalId) return;
    try {
      await window.gapi.client.calendar.events.delete({
        calendarId: "primary",
        eventId: gcalId,
      });
    } catch (e) { console.warn("[SG] gcal delete failed", e); }
  }

  /* Pull upcoming events from the user's primary calendar. */
  async function pullUpcoming(maxDays) {
    if (!connected()) throw new Error("Not connected to Google Calendar.");
    const now = new Date();
    const timeMin = now.toISOString();
    const timeMax = new Date(now.getTime() + (maxDays || 30) * 864e5).toISOString();
    const resp = await window.gapi.client.calendar.events.list({
      calendarId: "primary",
      timeMin, timeMax,
      showDeleted: false,
      singleEvents: true,
      maxResults: 100,
      orderBy: "startTime",
    });
    return (resp.result.items || []).map(fromGoogle);
  }

  /* Map a Google event to the shape Studygram stores. */
  function fromGoogle(it) {
    // new Date("YYYY-MM-DD") parses as UTC and shifts a day back west of UTC, so read date-only values as local
    const d = it.start.dateTime ? new Date(it.start.dateTime) : SG.store.parseDate(it.start.date);
    return {
      gcalId: it.id,
      title: it.summary || "(no title)",
      date: SG.store.dateStr(d),
      time: it.start.dateTime
        ? String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")
        : "",
      note: it.description || "",
    };
  }

  SG.gcal = {
    configured, connected, connect, disconnect,
    pushEvent, updateEvent, deleteEvent, pullUpcoming, setOnChange,
    toDateTimes, fromGoogle,
  };
})(window.SG);
