# CAIRN design brief (current, 23 Dec 2026)

Read this before any design work. `DESIGN.md` and `comps/` are history; `DESIGN-PLAN.md` is how this version was reached.

## The idea
Every screen is a real place in the Highlands, in real light. The land, the sky and the vehicle are the subject. Smoked glass carries one question and one answer. Red is the one thing to press, or the one thing gone wrong.
A fleet manager should feel they have never seen a tyre supplier with anything like it: cinematic, calm and true.

## Never go back to (Aayan has rejected each one)
Spreadsheet looks. The flat "Night shift" look. Round dials. A model on a plinth. Mission-control or gaming HUD styling. Grid floors on black. See-through grey vehicles. Hatch patterns. Three equal cards. Rows or boxes of small statistics. Labels in capitals.

## The rules
1. **One subject, one figure, one action.** Each scene has one picture, one oversized figure and one red button (`.w-go`). Everything else is quiet (`.w-btn`, `.w-link`) or below the fold.
2. **Real things only.** Land is satellite and height data; vehicles are the 3D models or stills of them, in the client's own colour; every light, mark and road is a real record in the sample data.
3. **Colour.** HTS red is the action or the fault. Red, amber and green mean tyre or vehicle condition, always with a word and a shape. Nothing else is coloured.
4. **Type.** Archivo at 125% width for headings and big figures, IBM Plex Sans to read. 14 px is the smallest text on a scene. Figures are tabular.
5. **Glass.** `.w-glass`: dark tint, blur, a hairline that is bright at the top left. Square corners; the red button has one cut corner.
6. **Words.** Plain British English, sentence case, commas not dots between facts. Say "technician". "Aligned with DVSA guidance", never "DVSA approved".
7. **Motion** answers a person: a choice, a scroll, an hour dragged. Nothing loops. Reduced motion is respected.
8. **Day and dusk.** Dusk by default; the sun button changes the sky, not the words or the glass. Inspections is bright by default because it is used outdoors.
9. **Honesty.** The "Sample data" badge stays. Assumptions are labelled and can be changed. Pictures say that hills are drawn taller than life.

## The screens
| Screen | Subject | Figure or answer | Files |
|---|---|---|---|
| Overview | first light over the firths, then the yard | the promise and a number plate | `14-overview-presenter.js` |
| Fleet Assessment | the client's fleet standing in the dark yard | how many need looking at first | `09-assessment.js` |
| Fleet Portal | one vehicle in the yard, 3D | days left on one tyre | `08-portal.js`, `07-vehicle-3d.js` |
| Savings Forecast | a year as a road or a mountain range | saved a year | `10-savings.js` |
| Live Operations | the lit land and the vans on it | who goes, and when they arrive | `05-live-operations.js` |
| Clients | one light for each client | who needs work first | `03-clients.js` |
| Callout Dispatch | the land at the hour of the call | go now, or first thing | `12-dispatch.js` |
| Performance | one mark for each real job | share of work planned | `13-analytics.js` |
| Inspections | the tyre being measured | tread, on the drawn tyre | `11-inspection.js` |

All in `src/design/js/`. Styles: `src/design/css/15-world.css` (scenes), `14-live-full.css` (Live Operations), `05-inspection.css`. Edit `src/`, run `npm run join`, `node tools/lint.mjs`, then the tests.
The walkthrough is a film: no menu, the scene above, the words in the bar below (`body.presenting`). `--vh` is the height a scene may use.

## The pictures and models
- Land pictures: `tools/world/land.py`; the yard: `tools/world/yard.py`; finishing: `tools/world/grade.py`. `WORLD` in `15-scene-kit.js` holds each camera, so real places can be lit at the right spot.
- Vehicles: `tools/3d/model/` (Blender) to `site/vendor/veh/*.json`; stills: `tools/3d/stills.mjs`. The viewer: `tools/3d/cairn3d.src.js`, built with `tools/3d/build.sh`.
- The demo's host does not send visitors `.bin` files, which is why models are `.json`.

## Before showing anything
Look at it at 1440 x 900, 1280 x 720 and 390 x 844, at dusk and in daylight. Check the picture against the rules above, not against the last version. Then run the full tests: they cover contrast, layout, figures agreeing on every screen, offline, printing and memory.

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
- **Helpers:** `n()`, `fmtGBP()`, `dShort()`, `dLong()`, `daysTxt()`, `dateIn()`, `hm()`, `esc()`, `plural()`, `plate(asset)`, `statusWord(level, text)`, `vehStill({ type, clientId })`, `whyBtn(key, text)` with `why(key, title, html)`, `sheet(title, sub, html)`.

## Must stay true
- **Real figures only.** Every number comes from the data above and can be tapped to show its working. Assumptions stay labelled and editable. The "Sample data" badge stays.
- **Wording:** "aligned with DVSA guidance", never "approved". No long trading history. "Technician", not "fitter". Only services HTS offers: no retreads, regrooving or lorry alignment.
- **Names:** no real HTS staff and no vehicle maker's logo or styling.
- **Access:** WCAG 2.2 AA in both themes, body text 13 px or more, 44 px targets on phones, everything reachable by keyboard, every fact in the 3D also in text.
- **Speed:** first content under 1.5 s on 4G, so the 3D and map libraries load only on screens that use them, never on the Overview's first view. Page under 1.5 MB (now 1.24 MB). A drawing stands in when there is no WebGL.
- **Offline:** works with no signal after one visit. New files must be added to `site/sw.js`.
- **Test hooks:** keep element ids and `data-` attributes when restyling; tests and links use them. Also keep the classes `.pt-cost .pv-row .ck-row .ck-res .cq-call .cr-strip .crs-k .dx-rep .dxc .lead .navlink .sv-mx .sv-sv .sv-tot .tb-job .tb-net .vt .v3-flat`.

