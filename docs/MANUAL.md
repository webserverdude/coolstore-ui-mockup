# CoolStore System Manager simulator: user manual

CoolStore System Manager is a **fictional** supermarket refrigeration controller. The simulator in `coolstore-sim/index.html` runs entirely in your browser. The cases, racks, temperatures and alarms are all simulated. Nothing connects to real equipment, and reloading the page starts a fresh simulation.

A shorter version of this manual is built into the app under **Help → User manual**.

## 1. Starting the simulator

Open `coolstore-sim/index.html` in a modern browser (see the README for command-line options). The yellow banner at the top is always visible and marks the page as a simulation.

## 2. Signing in

The simulator opens on a sign-in page. There are two demo accounts:

| User name | Password | Role | What it can do |
| --- | --- | --- | --- |
| `admin` | `coolstore-admin` | Administrator | Everything: change parameters, schedules, alarm routing, users and network settings, acknowledge alarms, start or stop a defrost on all cases. |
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
Key figures (active alarms, cases within limits, cases in defrost, cases with spoiled stock, compressors running), a table of all cases, the latest alarms and the rack status. The pill next to the title shows whether the store is in day or night mode. Click any case to open it.

### Equipment and case screens
The case screen shows the product sensor (S4) and air (S3) temperature, the effective setpoint (night setback included), the valve and fan state, and the last defrost.

- **Main switch** turns the case on or off. *(admin)*
- **Start / Stop defrost** runs a normal manual defrost, which ends on its stop temperature or max duration. *(admin)*
- When a case's stock has spoiled, the case shows the time it happened and a **Stock replaced** button that resets the food-safety counter. *(admin)*
- Tabs group the parameters: **Thermostat** (setpoint, differential, limits, night setback, refrigerant), **Defrost** (method, stop condition, interval, max duration, drip-off, fan delay), **Alarms** (high/low limits, delays, level), **Fans & heaters** (fan mode, rail heat, night cover), **General** (network address), and **Trend** (last 24 h).

Values outside their allowed range are rejected with a message. The setpoint must stay between its min and max limits (r03…r02).

### Alarms
*Active* lists current and unacknowledged alarms. *Cleared* lists alarms that are both gone and acknowledged.

- **Acknowledge** / **Acknowledge all** *(admin)*
- **Send test alarm** *(admin)*: raises a test entry. No notification leaves the browser.
- **Export CSV** of cleared alarms *(both roles)*

High- and low-temperature alarms fire after the alarm delay (A03) and are suppressed during defrost and for A12 minutes after it. Alarms that cover abnormal defrosts and food safety:

| Alarm | When it fires | Level |
| --- | --- | --- |
| Product temperature high during defrost | A case in defrost rises more than 10 K above its high limit (and above its defrost stop temperature + 5 K). | Case alarm level |
| Defrost running longer than max. duration (d04) | A defrost is still running after d04 minutes. | Case alarm level |
| Food safety: stock must be discarded | Chilled product has been above 8 °C for 120 min in total, or frozen product above −12 °C for 60 min in total. Normal short defrost peaks are not counted. The case status changes to **Spoiled**. | Critical |

These food-safety rules are simplified training rules, not legal limits.

### History
Temperature trend for any case, with the effective setpoint (dotted), the alarm limits (red dashed) and defrost periods (shaded). **Export CSV** works for both roles.

## 5. Control *(admin to change, viewer to read)*

### Schedules
- **Store hours** per weekday. `00:00–00:00` means closed all day. Night setback and night blinds follow these hours.
- **Central defrost schedule**: start times for each rack group. Use **+** to add a time; clear a time field to remove it.
- **Case lighting**: minutes before opening and after closing.

### Master control
Switch each rack on or off, set its suction target and the number of installed compressors. **Defrost: all cases** starts or stops a defrost on every case at once. A defrost started here has **no safeguards**: it overrides each case's stop temperature and max duration, and the heaters stay on until you click **Stop all defrosts**. Product temperatures climb toward about 50 °C over a few hours and all stock spoils. This is the failure mode of the 2026 incidents. The coordinated functions are display-only.

## 6. Configuration *(admin to change, viewer to read)*

- **Alarm routing**: for each alarm level, the relay output, e-mail, remote service, delay and active period. The panel on the right warns when no Critical alarm reaches anyone at night.
- **Users**: the simulated user list and password policy (including multi-factor and new-address alerts, display only).
- **Network**: IP settings, HTTPS port, HTTP handling, internet-facing access (turning it on shows a warning) and field buses. Changes are stored but not applied.
- **System**: store name, home screen, auto log-off, session control, units, time zone and history sample rate.
- **Utilities**: software version and configuration export (JSON).
- **Audit trail**: every event with time and user.

## 7. Training: the 2026 incident

This chapter is for awareness training. It reproduces the **effect** of the 2026 European cold chain incidents on the simulated CoolStore plant, using the normal screens of this simulator. It does not describe how anyone gained access to real equipment, and nothing you do here leaves the browser tab.

**What was reported:** controllers whose web interface was reachable from the internet were accessed with an admin login. All cases were put into defrost overnight, temperatures climbed to around 50 °C within hours, and in the first wave the alarms had been silenced, so nobody was told until staff arrived in the morning.

Reload the page at any time to start again with the factory settings.

### 7.1 Prepare
1. Sign in as **admin**.
2. Set **Sim speed** in the header to **300×** (one real minute is five simulated hours), or 60× to watch more slowly.
3. Open **Dashboard** and note that all cases are within limits and nothing is spoiled.

### 7.2 Step 1: the exposure
**Network → Web server & remote access → Internet-facing access → On.**
The screen shows a warning. In the incidents this was the way in: anyone who reaches the web interface with an admin login can do everything an administrator can.

### 7.3 Step 2 (optional): silence the alarms
This is what happened in the first wave. Skip it to see the second wave, where alarms still worked.
1. **Alarm routing**: for every level set *Relay output* to **None** and untick **E-mail** and **Remote service**. The right-hand panel turns red: *No night route for Critical alarms*.
2. For each case (**Equipment** → case → **Alarms** tab): set **A13** High temperature alarm limit to **50** and **Alarm level** to **Log only**.

Alarms still appear in the alarm list on screen, but with routing switched off none of them would reach a person.

### 7.4 Step 3: start a defrost on all cases
**Master control → Defrost: all cases → Start defrost on all cases.**

That is the whole attack. The bulk defrost overrides every case's stop temperature and max duration, so the heaters stay on.

### 7.5 Observe
At 300×, roughly:

| Simulated time | What you see |
| --- | --- |
| ~10 min | All cases show *Defrost*. Chilled cases pass 8 °C and freezers pass −12 °C. |
| ~25 min | **Product temperature high during defrost** alarms appear on chilled cases (unless you raised A13 in 7.3). |
| ~30–40 min | **Defrost running longer than max. duration** alarms appear. |
| ~1 h 10 min | Products are around 20–30 °C. Freezer stock is marked **Spoiled** and the Critical *Food safety* alarm fires. |
| ~2 h 10 min | Chilled stock is marked **Spoiled** as well. |
| ~6 h | Products are near 50 °C. Dashboard shows 11 of 11 cases spoiled. |

Where to look:
- **Dashboard**: case temperatures, *Spoiled* status, the *Cases with spoiled stock* figure and the alarm counter in the header.
- **History** or a case's **Trend** tab: the curve leaving the setpoint, with the defrost period shaded.
- **Alarms**: what fired and in which order. With 7.3 done, ask yourself who would have received them.
- **Audit trail**: *Defrost started on all cases* is logged under `admin`, the same account a legitimate user has. Only the time of day and the bulk action give it away.

### 7.6 Stop it and recover
1. **Master control → Stop all defrosts.** Cases start cooling again.
2. Undo 7.2 and 7.3: internet access **Off**, alarm routing back on, A13 and alarm level back to their previous values.
3. Spoiled stock does not recover when the temperature does. On each case screen, click **Stock replaced** after the case is back at temperature.

Compare a run with 7.3 and one without. In the second, the alarms would have reached staff within minutes. Stopping the defrost within about an hour saves the chilled stock, since the freezers are the first to be lost.

### 7.7 What would have stopped it
| Defence | Where in this UI |
| --- | --- |
| Keep the web server off the internet; use LAN or VPN only | **Network → Internet-facing access → Off** |
| No default or shared admin passwords; individual accounts | **Users** (one account per person) and **Password policy** |
| Multi-factor sign-in for remote access | **Users → Password policy → Multi-factor sign-in** *(display only)* |
| Alert on sign-in from a new address | **Users → Password policy → Alert on sign-in from a new address** *(display only)* |
| Alarms that reach a person at night | **Alarm routing**: the right-hand panel must be green |
| Watch for unexpected changes | **Audit trail**: bulk actions and changes to alarm limits outside store hours |
| Patch, and replace end-of-life controllers | **Utilities → Software** |
| Least privilege | Give staff who only need to look the **View only** role |

## 8. Checking the roles

1. Sign in as **admin**, run the steps in chapter 7 up to 7.4, then **Log out**.
2. Sign in as **viewer**. You can see the climbing temperatures, the alarms, the spoiled stock and the audit trail, but every control is disabled, including **Stop all defrosts** and **Acknowledge**.

## 9. Limitations

- All data is generated in the browser and lost on reload.
- Only the cases and racks are modeled, in simplified form. HVAC, lighting control and third-party devices are not simulated.
- No e-mail, relay or network action actually happens.
- The sign-in is a demo of roles, not a security control.
- Chapter 7 reproduces only the effect of an attack on this fictional plant. It does not show how to access any real device.
