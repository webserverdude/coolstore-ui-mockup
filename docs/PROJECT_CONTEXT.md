# Project context: Refrigeration System Manager UI mockup

Last updated: 2026-11-28

## Purpose
Design mockup of a web interface for a food-retail refrigeration controller ("system manager"), modeled on the functions a major refrigeration controls vendor ("Vendor A") documents for its system manager series. Prompted by the 2026 European cold chain hacks. The goal is a visual and functional reference. It is not a working controller UI.

## Decisions and constraints
- **Fictional brand** ("CoolStore System Manager"). No vendor name, logo or exact visual replica, so it cannot be mistaken for the real product.
- **Mockup only**: static screens with sample data and a visible "Mockup · sample data" banner. No backend, no device communication.
- **Authentication flaw not reproduced.** The date-based default password described in the article is not modeled. If a deliberately vulnerable training or honeypot variant is wanted, treat it as a separate, explicit decision.
- Scope was reduced on request from "full web app" to "mockup".

## Background: 2026 European cold chain hacks
Source: https://en.wikipedia.org/wiki/2026_European_cold_chain_hacks (read 2026-11-16; the article may have changed since).
- 11 Oct 2026: refrigeration controllers at up to 700 French supermarkets were reportedly set to defrost overnight. Temperatures climbed to about 50 °C within six hours, with no alarms triggered.
- 2 Nov 2026: a similar attack hit stores in several other European countries. Three French blood banks were also targeted. Staff intervened after alarms fired, and the plasma was reportedly not destroyed.
- Main attack surface: two end-of-life system manager models from Vendor A. Copeland/Dixell XWEB units were also affected.
- Vector: web interfaces exposed to the internet, with a default `admin` login whose password was the current date. A 2025 Claroty report flagged the flaw. The vendor disclosed it in March 2025 and released a patched software version in August 2025.
- Attribution is disputed. France blamed Iran's IRGC. Other experts doubted state involvement.
- Damage estimates are inconsistent inside the article: "tens of millions of euros" in the body, "€10 million+" in the infobox.
- Mitigations named: patch, retire end-of-life units, change default credentials, keep controllers off the public internet, make sure alarms reach staff, clarify vendor responsibility.

## What the vendor's web interface exposes (from documentation)
Sources: the vendor's public system manager user guide and data sheet, case controller manuals and product pages (links omitted).
- **Equipment:** refrigeration racks and cases, HVAC and lighting control, third-party Modbus devices, custom graphics.
- **Case controller:**
  - Main switch and thermostat setpoint
  - Setpoint limits (min/max cutout)
  - Night setback
  - Defrost: method, start and stop, adaptive and coordinated
  - Alarm limits, delays, priority and destinations
  - Fans, heaters, rail heat, night blinds
  - Refrigerant selection
- **System level:**
  - Alarm routing (relays, e-mail)
  - Schedules
  - History and logs
  - Network (Ethernet, Modbus, Lon)
  - Users
  - Software updates
  - Wizards for initial setup
- Documented ports: HTTPS 443 and HTTP 80, both user-configurable.

## Deliverable status
- Design canvas with two artboards: **Overview** (KPI tiles, cases table, active alarms, racks) and **Case controller settings** (thermostat form, defrost and alarm summaries, tab strip).
- URL: https://claude.ai/artifact/NuhbP9Kwm7R2guYGxHx1sG (private to the owner).
- The layout was not rendered or visually checked after publishing.
- Not yet drawn: Alarms, Schedules, History and logs, Network and devices, Users and security, Utilities and updates. The Defrost, Alarms, Fans, Night and Communication tabs are links only.
- Placeholders such as [STORE NAME] and [USER NAME] remain, and the figures are illustrative.

## Possible next steps
1. Add the remaining screens, starting with Alarms, Users and security, and Network.
2. Decide whether the mockup should stay purely visual or become a clickable or simulated prototype.
3. If a training or honeypot use is intended, define scope and safeguards first (isolated network, no real vendor branding, no public exposure).

## Sources
- https://en.wikipedia.org/wiki/2026_European_cold_chain_hacks
- Vendor A system manager user guide, data sheet and case controller user guide (public PDFs, links omitted)
