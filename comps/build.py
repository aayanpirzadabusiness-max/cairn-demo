# Builds three direction comps of the Fleet Portal top from the real CAIRN content.
# Output: comps/a-night-shift.html, comps/b-survey-map.html, comps/c-granite-gorse.html
import pathlib, re
D = pathlib.Path(__file__).parent
FONTS = (D / 'fonts.css').read_text()
NAV = (D / 'nav.html').read_text()
CONT = (D / 'contours-ross.svg').read_text()
ART = (D / 'art.svg').read_text().replace('width="96" height="31"', 'width="300" height="98"', 1).replace('<g class="wheel-g">', '<g class="wheel-g lit">', 1).replace('aria-label="Vehicle outline"', 'aria-label="SY73 ABT, axle 1 nearside lit"')
CONT = re.sub(r'<svg ', '<svg class="contours" aria-hidden="true" ', CONT, count=1)

ICON = {
 'search': '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8"/></svg>',
 'sliders': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
 'sun': '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>',
 'check': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
 'menu': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
}

ROWS = [  # from the live portal, soonest first
 ('SY73 ABT', 'Axle 1 nearside', 'Michelin X Multi Z2', 1, 'now', 'replace on next visit', 0.03),
 ('SW21 BPB', 'Axle 2 nearside outer', 'Goodyear KMAX D Gen-2', 2, 'now', 'replace on next visit', 0.05),
 ('C139308', 'Axle 3 nearside', 'Michelin X Multi T2', 1, 'now', 'replace on next visit', 0.06),
 ('SW21 BPB', 'Axle 1 offside', 'Michelin X Multi Z2', 2, '30 days', '13 Jan · 7,836 miles', 0.25),
 ('C693692', 'Axle 2 nearside', 'Michelin X Multi T2', 1, '30 days', '13 Jan · 4,653 miles', 0.27),
]

def top(extra=''):
    return f'''<header class="top"><button class="icon m-only" aria-label="Menu">{ICON['menu']}</button>
  <div class="crumb"><span>Client view</span><span class="sep" aria-hidden="true">/</span><b>Fleet Portal</b></div>
  <div class="top-r"><span class="pill"><i></i>Sample data</span><span class="pill d-only"><i class="on"></i>Online</span>
  <button class="search">{ICON['search']}<span class="d-only">Search clients, vehicles, sections</span><kbd class="d-only">Ctrl K</kbd></button>
  <button class="ghost d-only">{ICON['sliders']}Assumptions</button><button class="icon" aria-label="Switch display">{ICON['sun']}</button></div></header>'''

def head_actions():
    return '''<div class="acts"><label class="sel"><span>Viewing as</span><select><option>Ardvane Haulage Ltd (17)</option></select></label>
      <button class="btn report">Report a tyre problem</button></div>'''

def head_meta():
    return '''<p class="meta"><span>Haulier, Invergordon</span><span>HTS client since 19 Oct 2026</span><span>DVSA readiness <b class="fig">82%</b>, 14 of 17 vehicles ready</span></p>'''

def hero(btn='btn primary'):
    return f'''<section class="hero" aria-label="Cost of doing nothing">
      <p class="lbl">Cost of doing nothing, next 30 days</p>
      <p class="big"><span class="cur">£</span>8,970</p>
      <p class="say">8 tyres on 7 vehicles could fail on the road. Changed on a planned HTS visit instead: <b>£3,460</b>.</p>
      <div class="soon">{ART}<p><b>Soonest</b> SY73 ABT, HGV tractor unit 6x2: axle 1 nearside, replace on the next visit</p></div>
      <div class="split" aria-label="What the £8,970 is made of"><i class="s1"></i><i class="s2"></i></div>
      <p class="split-l"><span><i class="s1"></i>Tyres and fitting</span><span><i class="s2"></i>Callouts and days off the road</span></p>
      <button class="{btn}">Approve the 8 tyre changes, about £3,460</button>
      <a class="lnk" href="#">Change the figures behind this</a></section>'''

def health(bar):
    return f'''<section class="panel health" aria-label="Fleet health"><h2>Fleet health</h2>
      <div class="rag"><div class="zero"><b>0</b><span>act now</span></div><div class="am"><b>6</b><span>to plan</span></div><div class="gr"><b>11</b><span>all clear</span></div></div>
      {bar}
      <dl><div><dt>Tyres due in the next 90 days</dt><dd><b class="fig">17</b> most likely, of 114 tyres</dd></div>
      <div><dt>Inspections on schedule</dt><dd><b class="fig">82%</b> next HTS visit 15 Dec 2026</dd></div></dl></section>'''

def report():
    doc = '''<svg class="doc" viewBox="0 0 120 150" aria-hidden="true"><rect class="sheet" x="1" y="1" width="118" height="148" rx="4"/><rect class="band" x="1" y="1" width="118" height="20" rx="4"/>
      <path class="ln" d="M12 34h70M12 44h52M12 60h96M12 68h96M12 76h80M12 92h96M12 100h62"/><g class="qr"><rect x="84" y="112" width="24" height="24" rx="2"/><path d="M88 116h5v5h-5zM99 116h5v5h-5zM88 127h5v5h-5zM96 124h3v3h-3zM100 128h4v4h-4z"/></g></svg>'''
    return f'''<section class="panel report" aria-label="Compliance report"><h2>Compliance report</h2>{doc}
      <p class="mon">November 2026</p><p class="sub">3 records · fingerprint e6ee 3996</p><p class="ok">{ICON['check']}Verified: no changes since issue</p></section>'''

def countdown(row_fn, axis):
    rows = ''.join(row_fn(*r) for r in ROWS)
    return f'''<section class="panel count" aria-label="Tyre countdown"><div class="count-h"><h2>Tyre countdown</h2><p>Soonest first. The bar is the likely range; the dot is most likely.</p></div>
      {axis}<ol>{rows}</ol></section>'''

def page(name, title, css, body_top, head_in_band, hero_html, health_html, count_html, phone_note=''):
    head = f'''<section class="head"><div><h1>Ardvane Haulage Ltd</h1>{head_meta()}</div>{head_actions()}</section>'''
    main = (body_top.replace('{HEAD}', head) if head_in_band else body_top + head)
    html = f'''<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · CAIRN direction</title><style>{FONTS}
*{{box-sizing:border-box}} button,select{{font:inherit;color:inherit}} h1,h2,p,dl,dd,ol{{margin:0}} ol{{list-style:none;padding:0}}
.app{{display:grid;grid-template-columns:248px minmax(0,1fr);grid-template-rows:60px auto;min-height:100vh}}
.side{{grid-row:1/3;padding:14px 12px;display:flex;flex-direction:column;gap:6px}}
.side-brand{{display:flex;align-items:center;gap:10px;text-decoration:none;color:inherit;padding:4px 6px 14px}}
.hts-mark{{width:34px;height:34px;flex:none}} .bt b{{display:block;font-size:14px}} .bt small{{font-size:12px}}
.side-nav{{display:grid;gap:2px}} .nav-grp span{{display:block;font-size:12px;padding:14px 10px 6px}}
.navlink{{display:flex;align-items:center;gap:12px;height:38px;padding:0 10px;border-radius:8px;text-decoration:none;font-size:14px}}
.navlink svg{{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}}
.top{{display:flex;align-items:center;gap:16px;padding:0 28px}} .crumb{{display:flex;gap:8px;font-size:14px}} .top-r{{margin-left:auto;display:flex;align-items:center;gap:10px}}
.pill{{display:inline-flex;align-items:center;gap:7px;height:30px;padding:0 12px;border-radius:999px;font-size:12.5px;font-weight:600}} .pill i{{width:7px;height:7px;border-radius:50%}}
.search{{display:inline-flex;align-items:center;gap:10px;height:38px;padding:0 10px 0 12px;border-radius:9px;font-size:13.5px;cursor:pointer}}
.search svg,.ghost svg,.icon svg,.ok svg{{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}}
kbd{{font:500 11px/1 "IBM Plex Mono",monospace;padding:4px 6px;border-radius:5px}}
.ghost{{display:inline-flex;align-items:center;gap:8px;height:38px;padding:0 12px;border-radius:9px;font-size:13.5px;font-weight:600;cursor:pointer}}
.icon{{display:inline-grid;place-items:center;width:38px;height:38px;border-radius:9px;cursor:pointer}}
main{{padding:0 32px 40px;min-width:0}}
.head{{display:flex;align-items:flex-end;justify-content:space-between;gap:24px}}
.meta{{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:14px;margin-top:8px}}
.acts{{display:grid;gap:10px;min-width:300px}} .sel{{display:grid;gap:5px;font-size:12.5px;font-weight:600}} .sel select{{height:44px;border-radius:10px;padding:0 12px;font-size:15px}}
.btn{{display:inline-flex;align-items:center;justify-content:center;height:46px;border-radius:10px;border:0;font-weight:600;font-size:15px;cursor:pointer;padding:0 18px}}
.grid{{display:grid;gap:18px;grid-template-columns:1.25fr 1fr .78fr;margin-top:22px}}
.hero{{grid-row:span 2;display:flex;flex-direction:column}} .big{{font-variant-numeric:tabular-nums lining-nums}}
.soon{{display:flex;align-items:flex-end;gap:18px;margin-top:22px}} .soon svg{{flex:none;width:260px;height:auto;overflow:visible}} .soon p{{font-size:13.5px;max-width:26ch}}
.vehicle-art .body{{fill:none;stroke:currentColor;stroke-width:1.4;stroke-linejoin:round;stroke-linecap:round}} .vehicle-art .detail{{fill:none;stroke:currentColor;stroke-width:.9;opacity:.5}} .vehicle-art .ground{{stroke:currentColor;opacity:.3}} .vehicle-art .wheel{{stroke:currentColor;stroke-width:1.4}} .vehicle-art .rim{{fill:none;stroke:currentColor;stroke-width:.8;opacity:.55}} .vehicle-art .hub{{fill:currentColor;opacity:.6}} .vehicle-art .lit .wheel{{stroke-width:2.4}}
.split{{display:flex;gap:3px;height:10px;margin-top:20px}} .split i{{display:block;border-radius:3px}} .split .s1{{flex:3.46}} .split .s2{{flex:5.51}}
.split-l{{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px;margin-top:9px}} .split-l i{{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:7px;vertical-align:-1px}}
.hero .btn{{margin-top:auto}} .lnk{{font-size:14px;font-weight:600;margin-top:14px}}
.panel h2{{font-size:15px;font-weight:600}} .rag{{display:grid;grid-template-columns:repeat(3,1fr);margin-top:14px}} .rag span{{display:block;font-size:13px}}
.health dl{{display:grid;gap:12px;margin-top:18px}} .health dt{{font-size:12.5px}} .health dd{{font-size:14px}}
.report{{display:flex;flex-direction:column}} .doc{{width:112px;margin:12px 0 14px}} .mon{{font-weight:600}} .sub{{font-size:13px;margin-top:2px}} .ok{{display:flex;gap:6px;align-items:center;font-size:13px;font-weight:600;margin-top:6px}}
.count{{grid-column:2/4}} .count-h{{display:flex;justify-content:space-between;align-items:baseline;gap:16px}} .count-h p{{font-size:12.5px}}
.count li{{display:grid;grid-template-columns:96px minmax(0,1.35fr) minmax(0,1fr) 140px;align-items:center;gap:16px;padding:11px 0}}
.plate{{font:700 13px/1 "IBM Plex Mono",monospace;letter-spacing:.02em;padding:6px 7px;border-radius:4px;background:#F7C600;color:#111;justify-self:start;white-space:nowrap}}
.pos b{{display:block;font-size:14px;font-weight:600}} .pos small{{font-size:12.5px}}
.when{{text-align:right}} .when b{{display:block}} .when small{{font-size:12px}}
.m-only{{display:none}}
@media (max-width:700px){{ .soon{{flex-direction:column;align-items:flex-start}} .soon svg{{width:220px}} .app{{grid-template-columns:1fr;grid-template-rows:56px auto}} .side,.d-only{{display:none}} .m-only{{display:inline-grid}}
  .top{{padding:0 12px;gap:10px}} .crumb span{{display:none}} main{{padding:0 16px 32px}} .head{{flex-direction:column;align-items:stretch}} .acts{{min-width:0}}
  .grid{{grid-template-columns:1fr;gap:14px}} .hero{{grid-row:auto}} .count{{grid-column:auto}} .count-h{{flex-direction:column}}
  .count li{{grid-template-columns:auto 1fr auto;gap:6px 12px}} .count li .track,.count li .tread{{grid-column:1/-1;grid-row:3}} .when{{grid-column:3;grid-row:1/3}} }}
{css}</style></head><body class="{name}"><div class="app"><aside class="side">{NAV}</aside>{top()}
<main>{main}<div class="grid">{hero_html}{health_html}{report()}{count_html}</div></main></div></body></html>'''
    (D / f'{name}.html').write_text(html)

# ---------------- A. Night shift ----------------
A_CSS = '''
:root{--ground:#0C0F11;--side:#080A0C;--cab:#13181B;--rubber:#1B2226;--line:#242C31;--chalk:#ECEEE9;--chalk2:#AEB6B9;--chalk3:#7D888D;
 --plate:#F7C600;--red:#FF5A47;--amber:#FF9A2E;--green:#3ECB8A;--cond:68%}
body{margin:0;background:var(--ground);color:var(--chalk);font:400 15px/1.5 "IBM Plex Sans","Plex Sans Fallback",system-ui,sans-serif}
.side{background:var(--side);border-right:1px solid var(--line)} .bt small,.nav-grp span{color:var(--chalk3)} .navlink{color:var(--chalk2)}
.navlink[aria-current]{background:var(--rubber);color:var(--plate)} .hts-mark rect:first-child{fill:#1B2226}
.top{border-bottom:1px solid var(--line)} .crumb span{color:var(--chalk3)} .pill{background:var(--rubber);color:var(--chalk2)} .pill i{background:var(--plate)} .pill i.on{background:var(--green)}
.search,.ghost,.icon{background:var(--rubber);border:1px solid var(--line);color:var(--chalk2)} kbd{background:var(--cab);color:var(--chalk3)}
/* signature: the sidewall. Raised rubber lettering carrying the fleet's own sizes and codes */
.wall{margin:0 -32px 26px;height:52px;background:#101417;border-bottom:1px solid #1A2024;overflow:hidden;white-space:nowrap;display:flex;align-items:center}
.wall span{font:800 16px/1 Archivo,sans-serif;font-stretch:125%;letter-spacing:.24em;color:#1C2327;text-shadow:0 1px 0 rgba(255,255,255,.075),0 -1px 0 rgba(0,0,0,.85);padding-left:32px}
.wall span em{font-style:normal;margin:0 42px;color:#20282D}
h1{font:800 60px/1 Archivo,sans-serif;font-stretch:var(--cond);letter-spacing:-.005em}
.meta{color:var(--chalk2)} .meta .fig{color:var(--amber)} .sel{color:var(--chalk3)} .sel select{background:var(--rubber);border:1px solid var(--line)}
.btn.report{background:var(--chalk);color:#0C0F11}
.hero{background:var(--cab);border:1px solid var(--line);border-radius:14px;padding:28px 30px 26px}
.lbl{font-size:14px;font-weight:600;color:var(--chalk2)}
.big{font:800 168px/.86 Archivo,sans-serif;font-stretch:var(--cond);letter-spacing:-.02em;color:var(--amber);margin:16px 0 14px}
.big .cur{font-size:.5em;vertical-align:.62em;margin-right:4px;color:var(--chalk3)}
.say{font-size:16px;color:var(--chalk2);max-width:44ch} .say b{color:var(--chalk)}
.soon{color:var(--chalk2)} .soon b{color:var(--chalk);margin-right:6px} .vehicle-art .wheel{fill:var(--cab)} .vehicle-art .lit .wheel{stroke:var(--amber);fill:rgba(255,154,46,.18)} .vehicle-art .lit .rim,.vehicle-art .lit .hub{stroke:var(--amber);fill:var(--amber)} .vehicle-art .lit .rim{fill:none}
.split .s1{background:#3A454B} .split .s2{background:var(--amber)} .split-l{color:var(--chalk3)} .split-l .s1{background:#3A454B} .split-l .s2{background:var(--amber)}
.btn.primary{background:var(--plate);color:#111;height:58px;font-size:16px;margin-top:28px}
.lnk{color:var(--plate)}
.panel{background:var(--cab);border:1px solid var(--line);border-radius:14px;padding:20px 22px}
.panel h2{color:var(--chalk)}
.rag b{display:block;font:800 72px/.95 Archivo,sans-serif;font-stretch:var(--cond);font-variant-numeric:tabular-nums}
.rag .zero b{color:#46525A} .rag .am b{color:var(--amber)} .rag .gr b{color:var(--green)} .rag span{color:var(--chalk3)}
/* the status bar is a strip of tread blocks */
.tread{display:flex;gap:4px;height:16px;margin-top:14px} .tread i{display:block;background:repeating-linear-gradient(90deg,currentColor 0 9px,transparent 9px 12px)}
.tread .am{flex:6;color:var(--amber)} .tread .gr{flex:11;color:var(--green)}
.health dt{color:var(--chalk3)} .health dd{color:var(--chalk2)} .health .fig{font:800 24px Archivo;font-stretch:var(--cond);color:var(--chalk);margin-right:4px}
.doc .sheet{fill:#1B2226;stroke:#2E383E} .doc .band{fill:#252E33} .doc .ln{stroke:#3A464D;stroke-width:3;stroke-linecap:round} .doc .qr rect{fill:#ECEEE9} .doc .qr path{fill:#111}
.sub{color:var(--chalk3)} .ok{color:var(--green)}
.count-h p{color:var(--chalk3)} .count li{border-top:1px solid var(--line)} .pos small{color:var(--chalk3)}
.track{position:relative;height:6px;border-radius:3px;background:#20282C} .track .rng{position:absolute;top:0;bottom:0;border-radius:3px;background:rgba(255,154,46,.3)} .track .dot{position:absolute;top:50%;width:13px;height:13px;margin:-6.5px 0 0 -6.5px;border-radius:50%;background:var(--amber);border:2px solid var(--cab)}
.when b{font:800 26px/1 Archivo,sans-serif;font-stretch:var(--cond);color:var(--amber)} .when b.later{color:var(--chalk)} .when small{color:var(--chalk3)}
@media (max-width:700px){ .wall{margin:0 -16px 18px;height:40px} .wall span{font-size:12px;padding-left:16px} h1{font-size:44px} .big{font-size:112px} }
'''
def a_row(plate, pos, model, n, when, sub, f):
    later = when != 'now'
    rng = f'left:{max(0,(f-0.03))*100:.0f}%;width:{(0.09 if later else 0.06)*100:.0f}%'
    return f'''<li><span class="plate">{plate}</span><span class="pos"><b>{pos}</b><small>{model} · based on {n} {"reading" if n==1 else "readings"}</small></span>
      <span class="track"><i class="rng" style="{rng}"></i><i class="dot" style="left:{f*100:.0f}%"></i></span>
      <span class="when"><b class="{'later' if later else ''}">{'Now' if not later else when}</b><small>{sub}</small></span></li>'''
WALL = '<div class="wall" aria-hidden="true"><span>ARDVANE HAULAGE<em></em>315/80 R22.5<em></em>385/55 R22.5<em></em>DOT 3116<em></em>INVERGORDON IV18<em></em>17 VEHICLES<em></em>114 TYRES<em></em>TUBELESS RADIAL</span></div>'
page('a-night-shift', 'Night shift', A_CSS, WALL, False, hero(),
     health('<div class="tread" aria-hidden="true"><i class="am"></i><i class="gr"></i></div>'), countdown(a_row, ''))

# ---------------- B. Survey map ----------------
B_CSS = '''
:root{--loch:#0E2B3B;--loch2:#163C50;--paper:#F2F5F3;--sheet:#FFFFFF;--ink:#13232D;--ink2:#455760;--ink3:#66777F;--rule:#D5DDDD;
 --contour:#B8622A;--red:#C4392A;--amber:#A86A0E;--green:#2C7A52}
body{margin:0;background:var(--paper);color:var(--ink);font:400 15px/1.5 "IBM Plex Sans","Plex Sans Fallback",system-ui,sans-serif}
.side{background:var(--loch);color:#E7F0F3} .bt small,.nav-grp span{color:#8FB0BE} .navlink{color:#C4D8DF}
.navlink[aria-current]{background:#1C4A61;color:#fff} .hts-mark rect:first-child{fill:#163C50}
.top{background:var(--sheet);border-bottom:1px solid var(--rule)} .crumb span{color:var(--ink3)} .pill{background:#E8EEED;color:var(--ink2)} .pill i{background:var(--contour)} .pill i.on{background:var(--green)}
.search,.ghost,.icon{background:var(--sheet);border:1px solid var(--rule);color:var(--ink2)} kbd{background:#EEF2F1;color:var(--ink3)}
main{padding-top:0}
/* signature: the client's own ground. 100 m contours around Invergordon from the project's elevation data, depot marked */
.band{position:relative;margin:0 -32px;padding:30px 32px 26px;background:var(--loch);color:#fff;overflow:hidden;min-height:236px;display:flex;flex-direction:column;justify-content:flex-end}
.band .contours{position:absolute;inset:-40px 0 auto auto;width:100%;height:calc(100% + 120px);-webkit-mask-image:linear-gradient(90deg,transparent 14%,#000 46%);mask-image:linear-gradient(90deg,transparent 14%,#000 46%)}
.band .contours path{fill:none;stroke:#6FA7BD;stroke-width:.9;opacity:.42} .band .contours path.c-idx{stroke:var(--contour);stroke-width:1.6;opacity:.95}
.band .contours .depot path{fill:#F2C230;stroke:none;opacity:1}
.band .head{position:relative} .band h1{font:600 52px/1.05 Archivo,sans-serif;font-stretch:104%;letter-spacing:-.01em}
.band .meta{color:#BFD5DE} .band .meta .fig{color:#fff} .band .sel{color:#BFD5DE} .band .sel select{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.25)}
.band .btn.report{background:#fff;color:var(--loch)}
.gridref{position:absolute;top:22px;right:32px;display:flex;align-items:center;gap:14px;font:500 12px/1 "IBM Plex Mono",monospace;color:#BFD5DE}
.gridref .tri{width:12px;height:11px;fill:#F2C230} .scale{display:flex;height:6px;width:65px;border:1px solid #BFD5DE} .scale i{flex:1} .scale i:nth-child(odd){background:#BFD5DE}
.hero{background:var(--sheet);border:1px solid var(--rule);border-radius:4px;padding:26px 28px}
.lbl{font-size:14px;font-weight:600;color:var(--ink2)}
.big{font:600 132px/.9 Archivo,sans-serif;font-stretch:96%;letter-spacing:-.03em;color:var(--ink);margin:16px 0 14px}
.big .cur{font-size:.48em;vertical-align:.7em;margin-right:6px;color:var(--contour)}
.say{font-size:16px;color:var(--ink2);max-width:44ch} .say b{color:var(--ink)}
.soon{color:var(--ink2)} .soon b{color:var(--ink);margin-right:6px} .vehicle-art .wheel{fill:#fff} .vehicle-art .lit .wheel{stroke:var(--amber);fill:rgba(168,106,14,.14)} .vehicle-art .lit .rim,.vehicle-art .lit .hub{stroke:var(--amber);fill:var(--amber)} .vehicle-art .lit .rim{fill:none}
.split .s1{background:#9DB2B8} .split .s2{background:var(--contour)} .split-l{color:var(--ink3)} .split-l .s1{background:#9DB2B8} .split-l .s2{background:var(--contour)}
.btn.primary{background:var(--loch);color:#fff;height:54px;margin-top:26px} .lnk{color:var(--loch)}
.panel{background:var(--sheet);border:1px solid var(--rule);border-radius:4px;padding:20px 22px}
.rag b{display:block;font:600 60px/1 Archivo,sans-serif;font-variant-numeric:tabular-nums}
.rag .zero b{color:#A3B0B5} .rag .am b{color:var(--amber)} .rag .gr b{color:var(--green)} .rag span{color:var(--ink3)}
.seg{display:flex;gap:3px;height:8px;margin-top:14px} .seg i{display:block;border-radius:2px} .seg .am{flex:6;background:var(--amber)} .seg .gr{flex:11;background:var(--green)}
.health dt{color:var(--ink3)} .health dd{color:var(--ink2)} .health .fig{font:600 22px Archivo;color:var(--ink);margin-right:4px}
.doc .sheet{fill:#F7F9F8;stroke:#C9D3D3} .doc .band{fill:var(--loch)} .doc .ln{stroke:#C9D3D3;stroke-width:3;stroke-linecap:round} .doc .qr rect{fill:var(--ink)} .doc .qr path{fill:#fff}
.sub{color:var(--ink3)} .ok{color:var(--green)}
.count-h p{color:var(--ink3)} .count li{border-top:1px solid var(--rule)} .pos small{color:var(--ink3)}
/* the countdown axis is a map scale bar */
.axis{display:grid;grid-template-columns:96px minmax(0,1.35fr) minmax(0,1fr) 140px;white-space:nowrap;gap:16px;margin:14px 0 4px;font:500 11px/1 "IBM Plex Mono",monospace;color:var(--ink3)}
.axis .bar{grid-column:3;display:grid;grid-template-columns:repeat(4,1fr);gap:0} .axis .bar span{border-top:5px solid var(--ink);padding-top:5px} .axis .bar .end{text-align:right} .axis .bar span:nth-child(even){border-top-color:#C9D3D3}
.track{position:relative;height:5px;background:#E4EAEA} .track .rng{position:absolute;top:0;bottom:0;background:rgba(168,106,14,.35)} .track .dot{position:absolute;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--amber);border:2px solid #fff;box-shadow:0 0 0 1px var(--amber)}
.when b{font:600 22px/1 Archivo,sans-serif;color:var(--amber)} .when b.later{color:var(--ink)} .when small{color:var(--ink3)}
@media (max-width:700px){ .band .contours{-webkit-mask-image:none;mask-image:none} .band .contours path{opacity:.3} .band .contours .depot{display:none} .scale,.gridref .d-only{display:none!important} .band{margin:0 -16px;padding:56px 16px 20px;min-height:0} .gridref{left:16px;right:auto;top:18px} .band h1{font-size:38px} .big{font-size:96px} .axis{display:none} }
'''
def b_row(plate, pos, model, n, when, sub, f):
    later = when != 'now'
    return f'''<li><span class="plate">{plate}</span><span class="pos"><b>{pos}</b><small>{model} · based on {n} {"reading" if n==1 else "readings"}</small></span>
      <span class="track"><i class="rng" style="left:{max(0,f-0.03)*100:.0f}%;width:{(0.09 if later else 0.06)*100:.0f}%"></i><i class="dot" style="left:{f*100:.0f}%"></i></span>
      <span class="when"><b class="{'later' if later else ''}">{'Now' if not later else when}</b><small>{sub}</small></span></li>'''
B_AXIS = '<div class="axis" aria-hidden="true"><span></span><span></span><span class="bar"><span>Today</span><span></span><span></span><span class="end">90 days</span></span></div>'
BAND = f'''<div class="band">{CONT}<div class="gridref" aria-hidden="true"><svg class="tri" viewBox="0 0 12 11"><path d="M6 0 12 11H0Z"/></svg><span>HTS depot · NH 70 69</span><span class="scale d-only"><i></i><i></i><i></i><i></i></span><span class="d-only">5 km</span></div>{{HEAD}}</div>'''
page('b-survey-map', 'Survey map', B_CSS, BAND, True, hero(),
     health('<div class="seg" aria-hidden="true"><i class="am"></i><i class="gr"></i></div>'), countdown(b_row, B_AXIS))

# ---------------- C. Granite and gorse ----------------
C_CSS = '''
:root{--granite:#E2E0DB;--granite2:#D3D0CA;--slab:#F5F4F1;--peat:#211D1A;--peat2:#544D47;--peat3:#736B64;--heather:#4B2C5C;--heather2:#6C4A80;--heatherpale:#E9DFEE;
 --gorse:#F2B705;--red:#B3362B;--amber:#9A5F05;--green:#4B7A3C;--wide:116%}
body{margin:0;background:var(--granite);color:var(--peat);font:400 15px/1.5 "IBM Plex Sans","Plex Sans Fallback",system-ui,sans-serif}
.side{background:#D7D4CE;border-right:1px solid var(--granite2)} .bt small,.nav-grp span{color:var(--peat3)} .navlink{color:var(--peat2)}
.navlink[aria-current]{background:var(--heather);color:#fff} .hts-mark rect:first-child{fill:var(--heather)}
.crumb span{color:var(--peat3)} .pill{background:var(--slab);color:var(--peat2)} .pill i{background:var(--heather2)} .pill i.on{background:var(--green)}
.search,.ghost,.icon{background:var(--slab);border:1px solid var(--granite2);color:var(--peat2)} kbd{background:var(--granite);color:var(--peat3)}
.head{margin-top:20px} h1{font:800 56px/1 Archivo,sans-serif;font-stretch:var(--wide);letter-spacing:-.02em}
.meta{color:var(--peat2)} .meta .fig{color:var(--heather)} .sel{color:var(--peat3)} .sel select{background:var(--slab);border:1px solid var(--granite2)}
.btn.report{background:var(--peat);color:#fff}
.hero{background:var(--heather);color:#F3ECF6;border-radius:22px;padding:30px 32px 28px}
.lbl{font-size:14px;font-weight:600;color:#D9C8E1}
.big{font:800 128px/.9 Archivo,sans-serif;font-stretch:var(--wide);letter-spacing:-.035em;color:var(--gorse);margin:18px 0 16px}
.big .cur{font-size:.5em;vertical-align:.64em;margin-right:6px;color:#D9C8E1}
.say{font-size:16px;color:#E3D6EA;max-width:44ch} .say b{color:#fff}
.soon{color:#D9C8E1} .soon b{color:#fff;margin-right:6px} .vehicle-art .wheel{fill:var(--heather)} .vehicle-art .lit .wheel{stroke:var(--gorse);fill:rgba(242,183,5,.2)} .vehicle-art .lit .rim,.vehicle-art .lit .hub{stroke:var(--gorse);fill:var(--gorse)} .vehicle-art .lit .rim{fill:none}
.split .s1{background:#8E6FA1} .split .s2{background:var(--gorse)} .split-l{color:#D9C8E1} .split-l .s1{background:#8E6FA1} .split-l .s2{background:var(--gorse)}
.btn.primary{background:var(--gorse);color:var(--peat);height:58px;border-radius:14px;font-size:16px;margin-top:28px} .lnk{color:#fff}
.panel{background:var(--slab);border-radius:22px;padding:22px 24px}
.rag b{display:block;font:800 62px/1 Archivo,sans-serif;font-stretch:var(--wide);font-variant-numeric:tabular-nums}
.rag .zero b{color:#B5AEA7} .rag .am b{color:var(--amber)} .rag .gr b{color:var(--green)} .rag span{color:var(--peat3)}
.seg{display:flex;gap:4px;height:10px;margin-top:14px} .seg i{display:block;border-radius:5px} .seg .am{flex:6;background:var(--amber)} .seg .gr{flex:11;background:var(--green)}
.health dt{color:var(--peat3)} .health dd{color:var(--peat2)} .health .fig{font:800 22px Archivo;font-stretch:var(--wide);color:var(--peat);margin-right:4px}
.doc .sheet{fill:#fff;stroke:var(--granite2)} .doc .band{fill:var(--heather)} .doc .ln{stroke:var(--granite2);stroke-width:3;stroke-linecap:round} .doc .qr rect{fill:var(--peat)} .doc .qr path{fill:#fff}
.sub{color:var(--peat3)} .ok{color:var(--green)}
.count-h p{color:var(--peat3)} .count li{border-top:1px solid var(--granite2)} .pos small{color:var(--peat3)}
/* signature: each tyre's remaining life drawn as its tread, worn down to what is left */
.tread{display:flex;align-items:stretch;gap:5px;height:30px;max-width:220px} .tread i{flex:1;border-radius:3px 3px 0 0;background:linear-gradient(to top,currentColor var(--left),color-mix(in oklab,currentColor 14%,transparent) var(--left))}
.tread.now{color:var(--amber)} .tread.later{color:var(--peat2)}
.tread i.worn{opacity:.18}
.when b{font:800 24px/1 Archivo,sans-serif;font-stretch:var(--wide);color:var(--amber)} .when b.later{color:var(--peat)} .when small{color:var(--peat3)}
@media (max-width:700px){ h1{font-size:40px} .big{font-size:92px} .hero,.panel{border-radius:18px} }
'''
def c_row(plate, pos, model, n, when, sub, f):
    later = when != 'now'
    # tread depth left: replacement point is 3 mm of 16 mm new; "now" rows sit at about 3.3 mm, 30-day rows about 4.6 mm
    left = 0.22 if not later else 0.31
    blocks = ''.join(f'<i style="--left:{left*100:.0f}%"></i>' for _ in range(9))
    return f'''<li><span class="plate">{plate}</span><span class="pos"><b>{pos}</b><small>{model} · based on {n} {"reading" if n==1 else "readings"}</small></span>
      <span class="tread {'later' if later else 'now'}" aria-hidden="true">{blocks}</span>
      <span class="when"><b class="{'later' if later else ''}">{'Now' if not later else when}</b><small>{sub}</small></span></li>'''
page('c-granite-gorse', 'Granite and gorse', C_CSS, '', False, hero(),
     health('<div class="seg" aria-hidden="true"><i class="am"></i><i class="gr"></i></div>'), countdown(c_row, ''))
print('built')
