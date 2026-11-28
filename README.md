# CoolStore UI Mockup

A browser-based simulator of a generic refrigeration system manager web UI, the kind of front end used to monitor and configure supermarket refrigeration plants (cases, cold rooms, compressor packs, alarms, defrost schedules).

The product shown, **CoolStore System Manager**, is fictional. All plant data is simulated in the browser.

## What's here

| Path | Description |
| --- | --- |
| `coolstore-sim/index.html` | Single-file simulator: HTML, CSS and vanilla JavaScript, no build step, no dependencies, no backend. |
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

## Disclaimer

This is a **simulation for demonstration, training and UI research only**.

- It is not connected to any equipment and cannot control a real refrigeration system.
- All names, values and alarms are generated sample data.
- It has no login and stores no credentials.
- It is not affiliated with, endorsed by, or derived from the software of any refrigeration controls vendor. Any resemblance to a commercial product's layout reflects common conventions of this type of system.
