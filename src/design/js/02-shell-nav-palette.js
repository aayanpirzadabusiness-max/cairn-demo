/* ---------- "How was this worked out?" ---------- */
var whyRegistry = {};
function why(key, title, html) { whyRegistry[key] = { title: title, html: html }; return key; }
function whyBtn(key, text) { return '<button class="why" data-why="' + key + '" aria-haspopup="dialog">' + text + '</button>'; }
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-why]');
  if (!b) return;
  var w = whyRegistry[b.getAttribute('data-why')];
  if (!w) return;
  e.stopPropagation();
  $('#whyTitle').textContent = w.title;
  $('#whyBody').innerHTML = w.html;
  openDialog($('#whyDialog'), b);
}, true);
function openDialog(dlg, opener) { dlg._opener = opener || document.activeElement; dlg.showModal(); }
$all('dialog').forEach(function (dlg) {
  dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
  dlg.addEventListener('close', function () { if (dlg._opener && dlg._opener.focus) dlg._opener.focus(); });
});

/* ---------- Sections (names match the summary PDF sent to HTS) ---------- */
var SECTIONS = [
  { no: 1, id: 'pitch', group: 'o', name: 'Overview', short: 'Overview', built: true },
  { no: 2, id: 'check', group: 'f', name: 'Fleet Assessment', short: 'Assess', built: true },
  { no: 4, id: 'savings', group: 'f', name: 'Savings Forecast', short: 'Savings', built: true },
  { no: 3, id: 'portal', group: 'f', name: 'Fleet Portal', short: 'Portal', built: true },
  { no: 5, id: 'map', group: 'r', name: 'Live Operations', short: 'Live Ops', built: true },
  { no: 'R', id: 'register', group: 'r', name: 'Clients', short: 'Clients', built: true },
  { no: 6, id: 'inspect', group: 'r', name: 'Inspections', short: 'Inspect', built: true },
  { no: 7, id: 'triage', group: 'r', name: 'Callout Dispatch', short: 'Dispatch', built: true },
  { no: 8, id: 'dashboard', group: 'i', name: 'Performance & Analytics', short: 'Performance', built: true }
];
var GROUPS = { o: 'Command', f: 'Client view', r: 'HTS operations', i: 'Insights' };
/* Linear "Next step" only on the client assessment journey. Operations screens use contextual deep-links instead. */
var NEXT = {
  pitch: ['check', 'Check any fleet\'s tyre risk from its registrations'],
  check: ['savings', 'What planned tyre care would save this fleet each year'],
  savings: ['portal', 'What the fleet logs into: every vehicle, every tyre, its compliance']
};
function secById(id) { return SECTIONS.filter(function (s) { return s.id === id; })[0]; }
function nextStepHTML(id) {
  var nx = NEXT[id]; if (!nx) return '';
  var s = secById(nx[0]);
  return '<nav class="next-step" aria-label="Next step"><a href="#/' + s.id + '"><span class="ns-k">Next step</span><span class="ns-t"><b>' + esc(s.name) + '</b><small>' + esc(nx[1]) + '</small></span><span class="ns-go" aria-hidden="true">→</span></a></nav>';
}
function tag(kind) { return kind === 'live' ? '<span class="tag live" title="From verified HTS readings and records">Live</span>' : '<span class="tag proj" title="Uses figures you can change in Assumptions">Projection</span>'; }
var ICON = {
  pitch: '<path d="M3 19 9 10l4 5.5L16.5 9 21 19z"/>',
  check: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M8 10.5h5M10.5 8v5"/>',
  portal: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M8 13.5h8M8 16.5h5"/>',
  savings: '<path d="M15.5 6.5a3.6 3.6 0 0 0-6.6 2V18M6.5 12.5H13M6.5 18h11"/>',
  map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
  register: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.5" cy="6.5" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="17.5" r="1"/>',
  inspect: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3"/>',
  triage: '<path d="M6.5 3.5h3l1.6 4.2-2 1.3a10.5 10.5 0 0 0 5.9 5.9l1.3-2 4.2 1.6v3a2 2 0 0 1-2.1 2A16 16 0 0 1 4.5 5.6a2 2 0 0 1 2-2.1z"/>',
  dashboard: '<path d="M4 20V11M10 20V5M16 20v-6M3 20h18"/>'
};
function navHTML() {
  return ['o', 'f', 'r', 'i'].map(function (g) {
    return '<div class="nav-grp"><span>' + GROUPS[g] + '</span></div>' + SECTIONS.filter(function (s) { return s.group === g; }).map(function (s) {
      return '<a class="navlink" href="#/' + s.id + '" data-sec="' + s.id + '" data-name="' + esc(s.name) + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[s.id] + '</svg><span class="nm">' + esc(s.name) + '</span><span class="sh" aria-hidden="true">' + esc(s.short) + '</span></a>';
    }).join('');
  }).join('');
}
function renderNav() { $('#sideNav').innerHTML = navHTML(); $('#moreNav').innerHTML = navHTML(); }

/* ---------- Router ---------- */
var VIEWS = {}, LEAVE = null;
function parseHash() {
  var h = location.hash.replace(/^#\/?/, '');
  var parts = h.split('?'), q = {};
  (parts[1] || '').split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
  return { view: parts[0] || 'pitch', q: q };
}
/* light that follows the pointer across the main buttons (DESIGN.md §17) */
(function () {
  if (!window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var q = null, ev = null;
  document.addEventListener('pointermove', function (e) {
    ev = e; if (q) return;
    q = requestAnimationFrame(function () {
      q = null; var b = ev.target && ev.target.closest ? ev.target.closest('.btn.primary') : null; if (!b) return;
      var r = b.getBoundingClientRect(); b.style.setProperty('--mx', (ev.clientX - r.left) + 'px'); b.style.setProperty('--my', (ev.clientY - r.top) + 'px');
    });
  }, { passive: true });
})();
/* ---------- Motion system (DESIGN.md §19) ----------
   Lead figures count up once when a section opens. The page always holds the exact figure: the rolling digits are a drawn copy
   over it (CSS ::after), so copy, screen readers and the figure checks never see an in-between number. */
var SEEN = {}, NAV_KEY = false;
function countLeaf(el) {
  for (var k = 0; k < el.childNodes.length; k++) {
    var c = el.childNodes[k];
    if (c.nodeType === 3 && /\d/.test(c.nodeValue)) { if (!el.children.length) return el; var w = document.createElement('span'); el.insertBefore(w, c); w.appendChild(c); return w; }
    if (c.nodeType === 1 && /\d/.test(c.textContent)) return countLeaf(c);
  }
  return el;
}
function countUp(host) {
  if (REDUCED || !host) return;
  var node = countLeaf(host), txt = node.textContent, m = txt.match(/^(\D*?)(\d[\d,]*(?:\.\d+)?)(\D*)$/);
  if (!m || node.children.length) return;
  var target = +m[2].replace(/,/g, ''), dec = (m[2].split('.')[1] || '').length, comma = m[2].indexOf(',') > -1;
  if (!isFinite(target) || target === 0) return;
  function fmt(v) { var s = v.toFixed(dec); if (comma) { var p = s.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); s = p.join('.'); } return m[1] + s + m[3]; }
  var t0 = performance.now(), dur = 760;
  node.classList.add('is-counting'); node.setAttribute('data-show', fmt(0));
  /* a no-op animation of the same length, so anything waiting on the page's animations waits for this too */
  try { node.animate([{ opacity: 1 }, { opacity: 1 }], { duration: dur }); } catch {}
  (function step(now) {
    var k = Math.min(1, (now - t0) / dur), e = k === 1 ? 1 : 1 - Math.pow(2, -10 * k);
    if (!node.isConnected) return;
    if (k < 1) { node.setAttribute('data-show', fmt(target * e)); requestAnimationFrame(step); }
    else { node.classList.remove('is-counting'); node.removeAttribute('data-show'); }
  })(t0);
}
function motionIn(v, fresh) {
  if (!fresh || REDUCED) return;
  $all('.kpis > .kpi:first-child .kpi-v, [data-count]', v).filter(function (n) { return !n.hasAttribute('data-count-wait'); }).slice(0, 4).forEach(function (n) { n.setAttribute('data-counted', ''); countUp(n); });
}
/* ---------- Scroll motion (DESIGN.md §22) ----------
   On a first visit, blocks below the fold rise in as they reach the screen (side-by-side blocks
   one after another), long lists reveal row by row, bars grow and figures count when reached.
   Nothing is hidden on a revisit, a keyboard jump or with reduced motion. Transforms only. */
var SR = { io: null };
function srIn(els, step, cap) {
  els.sort(function (a, b) { var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return (ra.top - rb.top) || (ra.left - rb.left); });
  els.forEach(function (el, i) {
    el.style.setProperty('--sr-d', Math.min(i, cap) * step + 'ms');
    el.classList.add('sr-in');
    if (el.classList.contains('sr')) $all('[data-count]:not([data-counted])', el).slice(0, 3).forEach(function (n) { n.setAttribute('data-counted', ''); countUp(n); });
    setTimeout(function () { el.classList.remove('sr', 'sr-r', 'sr-in'); el.style.removeProperty('--sr-d'); }, 900 + Math.min(i, cap) * step);
  });
}
function scrollMotion(v, fresh) {
  if (SR.io) { SR.io.disconnect(); SR.io = null; }
  if (!fresh || REDUCED || !('IntersectionObserver' in window)) return;
  var vh = window.innerHeight, fold = vh * 0.94, blocks = [], rows = [];
  var cand = $all('.pane, .panel, .kpis > .kpi, .sv-plan, section', v).filter(function (el) {
    if (el.closest('.ws-head, .page-head, .ph-hero, .tb, dialog, .next-step')) return false;
    return !el.querySelector('.pane, .panel, .kpi, .sv-plan');
  });
  cand.forEach(function (el) {
    var r = el.getBoundingClientRect();
    if (!r.height) return;
    if (r.height > vh * 1.2) { $all('tbody > tr, .vh-row, .pt-row', el).forEach(function (tr) { if (tr.getBoundingClientRect().top > fold) rows.push(tr); }); return; }
    if (r.top > fold) blocks.push(el);
  });
  if (!blocks.length && !rows.length) return;
  blocks.forEach(function (el) { el.classList.add('sr'); });
  rows.forEach(function (el) { el.classList.add('sr-r'); });
  $all('[data-count]', v).forEach(function (n) { if (n.closest('.sr')) n.setAttribute('data-count-wait', ''); });
  SR.io = new IntersectionObserver(function (es) {
    var b = [], r = [];
    es.forEach(function (e) { if (!e.isIntersecting) return; SR.io.unobserve(e.target); (e.target.classList.contains('sr') ? b : r).push(e.target); });
    if (b.length) srIn(b, 70, 3);
    if (r.length) srIn(r, 24, 9);
  }, { rootMargin: '0px 0px -6% 0px' });
  blocks.concat(rows).forEach(function (el) { SR.io.observe(el); });
}
/* the top bar firms up once the page slides under it */
(function () {
  var q = 0, on = false;
  function tick() { q = 0; var y = window.scrollY > 6; if (y !== on) { on = y; var t = $('.topbar'); if (t) t.classList.toggle('is-scrolled', y); } }
  window.addEventListener('scroll', function () { if (!q) q = requestAnimationFrame(tick); }, { passive: true });
})();

/* segmented switches: one highlight that slides between the options */
function segSync() {
  $all('.seg').forEach(function (sg) {
    var on = sg.querySelector('button[aria-pressed="true"]'); if (!sg.querySelector('button[aria-pressed]')) return;
    var ind = sg.querySelector(':scope > .seg-ind');
    if (!ind) { ind = document.createElement('i'); ind.className = 'seg-ind'; ind.setAttribute('aria-hidden', 'true'); sg.insertBefore(ind, sg.firstChild); sg.classList.add('has-ind'); }
    if (!on || !sg.offsetWidth) { ind.classList.remove('on'); return; }
    var W = ind.offsetWidth, H = ind.offsetHeight, x = on.offsetLeft - ind.offsetLeft, y = on.offsetTop - ind.offsetTop;
    ind.style.setProperty('--l', x + 'px'); ind.style.setProperty('--t', y + 'px');
    ind.style.setProperty('--r', Math.max(0, W - x - on.offsetWidth) + 'px'); ind.style.setProperty('--b', Math.max(0, H - y - on.offsetHeight) + 'px');
    ind.classList.add('on');
    if (!ind.classList.contains('ready')) requestAnimationFrame(function () { ind.classList.add('ready'); });
  });
}
var segQ = 0;
function segSoon() { if (!segQ) segQ = requestAnimationFrame(function () { segQ = 0; segSync(); }); }
new MutationObserver(function (ms) { if (ms.some(function (m) { return m.type === 'attributes' || [].some.call(m.addedNodes, function (n) { return n.nodeType === 1 && (n.matches('.seg, .seg *') || n.querySelector('.seg')); }); })) segSoon(); })
  .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed'] });
window.addEventListener('resize', segSoon, { passive: true });
function route() {
  var r = parseHash();
  var sec = SECTIONS.filter(function (s) { return s.id === r.view && s.built; })[0] || SECTIONS[0];
  if (LEAVE) { LEAVE(); LEAVE = null; }
  /* a new day began while this was open: start it, unless a walkthrough is running */
  if (CLOCK.stale && !PRES.on) { location.reload(); return; }
  CLOCK.on = null; OPS.refresh();
  /* a sheet or dialog from the last screen never stays over the next one */
  $all('dialog[open]').forEach(function (d) { try { d.close(); } catch {} });
  whyRegistry = {};
  $all('.navlink, .tab[data-sec]').forEach(function (a) { if (a.getAttribute('data-sec') === sec.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('#crumbGrp').textContent = GROUPS[sec.group]; $('#crumbName').textContent = sec.name; $('#topTitle').textContent = sec.name;
  document.title = sec.name + ' · CAIRN · Highland Tyre Services';
  $('#main').classList.toggle('stage', sec.id === 'map');
  /* the scene runs edge to edge, with the menu and the top bar floating on it */
  $('#app').classList.toggle('is-full', sec.id === 'map');
  document.body.classList.toggle('ops', sec.id === 'map' || sec.id === 'inspect');
  var ms = $('#modeSw'); if (ms) { ms.hidden = !(sec.id === 'map' || sec.id === 'inspect'); $all('a', ms).forEach(function (a) { if (a.getAttribute('data-m') === sec.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); }
  /* a fresh view element each time, so listeners from the screen just left never fire on the next one */
  var old = $('#view'), v = old.cloneNode(false); old.parentNode.replaceChild(v, old);
  if (typeof viewObs !== 'undefined') { viewObs.disconnect(); viewObs.observe(v, { childList: true, subtree: true }); }
  v.setAttribute('data-sec', sec.id);
  /* entrances play the first time a section opens this session: never on a re-render, a revisit or a keyboard jump */
  var fresh = !SEEN[sec.id] && !NAV_KEY; SEEN[sec.id] = true; NAV_KEY = false;
  /* the very first screen is simply there: nothing fades in from blank while the page is still loading */
  v.classList.toggle('first', !route.n); route.n = 1;
  v.classList.toggle('enter', fresh); clearTimeout(route.enterT); if (fresh) route.enterT = setTimeout(function () { v.classList.remove('enter'); }, 1600);
  VIEWS[sec.id](v, r.q);
  /* the presenter camera: each step moves in from the last, forward or back */
  if (PRES.on && PRES.cam && !REDUCED) { v.classList.add('cam-' + PRES.cam); setTimeout(function () { v.classList.remove('cam-fwd', 'cam-back'); }, 420); }
  PRES.cam = null;
  if (sec.id !== 'map') v.insertAdjacentHTML('beforeend', nextStepHTML(sec.id));
  scrollMotion(v, fresh); motionIn(v, fresh); segSoon();
  closeMore();
}
/* Phone tables stack into labelled rows: copy each header onto its cells */
function labelTables(root) { $all('table.stack', root).forEach(function (tb) { var hs = $all('thead th', tb).map(function (th) { return th.textContent; }); $all('tbody tr', tb).forEach(function (tr) { Array.prototype.forEach.call(tr.children, function (td, i) { if (hs[i] && !td.hasAttribute('data-l')) td.setAttribute('data-l', hs[i]); }); }); }); }
var viewObs = new MutationObserver(function () { labelTables($('#view')); }); viewObs.observe($('#view'), { childList: true, subtree: true });
window.addEventListener('hashchange', function () { route(); $('#main').focus({ preventScroll: true }); window.scrollTo(0, 0); });

/* ---------- Mobile rail ---------- */
function openMore() { $('#moreSheet').setAttribute('data-open', 'true'); $('#backdrop').setAttribute('data-open', 'true'); $('#moreBtn').setAttribute('aria-expanded', 'true'); var f = $('#moreNav .navlink'); if (f) f.focus(); }
function closeMore() { $('#moreSheet').removeAttribute('data-open'); $('#backdrop').removeAttribute('data-open'); $('#moreBtn').setAttribute('aria-expanded', 'false'); }
$('#moreBtn').addEventListener('click', function () { if ($('#moreSheet').getAttribute('data-open')) closeMore(); else openMore(); });
$('#backdrop').addEventListener('click', closeMore);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('#moreSheet').getAttribute('data-open')) { closeMore(); $('#moreBtn').focus(); } });
$('#assumeBtn').addEventListener('click', function () { assumptionsSheet(function () { route(); }); });
$('#msTour').addEventListener('click', function () { closeMore(); presenter(0); });
$('#msTheme').addEventListener('click', function () { $('#themeBtn').click(); });

/* ---------- Theme (daylight default, night option) and design direction (review only) ---------- */
(function () {
  var meta = document.querySelector('meta[name="theme-color"]');
  function syncMeta() { if (meta) meta.setAttribute('content', document.documentElement.getAttribute('data-theme') === 'light' ? '#F4F5F3' : '#0F1112'); }
  syncMeta();
  $('#themeBtn').addEventListener('click', function () {
    var light = document.documentElement.getAttribute('data-theme') === 'light';
    if (light) document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', 'light');
    store('cairn-theme', light ? 'dark' : 'light'); syncMeta();
    if (window.CAIRN_MAP_RESTYLE) window.CAIRN_MAP_RESTYLE();
  });
  
  $all('.dir-switch button').forEach(function (b) { b.addEventListener('click', function () { setDir(b.getAttribute('data-dir')); store('cairn-direction', b.getAttribute('data-dir')); }); });
  function setDir(d) {
    document.documentElement.setAttribute('data-direction', d);
    $all('.dir-switch button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-dir') === d); });
    if (window.CAIRN_MAP_RESTYLE) window.CAIRN_MAP_RESTYLE();
  }
})();

/* ---------- Connectivity ---------- */
function netState() {
  var el = $('#netState'), on = navigator.onLine && !(typeof INSP !== 'undefined' && INSP.offline);
  el.setAttribute('data-state', on ? 'online' : 'offline');
  el.querySelector('span').textContent = on ? 'Online' : 'Offline: saved on this device';
}
window.addEventListener('online', netState); window.addEventListener('offline', netState);

/* ---------- Command palette (Ctrl/Cmd + K) ---------- */
var PAL = { items: [], sel: 0 };
var palIndex = (function () {
  var idx = [];
  SECTIONS.forEach(function (s) { idx.push({ kind: 'Section', main: (s.no !== 'R' ? s.no + '. ' : '') + s.name, sub: s.built ? 'Open section' : 'Built in a later step', href: s.built ? '#/' + s.id : null, text: s.name.toLowerCase() }); });
  /* actions: things to do, not places to go */
  var onPage = function (sec, id) { return function () { var go = function () { var b = $('#' + id); if (b) b.click(); }; if (parseHash().view === sec) go(); else { location.hash = '#/' + sec; setTimeout(go, 350); } }; };
  [['Switch night and daylight display', 'Change the colours for the room you are in', function () { $('#themeBtn').click(); }, 'theme dark light night day display colour'],
   ['Export the client list', 'Download every client as a spreadsheet file (sample data)', function () { exportClients(parseHash().view === 'register' && REG.shown ? REG.shown : null); }, 'export download csv spreadsheet clients list'],
   ['Generate a client proposal', 'Savings Forecast: the three ways to pay, ready to print or save as PDF', onPage('savings', 'svProp'), 'proposal pdf print quote savings generate'],
   ['Save the savings scenario', 'Keep this fleet and these figures to compare later', onPage('savings', 'svSave'), 'save scenario savings keep compare'],
   ['Start the walkthrough', 'The five-minute guided story for a sales meeting', function () { presenter(0); }, 'tour walkthrough presenter present story meeting'],
   ['Run a fleet check', 'Fleet Assessment for a sample prospect', function () { location.hash = '#/check'; }, 'check assess prospect registrations dvsa mot']
  ].forEach(function (a) { idx.push({ kind: 'Action', main: a[0], sub: a[1], run: a[2], text: (a[0] + ' ' + a[3]).toLowerCase() }); });
  D.clients.forEach(function (c) { idx.push({ kind: 'Client', main: c.name, sub: c.segmentLabel + ' · ' + c.town + ' ' + c.district + ' · ' + c.assetIds.length + ' vehicles', href: '#/register?c=' + c.id, text: (c.name + ' ' + c.town + ' ' + c.district + ' ' + c.segmentLabel).toLowerCase() }); });
  D.assets.forEach(function (a) { var c = D.clientById[a.clientId]; idx.push({ kind: 'Vehicle', main: a.ident + ' · ' + a.make, sub: a.typeLabel + ' · ' + c.name, href: '#/register?c=' + c.id + '&a=' + a.id, text: (a.ident + ' ' + (a.reg || '').replace(/\s/g, '') + ' ' + a.make + ' ' + c.name).toLowerCase() }); });
  return idx;
})();
function palSearch(q) {
  q = q.trim().toLowerCase();
  var res;
  if (!q) res = palIndex.filter(function (i) { return i.kind === 'Section' || i.kind === 'Action'; });
  else {
    var terms = q.split(/\s+/);
    res = palIndex.filter(function (i) { return terms.every(function (t) { return i.text.indexOf(t) >= 0; }); });
    res.sort(function (a, b) { var ka = a.text.indexOf(terms[0]) === 0 ? 0 : 1, kb = b.text.indexOf(terms[0]) === 0 ? 0 : 1; return ka - kb; });
  }
  var out = [];
  ['Section', 'Action', 'Client', 'Vehicle'].forEach(function (g) { out = out.concat(res.filter(function (i) { return i.kind === g; }).slice(0, g === 'Section' ? 9 : 6)); });
  return out;
}
function palRender() {
  var list = $('#paletteList');
  if (!PAL.items.length) { list.innerHTML = '<li class="palette-empty" role="presentation">Nothing matches. Try a client name, a town, or part of a registration.</li>'; return; }
  var html = '', last = '';
  PAL.items.forEach(function (it, i) {
    if (it.kind !== last) { html += '<li class="grp" role="presentation">' + it.kind + 's</li>'; last = it.kind; }
    html += '<li role="option" id="pal-' + i + '" data-i="' + i + '" aria-selected="' + (i === PAL.sel) + '"' + (it.href || it.run ? '' : ' aria-disabled="true"') + '><div><div class="o-main">' + esc(it.main) + '</div><div class="o-sub">' + esc(it.sub) + '</div></div></li>';
  });
  list.innerHTML = html;
  $('#paletteInput').setAttribute('aria-activedescendant', 'pal-' + PAL.sel);
  var cur = $('#pal-' + PAL.sel); if (cur) cur.scrollIntoView({ block: 'nearest' });
}
function palOpen() {
  var dlg = $('#palette'); if (dlg.open) return;
  $('#paletteInput').value = ''; PAL.items = palSearch(''); PAL.sel = 0; palRender();
  openDialog(dlg); $('#paletteInput').focus();
}
function palGo(i) { var it = PAL.items[i]; if (!it || !(it.href || it.run)) return; $('#palette').close(); if (it.run) it.run(); else { NAV_KEY = location.hash !== it.href; location.hash = it.href; } }
$('#paletteInput').addEventListener('input', function (e) { PAL.items = palSearch(e.target.value); PAL.sel = 0; palRender(); });
$('#paletteInput').addEventListener('keydown', function (e) {
  if (e.key === 'ArrowDown') { PAL.sel = Math.min(PAL.items.length - 1, PAL.sel + 1); palRender(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { PAL.sel = Math.max(0, PAL.sel - 1); palRender(); e.preventDefault(); }
  else if (e.key === 'Enter') { palGo(PAL.sel); e.preventDefault(); }
});
$('#paletteList').addEventListener('click', function (e) { var o = e.target.closest('[data-i]'); if (o) palGo(+o.getAttribute('data-i')); });
$('#searchBtn').addEventListener('click', palOpen);
if (/Mac|iPhone|iPad/.test(navigator.platform || '')) $('#kbdHint').textContent = '⌘ K';
document.addEventListener('keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); palOpen(); return; }
  var tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); palOpen(); }
  var sec = SECTIONS.filter(function (s) { return String(s.no) === e.key && s.built; })[0];
  if (sec && !document.querySelector('dialog[open]')) { NAV_KEY = location.hash !== '#/' + sec.id; location.hash = '#/' + sec.id; }
});

/* ---------- Shared: the needs-action numbers, each with its working ---------- */
function registerActionWhys() {
  ISSUE_ORDER.forEach(function (k) {
    var assets = Object.keys(FACTS.assetsFlagged[k]).length;
    why('iss-' + k, ISSUE[k].title, '<p>' + esc(ISSUE[k].d) + '</p><p>Counted from the latest HTS reading of every tyre (or the inspection calendar for overdue visits), as at ' + dLong(D.meta.today) + '.</p><table><tr><td>Tyres or checks</td><td>' + n(FACTS.counts[k]) + '</td></tr><tr><td>Vehicles affected</td><td>' + n(assets) + '</td></tr></table>');
  });
  why('need-now', 'Vehicles that need action now', '<p>A vehicle needs action now when any tyre breaks a fixed safety rule at its latest reading: over 10 years old on an HGV front steer axle, within 0.5 mm of the legal tread limit, or sidewall damage recorded.</p><table>' +
    ['steer10', 'legal', 'bulge'].map(function (k) { return '<tr><td>' + ISSUE[k].short + '</td><td>' + n(Object.keys(FACTS.assetsFlagged[k]).length) + '</td></tr>'; }).join('') + '<tr><td><b>Vehicles (counted once)</b></td><td>' + n(FACTS.redAssets.length) + '</td></tr></table>');
  why('on-schedule', 'Inspections on schedule', '<p>A vehicle is on schedule when its next safety inspection date has not passed. The interval comes from each client\'s operator licence (6 to 10 weeks in this demo). New clients get their first inspection within 3 weeks of signing.</p><table><tr><td>On schedule</td><td>' + n(FACTS.onSchedule) + '</td></tr><tr><td>Overdue</td><td>' + n(D.assets.length - FACTS.onSchedule) + '</td></tr><tr><td>All vehicles</td><td>' + n(D.assets.length) + '</td></tr><tr><td>Share on schedule</td><td>' + Math.round(100 * FACTS.onSchedule / D.assets.length) + '%</td></tr></table>');
}

