# CoolStore System Manager simulator: user manual

CoolStore System Manager is a **fictional** supermarket refrigeration controller. The simulator in `coolstore-sim/index.html` runs entirely in your browser. The cases, racks, temperatures and alarms are all simulated. Nothing connects to real equipment, and reloading the page starts a fresh simulation.

A shorter version of this manual is built into the app under **Help → User manual**.

## 1. Starting the simulator

Open `coolstore-sim/index.html` in a modern browser (see the README for command-line options). The yellow banner at the top is always visible and marks the page as a simulation.

## 2. Signing in

The simulator opens on a sign-in page. There are two demo accounts:

| User name | Password | Role | What it can do |
| --- | --- | --- | --- |
| `admin` | `coolstore-admin` | Administrator | Everything: change parameters, schedules, alarm routing, users and network settings, acknowledge alarms, run failure scenarios. |
| `viewer` | `coolstore-view` | View only | Open every screen, read live values and trends, export CSV files. Every control that would change something is disabled. |

Click an account in the **Demo accounts** box to fill in the form, then click **Sign in**.

- **Log out** in the header ends the session and returns to the sign-in page.
- **Auto log-off**: after the number of minutes set under *System → Auto log-off* without mouse, keyboard or touch input, you are logged out automatically. Set it to 0 to turn this off.
- The session survives a page reload in the same tab but not closing the tab.
- Every change, acknowledgment, login and logout is written to the **Audit trail** with the user name.

> **Not real security.** The accounts and passwords are hard-coded in the page and checked in the browser. Anyone can read them in the source. This is for demonstrating role-based access, not for protecting anything. A real controller must never ship with shared or predictable default passwords.

The accounts listed on the *Users* screen are part of the simulated controller's configuration. Adding or editing users there does not create new sign-in accounts.

## 3. The header

| Element | Meaning |
| --- | --- |
| 🕒 Clock | Simulated controller time. |
| Sim speed | Simulated seconds per real second: 1×, 10× (default), 60× or 300×. |
| Alarm pill | Active and unacknowledged alarms. Turns red when something needs acknowledging. Click it to open *Alarms*. |
| 👤 User | Who is signed in and their role. |
| Log out | Ends the session. |
| ◐ | Switches between light and dark theme. |

On narrow screens the ☰ button opens the navigation menu.

## 4. Monitor

### Dashboard
Key figures (active alarms, cases within limits, cases in defrost, compressors running), a table of all cases, the latest alarms and the rack status. The pill next to the title shows whether the store is in day or night mode. Click any case to open it.

### Equipment and case screens
The case screen shows the product sensor (S4) and air (S3) temperature, the effective setpoint (night setback included), the valve and fan state, and the last defrost.

- **Main switch** turns the case on or off. *(admin)*
- **Start / Stop defrost** runs a manual defrost. *(admin)*
- Tabs group the parameters: **Thermostat** (setpoint, differential, limits, night setback, refrigerant), **Defrost** (method, stop condition, interval, max duration, drip-off, fan delay), **Alarms** (high/low limits, delays, level), **Fans & heaters** (fan mode, rail heat, night cover), **General** (network address), and **Trend** (last 24 h).

Values outside their allowed range are rejected with a message. The setpoint must stay between its min and max limits (r03…r02).

### Alarms
*Active* lists current and unacknowledged alarms. *Cleared* lists alarms that are both gone and acknowledged.

- **Acknowledge** / **Acknowledge all** *(admin)*
- **Send test alarm** *(admin)*: raises a test entry. No notification leaves the browser.
- **Export CSV** of cleared alarms *(both roles)*

High- and low-temperature alarms fire after the alarm delay (A03) and are suppressed during defrost and for A12 minutes after it.

### History
Temperature trend for any case, with the effective setpoint (dotted), the alarm limits (red dashed) and defrost periods (shaded). **Export CSV** works for both roles.

## 5. Control *(admin to change, viewer to read)*

### Schedules
- **Store hours** per weekday. `00:00–00:00` means closed all day. Night setback and night blinds follow these hours.
- **Central defrost schedule**: start times for each rack group. Use **+** to add a time; clear a time field to remove it.
- **Case lighting**: minutes before opening and after closing.

### Master control
Switch each rack on or off, set its suction target and the number of installed compressors. The coordinated functions are display-only.

## 6. Configuration *(admin to change, viewer to read)*

- **Alarm routing**: for each alarm level, the relay output, e-mail, remote service, delay and active period. The panel on the right warns when no Critical alarm reaches anyone at night.
- **Users**: the simulated user list and password policy.
- **Network**: IP settings, HTTPS port, HTTP handling, internet-facing access (turning it on shows a warning) and field buses. Changes are stored but not applied.
- **System**: store name, home screen, auto log-off, session control, units, time zone and history sample rate.
- **Utilities**: software version, configuration export (JSON), and the simulation scenarios.
- **Audit trail**: every event with time and user.

## 7. Scenarios to try

1. Sign in as **admin** and set *Sim speed* to 60×.
2. Open **Utilities** and click **Simulate door left open (Dairy 1)**.
3. Watch Dairy 1 warm up on the Dashboard until a high-temperature alarm fires.
4. Acknowledge it on **Alarms**, then click **Restore normal** in Utilities.
5. Try **Simulate Rack A failure** and see all medium-temperature cases warm up.
6. **Log out**, sign in as **viewer**, and check that you can see everything, including the alarm history and audit trail, but cannot change anything.

## 8. Limitations

- All data is generated in the browser and lost on reload.
- Only the cases and racks are modeled, in simplified form. HVAC, lighting control and third-party devices are not simulated.
- No e-mail, relay or network action actually happens.
- The sign-in is a demo of roles, not a security control.
