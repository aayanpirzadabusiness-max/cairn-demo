import json, math, re
css0=open('/home/claude/cairn-demo/src/design/css/01-tokens-shell-components.css').read(); head=open('/home/claude/cairn-demo/src/locked/00-head-and-fonts.html').read(); logo=re.search(r'--hts-logo-on-dark:\s*(url\([^)]*\))',head+css0).group(1)
geo=json.load(open('/tmp/w/ref/fine.json'))['geometry']['coordinates']; P=json.load(open('/tmp/w/ref/proj.json'))
km=lambda a,b:math.hypot((a[0]-b[0])*59.9,(a[1]-b[1])*111.3); L=[0]
for a,b in zip(geo,geo[1:]): L.append(L[-1]+km(a,b))
F=[x/L[-1] for x in L]; D0,D1=13*60+10,15*60+30; clk=lambda m:'%d:%02d'%(int(m)//60,int(m)%60)
i0=next(i for i,p in enumerate(P) if 0<=p[0]<1560 and 0<p[1]<900 and F[i]>.55); vis=P[i0:]; S=[0]
for a,b in zip(vis,vis[1:]): S.append(S[-1]+math.hypot(a[0]-b[0],a[1]-b[1]))
near=lambda c:min(range(len(geo)),key=lambda i:km(geo[i],c))
pl=[('Kyle of Lochalsh',(-5.713,57.283),(-12,36),'end'),('Broadford',(-5.911,57.243),(-16,5),'end'),('Sligachan',(-6.172,57.290),(-14,-6),'end')]; tags=[]
for n,c,(dx,dy),an in pl: i=near(c); x,y=P[i]; tags.append(dict(n=n,x=round(x,1),y=round(y,1),dx=dx,dy=dy,an=an,f=F[i],t=clk(D0+F[i]*(D1-D0)))); print(tags[-1])
ex,ey=P[-1]; print('end',ex,ey,'visible from',F[i0],clk(D0+F[i0]*140))
d='M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in vis)
X=lambda m:246+(m-13*60)/(18*60-13*60)*760
V=[('Van 1','Alasdair Matheson',D0,D1),('Van 3','',16*60-154,16*60),('Van 2','',17*60+43-265,17*60+43)]
lanes=''.join(f'<g class="ln{" best" if i==0 else ""}" transform="translate(0 {42+i*27})"><text x="0" y="5" class="nm">{n}</text>'+(f'<text x="46" y="5" class="sf">{w}</text>' if w else '')+f'<path d="M{X(a):.1f} 0H{X(b):.1f}" class="bk"/><path d="M{X(a):.1f} 0H{X(b):.1f}" class="fg" data-a="{a}" data-b="{b}" pathLength="1"/><g class="ar" data-b="{b}"><circle cx="{X(b):.1f}" cy="0" r="{5 if i==0 else 3.5}"/><text x="{X(b)+13:.1f}" y="5">{clk(b)}</text></g></g>' for i,(n,w,a,b) in enumerate(V))
hrs=''.join(f'<text x="{X(h*60):.1f}" y="10" text-anchor="middle" class="sf">{h}:00</text><path d="M{X(h*60):.1f} 20V112" class="hr"/>' for h in range(13,19))
tg=''.join(f'<g class="tag" data-f="{t["f"]:.4f}"><circle cx="{t["x"]}" cy="{t["y"]}" r="4.2"/><text x="{t["x"]+t["dx"]}" y="{t["y"]+t["dy"]}" text-anchor="{t["an"]}"><tspan class="tm">{t["t"]}</tspan><tspan dx="7">{t["n"]}</tspan></text></g>' for t in tags)
html=f'''<!doctype html><meta charset="utf-8"><style>
@font-face{{font-family:A;src:url(npm/x-fontsource-variable-archivo-5.3.1.tgz/package/files/archivo-latin-standard-normal.woff2);font-weight:100 900;font-stretch:62% 125%}}@font-face{{font-family:X;src:url(npm/x-fontsource-variable-ibm-plex-sans-5.3.1.tgz/package/files/ibm-plex-sans-latin-wght-normal.woff2);font-weight:100 700}}
*{{box-sizing:border-box;margin:0}}body{{width:1440px;height:900px;overflow:hidden;background:#070B10;color:#F1F5F7;font:400 15px/1.45 X;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;position:relative}}
.l{{position:absolute;inset:0;width:1440px;height:900px}}.shade{{position:absolute;inset:0;background:linear-gradient(90deg,rgba(7,11,16,.72),rgba(7,11,16,.30) 27%,rgba(7,11,16,0) 44%),linear-gradient(0deg,rgba(7,11,16,.97),rgba(7,11,16,.90) 13%,rgba(7,11,16,.42) 22%,rgba(7,11,16,0) 32%),linear-gradient(180deg,rgba(7,11,16,.55),rgba(7,11,16,0) 14%),radial-gradient(70% 75% at 58% 45%,rgba(7,11,16,0) 60%,rgba(7,11,16,.45))}}
.sf{{color:#AFBCC5;fill:#AFBCC5}}header{{position:absolute;left:48px;right:48px;top:26px;height:32px;display:flex;align-items:center;gap:34px;font-size:15px}}header i{{width:126px;height:28px;background:{logo} left center/contain no-repeat;margin-right:22px}}header a{{color:#C3CED6}}header a.on{{color:#fff;font-weight:600}}header em{{flex:1}}
h1{{position:absolute;left:45px;top:92px;font:300 76px/1 A;letter-spacing:-.035em;white-space:nowrap}}h1 b{{font-weight:300;color:#FF5A5F;margin-left:.22em;display:inline-block;min-width:2.6em}}.sub{{position:absolute;left:48px;top:180px;font-size:17px;color:#D3DCE2}}
.card{{position:absolute;left:48px;top:252px;width:330px;padding:20px 22px 18px;background:linear-gradient(180deg,rgba(38,47,55,.58),rgba(17,23,29,.66));backdrop-filter:blur(22px) saturate(1.15);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 0 0 1px rgba(255,255,255,.055)}}.card h2{{font:500 21px/1.2 X}}.card p{{font-size:14px;margin-top:3px}}.card .pic{{position:relative;height:176px;margin:8px -8px 0}}.card .pic img{{position:absolute;left:-6px;top:-8px;width:322px}}
.card dl{{display:grid;grid-template-columns:auto 1fr;gap:7px 18px;font-size:14px;margin-top:12px}}.card dd{{text-align:right;margin:0}}
.rt text{{font:500 15px X;fill:#fff;paint-order:stroke;stroke:rgba(7,11,16,.75);stroke-width:4px;stroke-linejoin:round}}.rt .tm{{font-weight:600}}.rt .tag circle{{fill:#FFE9E4;stroke:#FF4650;stroke-width:2}}.rt .end text{{font-size:17px;font-weight:600}}
.day{{position:absolute;left:48px;top:762px;width:1090px;height:124px;overflow:visible;font:400 14px X;fill:#fff}}.day .nm{{font-weight:600}}.day path.hr{{stroke:rgba(255,255,255,.12);stroke-width:1}}.day path{{fill:none;stroke-width:3;stroke-linecap:round}}.day .bk{{stroke:rgba(255,255,255,.10)}}.day .fg{{stroke:#7E8D98;stroke-dasharray:1 2}}.day .best .fg{{stroke:#FF4650;stroke-width:4}}.day .ar circle{{fill:#A9B6BF}}.day .best .ar circle{{fill:#FF4650;stroke:#FFE0DC;stroke-width:2}}.day .ar text{{font-weight:500;fill:#C6D0D7}}.day .best .ar text{{font-size:16px;font-weight:600;fill:#fff}}.day path.now{{stroke:rgba(255,255,255,.75);stroke-width:1}}
.act{{position:absolute;right:48px;top:762px;width:226px}}.act div{{height:52px;background:#D31A2B;font:600 17px/52px X;text-align:center;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,0 100%)}}.act p{{font-size:14px;margin-top:10px;color:#D3DCE2;line-height:1.5}}
</style><img class="l" src="A.png"><svg class="l" viewBox="0 0 1440 900"><defs><filter id="bl"><feGaussianBlur stdDeviation="7"/></filter><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="1440" height="900"><path id="rev" d="{d}" pathLength="1" fill="none" stroke="#fff" stroke-width="46" stroke-dasharray="1 2" stroke-linejoin="round" filter="url(#bl)"/></mask><radialGradient id="g"><stop offset="0" stop-color="#FFE6DF" stop-opacity=".95"/><stop offset=".22" stop-color="#FF6A66" stop-opacity=".6"/><stop offset="1" stop-color="#FF3340" stop-opacity="0"/></radialGradient></defs><image href="B.png" width="1440" height="900" mask="url(#m)"/><path id="way" d="{d}" fill="none"/></svg><div class="shade"></div>
<svg class="l rt" viewBox="0 0 1440 900">{tg}<g class="end"><circle id="ping" cx="{ex:.1f}" cy="{ey:.1f}" r="12" fill="none" stroke="#FF5A5F" stroke-width="1.6"/><circle cx="{ex:.1f}" cy="{ey:.1f}" r="7" fill="#FF3B47" stroke="#fff" stroke-width="2"/><text x="{ex+20:.1f}" y="{ey-14:.1f}"><tspan>15:30</tspan><tspan dx="7" style="font-weight:500">Portree</tspan></text></g><circle id="tip" r="26" fill="url(#g)"/></svg>
<header><i></i><a>Overview</a><a>Client view</a><a class="on">Operations</a><a>Insights</a><em></em><span class="sf">Tue 22 Dec, 13:05</span><span class="sf">Sample data</span></header>
<h1>Portree<b id="clock">15:30</b></h1><p class="sub" id="sub">Van 1 gets there first, by the A87.</p>
<section class="card" id="card"><h2>YX18 HRX</h2><p class="sf">Mhorlaig Freight Lines, tractor unit 6x2</p><div class="pic"><img src="lorry-red.png"></div><dl><dt class="sf">Reported</dt><dd>Puncture, losing air</dd><dt class="sf">Stopped</dt><dd>Somewhere safe, loaded</dd><dt class="sf">Take</dt><dd>315/80 and 385/55 R22.5</dd></dl></section>
<svg class="day" viewBox="0 0 1090 124">{hrs}{lanes}<path id="now" class="now" d="M0 18V112"/></svg>
<div class="act" id="act"><div id="btn">Send Van 1</div><p id="cost">£231 for the callout.<br>Moves four stops to tomorrow.</p></div>
<script>
const q=(s)=>document.querySelector(s),Q=(s)=>[...document.querySelectorAll(s)],cl=(x)=>Math.max(0,Math.min(1,x)),io=(x)=>{{x=cl(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}},ou=(x)=>1-Math.pow(1-cl(x),3);
const F0={F[i0]:.5f},D0={D0},D1={D1},way=q('#way'),LEN=way.getTotalLength(),FV={json.dumps([round(f,5) for f in F[i0:]])},SV={json.dumps([round(s/S[-1],5) for s in S])};
const alongScreen=(f)=>{{if(f<=FV[0])return 0;let i=FV.findIndex((x)=>x>=f);if(i<1)return i?1:0;const k=(f-FV[i-1])/(FV[i]-FV[i-1]||1);return SV[i-1]+k*(SV[i]-SV[i-1])}};
const clock=(t)=>t<1.0?D0:t<1.7?D0+(13*60+10+{F[i0]:.5f}*140-D0)*ou((t-1)/.7):t<4.2?(D0+{F[i0]:.5f}*140)+(D1-D0-{F[i0]:.5f}*140)*((x)=>x*x*(3-2*x))((t-1.7)/2.5):t<4.35?D1:D1+(18*60-10-D1)*io((t-4.35)/1.3);
window.at=(t)=>{{const m=clock(t),f=cl((m-D0)/(D1-D0)),s=alongScreen(f);
q('#rev').style.strokeDashoffset=1-s;q('#m').style.opacity=1;const p=way.getPointAtLength(LEN*s),tip=q('#tip');tip.setAttribute('cx',p.x);tip.setAttribute('cy',p.y);tip.style.opacity=(s>0&&s<1)?1:Math.max(0,s?1-(t-4.2)/.3:0);
const c=Math.min(m,D1);q('#clock').textContent=Math.floor(c/60)+':'+String(Math.floor(c%60)).padStart(2,'0');
Q('.tag').forEach((g)=>{{const o=ou((f-+g.dataset.f)*22);g.style.opacity=o;g.style.transform=`translateY(${{(1-o)*6}}px)`}});
q('.end text').style.opacity=ou((t-4.15)/.3);const pg=(t*.7)%1;q('#ping').setAttribute('r',9+pg*24);q('#ping').style.opacity=(1-pg)*.9;
Q('.fg').forEach((e)=>{{e.style.strokeDashoffset=1-cl((m-e.dataset.a)/(e.dataset.b-e.dataset.a))}});Q('.ar').forEach((e)=>{{e.style.opacity=m>=+e.dataset.b-.5?1:0}});
const x=246+(m-780)/300*760;q('#now').setAttribute('transform',`translate(${{x}} 0)`);q('#now').style.opacity=(t>1&&t<5.65)?.8:Math.max(0,1-(t-5.65)/.3)*(t>1?.8:0);
const k=ou((t-5.0)/.45);q('#card').style.opacity=k;q('#card').style.transform=`translateX(${{(1-k)*-14}}px)`;const a=ou((t-5.35)/.4);q('#act').style.opacity=a;
const h=ou((t-.25)/.5);q('h1').style.opacity=h;q('.day').style.opacity=ou((t-.55)/.5);q('#sub').style.opacity=ou((t-4.2)/.35);
q('.shade').style.opacity=1;document.body.style.setProperty('--x',0);
const sent=t>=7.4;q('#btn').style.transform=(t>7.25&&t<7.4)?'scale(.98)':'';q('#btn').textContent=sent?'Van 1 is on its way':'Send Van 1';q('#btn').style.background=sent?'rgba(255,255,255,.14)':'#D31A2B';q('#sub').textContent=sent?'Van 1 is on its way. Mhorlaig Freight Lines has the arrival time.':'Van 1 gets there first, by the A87.';
if(sent){{const r=(((t-7.4)/2.1)%1),pp=way.getPointAtLength(LEN*io(r));tip.setAttribute('cx',pp.x);tip.setAttribute('cy',pp.y);tip.style.opacity=.9*Math.sin(Math.PI*r)}}}};at(+(new URLSearchParams(location.search).get('t')||6.5));</script>'''
open('/tmp/w/ref/screen.html','w').write(html)
