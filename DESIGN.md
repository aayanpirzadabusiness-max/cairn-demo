# CAIRN design system

> History. The current look and rules are in `DESIGN-BRIEF.md`.

The source of truth for how CAIRN looks, moves and speaks. Every screen is checked against this file before it is shown. Tokens live in the `DESIGN TOKENS` block at the top of `site/index.html`.

Inputs: Aayan's references (`docs/references/`, A for calm restraint, B for clarity), the skills `ui-ux-pro-max` (style, palette, type and UX rules), `dataviz` (gauges, hero numbers, map colour), `design-system` (tokens), `ux-copy` (words), `web-animation-3d-library` (motion), then `design-critique` and `accessibility-review` on every screen.

## 1. Idea

**The Highlands at night, seen from the operations room.** The 3D Highland map is the stage. Panels float over it, translucent but high-contrast. Each panel leads with one hero number and the reason behind it. Colour is rare, so when red appears it means something.

What a fleet manager should feel in five seconds: *"These people know where every one of my tyres is, and what needs doing first."*

## 2. Two directions (pick one)

Both share layout, spacing, motion, the risk scale and the vehicle drawings. They differ in mood, accent and type.

| | **Firth** (recommended) | **Granite** |
|---|---|---|
| Mood | Deep firth water at night, calm and premium (ref A's restraint plus ref B's blue clarity) | Warm near-black stone. Industrial and road-sign plain |
| Background | `#081419` | `#0D0E0E` |
| Panels | `rgba(13,30,37,.86)` with 18 px blur | `rgba(24,25,26,.92)` with 8 px blur, almost solid |
| Accent | Glacier `#46C8E2`, used once per view (selection, primary action, route glow) | None. Warm white `#F2EFE9` for selection; only risk colours carry hue |
| Display type | Archivo Light 300, expanded 112 %, sentence case: big, light, elegant headings | Archivo SemiBold 680, condensed 74 %, upper case: road-sign headings |
| Interface type | IBM Plex Sans | IBM Plex Mono (labels upper case, tracked) |
| Figures | Archivo Light, tabular | Plex Mono, tabular |
| Map | Teal land on black water, cyan-glow roads | Graphite land, warm-white roads |

Only one direction ships. The other's tokens and font get deleted once Aayan picks. One typeface pair stays: Archivo plus Plex Sans, or Archivo plus Plex Mono.

## 3. Colour

- **Brand block** (`--brand-*`): swap HTS's real colours here in one change. Brand never carries risk meaning.
- **Risk scale** (one red, amber and green, everywhere: map dots, status words, vehicle drawings, gauges):
  - red `#FF6E61`: act now (breaks a fixed safety rule)
  - amber `#F6B23C`: plan it (near the replacement point, repeat under-inflation, uneven wear, re-torque open, inspection overdue)
  - green `#45D18C`: all clear
  - Always paired with a word and a shape (red diamond, amber square, green circle). Never colour alone.
- **Daylight theme** (`data-theme="light"`) for field use and bright rooms. Risk steps darken to `#C2312A`, `#985B00` and `#1F7A47` for contrast on white.
- Contrast is measured, not guessed. On the Firth panel: text 14.7:1, secondary 8.8:1, tertiary 6.4:1, accent 8.4:1, red 6.0:1, amber 9.0:1, green 8.5:1. Granite is similar or higher. axe-core runs WCAG 2.2 AA on every test run.

## 4. Type

Scale is 1.25: 12, 13, 14, 15, 17, 20, 24, 30, 40, 52 and 72 px. Body is 15 px. Nothing smaller than 12 px.

- `h1`: 52 px page title with a small timestamp under it (`.stamp`, 13 px).
- `.hero-num`: 72 px, one per panel. Underlined because it is tappable.
- `.label`: 12 px metadata.
- Figures always use `font-variant-numeric: tabular-nums`.

## 5. Space, shape, depth

- Spacing runs on a 4 px base: 4, 8, 12, 16, 20, 24, 32, 40, 48 and 64.
- Radius: 6 px for small things (plates, focus), 10 px for controls and rows, 16 px for panels. Nothing else.
- Elevation `--e-1` for panels and `--e-2` for dialogs. Hairlines are `--hair` and `--hair-strong`. No other shadows.

## 6. Components

- **Panel**: translucent surface over the map or page.
- **Focus panel**: the single most important number on the screen, with the vehicle drawing and the reason.
- **Needs-action list**: 8 rule-based items (count, title, what to do, "Show vehicles"). A zero is muted, not green, so only real issues draw the eye.
- **Hero number plus thin gauge**: 4 px track with five ticks under it (ref A).
- **Status word**: risk colour, shape and plain words.
- **Vehicle outline drawings**: side views drawn for CAIRN of a tractor unit, rigid, tanker, 8x4 tipper, tri-axle trailer, van, pick-up, tractor and telehandler. The affected axle lights in its risk colour with a soft glow. No stock icons anywhere.
- **Number plate**: yellow UK-style rear plate for sample registrations; outlined chip for trailer IDs and fleet numbers.
- **Stat chips along the map's bottom edge** (ref B): big figure with a label. Route chips (next job, miles on the run, fuel saved) arrive with the route planner.
- **Rail**: slim numbered tiles 1 to 8 (A, B, C groups match the summary PDF). They open over the content on hover or focus to show the full section names. Unbuilt sections are dimmed, never labelled "Next".
- **Command palette**: Ctrl/Cmd+K, plus `/` to open and number keys 1 to 8 to jump between sections.
- **"How this was worked out" sheet**: every figure is a button that opens its working.

## 7. Motion

- Durations are 120 ms (hover, press) and 180 ms (panels, rail). Ease-out on enter, ease-in on exit.
- Presenter mode choreography: panels assemble in sequence, 40 ms stagger, opacity and transform only.
- Map camera: tilted 48° on desktop and 28° on phone. `flyTo` over 1.6 s when a vehicle is picked.
- `prefers-reduced-motion`: no tilt, no flights, no stagger. Everything renders in its final state.

## 8. Map

- **Offline basemap, always present:** OpenStreetMap land polygons clipped to the Highlands, plus 21 real main roads (A9, A82, A835, A836 and more). The roads were routed once with OSRM and embedded in the page. Town labels are drawn to canvas, so no font server is needed.
- **Online extras** when reachable: free Terrarium elevation tiles for hillshade and 3D terrain, then OpenFreeMap detail. They fail quietly back to the offline basemap.
- Vehicles are a map layer (not DOM markers). Red sits on top, then amber, then green.
- OSM and OSRM attribution are always shown.

## 9. Words (ux-copy)

- British English, plain words, sentence case (Granite upper-cases display text in CSS only).
- Lead with what needs doing: "Needs action now", "Show vehicles", "Plan the change".
- Empty states say what is empty and what to try: "No clients match. Clear the filter or try a town such as Wick or Portree."
- Compliance is worded "aligned with DVSA guidance", never "DVSA approved".
- Honesty: "Sample data", "Made-up", "Live sync to be confirmed with Bookar". Assumptions are labelled and editable. No invented statistics.

## 10. Banned

White card grids. Purple or blue gradients. Emoji or stock icons. A centred hero with three feature cards. Everything the same size. Tiny grey text. "Next" labels. Inter-only type. Random radii or shadows. Filler copy. Numbers with no meaning.

## 11. Per-screen checklist

1. One focal point, and the top of the screen says what needs action.
2. Every number is tappable and shows its working.
3. Risk colours only for risk, always with a word.
4. 375 px and 1440 px screenshots, night and daylight.
5. `design-critique`, then `accessibility-review` (axe-core in `npm test`), then fix and re-shoot.
6. `npm test` passes (click-through, data consistency, WCAG scan) before every commit.

## 12. Built since the first review (Dec 2026)

- **Firth chosen.** Granite and its switch removed.
- **3D relief:** embedded Terrain Tiles on AWS (Terrarium, zoom 6 to 8, sea flattened, 4 m steps) through a `cairndem://` MapLibre protocol, so it works offline and inside previews. Pitch home uses a shaded-relief image rendered from the same data.
- **District columns:** fill-extrusion hexagons per postcode district, stacked green (muted), amber, red; fade out by zoom 8.7 as vehicles fade in.
- **Vehicle focus card, portal vehicle cards, digital twin** (top-down tread zones), **tyre passport** timeline.
- **Countdown chart:** P10 to P90 band, P50 dot, 0 to 120 days. Red only when due now, amber when the earliest date is within 30 days, accent otherwise.
- **Forecast engine** (`FC`) and **route planner** (`PLAN`) in the app script; OSRM district matrix and run geometry embedded (`tools/build-routes.mjs`).
- **Compliance report** with SHA-256 hash chain, QR (qrcode-generator, MIT) and a tamper demonstration.
- **Presenter mode:** eight steps, arrow keys, full screen.
- **Shared figures** (`ASSUME`): every cost uses editable, labelled assumptions kept on the device.
- **Size:** about 2 MB, mostly the elevation (1 MB) and relief image (0.15 MB). For GitHub Pages, move them to separate cached files.

## 13. Command platform redesign (Dec 2026)

**Information architecture**
- Command: Overview.
- Client view (what a fleet sees): Fleet Assessment → Savings Forecast → Fleet Portal. This is the only linear path and the only place a "Next step" link appears.
- HTS operations (never shown to a client as theirs): Live Operations, Clients (all 73 fleets; each opens that client's Fleet Portal), Inspections, Callout Dispatch.
- Insights: Performance & Analytics.
- Boundary: Fleet Portal holds one client's vehicles, axle heatmaps, tyre passports and DVSA readiness. Clients is HTS's cross-fleet list.

**Contextual deep-links (operations)**
- Vehicle card on Live Operations: Create job in Bookar, plus Inspect (`#/inspect?v=`), Callout (`#/triage?v=`) and Tyre passport (`#/portal?c=&v=`).
- Callout Dispatch: Show on Live Operations (`#/map?v=`) and Tyre passport.
- Inspections accepts `?v=`. If the vehicle is on no run, it is added at the top of the current run list.

**Visual system**
- Depth comes from surface tone plus a 1 px edge (page, panel, popover). Glass is used only on map overlays and the presenter bar.
- Semantic status pills `sPill(level)`: Compliant (circle), Advisory (square), Critical (diamond). Colour plus shape, so they don't rely on colour alone.
- Headline numbers use IBM Plex Mono with tabular figures. Data tags mark Live (verified readings) or Projection (editable assumptions).
- Motion is 120–180 ms: view crossfade, list/pane crossfade, and axle tyre lift on hover/focus with siblings dimmed. All of it is off under reduced motion.

**Responsive discipline**
- Desktop: map with three columns (command panel 360, centre controls and telemetry, vehicle card 360).
- Tablet (768–1199): icon rail. The vehicle card overlays the right side and hides the centre controls while it is open.
- Phone (<768, checked at 390):
  - Corridor chips scroll as one row at the top, with a compact telemetry strip below.
  - The command sheet takes at most 36 vh at the bottom; the vehicle card replaces it at up to 72 vh.
  - `table.stack` becomes labelled two-column rows (labels copied from the headers by `labelTables`).
  - The theme toggle moves to More, and touch targets are at least 44 px.
- `tools/shoot.mjs` captures phone 390, tablet 1024 and desktop 1440 and reports any horizontal overflow.

**Performance**
- Terrain DEM (about 1 MB) lives in `data/dem.json` and is fetched only when 3D terrain starts.
- The relief image lives in `img/relief.webp` and is fetched lazily as a blob.
- If WebGL is missing, slow (median frame over 55 ms during the opening flight) or loses context, the map switches to a flat 2D relief with the same vehicles, runs and selection.

## 14. Map engine: street-level packs, terrain and 2D fallback (Dec 2026)

**Data**
- Map data lives in `site/data/map/`. There are three kinds of pack (gzip, wrapped as base64 in JSON so any static host serves them), each holding vector tiles (MVT) and elevation tiles (Terrarium WebP):
  - `w.json`: zoom 6–8 for the whole Highlands.
  - `9-x-y.json`: zoom 9–10, one per zoom-9 cell.
  - `10-x-y.json`: zoom 11–14, one per ~20 km zoom-10 cell, carrying every street, lane, track and alley.
- `index.json` lists the packs. A view fetches one or two packs, and the service worker keeps each viewed area for offline use.
- Elevation comes from SRTM and EU-DEM via Terrain Tiles on AWS. It runs up to zoom 11 (~41 m per pixel at 57.7° N, about the source resolution). Sea is flattened to 0 m, and missing tiles are upsampled from their parent.
- Contours are every 100 m, with an index line every 500 m. Depth lines in the firths are at 10, 20, 50 and 100 m.
- The coast is traced from the elevation data until the OSM coastline replaces it. Inside the operating region, the coarse overview outline gives way to the detailed coast from zoom 9.
- Roads, water, buildings, places and estates come from OpenStreetMap, built by `tools/build-osm.py` from the Geofabrik Scotland extract. Road tiers:
  - t1: trunk and primary roads, shown from zoom 6.
  - t2: secondary and tertiary roads, from zoom 8.
  - t3: unclassified, residential and pedestrian streets, from zoom 11.
  - t4: service roads, yard lanes, alleys and tracks, from zoom 13.
- Steep stretches (9% or more over 120–160 m) are estimated from the elevation data. Bridges and tunnels are skipped.
- Labels use IBM Plex Sans SDF glyphs built by `tools/build-glyphs.py`, so the map shares the app's typeface. Road numbers sit on UK shields: primary routes green with yellow numbers, other roads white.

**Engines**
- 3D: MapLibre with `cairnv://` and `cairnd://` protocols, terrain drape (roads are rendered into the terrain texture, so nothing floats or z-fights), and two hillshades (315° main, 45° soft fill).
- 2D: `FlatMap` canvas renders the same packs with pan, pinch, wheel, keyboard and ± buttons. It is used when WebGL is missing or lost. If WebGL is merely slow, the map drops to flat MapLibre, which keeps every street.

**Build**
- Commands, in order:
  - `node tools/fetch-dem.mjs`
  - `python3 tools/build-terrain.py`
  - `python3 tools/build-osm.py` (or `build-coast.py` without OSM)
  - `node tools/build-map.mjs`
- Checks:
  - `npm run lint`, `npm test`
  - `node tools/shoot-map.mjs` (three zoom levels × engine × theme × size)
  - `node tools/check-offline.mjs`

## 15. Workspace redesign: references and rules (13 Dec 2026)

Aayan's brief: the working screens read as single-column forms in an empty grid. They must feel like an operational command platform. References studied:

- **Palantir Foundry, operational applications.** An operational app is anchored on a named decision, shows only what that decision needs, lets the user compare scenarios before committing, puts the action in the same screen, and writes the result back so every other view updates. A dashboard does none of these. Workshop layout rules: F-shaped scan from top left, filters and configuration on the left with content flowing right, configuration on darker or inset surfaces and content on lighter raised ones, compact 16 px spacing, about ten components per view, and no horizontal scrolling.
- **Computer-aided dispatch (Motorola PremierOne, Guardian CAD).** One console for the call, the unit recommendation and the map; the recommended unit is explicit and dispatch is one action that reaches the responder's device.
- **Samsara redesign.** Map or list as the user prefers, collapsible navigation to give the map space, the same data on desktop and phone.
- **Linear refresh.** Keep density but let navigation recede; not every element earns equal weight; softer borders give structure without noise.
- **B2B value calculators.** The best feel like tools, not forms: real-time results as inputs change, every assumption visible and editable, scenarios compared side by side, and a business case the buyer can take away.

Rules that follow, applied to every working screen (Overview hero excepted):

1. **Workspace shell.** Compact header row: title (30 px, not 52), one-line context, the screen's primary action on the right. Under it a KPI strip of divided cells, not floating cards. Then a multi-pane grid that fills the width. No centred form column.
2. **Configure left, decide right.** Inputs sit in an inset pane on the left (slightly darker surface). Results and the decision sit in raised panes on the right and update as inputs change.
3. **Dense inputs.** Tables with inline editable cells and segmented choices replace stacked steppers. Keyboard arrows still step values.
4. **The action lives with the decision.** Assign, Dispatch, Generate proposal sit next to the recommendation that justifies them, and write back to the shared state (control room, tablet queue, portal).
5. **Panes have a header bar** (title, one meta line, small actions) and a body. Pane bodies scroll with a slim 6 px scrollbar; the page does not.
6. **Interactive things look interactive.** Rows, cards, chips and steppers get pointer cursor, a hover tint or border darkening and an active state, transitions on colour, border, shadow and transform only, 120 to 180 ms, none with reduced motion.
7. **Honesty stays.** Simulated vans say so; anything HTS has not told us (response tiers, stock) is an editable example or points to Bookar.

## 16. Outside design skills adopted (13 Dec 2026)

Aayan asked to use the design repos from chaseai.io's list. Cloned to the session (not committed). What applies to CAIRN, an operational product, and what does not:

- **Impeccable (pbakaus/impeccable)**, Operate mode. Adopted: the tool should disappear into the task; familiar controls over invented ones; tighter type scale on working screens; accent only for primary actions, selection and state; every component has default, hover, focus, active, disabled, loading and error; 150 to 250 ms motion that conveys state only; no page-load choreography on working screens. Craft floor refusals now enforced: no bar down one side of a rounded box (verdict, best van and table rows use full borders or tints), no eyebrow labels above headings, no glass as decoration, monospace only for data and measurements, sparklines only where they carry real data with values.
- **Jury (juliobsz/skills)**: the final quality check scores screenshots blind, by a critic that never sees the code or this file, with a ranked fix list.
- **Awesome DESIGN.md (VoltAgent)**: Linear's file confirms the direction already taken: surface ladder plus hairlines for depth, one chromatic accent, 12 px radius on cards.
- **Not used**: Taste Skill, Hallmark, Site Clone and /awwwards target marketing websites (Persuade mode); React Bits needs React; Oil Motion, Animate, AnyMachine, Blender to Web and Blueprint are motion, 3D and Blender tools with no place in a working screen.

### 16.1 Motion rules from Emil Kowalski's skills (review-animations, animate, apple-design)
- One strong ease-out for all UI motion: `cubic-bezier(.23,1,.32,1)`; durations stay at 120 to 180 ms.
- Buttons, chips, segments and icon buttons press to `scale(.97)`; under reduced motion they do not move.
- Hover lifts and nudges only run on a real pointer (`@media (hover: hover) and (pointer: fine)`), so touch screens never stick mid-lift. Keyboard focus keeps its own state.
- No `transition: all`, no entrances from `scale(0)`, and no motion on the command palette or keyboard shortcuts (used many times a day).

### 16.2 Live Operations bottom strip (reference B)
- Three figures for the rest of today sit above the map key: next job (time, client, van), miles left on real roads, and last van back against closing time.
- They come from the same route plan as the map and refresh with it, so they always agree with the vans drawn above.

## 17. Interaction layer and declutter pass (13 Dec 2026)
- **Everything you can press floats under a mouse.** Buttons, chips and search lift 2 px with a deeper shadow; clickable cards (van cards, overview links, needs-action cards, scenarios, the tablet's vehicle picker) lift 3 px. A press sinks them (`scale(.97)`, cards `.99`) in 80 ms. Only on a real pointer (`hover: hover` and `pointer: fine`), so touch never sticks; under reduced motion nothing moves, the shadow still shows.
- **Main buttons carry a soft light that follows the pointer** (radial highlight on the button's own `--mx`/`--my`, one read per frame).
- **Things you only read do not lift.** The Live Operations figures and KPI tiles stay still; their numbers open the working when tapped.
- **Pointing at a van card on Callout Dispatch draws that van's road to the callout** and dims the others; keyboard focus does the same.
- **Declutter rules:** one plain context line under each page title; "sample data" lives once, in the top-bar status capsule (merged with online/offline); notes repeated in every column move into the row label; the Fleet Assessment explainer hides once results show; secondary detail lives in the "tap any number" sheet, not under the number.

## 18. Only what HTS offers (13 Dec 2026)
Source: highlandtyreservices.com (home, fleet, 24/7, mobile, alignment, agricultural pages and the fleet plan article).
- **Removed:** retreads, regrooving and casing management (not advertised by HTS). Old tyres are "collected and sent for responsible recycling", HTS's own words, in the passport, savings plans and monthly report.
- **Laser alignment is a car and van service** (2 wheel; 4 wheel for all-wheel drive). It is offered for uneven wear and when new tyres go on. On HGVs and trailers CAIRN flags "alignment check needed" for the operator instead.
- **Cars added** as an asset type (HTS fits cars): a few pool cars in council, aquaculture and rural fleets.
- **Added through HTS's existing tools:** drivers report a tyre problem from the Fleet Portal straight onto the 24/7 callout line; fleets approve planned changes (job drafted in Bookar); inspection photos live in Bookar and are referenced on every passport entry; pressure can be read by gauge or TPMS sensor (HTS's fleet plan mentions both); front/rear rotation is suggested on cars and vans when wear differs by 2 mm or more; the monthly report counts old tyres sent for recycling.
- **Not added** until Steven confirms: breakdown cover outside the Highlands, wheel balancing, any service not on the website.

## 19. Motion system and the Softr-parity layer (14 Dec 2026)

Brought in from the Softr build of CAIRN (screen recording, 14 Dec), on top of the Lovable copy in CAIRN-HTS `public/cairn/`.

**Motion rules.** Controls answer in 120 to 180 ms with `cubic-bezier(.2,0,0,1)` (`--ease-ctl`); panels and lists settle in 260 to 340 ms with `cubic-bezier(.16,1,.3,1)` (`--ease-settle`), never overshooting. Only transform, opacity, clip-path and stroke-dashoffset animate. Under reduced motion every movement stops; the count-up is skipped.
- Lead figure (first KPI of each workspace) counts up once when the section opens. The page text is always the exact figure: the rolling digits are a CSS `::after` copy drawn over it (`.is-counting`), so copy, screen readers and the figure tests never read an in-between value.
- Chart bars, the ring and small bars draw in once; sections settle in with a 45 ms stagger capped at the third item.
- Segmented switches share one highlight (`.seg-ind`) that slides between options with clip-path.
- The "Sample data" tag carries a green dot with a slow pulse. Wording stays "Sample data", never "live".

**Performance & Analytics.** Lead card holds a planned-against-callouts ring; Miles per vehicle served has paired bars; Jobs by week switches between Jobs, Planned share and Clients signed, with gridlines, "This week" marked and a crosshair tooltip (pointer or arrow keys); Extra work spotted is one card per kind of work with the vehicle outline, the count, the value and "Show the other N".

**Callout Dispatch.** Incident form steps numbered 1 to 6; Recent callouts has an All / Out of hours / Working hours filter and a strip of the last four weeks (two on a phone): filled dots for working hours, rings for out of hours.

**Fleet Assessment.** Above the vehicle table: a risk bar by tyre watch, a High / Medium / Low filter with counts, and Open all / Close all.

**Clients.** Status filter (All, Act now, To plan, All clear, with counts) working with the sector and search filters; "Export list" downloads the clients on screen as a CSV file.

**Command palette.** Actions as well as places: switch night and daylight, export the client list, generate a client proposal, save the savings scenario, start the walkthrough, run a fleet check.

## 20. Impeccable critique fixes (19 Dec 2026)

- **Headline figures** (24 px and up) use `--font-fig`: IBM Plex Sans, whose digits are already fixed-width and whose comma closes up. Plex Mono stays for tables, times, plates and small data. Never set a name in the figure font.
- **Screens lead with an answer, not a tile row.** Savings ("A managed contract saves £1,556 a year"), Analytics ("79% of jobs were planned visits, not callouts") and Clients use `.lead-h` with the figure in `.lead-n`. Supporting figures go in a `.statline` under it: figures inline in a sentence, each still tappable for how it was worked out. Callout Dispatch puts its record in a `.statline` under the title so the call in hand leads, on phones too.
- **No cards inside panels.** Items in a panel are rows or columns on the panel's surface, split by hairlines; clickable ones tint on hover.
- **Plain page ground.** No decorative grid; grids only where they measure something (map, charts).
- **Depth from offset shadows only.** No coloured halos, night mode included. A 1 px accent ring marks the selected item.
- **Zero is quiet.** A count of zero uses `--text-3`, whatever colour it would carry.
- **Estimates at their precision.** `aboutGBP()`: two significant figures from £10,000, three below.
- **Inputs never feed wrong figures.** Savings boxes snap back to the figure in use on leaving the box and say why in the Fleet profile header; Assumptions blocks Save on an empty or negative figure with the error under the field; the fleet check names registrations it could not read and why.
- **The tour ends on what waiting costs** (Fleet Portal, cost of doing nothing).

## 21. Night shift with terrain headers (19 Dec 2026) — tried and reverted

**Reverted 20 Dec 2026 at Aayan's request:** he preferred the earlier layout and styling, so the site is back to the §20 look. This section is a record of what was tried; the code is in commit b6af966 if any part is wanted back. Kept from it: no red halos on risk marks, and a solid 1 px selection ring. Also new: the light/dark switch now shows in the phone top bar.

Chosen by Aayan from three mockups (`comps/`): direction A, Night shift, with direction B's map header. It replaces the cyan-on-navy look, which read as generic and spreadsheet-like. §20's figure-font rule is superseded below; the rest of §20 stands.

**The idea.** The workshop at 2 am: diesel-black surfaces, number-plate yellow for the one thing to do, tall condensed figures, and every page header drawn from the real Highland ground the page is about.

**Themes.** Night is the default. Day shift is the same system in daylight: warm grey ground, white panels, near-black ink. The terrain band stays dark in both themes. `cairn-theme` in local storage keeps the choice.

**Colour tokens** (the override block after `.dx-sn` in `index.html`; base tokens match):
- Night: ground `#0C0F11`, sidebar `#090B0D`, panel `#13181B`, raised `#1B2226`, text `#ECEEE9` / `#AEB6B9` / `#8B969B`.
- Day: ground `#EEF0EC`, panel `#FFFFFF`, text `#101417` / `#3E4A50` / `#56636A`.
- `--act` `#F7C600` (plate yellow) with `--on-act` `#111417`: primary buttons only, one per page. The next-step link stays a quiet outlined panel.
- `--accent`: yellow at night, near-black in daylight, where yellow text would fail contrast. In daylight, `--accent-soft` is a yellow tint.
- `--series`: `#5CB8DB` night, `#1F6E8C` day. Every chart, gauge, countdown band and sparkline, so planned work never reads as a risk colour.
- Risk: night red `#FF6352`, amber `#FF9A2E`, green `#3ECB8A`; day `#C2312A`, `#9A5400`, `#1C7545`. The band always uses the night values.
- No coloured shadows or halos anywhere. Lift shadows are neutral; selection is a solid 1 px ring.

**Type.** Archivo condensed for titles and headline figures: h1 at width 72% and weight 800; lead lines (`.lead-h`) at 74% and 750; figures (`--font-fig`) at 70% and 800 with tabular digits. Plex Sans for reading, Plex Mono for plates, times and table data. In daylight the lead figure gets a yellow highlighter underline instead of yellow text.

**Terrain band** (`terrainBand()`, called from `route()`). On Fleet Assessment, Fleet Portal, Savings Forecast, Clients, Callout Dispatch and Performance & Analytics:
- **Ground.** Contours come from `data/terrain.json`, built by `tools/build-terrain-header.py` from the project's own 100 m contours (3,134 lines, 236 KB, 77 KB gzipped; cached offline by `sw.js`). Thin lines are 100 m contours; 500 m index contours are orange. Strokes don't scale.
- **Place.** HTS screens centre on the workshop (66 km across, 96 km on Clients and Analytics). The portal shows the client's own town and Dispatch the caller's location (74 km).
- **Marker.** A yellow dot sits 62% across, clear of the title and the controls. It's drawn with zero-length round-cap strokes, so it stays 10 px at any width. Phones hide it; the place line above the title names it.
- **Sidewall strip.** Embossed wide Archivo along the bottom: "HIGHLAND TYRE SERVICES / INVERGORDON IV18 0QR / 73 FLEETS / 591 VEHICLES / 24/7 CALLOUT LINE", or the client's name, vehicles, town and sector. It's drawn with CSS `content: attr(data-w)`, so it is decoration, never text, and `aria-hidden`.
- **Layout.** The band runs edge to edge of the main column using container units (`--bpad`). Its decorative layers are appended last as spans, so the header's own `:first-child` rules still target the title.
- Overview (relief hero), Live Operations (the map is the stage) and Inspections (fitter tablet) keep their own openings.

**Checks.** 28 UI tests pass; axe WCAG 2.2 AA is clean on all nine sections in both themes at 1440 px and 390 px; no section is wider than a 375 px phone; Impeccable's detector reports only the countdown tick stripes (they mark the time scale).

## 22. Scroll motion (22 Dec 2026)
On a first visit to a section, motion follows the scroll instead of all playing at load:
- **Blocks:** below the fold they rise in (22 px, 98.5% scale, 340 ms fade, 560 ms settle) as they reach the screen. Blocks side by side arrive 70 ms apart.
- **Long lists:** lists taller than the screen (Clients, Fleet Portal vehicles) reveal row by row, 24 ms apart.
- **Bars and figures:** bars inside a revealing block grow from their baseline, and its figures count up when reached.
- **Top bar:** firms up (denser glass, soft edge) once the page moves under it.
- **Overview:** the relief drifts and fades over the first screen of scroll (CSS scroll timeline, where supported).
- **When motion is off:** nothing is hidden on a revisit, a keyboard jump or with reduced motion. Only transforms and opacity move.
- **Code:** `scrollMotion()` and `srIn()` in the app; CSS under "Scroll motion".

## 23. Savings Forecast: choose a way to pay (22 Dec 2026)
- **Plan cards:** the three plans are a radio group (`[data-plan]`, arrow keys move the choice) under the answer, and the choice is kept in `SAV.plan`; the default is the lowest total. Each card shows:
  - the yearly total
  - a stacked bar of what it is made of, on one scale for all three: tyres and fitting, planned inspections, plan fee, callouts, days off the road
  - per vehicle a month and roadside failures left
  - a one-line description
  - a "Lowest total" tag on the cheapest, and a tick on the chosen one
- **Following the choice:** the headline, statline, month chart and the highlighted matrix column all follow the chosen plan.
- **Month by month in 2027:**
  - **What it shows:** the chosen plan (filled) against pay as you go, or against the cheaper contract when pay as you go is chosen (outline). It is labelled an illustration: the same yearly totals spread across the year. A contract's planned part is one monthly charge; pay as you go tyres arrive in uneven months, and failures (callouts and days off the road) land in seeded months. The seed comes from the fleet, so the chart holds still while other figures change.
  - **Interaction:** hover or tap a month for both figures. The chart is drawn at its box width, so labels stay 11 px on phones.
- "Where the money goes" is folded into the cards' bars.

## 24. Fleet Portal: the 3D vehicle (22 Dec 2026, CAIRN Spatial step 3)
- **Where:** the top of the Fleet Portal, above the cost, health and report panels. It is a dark stage in both themes, in the CAIRN Spatial colours: ground #0B0D0F, glass panels, square corners with one cut corner, dotted guide lines with a diamond node. Status colours are the app's own dark-theme risk tokens (#FF6B5E, #F5B03E, #3FCF8A), plus grey for a tyre with no reading, always with words.
- **Every vehicle, built in code:** tractor unit, rigid, tanker, 8x4 tipper, tri-axle trailer, van, pick-up, car, tractor and telehandler, each from its own axle layout. Tyre radius and width come from the tyre size (315/80 R22.5 and so on); farm and plant tyres get lugs. No brand marks anywhere.
- **Tyre state** (`tyreState()`): a red rule on that tyre, or an estimate within 0.5 mm of the legal limit, is red. Any other rule on that tyre, an estimate at the replacement point, or a chance of being due within 30 days, is amber. No reading yet is grey. Everything else is clear. It uses the same facts and forecast as every other screen.
- **Card:** estimated tread today (tap for the working, same explanation as the countdown list), the 3 measured points and date, status, the countdown in days and miles or engine hours with dates and "based on n readings", the likely range, pressure against target, tyre age, size, DOT, who checked it and when, and a button to the tyre passport.
- **Interaction:** drag to turn (sideways on a phone; vertical swipes scroll the page), pinch or wheel to zoom, tap a tyre, Nearside / Offside / From above. Choosing a tyre from the list turns the vehicle to its side. Hovering a tyre button or the card lights the tyre.
- **Strip:** every vehicle of the client, worst first, each with its worst tyre's state (or an overdue inspection).
- **Loading:** `site/vendor/cairn3d.js` (three.js r188, tree-shaken, about 160 KB gzipped) loads only when the portal opens and is cached for offline use. A drawing of the vehicle holds its place while it loads. Without WebGL, or if the file cannot load, the drawing stays and the tyre list still drives the card.
- **Source and build:** `tools/3d/cairn3d.src.js`, built by `tools/3d/build.sh`. The app itself stays plain JavaScript with no build step.

## 25. Live Operations: tags pinned to the vans (22 Dec 2026, CAIRN Spatial step 4)
- **What was already there:** the map tilts into real Highland terrain (SRTM and EU-DEM from Terrain Tiles on AWS, credited on the map), runs glow along the roads, and it falls back to a flat map on weak devices.
- **New:** a glass tag pinned to every van on the road, with a dotted guide line to the van: van and technician, where it is now, jobs done of today's total and the next job time, and the miles its run saves against separate trips (the same figure as the Runs tab).
- **Placement:** tags keep clear of every van's own label and of each other, flip sideways at the screen edge, and follow the map as it moves, tilts or runs the simulated day. Vans in the yard get no tag. Tapping a tag opens the van card.
- **Phones:** no tags. The map is too small for them over the van chips; tapping a van opens the same facts.
- Tags hide with the Vans layer and on the flat (no WebGL) map.

## 26. Overview opening camera and presenter camera (22 Dec 2026, CAIRN Spatial step 5)
- **Opening camera:** the first time the Overview opens in a session, the relief starts low and tilted over the workshop at Invergordon and pulls back to the whole Highland patch in 2.6 s, while the headline and figures arrive as before. It runs behind the content, so nothing waits for it; any tap, key, scroll or wheel ends it at once. It never plays on a revisit or with reduced motion.
- **Why not a 3D map or the lorry on the Overview:** the first screen has to show its content in under 1.5 s on a phone. Loading the map library or the 3D library there would cost that, so the camera works on the relief image already on the page, and the lorry's arrival is the Fleet Portal step of the walkthrough.
- **Presenter camera:** in the walkthrough each step moves in from the last (forward from below, back from above) in 340 ms, opacity and transform only. Nothing moves with reduced motion.

## 27. One system in HTS's colours (22 Dec 2026, CAIRN Spatial step 6)
**`DESIGN-BRIEF.md` is the current design reference.** Sections 1 to 26 are history; where they mention teal, rounded corners or `--font-fig`, they are out of date.
- **Colour:** teal is gone. Steel and charcoal carry selection, links, charts and focus; HTS red is the main action only; red, amber and green are condition only.
- **Shape and type:** square corners, one cut corner per panel, Archivo wide for headings and one big figure per panel.
- **Scenes:** the Fleet Portal and the Overview opening are dark scenes in both themes (`.scene`), with panels floating over the vehicle and the terrain.
- **Instruments:** a 32-slice tread gauge with the legal and replacement points, day ticks on the countdowns, month ticks on the forecast range, and the portal dock.
