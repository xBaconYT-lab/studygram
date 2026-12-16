# Studygram

A study tracker that runs entirely in the browser: a focus timer, a calendar planner, goals and a bucket list.

Live: https://xbaconyt-lab.github.io/studygram/

![Dashboard, light theme](docs/img/dashboard-desktop-light.webp)

| Calendar | Timer | Phone, dark |
| --- | --- | --- |
| ![Calendar](docs/img/calendar-desktop-light.webp) | ![Timer](docs/img/timer-desktop-light.webp) | ![Dashboard on a phone, dark theme](docs/img/dashboard-phone-dark.webp) |

## What it does

- Timer for focus sessions per subject, or log time by hand. Sessions can be edited later.
- Today, this week and all-time totals, a daily goal ring, a streak, a 7-day chart and a per-subject breakdown with optional weekly targets.
- Calendar planner. Click a day to add a plan, and optionally push it to Google Calendar.
- Goals with progress, and a bucket list grouped by category.
- Light and dark themes, keyboard friendly, works on a phone, and can be installed and used offline.

## Where your data lives

Everything is saved in your browser's `localStorage` on the device you are using. There is no account and no server, and nothing is uploaded. That also means:

- Data does not follow you to another browser or device on its own. Use Settings, Export to save a JSON backup and Import to load it somewhere else.
- Clearing site data in the browser deletes it.
- Import checks the file, shows what it will replace and keeps your previous data so the last import can be undone once.
- Settings also has a CSV export of your sessions for spreadsheets.

Google Calendar sync is optional and off until you add your own OAuth Client ID (see [SETUP.md](SETUP.md)). When it is on, the browser talks to Google directly. The access token is kept in memory only, so you reconnect once per visit.

## Run it locally

It is a static site with no build step.

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Tests

The date, streak, import and CSV logic in `assets/js/store.js` and the Google date mapping in `assets/js/gcal.js` have tests that use Node's built-in runner. Node 22 or newer, no dependencies:

```bash
npm test
```

They also run in GitHub Actions on every push and pull request.

## Known limits

- When importing from Google Calendar, an event that spans several days shows up only on its first day.
- Editing a synced plan updates its title and time on Google, not its description.
- The weekly targets and "This week" use the last 7 days, not a Monday to Sunday week.
- The Content-Security-Policy in `index.html` is written but commented out until the Google connect flow has been tested with it.

## Roadmap

- Turn on the Content-Security-Policy after testing it with a real Client ID.
- Spread multi-day Google events across every day they cover.
- A simple monthly view of study time.

## License

MIT, see [LICENSE](LICENSE).
