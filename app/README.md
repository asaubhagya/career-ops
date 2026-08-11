# Career HQ — local job-search app

A mobile-friendly web app for your job search: track roles, open per-job artefacts
(tailored resumes, evaluation reports), prep for interviews, and view your profile.
Zero-dependency Node HTTP server + a vanilla-JS single-page app. No build step.

## Run it (foreground)

```bash
npm run app          # serves on http://localhost:4321
```

Override the port with `APP_PORT=5000 npm run app`.

## Run it persistently (survives reboots)

Installs a macOS LaunchAgent that auto-starts at login and auto-restarts on crash:

```bash
npm run app:install      # load the service on a fixed port (default 4321)
npm run app:uninstall    # stop & remove it
launchctl list | grep com.careerops.app   # check it's running
```

Logs: `app/logs/app.out.log` and `app/logs/app.err.log`.

**To survive a full power-cycle headlessly** (Mac mini reboots, nobody logs in),
enable auto-login for this user: System Settings → Users & Groups → "Automatically
log in as". A LaunchAgent runs in the user session, so the account must be logged in.

## Open it from your phone (Tailscale)

The server binds `0.0.0.0`, so any device on your tailnet can reach it. On your
phone (connected to Tailscale) open:

```
http://<mac-mini-tailscale-ip-or-MagicDNS-name>:4321
```

Find the Mac mini's tailnet IP with `ipconfig getifaddr utun0` (or `tailscale ip`).

## What's inside

- **Jobs** — your tracked roles (seeded from the shortlist). Filter by status; tap a
  card for detail: open the tailored resume PDF/Doc, change status, edit next-step &
  notes, copy the LinkedIn outreach message, log follow-ups, view the evaluation report.
- **Profile** — your CV, target roles, comp targets, and positioning (from
  `config/profile.yml`, `cv.md`, `modes/_profile.md`).
- **Prep** — interview story bank + per-company prep files (from `interview-prep/`).

## Data & safety

- Tracked jobs live in `data/jobs.json` (the app owns it; atomic writes). It is
  gitignored (personal data). `data/applications.md` remains the CLI/automation file.
- File-serving endpoints are path-traversal guarded and limited to
  `output/tailored/`, `reports/`, and `interview-prep/`.
- **No auth.** Exposure is scoped to your private Tailscale tailnet — fine for a
  single user. Don't run it on an untrusted network.

## API (for reference)

`GET /api/jobs`, `GET/POST /api/jobs`, `GET/PATCH /api/jobs/:id`, `GET /api/states`,
`GET /api/profile`, `GET /api/reports/:file`, `GET /api/interview-prep[?file=]`,
`GET /api/artifact?path=`.
