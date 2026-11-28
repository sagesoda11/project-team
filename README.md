# Caregiver Companion

WIC project team. A phone-first web app for caregivers of people with late-stage Alzheimer's or dementia.

## What's in it

| Tab | What it does | File |
|---|---|---|
| **Today** | "Due now" card with Given / Skip / Snooze, today's schedule (medication, hydration, diet, movement), optional alerts | `reminders.js` |
| **Calendar** | Month view. A dot marks days with an entry, a diamond marks days that may need attention | `calendar.js` |
| **Log** | One-tap daily log: sleep, night wakings, lost skills (counted), mood for patient and caregiver, notes | `log.js` |
| **Library** | Searchable articles with filters and bookmarks. Content is placeholder text for now | `library.js` |
| **Summary** | Doctor summary for 7, 30 or 90 days: sleep, doses given/skipped, lost-skill frequency per week, mood, trend charts. Print or save as PDF | `summary.js` |

The JS files are plain scripts that `index.html` loads in order (no build step). If you add a new `.js` file, add a matching `<script defer src="...">` line in `index.html` and give its top-level names something unique, since the files share one scope.

Other files: `data.js` (the only file that touches storage), `dates.js` (date helpers), `app.js` (starts everything, switches tabs), `sw.js` + `manifest.webmanifest` + icons (install on a phone, work offline).

## Run it on your computer

Easiest: double-click `index.html`. It works straight from the folder, with no setup. (Alerts and "install on phone" need the https website below.)

Optional, closer to the real thing: in VS Code, install the **Live Server** extension, right-click `index.html`, **Open with Live Server**. Or from this folder run `python -m http.server 8000` and open http://localhost:8000

Click **Load sample data** at the bottom of the page to fill the app with made-up entries.

## Deploy it free (GitHub Pages)

1. Push these files to the `main` branch of this repo.
2. On GitHub: **Settings > Pages > Build and deployment**. Set **Source** to **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
3. After about a minute the site is live at `https://<your-github-username>.github.io/project-team/`.

Other free options that work the same way (they just serve these files): Netlify (drag the folder onto app.netlify.com/drop), Cloudflare Pages, Vercel.

Always open the deployed link over **https**. Installing to the Home Screen and alerts only work on https (or localhost).

## Put it on a phone

- **Android (Chrome):** open the site, menu **(⋮) > Install app**.
- **iPhone (Safari):** open the site, **Share > Add to Home Screen**. On iPhone, alerts only work once it is added to the Home Screen (iOS 16.4 or newer).

## Where the data lives

Everything is saved in the browser's localStorage, **on that one device**. Nothing is sent anywhere. That means:

- Two caregivers on two phones do **not** share data yet. That arrives with the backend.
- Clearing the browser's site data deletes everything. Use **Print or save as PDF** on the Summary tab to keep a copy.
- Because nothing leaves the device and no server holds the data, there is no hosting-side privacy paperwork for personal use. That changes the day a server stores other people's health information.

## Alerts, honestly

The app shows a notification when something is due **while it is open or running in the background**. A phone can close a web page after a while, so this is not a guaranteed alarm. Guaranteed alerts and "tell the second caregiver if a dose isn't marked" need a server that sends push notifications. Do not rely on the app as the only safeguard for medication.

## Connecting the backend later

Only `data.js` knows where data is stored. Every function in it is `async`, so swapping localStorage for `fetch()` calls to the FastAPI server means rewriting the bodies of those functions and nothing else. The entry, reminder and dose-log shapes are documented at the top of `data.js`; share that comment with whoever builds the API.

## Editing the look

All colors are variables at the top of `styles.css` (`--primary`, `--sun`, `--bg`, ...). Change them there.

## Editing the Library

Open `library.js`. Each article has a `title`, `summary`, `source`, `date`, optional `url`, and `draft: true`. Set `draft: false` once a teammate has reviewed it. Every card shows its source and date.

This app records a caregiver's observations to share with a doctor. It does not diagnose anything.
