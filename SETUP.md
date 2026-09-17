# 🔗 Connect Google Calendar (one-time, ~5 minutes)

Your Studygram calendar works on its own. This adds **two-way sync** so plans you make
on the site also show up on your real Google Calendar (and you can import your Google
events back in). It runs entirely in your browser — no server, no client secret.

You only need to do this **once**. You'll create a free Google "OAuth Client ID" and
paste it into the app's ⚙️ **Settings**.

---

## Step 1 — Create a Google Cloud project
1. Go to <https://console.cloud.google.com/>.
2. Top bar → project dropdown → **New Project**. Name it e.g. `Studygram`. Create it and
   make sure it's selected.

## Step 2 — Enable the Google Calendar API
1. Open <https://console.cloud.google.com/apis/library/calendar-json.googleapis.com>.
2. Click **Enable**.

## Step 3 — Configure the OAuth consent screen
1. Go to **APIs & Services → OAuth consent screen**.
2. User type: **External** → Create.
3. Fill in an app name (e.g. `Studygram`) and your email where required. Save & continue.
4. **Scopes**: you can skip / continue.
5. **Test users**: click **Add users** and add **your own Google email**. Save.
   *(While the app is in "Testing" mode, only the test users you add can sign in — that's
   fine for personal use.)*

## Step 4 — Create the OAuth Client ID
1. Go to **APIs & Services → Credentials**.
2. **+ Create Credentials → OAuth client ID**.
3. Application type: **Web application**. Name it `Studygram Web`.
4. Under **Authorized JavaScript origins**, click **+ Add URI** and add the origins you'll
   open the app from. Add **both** of these (no trailing slash, no path):

   | Where you use it | Origin to add |
   | --- | --- |
   | Your live GitHub Pages site | `https://<your-username>.github.io` |
   | Testing on your computer | `http://localhost:8080` |

   > GitHub Pages origin is just the `https://<username>.github.io` part — **not** the
   > `/<repo-name>/` path. Paths aren't allowed in origins.
5. Click **Create**. Copy the **Client ID** (looks like
   `1234567890-abc123.apps.googleusercontent.com`).

## Step 5 — Paste it into Studygram
1. Open your Studygram site → ⚙️ **Settings**.
2. Paste the Client ID into **OAuth Client ID** → **Save**.
3. Go to the **Calendar** tab → **Connect account** → pick your Google account and allow
   calendar access.
4. Now when you add a plan, tick **"Also add to Google Calendar"**. Use **Import upcoming**
   to pull your existing Google events in.

---

## Troubleshooting
- **`redirect_uri_mismatch` / `origin not allowed`** → the exact origin you're visiting
  isn't in *Authorized JavaScript origins*. Match `http` vs `https`, and don't include a
  path. Changes can take a couple of minutes to apply.
- **`access_denied` / "app not verified"** → add your email under **Test users** (Step 3.5),
  or click *Advanced → go to Studygram (unsafe)* — safe here because it's your own app.
- **You have to reconnect each visit** → expected. For safety the access token is never
  stored; just click **Connect account** again. Your plans and everything else stay saved.
- **Nothing syncs but no error** → make sure the Calendar API is **Enabled** (Step 2) and
  you clicked **Connect account** on the Calendar tab (green dot = connected).
