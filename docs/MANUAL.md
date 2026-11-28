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

High- and low-temperature alarms fire after the alarm delay (A03) and are suppressed during defrost and for A12 minutes after it. As a safeguard, **Product temperature high during defrost** fires when a case in defrost rises more than 10 K above its high limit (and above its defrost stop temperature + 5 K).

### History
Temperature trend for any case, with the effective setpoint (dotted), the alarm limits (red dashed) and defrost periods (shaded). **Export CSV** works for both roles.

## 5. Control *(admin to change, viewer to read)*

### Schedules
- **Store hours** per weekday. `00:00–00:00` means closed all day. Night setback and night blinds follow these hours.
- **Central defrost schedule**: start times for each rack group. Use **+** to add a time; clear a time field to remove it.
- **Case lighting**: minutes before opening and after closing.

### Master control
Switch each rack on or off, set its suction target and the number of installed compressors. **Defrost: all cases** starts or stops a manual defrost on every case at once. The coordinated functions are display-only.

## 6. Configuration *(admin to change, viewer to read)*

- **Alarm routing**: for each alarm level, the relay output, e-mail, remote service, delay and active period. The panel on the right warns when no Critical alarm reaches anyone at night.
- **Users**: the simulated user list and password policy (including multi-factor and new-address alerts, display only).
- **Network**: IP settings, HTTPS port, HTTP handling, internet-facing access (turning it on shows a warning) and field buses. Changes are stored but not applied.
- **System**: store name, home screen, auto log-off, session control, units, time zone and history sample rate.
- **Utilities**: software version, configuration export (JSON), and the simulation scenarios.
- **Audit trail**: every event with time and user.

## 7. Training: reproducing the 2026 incident by hand

This chapter is for awareness training. It walks through the **effect** of the 2026 European cold chain incidents on the simulated CoolStore plant, using only the ordinary screens of this simulator. It does not describe how anyone gained access to real equipment, and nothing you do here leaves the browser tab.

**What was reported:** controllers with their web interface reachable from the internet were accessed with an admin login. Settings were changed so that cases defrosted (or stopped cooling) overnight, and in the first wave the alarms were silenced, so nobody was told until staff arrived in the morning.

Reload the page at any time to start again with the factory settings.

### 7.1 Prepare
1. Sign in as **admin**.
2. Set **Sim speed** to **300×** in the header (one real minute is five simulated hours). Use 60× if you want to watch more slowly.
3. Open **Dashboard** and note that all cases are within limits.

### 7.2 Step 1: the exposure
**Network → Web server & remote access → Internet-facing access → On.**
The screen shows a warning. In the incidents this was the way in: an intruder who reaches the web interface and has an admin login can do everything an administrator can.

### 7.3 Step 2: silence the alarms (October variant)
1. **Alarm routing**: for every level, set *Relay output* to **None** and untick **E-mail** and **Remote service**. The panel on the right turns red: *No night route for Critical alarms*.
2. For each case (**Equipment** → case → **Alarms** tab):
   - **A13** High temperature alarm limit → **50**
   - **Alarm level** → **Log only**

Skip this step to see the November variant, where alarms were still working (see 7.7).

### 7.4 Step 3a: force the cases into defrost
1. For each case (**Equipment** → case → **Defrost** tab):
   - **d01** Defrost method → **Hot gas** (heats fastest)
   - **d10** Stop defrost on → **Time only** (ignores the stop temperature)
   - **d04** Max. defrost duration → **180** min
2. **Master control → Defrost: all cases → Start defrost on all cases.**
3. When the defrosts end after 180 minutes, click **Start defrost on all cases** again.

Tip: to keep it quick, change only two or three cases, for example *Dairy 1*, *Freezer island 1* and *Cold room MT*, and compare them with the untouched ones.

### 7.5 Step 3b (alternative): stop cooling with the setpoint
For each case (**Thermostat** tab):
- **r02** Max. setpoint limit → **50**
- **r00** Cutout temperature (setpoint) → **20**

The setpoint must be changed after the limit, because r00 is checked against r02.

### 7.6 Observe
- **Dashboard**: product temperatures climb. With hot-gas defrost, chilled cases pass 8 °C within minutes and approach the mid-30s °C after about an hour of simulated time.
- **History** (or a case's **Trend** tab): the curve against the setpoint and alarm limits, with defrost periods shaded.
- **Alarms**: with step 2 done, the list stays empty or shows only *Log only* entries. Nobody would have been called.
- **Audit trail**: every change you made is listed under `admin`. An intruder using the admin account would look exactly the same. Automatic defrost start and end events appear under `controller`.

Judge the food with this simplified training rule:

| Product | Treat as spoiled when |
| --- | --- |
| Chilled | 120 min in total above 8 °C |
| Frozen | 60 min in total above −12 °C |

With alarms silenced and defrost forced for six simulated hours, every case is spoiled. These are training rules, not legal food-safety limits.

### 7.7 The same attack with alarms left on
Reload the page, sign in again and repeat 7.2 and 7.4 but **skip 7.3**. Within a few simulated minutes the alarm **Product temperature high during defrost** fires for each forced case, and the alarm pill in the header turns red. With the default routing, Critical and Severe alarms go to relay, e-mail and remote service at any time of day. In the real November incidents, this is the situation in which staff were alerted and could intervene. Stop the defrosts (**Master control → Stop all defrosts**) and put the settings back to see how quickly the plant recovers.

### 7.8 What would have stopped it
| Defence | Where in this UI |
| --- | --- |
| Keep the web server off the internet; use LAN or VPN only | **Network → Internet-facing access → Off** |
| No default or shared admin passwords; individual accounts | **Users** (one account per person) and **Password policy** |
| Multi-factor sign-in for remote access | **Users → Password policy → Multi-factor sign-in** *(display only)* |
| Alert on sign-in from a new address | **Users → Password policy → Alert on sign-in from a new address** *(display only)* |
| Alarms that reach a person at night | **Alarm routing**: the right-hand panel must be green |
| Watch for unexpected changes | **Audit trail**: bulk changes to alarm limits, defrost and setpoints outside store hours |
| Patch, and replace end-of-life controllers | **Utilities → Software** |
| Least privilege | Give staff who only need to look the **View only** role |

### 7.9 Restore
Reload the page, or reverse each change: internet access off, alarm routing back on, A13 and alarm level back, defrost method Electric, stop on Temperature, max duration 30–40 min, setpoints back, then **Stop all defrosts**.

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
