# 📚 Studygram

A cozy **studygram** dashboard to help you actually follow your plans and glow up.

- ⏱️ **Study timer** — start/stop focus sessions or log time manually, per subject
- 📊 **Stats** — today / week / all-time hours, daily-goal ring, streak counter, weekly bar chart, subject breakdown
- 🗓️ **Calendar planner** — click any day to add plans, with optional **two-way Google Calendar sync**
- 🌟 **Bucket list** — dreams by category with progress
- 🎯 **Goals & affirmations** — measurable targets with progress rings + daily motivation
- 🌙 Light / dark pastel themes, fully responsive, works on phone
- 🔒 Your data lives **privately in your own browser** (localStorage). Nothing is uploaded anywhere.

No build step, no server, no database — it's a plain static site, perfect for **GitHub Pages**.

## 🚀 Live site

Once GitHub Pages is enabled, your site is at:

```
https://<your-username>.github.io/<repo-name>/
```

## 🔗 Google Calendar sync (optional)

The calendar works fully on its own. To make plans also appear on your real Google
Calendar, follow **[SETUP.md](SETUP.md)** — a ~5-minute one-time setup where you create
a free Google OAuth Client ID and paste it into the app's ⚙️ Settings. Sync happens
directly from your browser to your Google account; there's no middle-man server.

Known limit: when you import from Google, an event that spans several days shows up
only on its first day.

## 🧑‍💻 Run locally

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080>.

## 💾 Backups

Settings → **Export** saves a `.json` backup of everything. **Import** restores it (handy
when switching browsers or devices, since data is stored per-browser).

---

Made with 💜 — study now, shine later.
