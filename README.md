# CoolStore UI Mockup

A browser-based simulator of a generic refrigeration system manager web UI, the kind of front end used to monitor and configure supermarket refrigeration plants (cases, cold rooms, compressor packs, alarms, defrost schedules).

The product shown, **CoolStore System Manager**, is fictional. All plant data is simulated in the browser.

## What's here

| Path | Description |
| --- | --- |
| `coolstore-sim/index.html` | Single-file simulator: HTML, CSS and vanilla JavaScript, no build step, no dependencies, no backend. |
| `docs/MANUAL.md` | User manual: sign-in and roles, every screen, the incident replay, and scenarios to try. Also built into the app under Help. |
| `docs/PROJECT_CONTEXT.md` | Background, design decisions and constraints, and the public sources the feature set was researched from. |

## How to open it

Open `coolstore-sim/index.html` in any modern browser, either by double-clicking it or from the command line:

```sh
# macOS
open coolstore-sim/index.html
# Linux
xdg-open coolstore-sim/index.html
# Windows
start coolstore-sim\index.html
```

If you prefer serving it over HTTP, any static file server works, for example:

```sh
python3 -m http.server --directory coolstore-sim 8000
# then visit http://localhost:8000
```

## Incident replay

Under **Training → Incident replay** the simulator replays the 2026 attack pattern on its fictional plant. An intruder signs in as admin from outside, forces the cases into defrost or raises their setpoints, and optionally silences the alarms. The page shows temperatures climbing, which cases spoil, the estimated stock loss, the intruder's trail in the audit log, and which defences would have stopped it. It is a training aid only: it contains no exploit code and touches nothing outside the browser tab.

## Demo accounts

The simulator opens on a sign-in page with two demo accounts:

| User name | Password | Role |
| --- | --- | --- |
| `admin` | `coolstore-admin` | Administrator: can change everything |
| `viewer` | `coolstore-view` | View only: can see every screen and export CSV, but not change anything |

Both accounts are listed on the sign-in page and can be filled in with one click. The check runs in the browser and the passwords are in the page source, so this demonstrates roles only and offers no real protection. See the [manual](docs/MANUAL.md) for details.

## Disclaimer

This is a **simulation for demonstration, training and UI research only**.

- It is not connected to any equipment and cannot control a real refrigeration system.
- All names, values and alarms are generated sample data.
- Its sign-in uses two fixed demo accounts checked in the browser. It is not a security feature, and it stores no real credentials.
- It is not affiliated with, endorsed by, or derived from the software of any refrigeration controls vendor. Any resemblance to a commercial product's layout reflects common conventions of this type of system.
