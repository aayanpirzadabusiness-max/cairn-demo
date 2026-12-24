# TyrelogIQ (branch `tyrelogiq`), said "tyre logic"

**This branch is the TyrelogIQ brand, not the HTS demo.** Same software, own brand, for any tyre company or fleet. What differs from the notes below, and wins over them:
- Name TyrelogIQ everywhere. No HTS, CAIRN or Bookar on any screen ("your job system"). The sample phone number is 07700 900118.
- Colours: ink #0B1020, blue #2B59FF. White is fact, blue is the next move (main button, chosen van and its road), red is trouble, amber is due, green is checked. Logo rules: `docs/brand/`.
- The HTS version lives on `glass-look`. Do not mix them.

# CAIRN demo: AI fleet tyre system for Highland Tyre Services (HTS)

Read this first. Background research is in `docs/HTS fleet tyre AI plan v4.pdf`. Where the PDF and this file disagree, this file wins (it includes HTS's own answers).

## What HTS told us (12 Dec 2026)
- **Main goal:** HTS opened in October 2026 and needs to win more fleet contracts. The demo is first and foremost a **sales tool HTS can pitch to fleet clients**, and second an operations tool.
- **Existing software:** they use **Bookar** (bookar.uk), UK garage management software, to book jobs and issue reports. Bookar covers online booking, job cards, digital vehicle health checks with photos, invoicing, CRM, WhatsApp and a phone web app. It does not advertise fleet management or a client portal.
- **What technicians record now:** tyre condition, tread depth, pressure and torque values.
- **Clients:** 73 fleet clients already.
- **Asset mix:** HGVs, vans, tractors and telehandlers.
- **History:** the business is new, so there is little or no old inspection history. Do not claim a long trading history. Do not build bulk import of old paper sheets.

## What this means for the build
1. **CAIRN sits beside Bookar, never replaces it.** No booking, invoicing or stock screens. Show job references "from Bookar" and a "Create job in Bookar" action. Note in the UI that live sync uses Bookar's export or API (to be confirmed with Bookar).
2. **Sales features come first.** The demo must make a fleet manager want to sign with HTS within five minutes.
3. **Prospect fleet check (headline feature).** HTS types in a prospect's registrations and gets an instant "fleet tyre risk preview" built from public DVSA MOT History data: next annual test dates, past tyre advisories and failures, and yearly mileage from odometer readings. It turns into a branded PDF HTS can send as a free audit to win the meeting. Demo uses built-in sample responses; live use needs a free DVSA MOT History API key.
4. **No history at launch.** Forecasts start from DVSA mileage plus cohort averages, then sharpen with each inspection. Show "based on n readings" and the confidence band honestly.
5. **Mixed assets.** Road vehicles (HGV, van) forecast by miles. Tractors and telehandlers forecast by engine hours, often work off-road on farms and building sites, and usually have no annual test. Support both.
6. **Match what they record.** Inspection screen captures condition, tread, pressure and torque (as now), and adds tread at 3 points, DOT date code (tyre age) and the automatic re-torque follow-up.

## Demo sections
These names match the summary PDF already sent to HTS (`docs/HTS fleet tyre system summary.pdf`). Use exactly these names in the UI and keep each one doing what that PDF says.

**A. To win contracts**
1. **Pitch home:** HTS-branded first screen for a sales meeting. One page on what HTS offers a fleet, links to every other section, and a short guided tour.
2. **Free fleet tyre check:** registrations in, risk preview from DVSA MOT History out (test due dates, past tyre advisories and failures, yearly mileage), plus a branded PDF report.
3. **Client portal:** what a signed client logs into: their vehicles, condition of every tyre, what is due soon and rough cost, and the monthly compliance report (tread, pressure, tyre age, torque checks, defects) with records kept securely. New clients set up in minutes from their registrations.
4. **Savings calculator:** client enters fleet size and yearly mileage, gets downtime and fuel saved. Every assumption editable and shown.

**B. To run the work**
5. **Live postcode map:** all client vehicles and due jobs on a live Highland map by postcode, coloured by priority, with suggested runs and the miles and fuel each run saves.
6. **Fleet inspection:** fitter's phone/tablet screen for the fleet extras: axle diagram (HGV, van, tractor, telehandler layouts), tread at 3 points, tyre age (DOT code), re-torque reminder after every fitting. Large glove-friendly buttons. Works with no signal.
7. **Callout triage:** out-of-hours call in (vehicle, location, problem), recommendation "go now" or "first thing in the morning" with the reason. Fixed safety rules always override.

**C. To track the business**
8. **Business dashboard:** planned against emergency jobs, miles per job, extra work raised, income from fleet clients, and a list of extra work spotted, only services HTS offers (laser alignment for cars and vans, eco tyres, farm tyre advice).

## The bar: revolutionary, commercial grade (read before every section)
This must be far beyond a dashboard demo (including our earlier SENTINEL demo). Nothing generic. Every section must earn its place with something a fleet manager has not seen from a tyre supplier. Build these signature features into the sections named:

1. **"Your fleet in 60 seconds" (Free fleet tyre check → Client portal).** Prospect types registrations; within a minute CAIRN shows a risk preview AND a ready-made portal preview of *their own* fleet, so HTS can say "this is what you'd log into tomorrow". One tap turns it into the branded audit PDF. This moment is the pitch's climax.
2. **Tyre countdown on every tyre (Client portal, Live postcode map).** Each tyre shows remaining life as a countdown (miles or engine hours, and an estimated date) with an honest confidence band that narrows with each reading ("based on n readings").
3. **Predict to dispatch in one tap (Live postcode map).** Forecast → priority → suggested run → "Create job in Bookar" in one flow. Show miles and fuel saved against visiting each job separately.
4. **Highland-aware risk (everywhere).** Risk weighs how far out a vehicle is (drive time from Invergordon), so a worn tyre on a farm two hours away outranks one in town. National platforms do not do this; make it visible and explained.
5. **Verifiable compliance report (Client portal).** Monthly report PDF carries a QR code and record fingerprint (hash chain). Scanning it opens a "verify this report" view that proves the records have not been altered. Wording: "aligned with DVSA guidance".
6. **Cost of doing nothing (Client portal, Savings calculator).** A clear "£ at risk this month" per client from overdue or near-limit tyres, with every assumption shown and editable.
7. **Tyre passport (Client portal).** Each tyre's life from fitting to inspection and recycling (HTS collects old tyres for recycling; it does not advertise regrooving or retreads), with fuel savings shown as editable assumptions, not claims.
8. **Presenter mode (Pitch home).** A five-minute guided story for a sales meeting that steps through the sections using one sample prospect, with a clean full-screen view for a laptop or TV.
9. **Field mode (Fleet inspection).** Works fully offline, one-handed, gloves on, big targets, high contrast for daylight; visible sync queue.

Commercial-grade standard:
- **Equal quality for both sides.** The HTS side (Live postcode map, Fleet inspection, Callout triage, Business dashboard) must be exactly as polished and complete as the client-facing side (Pitch home, Free fleet tyre check, Client portal, Savings calculator). HTS will show their own tools in pitches too. No section is a lighter version.
- One design system: tokens for colour, type, spacing, radius, shadow, motion. Purposeful motion only (under 200 ms, respects reduced motion).
- Command palette (Ctrl/Cmd+K) to jump to any client, vehicle or section; keyboard shortcuts on desktop.
- Every state designed: loading skeletons, empty, error, offline, success.
- Print-quality PDFs (audit, compliance report) that look like they came from an established company.
- Automated checks committed in the repo: Playwright tests that click through every section, and a data-consistency test that asserts the same figures appear identically on every screen. Run them before each commit.
- Lighthouse 95+ for performance, accessibility and best practice on the deployed site.
- Before showing each section, critique your own screenshots against this bar and fix anything that looks templated, cramped, inconsistent or vague. Only then show me.
- Honesty is part of the quality: no invented statistics in the UI. Any assumption (cost per day off road, fuel price, retread saving) is labelled and editable.

## Design process: use your skills, no AI slop (mandatory)
Before designing or restyling ANY screen, load and follow these skills with the Skill tool (use whichever are available in the session):
- `anthropic-skills:frontend-design`: set a distinctive aesthetic direction first (not templated defaults).
- `anthropic-skills:ui-ux-pro-max`: pick the style, palette, font pairing and UX rules from its data; record the choices in a `DESIGN.md` in the repo and keep to them.
- `dataviz`: for every chart, gauge, sparkline, countdown bar, map colour scale and stat tile.
- `anthropic-skills:web-animation-3d-library`: for the 3D terrain map, camera flights and any motion.
- `design:design-system`: build and keep the design tokens consistent.
- `design:ux-copy`: every label, button, empty state and error message.
- `impeccable` (installed in `.claude/skills/`): main design playbook. Use **Operate** mode for the HTS side (map, inspection, dispatch, dashboard) and **Persuade** for Pitch home and Free fleet tyre check. Use its `critique`, `audit` and `polish` commands before showing a screen. Do not install its hooks.
- Emil Kowalski motion skills (installed in `.claude/skills/`): `animate` and `choreograph` when adding motion, `review-animations` and `interrupt-ui` before showing it, `animation-performance` for the 60 fps map, `fix-layout-shift` for the zero-layout-shift bar, `break-ui` for worst-case data, `remove-animations` to cut motion that has no purpose.
- `design:design-critique` then `design:accessibility-review`: run both on your own screenshots after each section, fix what they find, and only then show me.

Banned (signs of AI slop): generic white card grids, purple/blue gradients, emoji or stock icons, centred hero with three feature cards, everything the same size, tiny grey text, "Next" labels everywhere, Inter-only typography, random rounded corners and shadows, filler copy, numbers with no meaning.

Required: one clear focal point per screen; strong type scale; tabular figures; real hierarchy (what needs action first); a CAIRN visual identity tied to the Highlands and tyres; designed motion; dense but calm data like the best commercial ops tools.

Process per screen: skills → DESIGN.md check → build → screenshots → design-critique + accessibility-review → fix → screenshots → show me. Say in one line which skills you used.

## Build order
0. Shared made-up data generator (everything else reads from it).
1. Live postcode map (section 5) first: it is the showpiece and proves the data and the route planner.
2. Then sections 1, 2, 3, 4, 6, 7, 8.
3. Offline support and final quality check last.

## Rules the system must enforce
- Tread: HGV/PSV 1mm across three-quarters of tread width, all the way round; cars/vans 1.6mm across central three-quarters.
- Tyres over 10 years old banned on front steered axles of HGVs, buses, coaches and single wheels of minibuses.
- Pressure and tread recorded at every safety inspection; repeat under-inflation opens an investigation.
- Re-torque check after every wheel fitting (after 30 min standing or 40-80 km / 25-50 miles), recorded.
- Records kept at least 15 months; tamper-evident (hash-chained) audit log.
- Word compliance as "aligned with DVSA guidance", never "DVSA approved".

## Forecasting and risk
- Wear rate per tyre blends its own readings with a cohort average (same axle, asset type, tyre model): r = (n * r_tyre + k * r_cohort) / (n + k).
- Road assets in mm per 1,000 miles; tractors and telehandlers in mm per 100 engine hours.
- Wear by axle: drive fastest, steer moderate, trailer slowest.
- Irregular wear: toe-out wears inner shoulder; toe-in gives outer-shoulder feathering. These trigger alignment alerts.
- Risk = chance of failure (tread margin, age, damage, pressure) x consequence (axle position, load, remoteness / drive time from Invergordon). 0-100, with reasons in plain English.

## Technology
- One self-contained `index.html` (inline CSS and JS), plus only `sw.js` and `manifest.json` for offline. Build them in a `site/` folder.
- This repo is PRIVATE (it holds the plan PDFs). Free GitHub Pages needs a public repo, so at deploy time publish only the `site/` files to a separate public repo `cairn-demo-site` (ask me to create it first). Made-up data only, always.
- Map: MapLibre GL JS with OpenFreeMap tiles (style https://tiles.openfreemap.org/styles/liberty). Markers as map layers, not DOM markers. Show OSM attribution.
- Routes: pre-compute real road routes and a drive-time matrix once (OSRM on an OpenStreetMap Scotland extract via Docker, or a few polite calls to the public demo server) and embed the results. Never call routing live from the page.
- **Works offline (promised to HTS, must be real):** a small `sw.js` service worker and `manifest.json` next to `index.html` so the whole demo opens with no signal after the first visit. Fleet inspections save on the device and show a clear "saved, will sync when back in signal" queue that empties when online. Test this with the network switched off.
- Map offline fallback: simple Highland outline with postcode areas if tiles fail.
- Plain JavaScript, no build step. No API keys in the page.
- **Roads and times (23 Dec 2026):** every drive time, mile and road line comes from one network inside the page (`src/locked/js/roads.js`, `window.CAIRN_ROADS`, bends in `site/data/roads.json`). Use `mMin`, `milesTo`, `driveOf(vehicle)` and `ROAD.way`; never type a drive time by hand. Rules: no ferries, single-track roads held to 35 mph, vans keep to main roads, `ASSUME.traffic` (5%, editable) on top. To rebuild: `roads-fetch.py table`, `roads-net.py 4` (must end with every trip matching), `roads-refs.py`, `roads-pack.py`, `roads-table.mjs`, all in `tools/`. `tests/roads.test.mjs` guards it. One callout at a time is a known limit until Callout Dispatch is rebuilt.
- **Where to edit (22 Dec 2026):** `site/index.html` is now joined from the pieces in `src/`. Edit `src/`, never `site/index.html`, then run `npm run join` (it only puts the pieces end to end). For any design work read `DESIGN-BRIEF.md` first; it says which files to open and which to leave alone.

## Not in scope
- Only what HTS offers (13 Dec 2026 research of highlandtyreservices.com): no retreads, regrooving or casing management, no HGV laser alignment (their alignment is cars and vans, 2 or 4 wheel). Uneven wear on heavier vehicles is flagged as an alignment check for the operator.
- No "snap the clipboard" or paper-sheet reading: HTS already records inspections digitally in Bookar.
- Readings should come from Bookar where possible (export or API, to be confirmed). The CAIRN inspection screen is for fleet-specific extras (axle diagram, 3-point tread, tyre age, re-torque follow-up), not a duplicate of Bookar's health check.

## Made-up data
- Seeded generator so every number agrees across all screens.
- 73 fictional fleet clients at realistic scale (roughly 400-600 assets): hauliers, fuel distributors, a council-type van fleet, farms and agricultural contractors, plant and construction firms with telehandlers.
- Real Highland postcodes, towns and roads (IV, KW, PH areas).
- Inspection history matches a business open since October 2026 (only a few months), plus DVSA-style mileage history for road vehicles.

## Quality bar
- Main content visible under 1.5 s on phone 4G; taps respond under 100 ms; zero layout shift; 60 fps map on a mid-range phone; file under 1.5 MB excluding map library and tiles.
- Map-first operations layout; panels collapse. One red/amber/green scale everywhere. Filters by client, zone, priority, asset type.
- Pitch screens look polished on a laptop or tablet in a meeting.
- No placeholder text, stock icons or generic gradients. One typeface pair, one colour system, one spacing scale.
- Every number tappable to show how it was worked out.
- British units and spelling: mm, psi and bar, miles, engine hours, GBP, 24-hour times.
- Designed loading, empty and error states. Works at 375 px wide and on large screens, light and dark.
- Accessible: keyboard use, visible focus, WCAG 2.2 AA contrast.
- Before calling it done: Lighthouse check, phone and desktop screenshots, full click-through of the pitch.

## Working style
- You are running as a cloud session that I follow from my phone. I cannot see a browser preview, so after each section take phone (375 px) and desktop screenshots with Playwright and show them to me.
- Build one screen at a time and show it before moving on.
- Commit to git after each working section. Deploy to GitHub Pages at the end, from my personal GitHub account (not a work account).
- Effort switching is covered in the section below. Follow it exactly.

## Effort level: when to tell me to switch
You cannot change your own effort level. I change it by hand. So at each point below, STOP before writing any code, and send me only this message, then wait for me to reply "done":

> ⚠️ SWITCH TO EXTRA-HIGH now, before I start <part>. Reply "done" when switched.

When that part is finished and checked, send:

> ✅ <part> done. SWITCH BACK TO HIGH. Reply "done" when switched.

Switch to EXTRA-HIGH for:
1. **Forecasting maths**: the wear-rate model (blending each tyre's own rate with its cohort rate), miles or engine hours to the legal limit, the risk score and its plain-English reasons.
2. **Route planner**: postcode-zone batching, the "pull in if detour is under about 10 minutes" rule, the pre-computed drive-time matrix and route ordering on the live map.
3. **Final quality check**: before deploying to GitHub Pages, a full review of every screen against the quality bar (performance, accessibility, offline behaviour, made-up data only, UK rules shown correctly).

Everything else (layout, sections, made-up data, portal, PDFs, dashboard, offline) stays on HIGH. If a HIGH task turns out to need one of the three above, stop and ask me to switch first.
