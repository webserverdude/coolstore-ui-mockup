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

## 7. Incident replay (Training)

**Training → Incident replay** replays, on the simulated plant, the pattern reported in the 2026 European cold chain incidents: an outside party reaches a controller's web interface over the internet, signs in as admin, and changes settings so the cases warm up overnight. It is a training and awareness tool. It contains no exploit and changes nothing outside this browser tab.

### Running it
1. Sign in as **admin** (viewers can watch a running replay but not start one).
2. Choose **what the intruder changes**:
   - *Forces all cases into defrost*: hot-gas defrost, stop on time only, 180 min maximum, restarted whenever a defrost ends.
   - *Raises all setpoints to 20 °C*: setpoint limit and setpoint raised so cooling stops.
3. Choose **alarms**:
   - *Intruder silences alarms*: alarm routing (relay, e-mail, remote) is switched off and high-temperature limits are raised to 50 °C, as reported for the October attack. Nobody is told.
   - *Alarms left on*: alarms fire and are routed as configured. On-call staff arrive 45 simulated minutes after the first notification and restore the settings.
4. Click **Start replay**. The sim speed jumps to 300× (6 simulated hours in about 72 seconds) and the web server is marked internet-facing.
5. Watch the page. Click **End replay and restore** when you are done. All case parameters, alarm routing, internet access and your previous speed are restored. **New replay** clears the report.

### What the page shows
- **Banner**: elapsed time (T+h:mm) and whether the intruder's settings are still active or staff have restored them.
- **Key figures**: cases spoiled and at risk, estimated stock loss, highest product temperature, and how many alarm notifications reached staff.
- **Cases**: current and peak temperature, time above the food-safety limit, status (Safe, At risk, Spoiled at T+…) and stock value.
- **Defender's view: audit trail**: the intruder's actions, marked with the external address `203.0.113.45` (a documentation-only address), plus staff and system events. Automatic defrost start and end events are summarized here and listed in full under *Audit trail*. Note that the intruder appears as `admin`, exactly like a legitimate user.
- **What would have stopped it**: a checklist of defences, marked against what happened in this run: no internet exposure (LAN or VPN only), no default or shared admin passwords, multi-factor sign-in, alerts on unknown login addresses, alarms that reach a person at night, protected alarm settings, and patched software with end-of-life units replaced.

### Food-safety and loss rules (simplified)
| Product | Spoiled when |
| --- | --- |
| Chilled | 120 min in total above 8 °C |
| Frozen | 60 min in total above −12 °C |

Stock values per case are sample data (€81,700 in total). These are training rules, not legal food-safety limits.

### Typical results (6 simulated hours, forced defrost)
| Alarms | Cases spoiled | Estimated loss |
| --- | --- | --- |
| Silenced by intruder | 11 of 11 | €81,700 |
| Left on, staff respond | 4 of 11 (the freezers) | about €40,500 |

Results vary slightly between runs because the plant model includes random noise.

## 8. Scenarios to try

1. Sign in as **admin** and set *Sim speed* to 60×.
2. Open **Utilities** and click **Simulate door left open (Dairy 1)**.
3. Watch Dairy 1 warm up on the Dashboard until a high-temperature alarm fires.
4. Acknowledge it on **Alarms**, then click **Restore normal** in Utilities.
5. Try **Simulate Rack A failure** and see all medium-temperature cases warm up.
6. **Log out**, sign in as **viewer**, and check that you can see everything, including the alarm history and audit trail, but cannot change anything.

## 9. Limitations

- All data is generated in the browser and lost on reload.
- Only the cases and racks are modeled, in simplified form. HVAC, lighting control and third-party devices are not simulated.
- No e-mail, relay or network action actually happens.
- The sign-in is a demo of roles, not a security control.
- The incident replay models the effect of an attack on this fictional plant only. It does not show how to access any real device.
