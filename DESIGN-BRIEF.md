# CAIRN redesign brief

Read this, then only the files listed for the screen you are on. It replaces reading `DESIGN.md` (history), the old mock-ups in `comps/`, and the page itself.

## The goal
A fleet manager opens this in a sales meeting and has never seen a tyre supplier with anything like it. It should feel like $100M software: cinematic, calm, and true. Aayan's words on what he likes: one big subject fills the screen and the interface floats over it.

He has rejected two things. "Looks very generic and like a spreadsheet." And "Night shift", which went dark but stayed flat: no subject, no depth.

## Quality bar (Aayan, 22 Dec 2026)
A flagship operational command system: the calibre of Anduril Lattice, Rivian's stylised 3D vehicle screens and Territory Studio's film interfaces. Never a standard SaaS dashboard. Every edge, shadow, guide line and proportion should feel engineered, like aerospace or car instruments: restrained, high contrast, readable at a glance.

**1. The scene**
- One dominant see-through subject on a faintly lit perspective ground grid, centre or left, filling the first view edge to edge. Panels float around the edges of open space, not in columns or card grids.
- Key live figures are tethered to exact points on the subject: razor-thin angled guide lines ending in a hollow diamond or circle. Aim for two or three at once, never so many that lines cross.
- Generous dark empty space around the subject. If a panel does not help the decision on this screen, it goes below the scene or behind a tap.

**2. Material and light**
- Panels are thick smoked acrylic: dark tint, blur, one bold chamfered corner. Text on them always passes contrast.
- **Directional rim light, not a uniform border:** a razor-thin bright edge along the top and left that fades to shadow at the bottom and right. Panels have a plain 1px border today, so this is still to do. `clip-path` cuts borders and shadows off, so draw the edge as a gradient layer that follows the chamfer.
- Graphite and greyscale throughout, with soft light only under the thing that is active.

**3. Type and instruments**
- One unmistakable oversized figure per panel in the wide face, with a crisp, high-contrast label that reads in daylight.
- Readouts become instruments: tick ladders, segmented bars, curved arcs with a soft glow at the active point, a slim status strip along the top. Each one shows a real value.

**4. Colour**
- HTS red `#CD1627` is the brand and the one main action. Selection and live readouts are bright steel. Red, amber and green mean tyre or vehicle condition only, always with a shape and a word.

**5. Motion**
- One slow camera move when a scene opens, then quick answers to taps. Nothing moves with reduced motion.

**Where the bar bends**
- Inspections stays solid and high contrast: it is used outdoors in gloves.
- Lists people work from (due vehicles, countdowns, report records) stay, below the scene or one tap away, never in the first view.
- The light theme keeps bright pages; scenes stay dark in both.

References he sent, together in `docs/references/look.jpg` (open it once, first): Sogaso's Arcadia (Mars dome, cut corners, dotted leaders), Nexus AI (digital twin, big glass), Omniva (see-through car, vehicle list along the bottom). Take the principles, not the screens. Avoid their faults: tiny grey labels, invented figures, glass that hides text.

## Screens: subject, state, what is missing
| Screen | Subject | State now | Gap to close |
|---|---|---|---|
| Overview `#/pitch` | The Highland terrain | Dark scene with a camera move and one live panel | Below the opening it is ordinary sections. The lorry never appears |
| Fleet Assessment `#/check` | The prospect's own vehicles | Form beside a results list | **Biggest gap.** Planned: vehicles appear as 3D silhouettes coloured by risk, then fold into their portal. This is the climax of the pitch |
| Fleet Portal `#/portal` | The client's vehicle in 3D | Full scene: tyre card, cost, dock, vehicle strip | Refine. Only one tyre is labelled at a time. The list below the scene is still a table |
| Savings Forecast `#/savings` | The money: waiting against planning | Three plan cards, month chart, matrix | Still a page of boxes |
| Live Operations `#/map` | The Highlands in 3D with vans on it | Full-screen terrain, tags pinned to vans | Side list and bottom strip are dense and cover the map |
| Clients `#/register` | The vehicles that cannot go out | Two drawn lorries, then lists | Could use the 3D vehicles |
| Inspections `#/inspect` | The job in the technician's hands | Solid, high contrast, big targets | **Keep solid, not glass.** Used outdoors in gloves |
| Callout Dispatch `#/triage` | The stranded vehicle and the nearest van | Form, verdict, small map | Map should be the scene |
| Performance & Analytics `#/dashboard` | How much work was planned, not emergency | Headline, two charts, lists | Still cards |

## Tokens (top of `src/design/css/01-tokens-shell-components.css`)
- **Dark, also `.scene` in both themes:** `--bg #0B0D0F`, `--panel #14181A`, `--glass`, `--hair`, `--hair-strong`, `--text #F4F5F6`, `--text-2 #B0B5B7`, `--text-3 #959BA0`.
- **Light:** same names. `--accent` is HTS charcoal `#404041` there and steel `#DDE1E3` in the dark.
- **Red:** `--action #CD1627`, `--action-strong`, `--on-action`. Use `.btn.primary` once per screen.
- **Condition:** `--risk-red`, `--risk-amber`, `--risk-green`, each with `-soft`.
- **Type:** `--font-display` (Archivo), `--font-big` with `--big-weight` and `--big-stretch` for the wide figure, `--font-ui` (IBM Plex Sans), `--font-num` (IBM Plex Mono). HTS's own fonts are paid; do not add them.
- **Shape:** `--r-*` are all 0. `--cut 14px`. `.panel` draws its own cut corner; `.v3-glass` is the glass panel. Logo: `.hts-logo`.

## Files
Everything to edit is in `src/design/` (about 670 KB; do not read it all). For a screen, open its JS and CSS, plus the tokens (first 90 lines of `01`).

| Screen | JS (`src/design/js/`) | CSS (`src/design/css/`) |
|---|---|---|
| Overview, presenter | `14-overview-presenter.js` | `07-overview.css` |
| Fleet Assessment | `09-assessment.js` | `03-assessment.css` |
| Fleet Portal | `08-portal.js`, `07-vehicle-3d.js` | `12-spatial.css`, `02-portal.css` |
| Savings | `10-savings.js` | `04-savings.css`, `11-savings-plans.css` |
| Live Operations | `05-live-operations.js`, `04-map-style.js` | `08-live-operations.css` |
| Clients | `03-clients.js` | `09-workspace.css` |
| Inspections | `11-inspection.js` | `05-inspection.css` |
| Dispatch, Analytics | `12-dispatch.js`, `13-analytics.js` | `06-dispatch-analytics.css`, `09-workspace.css` |
| Shell, nav, shared | `02-shell-nav-palette.js`, `06-shared-charts.js`, `shell.html` | `01`, `09`, `10-interaction-motion.css` |

Later CSS files win over earlier ones. `10-interaction-motion.css` holds shared overrides, so search it for a class before restyling it.

**Leave alone** (blocked in `.claude/settings.json`): `src/locked/` (made-up data, forecasts, risk, route planner, map engine, fonts), `site/index.html`, `site/data/`, `site/vendor/`, `comps/`, lockfile, `node_modules/`.

**3D vehicles:** source `tools/3d/cairn3d.src.js`, built with `tools/3d/build.sh`. It needs, once: `mkdir -p /tmp/build && cd /tmp/build && npm i three@0.188.0 esbuild@0.25`. In the page: `v3Lib().then(m => m.mount(host, { baseX, onSelect, onFrame }))`, then `.load({ type, tyres, colors, selected, view })`, `.select(id)`, `.hover(id)`, `.view('nearside'|'offside'|'above')`, `.destroy()`. Types: unit, rigid, tanker, tipper, trailer, van, pickup, car, tractor, tele. `onFrame` gives each tyre's screen position, for guide lines.

## Commands
- `npm run -s join` puts `src/` together into `site/index.html`.
- `npm run -s look -- portal` saves one picture to `out/look.jpg`. Add `phone`, `light`, `full`; name several screens (`portal,map`) or `all`.
- `npm run -s verify` joins, lints and runs all 30 tests, printing only failures and totals. About 3 minutes. Run it before each commit.

## Data you can use, without opening the engine
`D` = data: `D.clients`, `D.assets`, `D.tyres`, `D.clientById`, `D.assetById`, `D.tyreById`, `D.prospects`, `D.jobs`, `D.callouts`, `D.base`.
- **Asset:** `id type typeLabel make ident reg cls tyreIds clientId inspectionDue annualUse basis lat lon`. **Tyre:** `id pos posLabel axle role model size dot newMm policyMm legalMm targetPsi readings[]`. **Reading:** `date tread[inner,centre,outer] psi cond`.
- **Forecast:** `FC.tyre(id)` gives `none n mmNow p10 p50 p90 legal50 useLeft` (days; `none` = no reading yet). `FC.asset(id)` gives `score worst why[]`. `FC.atRisk(assets, 30)` gives `total tyres vehicles rows[]`.
- **Condition:** `levelOf(assetId)` red, amber or green. `worstOf(assetId)`. `tyreState(tyre)` gives `lv` and `word`.
- **Vans and runs:** `OPS.get().vans`, `OPS.vanAt(van, crNow())`, `PLAN.get().runs` with `savedMi`, `fuelGBP`.
- **Helpers:** `n()`, `fmtGBP()`, `dShort()`, `dLong()`, `daysTxt()`, `dateIn()`, `hm()`, `esc()`, `plural()`, `plate(asset)`, `statusWord(level, text)`, `vehicleArt(type, lit, width)`, `whyBtn(key, text)` with `why(key, title, html)`, `sheet(title, sub, html)`.

## Must stay true
- **Real figures only.** Every number comes from the data above and can be tapped to show its working. Assumptions stay labelled and editable. The "Sample data" badge stays.
- **Wording:** "aligned with DVSA guidance", never "approved". No long trading history. "Technician", not "fitter". Only services HTS offers: no retreads, regrooving or lorry alignment.
- **Names:** no real HTS staff and no vehicle maker's logo or styling.
- **Access:** WCAG 2.2 AA in both themes, body text 13 px or more, 44 px targets on phones, everything reachable by keyboard, every fact in the 3D also in text.
- **Speed:** first content under 1.5 s on 4G, so the 3D and map libraries load only on screens that use them, never on the Overview's first view. Page under 1.5 MB (now 1.31 MB). A drawing stands in when there is no WebGL.
- **Offline:** works with no signal after one visit. New files must be added to `site/sw.js`.
- **Test hooks:** keep element ids and `data-` attributes when restyling; tests and links use them. Also keep the classes `.pt-cost .pv-row .ck-row .ck-res .cq-call .cr-strip .crs-k .dx-rep .dxc .lead .navlink .sv-mx .sv-sv .sv-tot .tb-job .tb-net .vt .v3-flat`.

## Known rough edges
- The green "Live" tag beside DVSA readiness sits on made-up figures. Rename or remove it.
- A few toggles and chart bars still have rounded corners.
- On phones, long section names are cut off in the top bar.
- In the light theme HTS red and the "act now" red are close. Shape separates them: solid button against mark plus word.
