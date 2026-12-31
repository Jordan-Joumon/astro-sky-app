/* Astro Sky App: the main screens in the cleaner style (v40).
   Tonight, Weather, Moon, Milky Way and Events are drawn here; the calculations stay in sky.js. */
(function () {
  const A = window.App, S = window.Sky, C = A.C, { $, $$, sheet, closeSheet, go, toast, short } = A, T = S.fmtT, H = 3600e3, MU = 4 * H;
  const TB = d => window.Lang && Lang.fr ? T(d) : T(d).replace(/\u00a0([ap]m)$/, '<i class="ap">$1</i>'), TR = (a, c) => { const x = T(a), y = T(c); if (window.Lang && Lang.fr) return x + ' –<br>' + y; return x.slice(-2) === y.slice(-2) ? x.slice(0, -3) + ' – ' + y : x + ' – ' + y; }; // big times get a small am or pm
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const GREEN = '#3DD68C', AMBER = '#F2B544', RED = '#E6504D', ORANGE = '#F09D51';
  const colScore = v => v >= 60 ? GREEN : v >= 30 ? AMBER : RED;            // objects and events
  const colNight = v => v == null ? '#A9AFBC' : v >= 80 ? GREEN : v >= 50 ? AMBER : RED; // night and weather
  const im = (n, c = 'ic') => `<img class="${c}" src="assets/i/${n}.svg" alt="">`, ai = n => `<span class="ai ai-${n}" aria-hidden="true"></span>`;
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s, pc = v => v == null ? '–' : Math.round(v) + '%';
  const WAY = { N: 'north', S: 'south', E: 'east', W: 'west', NE: 'north-east', NW: 'north-west', SE: 'south-east', SW: 'south-west' };
  const way = az => WAY[['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round((((az % 360) + 360) % 360) / 45) % 8]];
  const openMap = u => (window.openSkyMap || (x => location.href = x))(u);
  const span = ms => { const m = Math.max(1, Math.round(ms / 6e4)), h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}` : m === 1 ? '1 minute' : m + ' minutes'; };
  // the night to show: after sunrise it is already the coming night
  function theNight(loc) { const now = new Date(), nt = S.night(loc, now); return nt.sunrise && now > nt.sunrise ? S.night(loc, new Date(+now + 7 * H)) : nt; }

  // ---------- shared parts ----------
  const NAV = [['Tonight', 'Tonight', 'tonight'], ['Weather', 'Weather', 'weather'], ['SkyMap', 'Sky Map', ''], ['Moon', 'Explore', 'explore'], ['Community', 'Community', 'community']];
  const TAB = { Tonight: 0, Weather: 1, LightMap: 1, ClearSky: 1, Moon: 3, MilkyWay: 3, Events: 3, EventDetail: 3, Community: 4, Forum: 4, Contest: 4, Profile: 4, Thread: 4, Photo: 4, Settings: 4, MyTonight: 0, PhotoGuide: 3, ContestAdmin: 4 };
  const navHtml = name => NAV.map(([h, n, i], k) => i ? `<a href="#/${h}"${TAB[name] === k ? ' aria-current="page"' : ''}><img src="assets/i/${i}.svg" alt="">${n}</a>` : `<a class="map" href="#/SkyMap"><span><i class="ai ai-sky-map mono" aria-hidden="true"></i></span>${n}</a>`).join('');
  const EXP = [['Moon', 'Moon'], ['MilkyWay', 'Milky Way'], ['Planets', 'Planets'], ['Events', 'Events']], COM = [['Community', 'Feed'], ['Forum', 'Forum'], ['Contest', 'Contest'], ['Profile', 'Profile']];
  const tabs = (list, on) => `<nav class="c-tabs" aria-label="Pages">${list.map(([h, n]) => `<a href="#/${h}"${h === on ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
  const head = t => `<header class="c-head"><div><h1>${t}</h1><div class="c-where"><button class="c-loc" data-loc aria-label="Change place, now ${esc(short(S.getLoc().n))}"><span><img src="assets/i/location.svg" alt=""><b>${esc(short(S.getLoc().n))}</b><svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="#F09D51" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 1l4 4 4-4"/></svg></span></button><i data-clock></i></div></div>
    <div class="c-tools">${t === 'Tonight' ? `<a class="c-ib" href="#/MyTonight" aria-label="Customise this page">${im('view-options')}</a>` : ''}<button class="c-ib" aria-label="Notifications">${ai('notification')}<span data-badge style="display:none"></span></button><div aria-label="Display mode"></div></div></header>`;
  const h2 = (t, sub) => `<h2>${t}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}`;
  const row = (icon, t, s, href, attr = '') => `<a class="row" href="${href}" ${attr}>${icon}<span><b>${t}</b><small>${s}</small></span></a>`;
  // every screen: same flat bottom bar and the same underlined tabs
  function shell(root, name) {
    const n = $('nav[aria-label="Sections"]', root); if (n) { n.className = 'cnav'; n.removeAttribute('style'); n.innerHTML = navHtml(name); }
    if (root.classList.contains('cl')) return;
    const old = $$('div', root).find(d => d.children.length === 4 && [...d.children].every((a, i) => a.tagName === 'A' && a.getAttribute('href') === '#/' + COM[i][0]));
    if (old) { const w = document.createElement('div'); w.style.cssText = 'position:absolute;left:0;right:0;top:72px'; w.innerHTML = tabs(COM, name); old.replaceWith(w); }
  }
  // draws a page and wires what every page has
  let ticks = [];
  function page(root, name, title, html, tabList) {
    ticks = []; const st = document.documentElement.scrollTop;
    root.innerHTML = `<main>${title ? head(title) : ''}${tabList ? tabs(tabList, name) : ''}${html}</main><nav aria-label="Sections"></nav>`;
    shell(root, name); modes(root);
    const l = $('[data-loc]', root); if (l) l.onclick = A.placePicker;
    ticks.push(() => { const c = $('[data-clock]', root); if (c) c.textContent = S.fmtHead(new Date()).replace(' · ', ', '); });
    badge(root); tick(); if (st && root.dataset.kept) document.documentElement.scrollTop = st; root.dataset.kept = 1;
  }
  function modes(root) { const g = $('[aria-label="Display mode"]', root); if (!g) return;
    g.innerHTML = '<button type="button" style="height:44px;display:flex;align-items:center"><img alt="" style="height:30px;width:auto;display:block"></button>'; const b = g.firstChild, i = b.firstChild;
    const paint = () => { const n = document.body.classList.contains('night'); i.src = `assets/i/${n ? 'night' : 'day'}-mode.svg`; b.setAttribute('aria-label', n ? 'Red night mode on: switch to day mode' : 'Day mode: switch to red night mode'); };
    b.onclick = () => { const n = !document.body.classList.contains('night'); document.body.classList.toggle('night', n); A.store.set('night', n); paint(); }; paint(); }
  async function badge(root) { const b = $('[data-badge]', root); if (!b || !window.Notifs) return; try { const n = await Notifs.count(); b.textContent = n > 9 ? '9+' : n; b.style.display = n ? '' : 'none'; } catch (e) {} }
  // the phone clock drives the page: times and countdowns move on by themselves, and the page is drawn again when the night changes or after a break
  let drawn = Date.now();
  const tick = () => ticks.forEach(f => { try { f(new Date()); } catch (e) { console.error('tick', e); } });
  setInterval(tick, 15e3);
  const LIVE = /^#\/(Tonight|Weather|Moon|MilkyWay|Events)?(\?|$)/, idle = () => document.getElementById('sheet').hidden && !document.hidden;
  function refresh(max) { if (Date.now() - drawn > max && idle() && LIVE.test(location.hash) && $('#view .cl')) { drawn = Date.now(); const y = scrollY; Promise.resolve(A.route()).then(() => setTimeout(() => scrollTo(0, y), 60)); } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); refresh(10 * 6e4); } });
  setInterval(() => refresh(30 * 6e4), 6e4);
  const screen = (name, fn) => { C[name] = async (root, q) => { drawn = Date.now(); await fn(root, q || {}); }; };
  // forecast: at once if it is on the phone, else the page shows first and fills in
  const soon = p => Promise.race([p.then(v => [v], () => [null]), new Promise(r => setTimeout(() => r(null), 180))]);
  async function withWeather(root, draw) {
    const p = A.wx(S.getLoc()), first = await soon(p); draw(first ? first[0] : null, !first);
    if (!first) { const w = await p.catch(() => null); if (root.isConnected) draw(w, false); }
  }
  const nightAvg = (w, nt) => { const s = w && nt.sunset && nt.sunrise ? S.between(w, nt.sunset, nt.sunrise) : []; const a = k => s.length ? S.avg(s, k) : null; return { s, cc: a('cc'), rh: a('rh'), wind: a('wind') }; };
  const nightScore = (loc, nt, n) => S.score({ cloud: n.cc, moonIllum: nt.moon.illum, moonUpFrac: nt.moon.upFrac, darkH: nt.darkH, bortle: loc.b, rh: n.rh });
  // rise and set around the best moment of the night
  function riseSet(body, obs, at) { const f = (d, t) => { try { const r = S.A.SearchRiseSet(body, obs, d, new Date(t), 1.2); return r && r.date; } catch (e) { return null; } }; const set = f(-1, +at); return { set, rise: set && f(+1, +set - 22 * H) }; }

  // sub page: back arrow and title
  const bar = (t, right = '') => `<header class="s-bar"><button data-back aria-label="Back"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button><h1>${t}</h1>${right}</header>`;
  const goBack = f => () => { if (history.length > 1) history.back(); else go(f); };
  const at2 = (root, q) => { const el = q.s && $(`[data-at="${q.s}"]`, root); if (el) setTimeout(() => el.isConnected && window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 12, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }), 260); };
  // calendar in the app colours: tap the month or the year to jump to any date
  function pickDate(cur, onPick, title = 'Choose a date') {
    let { y, m, d } = cur, mode = 'd'; const ar = p => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
    sheet(`<h3>${title}</h3><div data-cal></div>`, c => { const box = $('[data-cal]', c);
      const draw = () => { const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); d = Math.min(d, n); let g = '';
        if (mode === 'd') g = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span>${x}</span>`).join('') + '<i></i>'.repeat(lead) + Array.from({ length: n }, (_, i) => `<button data-v="${i + 1}" aria-pressed="${i + 1 === d}" aria-label="${i + 1} ${MON[m]} ${y}">${i + 1}</button>`).join('');
        else if (mode === 'm') g = MON.map((t, i) => `<button data-v="${i}" aria-pressed="${i === m}">${t}</button>`).join('');
        else g = Array.from({ length: 12 }, (_, i) => y - 4 + i).map(t => `<button data-v="${t}" aria-pressed="${t === y}">${t}</button>`).join('');
        box.innerHTML = `<div class="dp-h"><button data-s="-1" aria-label="Previous">${ar('M15 6l-6 6 6 6')}</button><div><button data-md="m" aria-pressed="${mode === 'm'}" aria-label="Choose the month">${MON[m]}</button><button data-md="y" aria-pressed="${mode === 'y'}" aria-label="Choose the year">${y}</button></div><button data-s="1" aria-label="Next">${ar('M9 6l6 6-6 6')}</button></div><div class="dp-g ${mode === 'd' ? '' : 'w'}">${g}</div><button class="sh-btn" data-ok>Show ${d} ${MON[m]} ${y}</button>`;
        $$('[data-s]', box).forEach(b => b.onclick = () => { const k = +b.dataset.s; if (mode === 'y') y += 12 * k; else if (mode === 'm') y += k; else { const t = new Date(Date.UTC(y, m + k, 1)); y = t.getUTCFullYear(); m = t.getUTCMonth(); } y = Math.max(1900, Math.min(2100, y)); draw(); });
        $$('[data-md]', box).forEach(b => b.onclick = () => { mode = mode === b.dataset.md ? 'd' : b.dataset.md; draw(); });
        $$('[data-v]', box).forEach(b => b.onclick = () => { const v = +b.dataset.v; if (mode === 'd') d = v; else { if (mode === 'm') m = v; else y = v; mode = 'd'; } draw(); });
        $('[data-ok]', box).onclick = () => { closeSheet(); onPick({ y, m, d }); }; }; draw(); });
  }

  // ---------- Tonight ----------
  let picked = null, pickedOn = '';
  function arc(nt, best, now) {
    const t0 = +nt.sunset, t1 = +nt.sunrise, f = t => Math.max(0, Math.min(1, (t - t0) / (t1 - t0))), P = (k, r) => { const a = Math.PI * (1 - k); return [180 + r * Math.cos(a), 205 - r * Math.sin(a)].map(v => v.toFixed(1)); };
    const seg = (a, b, c, w) => b - a < .004 ? '' : `<path d="M${P(a, 150)} A150 150 0 0 1 ${P(b, 150)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
    let s = seg(0, 1, '#33445E', 3) + (best[0] ? seg(f(+best[0]), f(+best[1]), ORANGE, 8) : '');
    for (let h = Math.ceil((t0 + MU) / H); h * H - MU < t1; h++) { const k = f(h * H - MU), hh = ((h % 24) + 24) % 24; if (hh % 2 || k < .06 || k > .94) continue; const [x, y] = P(k, 169); s += `<text x="${x}" y="${+y + 4}" text-anchor="middle" fill="#A9AFBC" font-size="11" font-family="Montserrat">${S.fmtH(hh)}</text>`; }
    if (+now > t0 && +now < t1) { const [x, y] = P(f(+now), 150); s += `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="${ORANGE}" stroke-width="3"/>`; }
    return `<svg viewBox="0 0 360 230" role="img" aria-label="Night from sunset ${T(nt.sunset)} to sunrise ${T(nt.sunrise)}${best[0] ? `, best from ${T(best[0])} to ${T(best[1])}` : ''}">${s}</svg>`;
  }
  // ---------- widgets of the Tonight page: each one exists in Large (L) and Small (S); the choice stays on the phone ----------
  const CHEV = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#8D93A1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const wh = (t, href, sub) => `<a class="wg-h" href="${href}"><h2>${t}</h2>${CHEV}</a>${sub ? `<p class="sub">${sub}</p>` : ''}`;
  const tile = (name, href, body, pic = '') => `<a class="wg-t" href="${href}">${pic}<small>${name}</small>${body}</a>`;
  const rbs = (a, b, c) => `<span class="wg-3"><i>Rises</i><b>${T(a)}</b><i>Best</i><b class="or">${T(b)}</b><i>Sets</i><b>${T(c)}</b></span>`;
  const daysTo = d => { const key = x => Date.parse(new Date(+x + MU).toISOString().slice(0, 10)); return Math.round((key(d) - key(new Date())) / 864e5); }, inDays = d => { const n = daysTo(d); return n <= 0 ? 'Tonight' : n === 1 ? 'Tomorrow' : `In ${n} days`; };
  const dm = d => S.fmtDate(d, { day: 'numeric', month: 'short' }), wdm = d => S.fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
  const darker = loc => { const rod = /Rodrigues/.test(loc.n), b = Math.max(1, Math.min(9, Math.round(loc.b))), km = p => Math.hypot((p.lat - loc.lat) * 111, (p.lon - loc.lon) * 111 * Math.cos(loc.lat * Math.PI / 180)); const l = S.PLACES.filter(p => p.m && /Rodrigues/.test(p.n) === rod && p.b < b).map(p => ({ p, km: km(p) })).sort((x, y) => x.km - y.km), c = l.find(x => x.p.b <= b - 2 && x.km < 45) || l[0]; return { b, c, min: c && Math.max(5, Math.round(c.km * 1.6)) }; };
  const bort = b => `<span class="wg-b" style="background:${IslandMap.colorAt(b)};color:${b <= 2 ? '#fff' : '#011124'}">${b}</span>`;
  const VIEW = { mru: [57.27319, -20.55296, 57.82681, -19.94699, 720, 840], rod: [63.31526, -19.77936, 63.50474, -19.64063, 720, 560] };
  // the light map around the user's place
  function mapView(loc) { const k = /Rodrigues/.test(loc.n) ? 'rod' : 'mru', [w, s, e, n, W0, H0] = VIEW[k], my = a => Math.log(Math.tan(Math.PI / 4 + a * Math.PI / 360)), x = (loc.lon - w) / (e - w), y = (my(n) - my(loc.lat)) / (my(n) - my(s)), z = 1.45, h = z * H0 / W0, box = 170 / 320, cl = (v, m) => Math.max(m, Math.min(0, v)), l = cl(.5 - x * z, 1 - z), t = cl(box / 2 - y * h, box - h);
    return `<a class="wg-m" href="#/LightMap" aria-label="Light pollution map around ${esc(short(loc.n))}"><img src="assets/lp/view_${k}.webp" alt="" style="width:${z * 100}%;left:${l * 100}%;top:${t / box * 100}%"><i style="left:${(l + x * z) * 100}%;top:${(t + y * h) / box * 100}%"></i><small>© OpenStreetMap</small></a>`; }
  const night6 = (nt, now) => { const b = new Date(+nt.ns + MU), base = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate(), 18) - MU; return Array.from({ length: 6 }, (_, i) => new Date(base + i * 2 * H)); };
  const hourOf = d => S.fmtH(new Date(+d + MU).getUTCHours());
  function curve(c) { // clouds from 6 pm to 4 am, the best hours in orange
    const hs = night6(c.nt), v = hs.map(h => c.at(h)).map(x => x && Math.abs(x.t) ? Math.round(x.cc) : null); if (v.some(x => x == null)) return '';
    const X = i => 26.7 + i * 53.33, Y = p => 92 - p * .62, d = A.smooth(v.map((p, i) => [X(i), Y(p)])), top = Math.max(0, Math.min(...v.map(Y)) - 24), xt = t => X(Math.max(0, Math.min(5, (t - hs[0]) / (2 * H))));
    return `<svg class="wg-c" viewBox="0 ${top.toFixed(0)} 320 ${(120 - top).toFixed(0)}" role="img" aria-label="Clouds tonight: ${v.map((p, i) => `${hourOf(hs[i])} ${p}%`).join(', ')}"><path d="${d} L${X(5)},96 L${X(0)},96Z" fill="#13294A"/><path d="${d}" fill="none" stroke="#C4C8D2" stroke-width="2" stroke-linecap="round"/>${c.best[0] ? `<clipPath id="wgc"><rect x="${xt(c.best[0])}" y="0" width="${Math.max(0, xt(c.best[1]) - xt(c.best[0]))}" height="120"/></clipPath><path d="${d}" fill="none" stroke="${ORANGE}" stroke-width="4" clip-path="url(#wgc)"/>` : ''}<g font-family="Montserrat" font-size="12" text-anchor="middle">${v.map((p, i) => `<text x="${X(i)}" y="${Y(p) - 10}" fill="#fff" font-weight="600">${p}%</text><text x="${X(i)}" y="115" fill="#C4C8D2">${hourOf(hs[i])}</text>`).join('')}</g></svg>`; }
  function sky(c) { const hs = night6(c.nt), v = hs.map(h => c.at(h)).map(x => x ? x.cc : null); if (v.some(x => x == null)) return ''; const lo = Math.min(...v), hi = Math.max(...v), up = v[5] - v[0]; let k = 0, m = 0; for (let i = 1; i < 6; i++) { const s = (v[i] - v[i - 1]) * Math.sign(up); if (s > m) { m = s; k = i; } }
    return hi < 25 ? 'clear all night' : lo > 75 ? 'cloudy all night' : up > 15 ? `more cloud after ${hourOf(hs[k - 1])}` : up < -15 ? `clearer after ${hourOf(hs[k])}` : lo > 50 ? 'mostly cloudy tonight' : hi < 50 ? 'mostly clear tonight' : 'some cloud during the night'; }
  let coreMemo = null; // next night with a good photo score: tonight, else the next new Moons
  function nextCore(loc) { const k = new Date(Date.now() + MU).toISOString().slice(0, 10), id = k + loc.n; if (coreMemo && coreMemo.id === id) return coreMemo; const key = d => new Date(+d + MU).toISOString().slice(0, 10); let r = { k, ...photoNight(loc, k) }, d = new Date(); const first = r;
    for (let i = 0; i < 4 && r.sc < 60; i++) { const q = S.A.SearchMoonPhase(0, d, 40); if (!q) break; const kk = key(q.date); r = { k: kk, ...photoNight(loc, kk) }; d = new Date(+q.date + 5 * 864e5); } if (r.sc < 60) r = first; return coreMemo = { id, ...r, d: new Date(r.k + 'T18:00:00+04:00') }; }
  const issArc = '<svg viewBox="0 0 320 96" aria-hidden="true"><path d="M10 88H310" stroke="#33445E" stroke-width="2" stroke-linecap="round"/><path d="M24 86Q160 -46 296 86" fill="none" stroke="#F09D51" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/></svg>';
  const WAIT = '<p class="sub" style="padding:18px 0">One moment…</p>';
  const W = {
    score: { n: 'Night score', i: 'tonight', d: 'Is tonight a good night, and when',
      L: c => `<a class="t-hero" href="#/Weather" aria-label="Night score${c.wait ? '' : ' ' + c.sc}, open Weather">${c.nt.sunset && c.nt.sunrise ? arc(c.nt, c.best, c.now) : ''}
          <div class="t-mid"><div class="ls" data-sc>${c.wait ? '…' : c.sc}</div><div class="lb" style="color:${colNight(c.wait ? null : c.sc)}">${c.wait ? 'Checking the weather' : cap(S.label(c.sc).toLowerCase()) + (c.w ? '' : ', no forecast')}</div><p>${c.best[0] ? `Best from <b>${T(c.best[0])}</b> to <b>${T(c.best[1])}</b>` : 'No full darkness tonight'}</p></div>
          <div class="t-ends ends"><span>${im('sunset')}<span>Sunset <b>${T(c.nt.sunset)}</b></span></span><span><span>Sunrise <b>${T(c.nt.sunrise)}</b></span>${im('sunrise')}</span></div></a>
        <div class="sec" style="padding-top:20px"><div class="t-four go">${c.four.map(([i, v, l, h, t]) => `<a href="${h}" aria-label="${l} ${v}, ${t}">${im(i)}<b class="n">${v}</b><small>${l}</small></a>`).join('')}</div>
          <button class="t-how" data-learn2><img src="assets/i/tooltip-closed.svg" alt="">How this score is made</button></div>`,
      S: c => tile('Night score', '#/Weather', `<span><b class="n" style="font-size:54px">${c.wait ? '…' : c.sc}</b><span class="tx"><b style="color:${colNight(c.wait ? null : c.sc)}">${c.wait ? 'Checking' : cap(S.label(c.sc).toLowerCase())}</b><br>${c.best[0] ? 'Best from ' + T(c.best[0]) : 'No full darkness'}</span></span>`),
      init: (c, el, z) => { if (z !== 'L') return; $('[data-learn2]', el).onclick = A.learn; if (!c.wait && !c.root.dataset.counted) { c.root.dataset.counted = 1; A.countUp($('[data-sc]', el), c.sc); } } },
    weather: { n: 'Weather', i: 'weather', d: 'Clouds by hour, next 7 nights',
      L: c => { const cur = c.at(c.now), s = cur ? sky(c) : ''; return `<div class="sec">${wh('Weather', '#/Weather', cur ? `${Math.round(cur.temp)}° now${s ? ', ' + s : ''}` : c.wait ? 'Checking the forecast' : 'No forecast, you may be offline')}${cur ? `<p class="wg-l"><b>Cloud cover</b>${c.best[0] ? `<b class="or">Best ${T(c.best[0])} to ${T(c.best[1])}</b>` : ''}</p>${curve(c)}` : ''}<p class="wg-l" style="margin-top:20px"><b>Next 7 nights, score out of 100</b></p><div class="wg-7">${c.week().map(x => `<span><b class="n" style="color:${colNight(x.sc)}">${x.sc == null ? '–' : x.sc}</b>${S.fmtDay(x.d)}</span>`).join('')}</div></div>`; },
      S: c => { const cur = c.at(c.now); return tile('Weather', '#/Weather', `<span class="wg-r"><img src="assets/i/weather.svg" alt="" style="width:38px;height:38px"><b class="n" style="font-size:38px">${cur ? Math.round(cur.temp) + '°' : '–'}</b></span><span class="tx">${c.n.cc == null ? (c.wait ? 'Checking' : 'No forecast') : Math.round(c.n.cc) + '% cloud tonight'}<br>${c.n.wind == null ? '' : 'Wind ' + Math.round(c.n.wind) + ' km/h'}</span>`); } },
    moon: { n: 'Moon', i: 'moon', d: 'Phase, rise and set, next nights',
      L: c => { const m = c.moon(); return `<div class="sec">${wh('Moon', '#/Moon')}<a class="wg-mo" href="#/Moon"><canvas data-mc role="img" aria-label="The Moon tonight"></canvas><span><b class="n">${cap(c.nt.moon.name.toLowerCase())}</b><i>${m.lit}% lit</i><i>${m.next[0]} <b>${dm(m.next[1])}</b></i></span></a><div class="t-3"><span>Rises<b>${TB(m.rise)}</b></span><span>Best time<b class="or">${TB(m.best)}</b></span><span>Sets<b>${TB(m.set)}</b></span></div><div class="wg-6">${m.six.map(x => `<span><canvas></canvas>${S.fmtDay(x.d)}<b>${x.p}%</b></span>`).join('')}</div></div>`; },
      S: c => { const m = c.moon(); return tile('Moon', '#/Moon', `<span><b class="n" style="font-size:22px">${m.lit}% lit</b>${rbs(m.rise, m.best, m.set)}</span>`, '<canvas data-mc class="pc" style="width:54px;height:54px"></canvas>'); },
      init: (c, el, z) => { const m = c.moon(); MoonPhase.draw($('[data-mc]', el), m.el, z === 'L' ? 420 : 200); if (z === 'L') $$('.wg-6 canvas', el).forEach((v, i) => MoonPhase.draw(v, m.six[i].el, 96)); } },
    planets: { n: 'Planets', i: 'planet-saturn', d: 'Which planets are up, in order',
      L: () => `<div style="padding:0 20px">${wh('Planets Visible tonight', '#/Planets', 'In order of appearance after sunset')}</div><div data-pl></div><div class="t-pick"></div>`,
      S: c => { const b = c.bodies.find(x => x.n !== 'Moon'); return tile('Planets', '#/Planets', b ? `<span><b class="n" style="font-size:22px">${b.n}</b>${rbs(b.rise, b.best.t, b.set)}</span>` : '<span class="tx">No bright planet is up tonight</span>', b ? `<img class="pc" src="assets/n/p-${b.n.toLowerCase()}.webp" alt="" style="width:58px;height:58px">` : ''); },
      init: (c, el, z) => { if (z === 'L') planets(el, c.bodies); } },
    milky: { n: 'Milky Way', i: 'camera', d: 'The next good night to photograph it',
      L: () => `<a class="wg-y" href="#/MilkyWay"><img src="assets/n/tree.webp" alt=""><span class="wg-h"><h2>Milky Way</h2>${CHEV}</span><span data-my></span></a>`, S: () => tile('Milky Way', '#/MilkyWay', '<span data-my class="tx">One moment…</span>', '<img class="bg" src="assets/n/tree.webp" alt=""><i class="sh"></i>'),
      init: (c, el, z) => setTimeout(() => { const o = $('[data-my]', el); if (!o || !o.isConnected) return; const k = nextCore(c.loc), w = k.sc >= 80 ? 'Great night' : k.sc >= 60 ? 'Good night' : 'Core season is over', n = `<b class="n" style="color:${colScore(k.sc)};font-size:${z === 'L' ? 60 : 44}px">${k.sc}</b>`; el.querySelector('a').href = '#/MilkyWay?d=' + k.k;
        o.innerHTML = z === 'S' ? `${n}<br>${k.sc >= 60 ? 'Next ' + w.toLowerCase() : 'Tonight'}<br>${wdm(k.d)}` : `<span class="wg-r">${n}<span class="tx"><b style="font-size:16px">${w}, ${wdm(k.d)}</b><br>${k.why}</span></span><span class="t-3"><span>Best time<b class="or">${k.b ? TB(k.b.t) : '–'}</b></span><span>Height<b>${k.b ? Math.round(k.b.alt) + '°' : '–'}</b></span><span>Moon<b>${Math.round(k.il * 100)}% lit</b></span></span>`; }, 60) },
    events: { n: 'Events', i: 'celestial-event', d: 'What is coming in the sky',
      L: () => `<div class="sec">${wh('Next events', '#/Events')}<div data-ev>${WAIT}</div></div>`, S: () => tile('Next event', '#/Events', '<span data-ev class="tx">One moment…</span>'),
      init: async (c, el, z) => { const o = $('[data-ev]', el); try { await S.eventsReady(c.loc, c.now); } catch (e) {} if (!o.isConnected) return; const ev = S.events(c.loc, c.now), hi = A.pickHi(ev, c.now); if (!hi) { o.textContent = 'No event in the next months'; return; }
        const d = A.evDay(hi), to = e => '#/EventDetail?e=' + encodeURIComponent(e.id); if (z === 'S') { el.querySelector('a').href = to(hi); o.innerHTML = `<b class="n" style="font-size:34px;color:#fff">${dm(d)}</b><br>${esc(hi.name)}<br><b class="or">${inDays(d)}</b>`; return; }
        const rest = [...ev].filter(e => e !== hi && e.date > c.now).sort((a, b) => a.from - b.from).slice(0, 2), bt = e => e.kind === 'newmoon' ? 'Darkest sky of the month' : 'Best at ' + T(e.best);
        o.innerHTML = `<a class="wg-e" href="${to(hi)}"><img src="assets/ev/${A.bgOf(hi).slice(3)}-b.webp" alt=""><i class="sh"></i><span><b class="or">${inDays(d)}</b><b class="n">${esc(hi.name)}</b>${wdm(d)}, ${bt(hi)[0].toLowerCase() + bt(hi).slice(1)}</span><b class="n" style="font-size:30px;color:${colScore(hi.score)}">${hi.score}</b></a>${rest.map(e => { const x = A.evDay(e); return `<a class="wg-er" href="${to(e)}"><span><b class="n">${S.fmtDate(x, { day: 'numeric' })}</b><small>${S.fmtDate(x, { month: 'short' })}</small></span><span><b>${esc(e.name)}</b><small>${bt(e)}</small></span><b class="n" style="color:${colScore(e.score)}">${e.score}</b></a>`; }).join('')}`; } },
    best: { n: 'Best tonight', i: 'best-tonight-star', d: 'Nebulae and clusters worth finding',
      L: () => `<div class="sec">${h2('Best tonight', 'Scored on height in the sky, not on weather')}<div data-best></div></div>`,
      S: c => { const x = [...c.stars()].sort((a, b) => b.score - a.score)[0]; return x ? `<button class="wg-t" data-bs><img class="pc" src="${x.img}" alt="" style="width:58px;height:58px;border-radius:12px;object-fit:cover"><small style="max-width:60px">Best tonight</small><span><b class="n" style="font-size:22px">${esc(x.n.split(' · ')[0])}</b><span class="tx">Best at ${T(x.high || x.t)}</span></span></button>` : tile('Best tonight', '#/SkyMap', '<span class="tx">Nothing high enough tonight</span>'); },
      init: (c, el, z) => { if (z === 'L') return bestRows(el, c.stars()); const b = $('[data-bs]', el); if (b) b.onclick = () => A.bestDetail([...c.stars()].sort((a, d) => d.score - a.score)[0]); } },
    iss: { n: 'Space Station', i: 'iss-satellite', d: 'When the ISS flies over you',
      L: () => `<div class="sec">${wh('Space Station', 'skymap/?iss=1')}<div data-is>${WAIT}</div></div>`, S: () => tile('Space Station', 'skymap/?iss=1', `<span class="wg-ia">${issArc}<img src="assets/i/iss-satellite.svg" alt=""></span><span data-is class="tx">One moment…</span>`),
      init: async (c, el, z) => { const o = $('[data-is]', el); let p; try { p = await ISS.next(c.loc); } catch (e) { p = undefined; } if (!o.isConnected) return;
        if (!p) { o.innerHTML = `<span class="tx">${p === null ? 'No visible pass in the next 10 days' : 'Could not work out the next pass'}</span>`; return; } const f = new Date(p.from), min = Math.max(1, Math.round((p.to - p.from) / 6e4));
        if (z === 'S') { o.innerHTML = `<b class="n or" style="font-size:28px">${T(f)}</b><br>${wdm(f)}, ${min} min`; return; }
        o.innerHTML = `<span class="wg-ia">${issArc}<img src="assets/i/iss-satellite.svg" alt=""></span><p class="wg-l" style="margin:6px 0 0;color:#C4C8D2;font-weight:400"><span>${cap(way(p.rise.az))}</span><span>Up to ${Math.round(p.max.el)}° high</span><span>${cap(way(p.set.az))}</span></p><div class="wg-l" style="align-items:center;margin-top:12px"><span class="tx"><b class="n or" style="font-size:30px">${T(f)}</b><br>${wdm(f)}, visible for ${min} minute${min > 1 ? 's' : ''}</span>${p.rise.t > Date.now() ? '<button class="lnk" data-ir></button>' : ''}</div>`;
        const b = $('[data-ir]', o), paint = () => { b.textContent = ISS.mine(p) ? 'Reminder set' : 'Remind me'; }; if (b) { paint(); b.onclick = async () => { await ISS.toggle(p); paint(); }; } } },
    dark: { n: 'Darkness', i: 'sunset', d: 'Sunset, full darkness and first light',
      L: ({ nt }) => `<div class="sec">${wh('When will it be dark?', '#/Weather', nt.darkS ? span(nt.darkH * H) + ' of full darkness tonight' : 'The sky keeps a little light all night')}<div class="wg-bar"></div><div class="wg-l" style="margin-top:12px;font-weight:400;color:#C4C8D2">${[['Sun sets', nt.sunset], ['Fully dark', nt.darkS, 1], ['First light', nt.darkE, 1], ['Sun rises', nt.sunrise]].map(([l, t, o], i) => `<span style="text-align:${i < 2 ? 'left' : 'right'}">${l}<b class="${o ? 'or' : ''}">${T(t)}</b></span>`).join('')}</div></div>`,
      S: ({ nt }) => tile(nt.darkS ? 'Fully dark at' : 'Darkness', '#/Weather', `<span class="wg-bar" style="margin:0"></span><span><b class="n or" style="font-size:30px">${nt.darkS ? T(nt.darkS) : 'Not tonight'}</b><span class="tx">Sun sets ${T(nt.sunset)}</span></span>`) },
    place: { n: 'Dark places', i: 'night-vision-eye', d: 'How dark your place is, and where to go',
      L: c => { const k = darker(c.loc), r = (b, t, s) => `<a class="wg-p" href="#/LightMap">${bort(b)}<span><b>${t}</b><small>${s}</small></span></a>`; return `<div class="sec">${wh('Dark places near you', '#/LightMap')}${mapView(c.loc)}${r(k.b, esc(short(c.loc.n)), `Sky darkness ${k.b} out of 9, 1 is the darkest`)}${k.c ? r(k.c.p.b, esc(short(k.c.p.n)) + ' is darker', `About ${k.min} minutes away`) : ''}</div>`; },
      S: c => { const k = darker(c.loc); return tile('Sky darkness', '#/LightMap', `<span class="wg-r">${bort(k.b)}<span class="tx">out of 9</span></span><span class="tx">${k.c ? `Darker at ${esc(short(k.c.p.n))},<br>${k.min} min away` : 'One of the darkest skies'}</span>`); } },
    comm: { n: 'Community', i: 'community', d: 'Latest photos and clear sky reports',
      L: () => `<div style="padding:0 20px"><a class="wg-h" href="#/Community"><h2 style="color:#C4C8D2"><span class="or">Astro</span> Community</h2>${CHEV}</a></div><div data-photo style="min-height:61cqw"></div><div style="padding:0 20px">${row(im('report-clear'), 'Is your sky clear?', '<span data-rep>No reports yet tonight, add yours</span>', '#/ClearSky')}</div>`,
      S: () => tile('<span class="or">Astro</span> Community', '#/Community', '<span class="tx" data-ph><b>Latest photo</b><br>See what members share</span>', '<img class="bg" src="assets/n/tree.webp" alt=""><i class="sh"></i>'),
      init: async (c, el, z) => { if (z === 'L') return feed(el); let d = null; try { d = window.Community && await Community.latest(1); } catch (e) {} const p = d && d.posts[0]; if (p && el.isConnected) { $('.bg', el).src = p.img; el.querySelector('a').href = '#/Photo?id=' + p.id; $('[data-ph]', el).innerHTML = `<b>${esc(p.who)}</b><br>${esc((p.caption || 'Shared a new photo').slice(0, 38))}`; } } }
  };
  const PRE = { std: ['Standard', 'tonight', [['score', 'L'], ['planets', 'L'], ['best', 'L'], ['comm', 'L']]], moon: ['Moon lover', 'moon', [['moon', 'L'], ['score', 'S'], ['dark', 'S'], ['planets', 'L'], ['events', 'L']]],
    wx: ['Weather first', 'weather', [['weather', 'L'], ['score', 'S'], ['moon', 'S'], ['place', 'L'], ['events', 'S'], ['iss', 'S']]], photo: ['Photographer', 'camera', [['milky', 'L'], ['weather', 'S'], ['dark', 'S'], ['best', 'L'], ['place', 'L']]] };
  const copy = l => l.map(x => [...x]);
  function myList() { const l = A.store.get('widgets', null), seen = {}; return Array.isArray(l) ? l.filter(x => Array.isArray(x) && W[x[0]] && !seen[x[0]] && (seen[x[0]] = 1)).map(x => [x[0], x[1] === 'S' ? 'S' : 'L']) : copy(PRE.std[2]); }

  screen('Tonight', async root => {
    const loc = S.getLoc(), nt = theNight(loc), list = myList(), has = k => list.some(x => x[0] === k), memo = {}, once = (k, f) => () => k in memo ? memo[k] : (memo[k] = f());
    setTimeout(() => S.eventsReady && S.eventsReady(S.getLoc()), has('events') ? 0 : 3500); // events ready before the user opens them
    // the Moon at its highest tonight, then the planets above 10°
    const moonTop = once('mt', () => { let b = { alt: -90 }; if (nt.sunset && nt.sunrise) for (let t = +nt.sunset; t <= +nt.sunrise; t += 9e5) { const h = S.horiz('Moon', new Date(t), nt.obs); if (h.alt > b.alt) b = { ...h, t: new Date(t) }; } return b; });
    const bodies = has('planets') ? nt.planets.filter(p => p.visible).map(p => ({ n: p.name, best: p.best, ...riseSet(p.name, nt.obs, p.best.t) })) : [];
    if (has('planets') && nt.moon.illum > .03 && moonTop().alt > 3) bodies.push({ n: 'Moon', best: moonTop(), ...riseSet('Moon', nt.obs, moonTop().t) });
    // first the ones already up at sunset, the next to set first; then the others as they rise
    const first = b => b.rise && b.rise > nt.sunset ? +b.rise : +nt.sunset; if (nt.sunset) bodies.sort((p, q) => first(p) - first(q) || (p.set || 0) - (q.set || 0));
    const stars = once('st', () => A.bestList(loc, nt.sunset ? new Date(+nt.sunset + H) : new Date()));
    const moon = once('mo', () => { const mid = new Date(+(nt.sunset || Date.now()) + 5 * H), t = moonTop(), up = t.alt > 3, rs = riseSet('Moon', nt.obs, up ? t.t : mid), E = S.A; let q = E.SearchMoonQuarter(new Date()); while (q.quarter % 2) q = E.NextMoonQuarter(q);
      return { lit: Math.round(nt.moon.illum * 100), el: E.MoonPhase(mid), best: up ? t.t : null, ...rs, next: [q.quarter ? 'Full Moon' : 'New Moon', q.time.date], six: Array.from({ length: 6 }, (_, i) => { const d = new Date(+mid + (i + 1) * 864e5); return { d: new Date(+d - 3 * H), el: E.MoonPhase(d), p: Math.round(E.Illumination('Moon', d).phase_fraction * 100) }; }) }; });
    await withWeather(root, (w, wait) => {
      const n = nightAvg(w, nt), sc = nightScore(loc, nt, n), now = new Date();
      let best = [nt.darkS, nt.darkE]; // clearest stretch of the dark hours
      if (n.s.length && nt.darkS) { const dk = S.between(w, nt.darkS, nt.darkE); if (dk.length > 3) { let bi = 0, bv = 1e9; for (let i = 0; i + 3 < dk.length; i++) { const v = dk.slice(i, i + 4).reduce((s, x) => s + x.cc, 0); if (v < bv) { bv = v; bi = i; } } best = [dk[bi].t, new Date(dk[Math.min(dk.length - 1, bi + 5)].t)]; } }
      window.__tonight = { sc, cloud: n.cc, rh: n.rh, wind: n.wind, nt, best, loc, now };
      const four = [['cloud', pc(n.cc), 'Cloud', '#/Weather?s=week', 'open the next 7 nights'], ['moon', Math.round(nt.moon.illum * 100) + '%', 'Moonlight', '#/Moon?s=cal', 'open the Moon calendar'], ['wind', n.wind == null ? '–' : Math.round(n.wind), 'Wind km/h', '#/Weather?s=now', 'open tonight\u2019s conditions'], ['clarity-eye', n.cc == null ? '–' : S.clarity(n.cc, n.rh || 70, 20000), 'Clarity', '#/Weather?s=now', 'open tonight\u2019s conditions']];
      const at = t => { const x = w && w.length ? w.reduce((a, c) => Math.abs(c.t - t) < Math.abs(a.t - t) ? c : a) : null; return x && Math.abs(x.t - t) < 2 * H ? x : null; };
      let wk = null; const week = () => wk || (wk = Array.from({ length: 7 }, (_, i) => { const d = new Date((nt.sunset ? +nt.sunset - 2 * H : +now) + i * 864e5), n2 = w && i ? S.night(loc, d) : nt, a = nightAvg(w, n2); return { d, sc: a.s.length ? nightScore(loc, n2, a) : null }; }));
      const c = { root, loc, nt, w, wait, n, sc, best, now, four, at, week, bodies, stars, moon };
      let col = 0; const html = list.map(([k, z], i) => { let cls = 'wg-L'; if (z === 'S') { const nx = list[i + 1]; if (!col && !(nx && nx[1] === 'S')) cls = 'wg-S one'; else { cls = 'wg-S ' + (col ? 'r' : 'l'); col = 1 - col; } if (list[i - (cls.endsWith(' r') ? 2 : 1)] && list[i - (cls.endsWith(' r') ? 2 : 1)][1] === 'S') cls += ' up'; } let h = ''; try { h = W[k][z](c); } catch (e) { console.error('widget', k, e); } return h ? `<section class="${cls}" data-wg="${k}" data-z="${z}" aria-label="${W[k].n}">${h}</section>` : ''; }).join('');
      page(root, 'Tonight', 'Tonight', `<div class="wg">${html || '<p class="sub wg-L" style="padding:60px 40px;text-align:center">Your page is empty. Add the widgets you like.</p>'}</div>
        <section style="padding:24px 20px 0">${A.bookRow('tonight')}<a class="wg-go" href="#/MyTonight">${im('view-options')}Customise this page</a></section>`);
      $$('[data-wg]', root).forEach(el => { const f = W[el.dataset.wg].init; if (f) try { Promise.resolve(f(c, el, el.dataset.z)).catch(e => console.error('widget', el.dataset.wg, e)); } catch (e) { console.error('widget', el.dataset.wg, e); } });
      tick();
    });
    setTimeout(() => ask(root), 1400);
  });
  // once, on the first visit: what should come first?
  function ask(root) {
    if (!root.isConnected || A.store.get('widgetsAsked', false) || A.store.get('widgets', null) || !document.getElementById('sheet').hidden || document.getElementById('ntop') || (window.SkyFull && SkyFull.open)) return; A.store.set('widgetsAsked', true);
    const O = [['std', 'tonight', 'A bit of everything', 'Night score, planets, best objects'], ['moon', 'moon', 'The Moon', 'Phase, rise and set, next nights'], ['wx', 'weather', 'The weather', 'Clouds, wind, next 7 nights'], ['photo', 'camera', 'Night photography', 'Milky Way, darkness, dark places']];
    sheet(`<h3>What do you want to see first?</h3><p>We put it at the top of your Tonight page. You can change it at any time with the ${im('view-options', 'wg-in')} button.</p>${O.map(([k, i, t, s]) => `<button class="wg-o" data-o="${k}">${im(i)}<span><b>${t}</b><small>${s}</small></span>${CHEV}</button>`).join('')}<button class="wg-sk" data-close>Skip</button>`, c => $$('[data-o]', c).forEach(b => b.onclick = () => { A.store.set('widgets', copy(PRE[b.dataset.o][2])); closeSheet(); A.route(); }));
  }

  // ---------- My Tonight page ----------
  screen('MyTonight', root => {
    let list = myList(); const save = () => A.store.set('widgets', list), same = k => JSON.stringify(PRE[k][2]) === JSON.stringify(list), sv = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`; A.store.set('widgetsAsked', true);
    page(root, 'MyTonight', '', `<header class="wg-top"><h1>My Tonight page</h1><button data-ok>Done</button></header><section class="sec" style="padding-top:20px"><h2>Quick start</h2><div class="wg-q"></div></section><section class="sec" style="padding-top:28px"><h2>On my page</h2><p class="sub">Drag the lines on the right to change the order</p><div class="wg-ls"></div></section><section class="sec" style="padding-top:28px" data-add><h2>Add a widget</h2><div class="wg-ad"></div></section><p class="sub" style="padding:20px 20px 0">Saved on this phone.</p>`);
    $('[data-ok]', root).onclick = () => go('Tonight'); const box = $('.wg-ls', root);
    function draw(focus) {
      $('.wg-q', root).innerHTML = Object.keys(PRE).map(k => `<button data-q="${k}" aria-pressed="${same(k)}">${im(PRE[k][1])}${PRE[k][0]}</button>`).join('');
      box.innerHTML = list.map(([k, z]) => `<div class="wg-w" data-k="${k}"><button data-rm aria-label="Remove ${W[k].n}"><i>${sv('M6 12h12')}</i></button>${im(W[k].i)}<b>${W[k].n}</b><button data-z aria-label="${W[k].n} is ${z === 'L' ? 'large' : 'small'}, change size"><span class="${z === 'S' ? 'on' : ''}">Small</span><span class="${z === 'L' ? 'on' : ''}">Large</span></button><button data-dr aria-label="Move ${W[k].n}, use the up and down arrows">${sv('M5 8h14M5 12h14M5 16h14')}</button></div>`).join('') || '<p class="sub" style="padding:16px 0">Nothing yet. Add a widget below.</p>';
      const off = Object.keys(W).filter(k => !list.some(x => x[0] === k)); $('[data-add]', root).hidden = !off.length; $('.wg-ad', root).innerHTML = off.map(k => `<button data-a="${k}" aria-label="Add ${W[k].n}">${im(W[k].i)}<span><b>${W[k].n}</b><small>${W[k].d}</small></span><i class="or">${sv('M12 5v14M5 12h14')}</i></button>`).join('');
      $$('[data-q]', root).forEach(b => b.onclick = () => { list = copy(PRE[b.dataset.q][2]); save(); draw(); }); $$('[data-a]', root).forEach(b => b.onclick = () => { list.push([b.dataset.a, 'L']); save(); draw(); toast(W[b.dataset.a].n + ' added'); });
      $$('.wg-w', box).forEach(r => { const k = r.dataset.k; $('[data-rm]', r).onclick = () => { list = list.filter(x => x[0] !== k); save(); draw(); }; $('[data-z]', r).onclick = () => { list = list.map(x => x[0] === k ? [k, x[1] === 'L' ? 'S' : 'L'] : x); save(); draw(k + ' [data-z]'); };
        const h = $('[data-dr]', r); h.onkeydown = e => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!d) return; e.preventDefault(); const i = list.findIndex(x => x[0] === k), j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; save(); draw(k + ' [data-dr]'); }; h.onpointerdown = e => drag(e, r); });
      if (focus) { const [k, s] = focus.split(' '), el = $(`[data-k="${k}"] ${s}`, box); el && el.focus({ preventScroll: true }); }
    }
    // the row follows the finger, the others make room
    function drag(e, r) {
      if (e.button) return; e.preventDefault(); let y0 = e.clientY + scrollY, y = e.clientY, on = true; r.classList.add('dg'); navigator.vibrate && navigator.vibrate(8);
      const place = () => { let d = y + scrollY - y0; const h = r.offsetHeight, nx = r.nextElementSibling, pv = r.previousElementSibling; if (nx && d > h / 2) { box.insertBefore(nx, r); y0 += h; d -= h; } else if (pv && d < -h / 2) { box.insertBefore(pv, r.nextElementSibling); y0 -= h; d += h; } r.style.transform = `translateY(${d}px)`; };
      const mv = x => { if (x.pointerId !== e.pointerId) return; y = x.clientY; place(); }, near = () => { if (!on) return; const s = y > innerHeight - 130 ? 7 : y < 70 ? -7 : 0; if (s) { scrollBy(0, s); place(); } requestAnimationFrame(near); };
      const up = x => { if (x.pointerId !== e.pointerId) return; on = false; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); const o = $$('.wg-w', box).map(q => q.dataset.k); list.sort((a, b) => o.indexOf(a[0]) - o.indexOf(b[0])); save(); draw(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); requestAnimationFrame(near);
    }
    draw();
  });

  function planets(root, list) {
    const box = $('[data-pl]', root), bar = $('.t-pick', root);
    if (!list.length) { box.innerHTML = '<p class="sub" style="padding:8px 20px">No bright planet is up tonight.</p>'; return; }
    const src = n => n === 'Moon' ? 'assets/n/moon.webp' : `assets/n/p-${n.toLowerCase()}.webp`, moonEl = S.A.MoonPhase(new Date());
    bar.innerHTML = list.map(b => `<button data-n="${b.n}"><img src="${b.n === 'Moon' ? 'data:,' : src(b.n)}" alt="">${b.n}</button>`).join('');
    const mi = $('[data-n="Moon"] img', bar); if (mi) { const c = document.createElement('canvas'); MoonPhase.draw(c, moonEl, 96, 1).then(() => mi.src = c.toDataURL()); }
    const show = n => { const b = list.find(x => x.n === n) || list[0]; picked = b.n; $$('button', bar).forEach(x => x.setAttribute('aria-pressed', x.dataset.n === b.n));
      box.innerHTML = `<div class="t-pl"><a class="t-pic" href="explore/#planets/${b.n.toLowerCase()}" aria-label="Open ${b.n} in 3D">${b.n === 'Moon' ? '<canvas></canvas>' : `<img src="${src(b.n)}" alt="${b.n}">`}</a><div><h3>${b.n}</h3><p class="sub">${Math.round(b.best.alt)}° up in the ${way(b.best.az)}</p><button class="lnk" data-find3>Find it in the sky</button></div></div>
        <div class="t-3" style="padding:0 20px 12px"><span>Rises<b>${TB(b.rise)}</b></span><span>Best time<b class="or">${TB(b.best.t)}</b></span><span>Sets<b>${TB(b.set)}</b></span></div>`;
      if (b.n === 'Moon') { const a = $('.t-pic', box); a.href = '#/Moon'; a.setAttribute('aria-label', 'Open the Moon page'); MoonPhase.draw($('canvas', box), moonEl, 420, 1); } else live(box, b.n);
      $('[data-find3]', box).onclick = () => openMap('skymap/?q=' + encodeURIComponent(b.n)); };
    $$('button', bar).forEach(b => b.onclick = () => show(b.dataset.n)); { const k = list.map(b => b.n).join() + new Date().toDateString(); if (pickedOn !== k) { pickedOn = k; picked = null; } } show(picked);
  }
  // the picture turns into the live 3D planet as soon as it is ready
  function live(box, n) { const pic = $('.t-pic', box), img = $('img', pic); let k = 0; if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    (function go3d() { if (!pic.isConnected) return; if (!window.MiniPlanets) { if (k++ < 60) setTimeout(go3d, 150); return; }
      const c = document.createElement('canvas'), z = n === 'Saturn' ? 1.07 : 1.29; c.style.cssText = `inset:auto;left:${(1 - z) * 50}%;top:${(1 - z) * 50}%;width:${z * 100}%;height:${z * 100}%;opacity:0`; pic.appendChild(c);
      MiniPlanets.mount(c, n.toLowerCase(), pic.clientWidth * z, true).then(ok => { if (ok) { c.style.opacity = 1; img.style.opacity = 0; } else c.remove(); }).catch(() => c.remove()); })(); }
  function bestRows(root, items) {
    const box = $('[data-best]', root); if (!items.length) { box.innerHTML = '<p class="sub">No bright deep-sky object is high tonight. Try the Sky Map search.</p>'; return; }
    box.innerHTML = items.map((x, i) => { const [nm, code] = x.n.split(' · '); return `<button class="t-best" data-i="${i}"><img src="${x.img}" alt=""><span><span class="nm">${esc(nm)} <i>${esc(code || '')}</i></span><span class="ty">${esc(x.sub.replace(' · ', ', '))}</span><span class="t-3"><span>Rises<b>${T(x.rise)}</b></span><span>Best time<b class="or">${T(x.high || x.t)}</b></span><span>Sets<b>${T(x.set)}</b></span></span></span><span class="sc"><b class="n" style="color:${colScore(x.score)}" aria-label="Score ${x.score}">${x.score}</b>${S.dir(x.az)} ${Math.round(x.alt)}°</span></button>`; }).join('');
    $$('button', box).forEach(b => b.onclick = () => A.bestDetail(items[+b.dataset.i]));
  }
  async function feed(root) {
    const box = $('[data-photo]', root); let d = null; try { d = window.Community && await Community.latest(1); } catch (e) {} if (!root.isConnected) return;
    const p = d && d.posts[0];
    box.innerHTML = p ? `<a class="t-photo ph" href="#/Photo?id=${p.id}"><img src="${esc(p.img)}" alt="${esc(p.caption || 'Night sky photo')}"><span><b>${esc(p.who)}</b> ${esc(p.caption || 'shared a new photo')}</span></a>`
      : `<a class="t-photo" href="#/${d && !d.guest ? 'Community' : 'SignIn?next=Community'}"><img src="assets/n/tree.webp" alt="Milky Way above a tree"><span>${d && !d.guest ? '<b class="or">Share the first photo</b> of tonight' : 'Photos from local stargazers. <b class="or">Sign in to see them</b>'}</span></a>`;
    if (d && d.reports) $('[data-rep]', root).textContent = `${d.reports} clear-sky report${d.reports > 1 ? 's' : ''} in the last 2 hours`;
  }

  // ---------- Weather ----------
  const LIGHT = [['Golden hour', 'Soft, warm light', 'be36ecc1061e1466db4d7e21b189c345'], ['Blue hour', 'Blue sky, first planets', '0579927998be631388c4f2059d543a0d'], ['Nautical twilight', 'Brightest stars appear', '629c87f352745fda3f3d985335f06f2e'], ['Astronomical twilight', 'Almost fully dark', '9d30af45e46e522ddafdf386ea99bca9'], ['Full darkness', 'Best for the Milky Way', '128fa20dde798060ac0b2be0cf8abe53']];
  const LTXT = { 'Golden hour': 'Low, warm sunlight just before sunset and after sunrise. Lovely for landscapes, too bright for stars.', 'Blue hour': 'The Sun is just below the horizon (0° to 6°). The sky turns deep blue and the brightest planets and stars appear.', 'Nautical twilight': 'The Sun is 6° to 12° below the horizon. The horizon fades and the main constellations are easy to see.', 'Astronomical twilight': 'The Sun is 12° to 18° below the horizon. It looks dark, but a little light still hides the faintest objects.', 'Full darkness': 'The Sun is more than 18° below the horizon. This is the darkest part of the night, best for the Milky Way and faint objects.' };
  function phase(now, nt) { // one plain sentence about right now
    const u = t => span(t - now); if (!nt.sunset || !nt.sunrise) return '';
    if (now < nt.sunset) return `It is still daytime. The Sun sets in ${u(nt.sunset)}.`;
    if (nt.darkS && now < nt.darkS) return `The Sun has set. It will be fully dark in ${u(nt.darkS)}.`;
    if (nt.darkE && now < nt.darkE) return `It is fully dark now. First light in ${u(nt.darkE)}.`;
    if (now < nt.sunrise) return `The sky is getting lighter. The Sun rises in ${u(nt.sunrise)}.`; return 'The Sun is up.';
  }
  function nowAt(now, nt) { // place of "now" on the picture, null in the daytime
    const p = [[+nt.sunset - 1.5 * H, .02], [+nt.sunset, .125], [+nt.darkS, .375], [+nt.darkE, .625], [+nt.sunrise, .875], [+nt.sunrise + 1.5 * H, .98]]; if (!nt.darkS || now < p[0][0] || now > p[5][0]) return null;
    for (let i = 1; i < 6; i++) if (now <= p[i][0]) return p[i - 1][1] + (now - p[i - 1][0]) / (p[i][0] - p[i - 1][0]) * (p[i][1] - p[i - 1][1]); return null;
  }
  screen('Weather', async (root, q) => { let went = 0;
    const loc = S.getLoc(), nt = theNight(loc), W = A.wx2, INFO = A.wxInfo, now = new Date(), tw = nt.tw || {};
    const b = new Date(+nt.ns + MU), base = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate(), 18) - MU, hours = Array.from({ length: 12 }, (_, i) => new Date(base + i * H)), hh = d => S.fmtH(new Date(+d + MU).getUTCHours());
    const r2 = (a, c) => a && c ? TR(a, c) : '–', LT = [[r2(tw.goldE, nt.sunset), r2(nt.sunrise, tw.goldM)], [r2(nt.sunset, tw.civilE), r2(tw.civilM, nt.sunrise)], [r2(tw.civilE, tw.nautE), r2(tw.nautM, tw.civilM)], [r2(tw.nautE, tw.astroE), r2(tw.astroM, tw.nautM)], ['from ' + T(nt.darkS), 'until ' + T(nt.darkE)]];
    await withWeather(root, (w, wait) => {
      const at = t => w && w.length ? w.reduce((a, c) => Math.abs(c.t - t) < Math.abs(a.t - t) ? c : a) : null, cur = at(now), n = nightAvg(w, nt), hx = hours.map(at), hq = hx.map(W.hourQ);
      const cond = !cur ? (wait ? 'Loading' : 'No forecast') : cur.cc < 20 ? 'Clear' : cur.cc < 50 ? 'Partly cloudy' : cur.cc < 80 ? 'Cloudy' : 'Overcast';
      const pt = (r, a) => [140 + r * Math.sin(a * Math.PI / 180), 140 - r * Math.cos(a * Math.PI / 180)].map(v => v.toFixed(1)), f = (now - base) / H;
      const ring = hq.map((v, i) => `<path d="M${pt(122, i * 30 + 1.6)} A122 122 0 0 1 ${pt(122, i * 30 + 28.4)}" fill="none" stroke="${v == null ? '#24364F' : colNight(v)}" stroke-width="20"><title>${hh(hours[i])}: ${v == null ? 'no data' : v + '% good'}</title></path>`).join('') + (f >= 0 && f <= 12 ? (([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="#011124" stroke-width="3"/>`)(pt(122, f * 30)) : '');
      const see = cur ? S.seeing(n.wind ?? 10, n.rh ?? 70) : null, cl = cur ? S.clarity(n.cc ?? cur.cc, n.rh ?? cur.rh, cur.vis) : null, dew = cur ? S.dewRisk(cur.temp, cur.dew) : null;
      const cond5 = [['Seeing', see || '–', see ? W.goodSeeing(see) : null], ['Clarity', cl ?? '–', cl], ['Humidity', pc(n.rh), W.goodRh(n.rh)], ['Wind', n.wind == null ? '–' : Math.round(n.wind) + ' km/h', W.goodWind(n.wind)], ['Dew', dew === 'Med' ? 'Medium' : dew || '–', dew ? W.goodDew(dew) : null]];
      const ref = nt.sunset ? +nt.sunset - 2 * H : +now, week = Array.from({ length: 7 }, (_, i) => { const d = new Date(ref + i * 864e5), n2 = i ? S.night(loc, d) : nt, a = nightAvg(w, n2); return { d, n2, a, sc: a.s.length ? nightScore(loc, n2, a) : null }; });
      const lay = [['High', 'hi'], ['Middle', 'mid'], ['Low', 'lo']], fi = Math.floor(f), iNow = Math.max(0, Math.min(11, fi));
      page(root, 'Weather', 'Weather', `
        <div class="w-ring"><svg viewBox="0 0 280 280" role="img" aria-label="Tonight hour by hour, from 6 pm to 6 am">${ring}</svg><i style="left:0;right:0;top:0;text-align:center">6 pm</i><i style="left:0;right:0;bottom:0;text-align:center">12 am</i><i style="left:3.6%;top:47%">3 am</i><i style="right:3.6%;top:47%">9 pm</i>
          <div class="w-mid"><div class="ls">${cur ? Math.round(cur.temp) + '°' : '–'}</div><div class="c">${cond}</div><p>${cur ? pc(cur.cc) + ' cloud now' : wait ? '' : 'You may be offline'}</p></div></div>
        <div class="w-leg">${[[GREEN, 'Good'], [AMBER, 'Fair'], [RED, 'Poor']].map(([c, t]) => `<span><i class="dot" style="background:${c}"></i>${t}</span>`).join('')}</div>
        <button class="w-note" data-i="Best"><span>The ring is tonight, hour by hour</span><img class="tipi" src="assets/i/tooltip-closed.svg" alt=""></button>
        ${!w && !wait ? '<div style="padding:12px 20px 0"><button class="pill" data-retry>Try the forecast again</button></div>' : ''}
        <section class="sec" style="padding-top:24px"><span data-at="now"></span>${h2('Tonight’s conditions', 'Tap a line to learn what it means')}<div style="margin-top:8px">${cond5.map(([k, v, g]) => `<button class="w-c" data-i="${k}"><i class="dot" style="background:${g == null ? '#33445E' : colNight(g)}"></i><span>${k === 'Dew' ? 'Dew risk' : k}</span><b class="n">${v}</b><img class="tipi" src="assets/i/tooltip-closed.svg" alt=""></button>`).join('')}</div></section>
        <section class="sec"><span data-at="week"></span>${h2('Next 7 nights', 'Night score out of 100')}<div class="w-7">${week.map((x, i) => `<button data-d="${i}" aria-label="${S.fmtDay(x.d)}: night score ${x.sc == null ? 'not available yet' : x.sc}"><span>${S.fmtDay(x.d)}</span><img src="assets/i/report-${x.sc == null || x.sc < 30 ? 'cloudy' : x.sc >= 60 ? 'clear' : 'partly'}.svg" alt="" style="${x.sc == null ? 'filter:grayscale(1) opacity(.5)' : ''}"><b class="n" style="color:${colNight(x.sc)}">${x.sc == null ? '–' : x.sc}</b></button>`).join('')}</div></section>
        <section class="sec">${h2('Clouds tonight', 'Brighter means more cloud')}<div style="margin-top:12px">${lay.map(([t, k]) => `<div class="w-l"><span>${t}</span><span>${hx.map((x, i) => `<button data-notap data-c="${k}|${i}|${t}" aria-label="${t} clouds at ${hh(hours[i])}" style="background:rgba(220,226,236,${x && f <= 24 ? (.08 + .8 * x[k] / 100).toFixed(2) : .08});${i === fi ? 'outline:2px solid ' + ORANGE : ''}"></button>`).join('')}</span><b class="n">${hx[iNow] ? pc(hx[iNow][k]) : '–'}</b></div>`).join('')}</div><div class="w-h">${hours.filter((_, i) => !(i % 2)).map(d => `<span>${hh(d)}</span>`).join('')}</div></section>
        <section style="padding-top:36px"><div style="padding:0 20px">${h2('When will it be dark?')}<p class="d-big">${nt.darkS ? `${TB(nt.darkS)} to ${TB(nt.darkE)}` : 'Not fully dark'}</p><p style="margin-top:8px;line-height:1.5">${nt.darkS ? `That is ${span(nt.darkH * H)} of full darkness, the best time for faint stars.` : 'The sky keeps a little light all night.'}</p></div>
          <div class="d-sky"><img src="assets/n/night.webp" alt="The sky over the sea from sunset, through the dark night, to sunrise"><span class="d-now" hidden></span></div>
          <ul class="d-4"><li><b class="n">${TB(nt.sunset)}</b>Sun sets</li><li class="or"><b class="n">${TB(nt.darkS)}</b>Fully dark</li><li class="or"><b class="n">${TB(nt.darkE)}</b>First light</li><li><b class="n">${TB(nt.sunrise)}</b>Sun rises</li></ul>
          <div style="padding:32px 20px 0">${h2('How the light changes', 'Tap a line to learn more')}</div><div class="d-h"><span></span><span>Evening</span><span>Morning</span></div>
          ${LIGHT.map(([t, s, p], i) => `<button class="d-r" data-l="${t}" style="--p:url(${location.pathname.replace(/[^/]*$/, '')}assets/b/${p}.webp)"><span><b>${t}</b><small>${s}</small></span><span>${LT[i][0]}</span><span>${LT[i][1]}</span></button>`).join('')}</section>
        <section class="sec">${h2('Around the island')}${row(`<img class="ic" style="width:32px;height:32px;object-fit:contain" src="assets/lp/logo_${/Rodrigues/.test(loc.n) ? 'rod' : 'mru'}.png" alt="">`, 'Light pollution map', `Bortle ${loc.b} where you are`, '#/LightMap')}${row(im('report-clear'), 'Clear sky reports', '<span data-rep>See what others report right now</span>', '#/ClearSky')}
          <p style="margin-top:20px;font-size:12px;color:#A9AFBC">Forecast by Open-Meteo, checked at ${T(now)}</p></section>`);
      $$('[data-i]', root).forEach(x => x.onclick = () => AstroTip(x, ...INFO[x.dataset.i])); $$('[data-l]', root).forEach(x => x.onclick = () => AstroTip(x, x.dataset.l, LTXT[x.dataset.l]));
      $$('[data-c]', root).forEach(x => x.onclick = () => { const [k, i, t] = x.dataset.c.split('|'), v = hx[+i]; AstroTip(x, `${t} clouds at ${hh(hours[+i])}`, v ? `${Math.round(v[k])}% of the sky covered.` : 'No forecast for this hour yet.'); });
      $$('[data-d]', root).forEach(x => x.onclick = () => nightSheet(loc, week[+x.dataset.d])); const re = $('[data-retry]', root); if (re) re.onclick = () => A.route();
      ticks.push(t => { const p = $('[data-phase]', root), m = $('.d-now', root), x = nowAt(+t, nt);  if (m) { m.hidden = x == null; if (x != null) { m.style.left = x * 100 + '%'; m.classList.toggle('r', x > .8); } } }); tick(); if (!went) { went = 1; at2(root, q); }
    });
    try { const { data } = await Community.sb.from('sky_reports').select('status').eq('status', 'clear').gte('created_at', new Date(Date.now() - 2 * H).toISOString()); const el = $('[data-rep]', root); if (el && data) el.textContent = data.length ? `${data.length} clear around the island right now` : 'No clear sky reported right now'; } catch (e) {}
  });
  function nightSheet(loc, { d, n2: nt, a, sc }) {
    const vis = nt.planets.filter(p => p.visible).map(p => p.name).join(', ') || 'No bright planet', r = (k, v) => `<div class="sh-row">${k}<small>${v}</small></div>`;
    sheet(`<h3>${esc(S.fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' }))}</h3><p style="font-size:32px;font-weight:700;color:${colNight(sc)};margin:6px 0">${sc == null ? '–' : sc}<small style="font-size:13px;color:#C4C8D2;font-weight:500"> ${sc == null ? 'No forecast yet' : S.label(sc).toLowerCase()}</small></p>
      ${r('Cloud', a.cc == null ? 'No forecast yet' : pc(a.cc) + ' on average overnight')}${r('Moon', `${Math.round(nt.moon.illum * 100)}% lit, ${nt.moon.name.toLowerCase()}`)}${r('Full darkness', nt.darkS ? `${T(nt.darkS)} to ${T(nt.darkE)}` : 'None')}${r('Planets up', esc(vis))}<button class="sh-btn" data-close>Close</button>`);
  }

  // ---------- Moon ----------
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], loc3 = d => { const t = new Date(+d + MU); return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() }; }, at22 = (y, m, d, h = 22) => new Date(Date.UTC(y, m, d, h) - MU);
  let sel = null, view = null;
  screen('Moon', async (root, q) => {
    const E = S.A, loc = S.getLoc(), obs = S.observer(loc); sel = loc3(new Date()); view = { y: sel.y, m: sel.m };
    const ch = d => `<svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    page(root, 'Moon', 'Explore', `<section class="m-hero" aria-label="Moon phase"><canvas role="img"></canvas><svg viewBox="0 0 360 372" aria-hidden="true"><circle cx="180" cy="186" r="138" fill="none" stroke="#33445E" stroke-width="2"/><path data-arc fill="none" stroke="${ORANGE}" stroke-width="3"/><circle data-dot r="9" fill="${ORANGE}"/><g fill="#C4C8D2" font-family="Montserrat" font-size="12" text-anchor="middle"><text x="180" y="36">New</text><text x="180" y="346">Full</text><text x="338" y="190">First</text><text x="22" y="190">Last</text></g></svg></section>
      <div class="m-name"><h2 data-nm></h2><p data-lit></p></div><div class="m-3"></div>
      <section class="sec">${h2('Next phases')}<div class="m-4"></div></section>
      <section class="sec"><div class="m-h" data-at="cal"><button class="m-mon" data-pick aria-label="Choose another date"><span data-mon></span><svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="#F09D51" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 1l4 4 4-4"/></svg></button><div><button class="lnk" data-today>Today</button><button data-p aria-label="Previous month">${ch('M10 2 2 10l8 8')}</button><button data-n aria-label="Next month">${ch('M2 2l8 8-8 8')}</button></div></div><div class="m-g"></div>
        <p class="m-k"><span><i style="background:#6FB1FF"></i>New Moon</span><span><i style="background:${ORANGE}"></i>Full Moon</span></p></section>`, EXP);
    const cv = $('.m-hero canvas', root), wd = d => S.fmtDate(d, { weekday: 'short' });
    function day() {
      const t = at22(sel.y, sel.m, sel.d), el = E.MoonPhase(t), a = Math.max(.5, Math.min(359.5, el)) * Math.PI / 180, x = (180 + 138 * Math.sin(a)).toFixed(1), y = (186 - 138 * Math.cos(a)).toFixed(1), nm = S.phaseName(el);
      MoonPhase.draw(cv, el, 246 * Math.min(3, devicePixelRatio || 2)); cv.setAttribute('aria-label', nm); $('[data-arc]', root).setAttribute('d', `M180 48 A138 138 0 ${el > 180 ? 1 : 0} 1 ${x} ${y}`); const o = $('[data-dot]', root); o.setAttribute('cx', x); o.setAttribute('cy', y);
      $('[data-nm]', root).textContent = nm; $('[data-lit]', root).innerHTML = `<b>${Math.round(E.Illumination('Moon', t).phase_fraction * 100)}%</b> lit, day ${(el / 360 * 29.53).toFixed(1)} of 29.5`;
      const d0 = at22(sel.y, sel.m, sel.d, 0); let up = null, dn = null; try { const r = E.SearchRiseSet('Moon', obs, +1, d0, 1); up = r && r.date; } catch (e) {} try { const r = E.SearchRiseSet('Moon', obs, -1, up || d0, up ? 1.1 : 1); dn = r && r.date; } catch (e) {}
      $('.m-3', root).innerHTML = `<div>${im('moonrise', '')}<b class="n">${TB(up)}</b><small>${up ? 'Rises ' + wd(up) : 'No rise'}</small></div><div>${im('moonset', '')}<b class="n">${TB(dn)}</b><small>${dn ? 'Sets ' + wd(dn) : 'No set'}</small></div><div><b class="n or">${Math.round(S.horiz('Moon', t, obs).dist * 149597.8707)}k km</b><small>Distance</small></div>`;
      const nx = []; try { let q = E.SearchMoonQuarter(at22(sel.y, sel.m, sel.d, 0)); for (let k = 0; k < 4; k++) { nx.push(q); q = E.NextMoonQuarter(q); } } catch (e) {}
      const b4 = $('.m-4', root); b4.innerHTML = nx.map(q => `<div><canvas></canvas><b>${S.fmtDate(q.time.date, { day: 'numeric', month: 'short' })}</b>${['New Moon', 'First quarter', 'Full Moon', 'Last quarter'][q.quarter]}</div>`).join(''); $$('canvas', b4).forEach((c, i) => MoonPhase.draw(c, nx[i].quarter * 90, 132));
    }
    function month() {
      const { y, m } = view, g = $('.m-g', root), lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), mark = {};
      try { let q = E.SearchMoonQuarter(at22(y, m, 1, 0)); for (let k = 0; k < 8; k++) { const l = loc3(q.time.date); if (l.y !== y || l.m !== m) break; if (q.quarter === 0) mark[l.d] = ['#6FB1FF', 'New Moon']; if (q.quarter === 2) mark[l.d] = [ORANGE, 'Full Moon']; q = E.NextMoonQuarter(q); } } catch (e) {}
      $('[data-mon]', root).textContent = `${MON[m]} ${y}`;
      g.innerHTML = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span>${d}</span>`).join('') + '<span></span>'.repeat(lead) + Array.from({ length: days }, (_, i) => i + 1).map(d => `<button data-d="${d}" aria-pressed="${sel.y === y && sel.m === m && sel.d === d}" aria-label="${d} ${MON[m]}${mark[d] ? ', ' + mark[d][1] : ''}"><canvas></canvas>${d}${mark[d] ? `<i style="background:${mark[d][0]}"></i>` : ''}</button>`).join('');
      $$('button', g).forEach(b => { const d = +b.dataset.d; MoonPhase.draw($('canvas', b), E.MoonPhase(at22(y, m, d)), 96); b.onclick = () => { sel = { y, m, d }; day(); $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b)); }; });
    }
    const step = k => () => { const d = new Date(Date.UTC(view.y, view.m + k, 1)); view = { y: d.getUTCFullYear(), m: d.getUTCMonth() }; month(); };
    $('[data-p]', root).onclick = step(-1); $('[data-n]', root).onclick = step(1); $('[data-today]', root).onclick = () => { sel = loc3(new Date()); view = { y: sel.y, m: sel.m }; day(); month(); };
    $('[data-pick]', root).onclick = () => pickDate(sel, v => { sel = v; view = { y: v.y, m: v.m }; day(); month(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    await MoonPhase.ready; day(); month(); at2(root, q);
  });

  // ---------- Milky Way ----------
  // photo score of any night: how high the core gets in full darkness, and how much Moonlight there is at that moment
  function photoNight(loc, k) { const cn = S.coreNight(loc, new Date(k + 'T18:00:00+04:00')), il = cn.nt.moon.illum; let b = null;
    for (const s of cn.samples) { if (!cn.nt.darkS || s.t < cn.nt.darkS || s.t > cn.nt.darkE || s.alt < 10) continue; const ma = S.horiz('Moon', s.t, cn.nt.obs).alt, sc = Math.round(100 * Math.min(1, (s.alt - 10) / 40) * (ma > -1 ? 1 - il * .95 : 1)), r = sc + s.alt / 1000; if (!b || r > b.r) b = { r, sc, t: s.t, alt: s.alt, ma }; }
    return { sc: b ? b.sc : 0, b, il, why: !b ? 'The core of the Milky Way is too low' : b.ma > 0 && il > .3 ? 'The Moon is bright and in the sky' : b.alt < 30 ? 'The core stays low' : b.ma > 0 ? 'High up, with a thin Moon' : 'High up, with no Moon in the sky' }; }
  const arw = p => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
  const SEASON = [[18, '#EE7A4B'], [42, '#EDBD52'], [58, '#E3CC52'], [76, '#A6D264'], [90, '#86D06F'], [100, '#6FCF7C'], [100, '#6FCF7C'], [88, '#86D06F'], [72, '#BFCD5A'], [54, '#E6C552'], [28, '#EE8A4C'], [10, RED]];
  screen('MilkyWay', (root, q) => {
    const loc = S.getLoc(), base = q.d ? new Date(q.d + 'T18:00:00+04:00') : new Date(), c = S.coreNight(loc, base), up = c.best.alt > 5; let n = c;
    if (!up) for (let k = 1; k < 300; k++) { const c2 = S.coreNight(loc, new Date(+base + k * 864e5)); if (c2.best.alt > 20) { n = c2; break; } } // next night with the core in a dark sky
    const day = d => S.fmtDate(d, { day: 'numeric', month: 'long' }), bt = n.best.t || new Date(+n.nt.sunset + 5 * H), bh = new Date(+bt + MU).getUTCHours(), part = bh >= 3 && bh < 12 ? 'before sunrise' : bh < 3 ? 'after midnight' : bh < 21 ? 'in the evening' : 'before midnight';
    page(root, 'MilkyWay', 'Explore', `<section class="y-hero" style="--p:url(${location.pathname.replace(/[^/]*$/, '')}assets/b/d2843383ce86af2405a2add0ee000c5d.jpg)"><button class="y-date" data-date aria-label="Choose another night"><img src="assets/i/calendar.svg" alt="">${S.fmtDate(base, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')}</button>
        <div class="y-txt"><h2>The core is ${up ? 'up' : 'down'} ${q.d ? 'on ' + day(base) : 'tonight'}</h2><p>${up ? `Best at ${T(bt)}, ${Math.round(n.best.alt)}° high` : `It comes back on ${day(bt)}, ${part}`}</p><button class="pill" data-map>Open in Sky Map</button></div></section>
      <section class="sec" style="padding-top:28px">${h2('Choose a night to photograph it', 'Scored only on the height of the Milky Way and the light of the Moon')}<div class="y-n"><button data-s="-1" aria-label="Previous night">${arw('M15 6l-6 6 6 6')}</button><button class="y-pick" data-date2 aria-label="Choose any date"><span data-nd></span><svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="#F09D51" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 1l4 4 4-4"/></svg></button><button data-s="1" aria-label="Next night">${arw('M9 6l6 6-6 6')}</button></div>
        <div class="y-sc" role="status"><b class="n" data-ns></b><span data-nw></span><small data-ny></small></div>
        <div class="y-3"><div><small>Best time</small><b class="or" data-nt></b></div><div><small>Height</small><b data-nh></b></div><div><small>Moon</small><b data-nm2></b></div></div></section>
      <section class="sec">${h2('Core season', 'February to October, at its best in winter')}<div class="y-s" role="img" aria-label="How easy the core is to see each month, best in June and July">${SEASON.map(([v, k], i) => `<span class="${i === new Date(+base + MU).getUTCMonth() ? 'on' : ''}"><i style="height:${Math.round(v * .8)}px;background:${k}"></i>${MON[i][0]}</span>`).join('')}</div><p style="margin-top:10px;font-size:12px;color:#A9AFBC">Taller means easier to see. ${q.d ? 'You chose' : 'We are in'} ${MON[new Date(+base + MU).getUTCMonth()]}.</p></section>
      <section class="sec">${h2('Best windows in 2027')}<ul class="y-w" style="margin-top:8px">${['5 to 15 April', '28 April to 15 May', '25 May to 14 June', '22 June to 12 July'].map(t => `<li><i class="dot" style="background:${GREEN}"></i>${t}</li>`).join('')}</ul></section>
      <section style="padding:36px 20px 0">${h2('Photograph it', 'Start with these settings on your camera')}
        <div class="cam" role="img" aria-label="Camera screen: manual mode, 25 seconds, f/2.8, ISO 3200, 20 mm lens on manual focus"><div><div class="cam-t"><span><b>M</b>RAW</span><span>2 s timer<i></i></span></div><div class="cam-v"><i></i><i></i><i></i><i></i><u></u><span>Lens on manual focus, MF</span></div><div class="cam-b">${[['25 s', 'Shutter'], ['f/2.8', 'Aperture'], ['3200', 'ISO'], ['20 mm', 'Lens']].map(([v, l]) => `<span><b>${v}</b>${l}</span>`).join('')}</div></div></div>
        <a class="y-guide" href="#/PhotoGuide">${im('camera')}<span><b>Open the photo guide</b><small>Find the right exposure for your camera</small></span>${arw('M9 6l6 6-6 6')}</a></section>`, EXP);
    const key = d => new Date(+d + MU).toISOString().slice(0, 10); let nd = q.d || key(n.best.t && !up ? new Date(+n.best.t - 12 * H) : base);
    const put = (k, v) => $(`[data-${k}]`, root).textContent = v;
    function night(k) { nd = k; const { sc, b, il, why } = photoNight(loc, k); put('nd', S.fmtDate(new Date(k + 'T18:00:00+04:00'), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(',', '')); put('ns', sc); $('[data-ns]', root).style.color = colScore(sc);
      put('nw', sc >= 80 ? 'Great night' : sc >= 60 ? 'Good night' : sc >= 30 ? 'Fair night' : 'Choose another night');
      put('ny', why);
      put('nt', b ? T(b.t) : 'Not up'); put('nh', b ? Math.round(b.alt) + '°' : 'Low'); put('nm2', Math.round(il * 100) + '% lit'); }
    night(nd);
    // no date chosen and a poor night: open on the next new Moon with a good score
    if (!q.d && +$('[data-ns]', root).textContent < 60) { let d = new Date(), k0 = nd; for (let i = 0; i < 4; i++) { const r = S.A.SearchMoonPhase(0, d, 40); if (!r) break; night(key(r.date)); if (+$('[data-ns]', root).textContent >= 60) { k0 = null; break; } d = new Date(+r.date + 5 * 864e5); } if (k0) night(k0); }
    $$('.y-n [data-s]', root).forEach(b => b.onclick = () => night(key(new Date(Date.parse(nd + 'T18:00:00+04:00') + b.dataset.s * 864e5))));
    const ask = fn => () => { const [y, m, d] = nd.split('-').map(Number); pickDate({ y, m: m - 1, d }, v => fn(`${v.y}-${String(v.m + 1).padStart(2, '0')}-${String(v.d).padStart(2, '0')}`), 'Choose a night'); };
    $('[data-date2]', root).onclick = ask(night); $('[data-map]', root).onclick = () => openMap('skymap/?q=Sagittarius'); $('[data-date]', root).onclick = ask(k => go('MilkyWay', { d: k }));
  });

  // ---------- photo guide ----------
  const SENS = [['Full frame', 1], ['APS-C', 1.5], ['Canon APS-C', 1.6], ['Micro 4/3', 2]], LENS = [14, 16, 18, 20, 24, 35, 50, 85];
  screen('PhotoGuide', root => { let { s = 0, f = 20 } = A.store.get('cam', {}) || {};
    const STEP = [['Put the camera on a tripod', 'Any movement blurs the stars.'], ['Turn the dial to M', 'You set everything yourself. Save in RAW if you can.'], ['Set the lens to manual focus, MF', 'Autofocus cannot lock on the stars. Zoom on a bright star on the screen and turn the ring until it is a tiny point.'], ['Open the aperture', 'f/2.8, or the lowest number your lens has.'], ['Set ISO 3200', 'Go down if the photo looks grey, up to 6400 if it is too dark.'], ['Use a 2 second timer', 'So your finger does not shake the camera.'], ['With a phone', 'Night mode on, phone on a support, 10 to 30 seconds.']];
    page(root, 'PhotoGuide', '', `${bar('Photo guide')}<section class="sec" style="padding-top:16px">${h2('How long can I expose?', 'The 500 rule gives the longest time before stars turn into lines')}
      <p class="g-l">Your camera sensor</p><div class="g-c two">${SENS.map(([t], i) => `<button data-sn="${i}">${t}</button>`).join('')}</div><p class="g-l">Your lens</p><div class="g-c">${LENS.map(x => `<button data-ln="${x}">${x} mm</button>`).join('')}</div>
      <div class="g-r" role="status"><b class="n"><span data-ex></span> s</b><span>longest exposure</span><small data-how></small></div><p class="sub">On cameras above 30 megapixels, or for a big print, use half of this time.</p></section>
      <section class="sec">${h2('Step by step')}<ol class="g-s">${STEP.map(([a, b], i) => `<li><b class="n">${i + 1}</b><span><b>${a}</b><small>${b}</small></span></li>`).join('')}</ol></section>`);
    const paint = () => { const c = SENS[s][1]; $$('[data-sn]', root).forEach(b => b.setAttribute('aria-pressed', +b.dataset.sn === s)); $$('[data-ln]', root).forEach(b => b.setAttribute('aria-pressed', +b.dataset.ln === f)); $('[data-ex]', root).textContent = Math.floor(500 / (f * c)); $('[data-how]', root).textContent = `500 ÷ ${f} mm${c > 1 ? ` × ${c} crop` : ''}`; A.store.set('cam', { s, f }); };
    $$('[data-sn]', root).forEach(b => b.onclick = () => { s = +b.dataset.sn; paint(); }); $$('[data-ln]', root).forEach(b => b.onclick = () => { f = +b.dataset.ln; paint(); }); $('[data-back]', root).onclick = goBack('MilkyWay'); paint(); });

  // ---------- Events ----------
  const KIND = { Moon: ['newmoon', 'fullmoon', 'moon'], Meteors: ['meteor'], Eclipses: ['solar', 'lunar'], Comets: ['comet'], Planets: ['planet', 'conj'] };
  const icon = e => e.kind === 'planet' && e.body ? 'planet-' + e.body.toLowerCase() : e.kind === 'fullmoon' && e.name === 'Supermoon' ? 'supermoon' : e.kind === 'lunar' && e.type !== 'total' ? 'lunar-' + e.type : { newmoon: 'new-moon', fullmoon: 'full-moon', meteor: 'meteor', lunar: 'lunar-eclipse', solar: 'solar-eclipse', conj: 'conjunction', comet: 'comet' }[e.kind] || 'celestial-event';
  const isSet = e => { const t = +Reminders.eventTime(e); return Reminders.all().some(r => r.name === e.name && Math.abs(r.t - t) < 2 * 864e5); };
  screen('Events', async root => {
    const loc = S.getLoc(), now = new Date(); page(root, 'Events', 'Explore', '<p class="sub" style="padding:60px 20px;text-align:center">Working out what you can see from here…</p>', EXP);
    if (S.eventsReady) await S.eventsReady(loc, now); if (!root.isConnected) return;
    const ev = S.events(loc, now), hi = A.pickHi(ev, now); let hero = '';
    if (hi) {
      const key = d => Date.parse(new Date(+d + MU).toISOString().slice(0, 10)), dd = Math.round((key(A.evDay(hi)) - key(now)) / 864e5), bits = [];
      try { const n = S.eventNight(hi, loc), f = n.good[0], h = f ? new Date(+f.d + MU).getUTCHours() : null; if (n.top.alt > 0) bits.push(`${h == null ? 'All night' : h >= 18 && h < 21 ? 'Early evening' : h >= 21 ? 'Before midnight' : h < 4 ? 'After midnight' : 'Before sunrise'}, look ${way(n.top.az)}.`);
        if (n.body !== 'Moon') { const N = S.night(loc, new Date(+hi.day)), m = N.moon, inN = d => d && d > N.sunset && d < N.sunrise; bits.push(m.illum < .05 || m.upFrac === 0 ? 'No Moon in the way.' : inN(m.set) ? `The Moon sets at ${T(m.set)}.` : inN(m.rise) ? `The Moon rises at ${T(m.rise)}.` : 'The Moon is up all night.'); }
        hi._l = n.top.alt > 0 ? `${n.body ? n.what : 'Radiant'} ${Math.round(n.top.alt)}° high at ${T(n.top.d)}` : ''; } catch (e) { console.error('hi', e); }
      hero = `<section class="e-hero"><img src="assets/ev/${A.bgOf(hi).slice(3)}-s.webp" alt=""><div><p class="or" style="font-weight:600">Next, ${dd <= 0 ? 'tonight' : dd === 1 ? 'tomorrow' : `in ${dd} days`}</p><a href="#/EventDetail?e=${encodeURIComponent(hi.id)}"><h2>${esc(hi.name)}</h2><p class="p">${A.nightOf(hi)}.<br>${bits.join(' ')}</p><div class="e-sc"><b class="n" style="color:${colScore(hi.score)}">${hi.score}</b><span>${hi.score >= 60 ? 'Good' : hi.score >= 30 ? 'Fair' : 'Poor'} from ${esc(short(loc.n))}${hi._l ? '<br>' + hi._l : ''}</span></div></a><button class="pill" data-hi></button></div></section>`;
    }
    const F = [['All', 'calendar'], ['Moon', 'full-moon'], ['Meteors', 'meteor'], ['Eclipses', 'lunar-eclipse'], ['Comets', 'comet'], ['Planets', 'planet-saturn']], months = [];
    [...ev].sort((a, b) => a.from - b.from).forEach(e => { const t = S.fmtDate(A.evDay(e), { month: 'long', year: 'numeric' }); let g = months[months.length - 1]; if (!g || g.t !== t) months.push(g = { t, l: [] }); g.l.push(e); });
    const item = e => { const d = A.evDay(e), sub = A.evSub(e).split(' · ').map(cap); return `<div class="e-r ${A.bgOf(e)}" data-ev="${e.kind}" data-id="${e.id}" role="link" tabindex="0"><u></u><div class="e-d">${S.fmtDay(d)}<b class="n">${S.fmtDate(d, { day: 'numeric' })}</b></div><div class="e-t"><b><img src="assets/i/${icon(e)}.svg" alt="">${esc(e.name)}</b><span>${T(e.from)} to ${T(e.to)}</span>${e.kind === 'newmoon' ? '' : `<span class="bt">Best time ${T(e.best)}</span>`}${A.late(e) ? `<small>${A.nightOf(e)}</small>` : ''}${sub.map(s => `<small>${s}</small>`).join('')}<small class="or" data-w hidden></small></div><div class="e-x"><b class="n" style="color:${colScore(e.score)}" aria-label="Visibility score ${e.score} out of 100">${e.score}</b><button data-bell>${ai('notification')}</button></div></div>`; };
    page(root, 'Events', 'Explore', `${hero}<section class="sec">${h2('Coming up in ' + (/Rodrigues/.test(loc.n) ? 'Rodrigues' : 'Mauritius'), 'Scored on how well you will see it, not on weather')}<div class="e-f">${F.map(([n, i]) => `<button data-f="${n}" aria-pressed="${n === 'All'}"><img src="assets/i/${i}.svg" alt="">${n}</button>`).join('')}</div></section>
      ${months.map((m, i) => `<section class="e-m"><h2>${m.t}</h2>${m.l.map(item).join('')}${i ? '' : A.bookRow('events')}</section>`).join('') || '<p class="sub" style="padding:24px 20px">No visible event in the next 12 months from here.</p>'}<p class="sub" data-none hidden style="padding:28px 20px"></p>`, EXP);
    const find = r => ev.find(x => x.id === r.dataset.id);
    const bells = () => { $$('.e-r', root).forEach(r => { const e = find(r), on = isSet(e), b = $('[data-bell]', r); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', (on ? 'Remove the reminder: ' : 'Remind me: ') + e.name); }); const p = $('[data-hi]', root); if (p) { const on = isSet(hi); p.textContent = on ? 'Reminder set, tap to remove' : 'Remind me'; p.classList.toggle('set', on); } };
    const flip = async e => { if (isSet(e)) Reminders.forget(e.name); else await Reminders.remindEvent(e); bells(); }; bells();
    const p = $('[data-hi]', root); if (p) p.onclick = () => flip(hi);
    $$('.e-r', root).forEach(r => { const open = () => go('EventDetail', { e: r.dataset.id }); r.onclick = x => { if (x.target.closest('[data-bell]')) { x.stopPropagation(); flip(find(r)); } else open(); }; r.onkeydown = x => { if (x.key === 'Enter' && x.target === r) open(); }; });
    $$('[data-f]', root).forEach(b => b.onclick = () => { const f = b.dataset.f; $$('[data-f]', root).forEach(x => x.setAttribute('aria-pressed', x === b)); let any = 0;
      $$('.e-m', root).forEach(m => { let k = 0; $$('.e-r', m).forEach(r => { const on = f === 'All' || (KIND[f] || []).includes(r.dataset.ev); r.hidden = !on; r.style.display = on ? '' : 'none'; if (on) k++; }); m.style.display = k ? '' : 'none'; any += k; const bk = $('.book-row', m); if (bk) bk.style.display = f === 'All' ? '' : 'none'; });
      const no = $('[data-none]', root); no.hidden = !!any; no.textContent = f === 'Comets' ? 'No comet in the list. A bright one will be added here when it can be seen.' : `No ${f.toLowerCase()} visible from here in the next 12 months.`; });
    // weather hint for the next few nights: never part of the score
    A.wx(loc).then(w => w && ev.forEach(e => { if (e.from - now > 7 * 864e5) return; const g = S.between(w, new Date(e.from - 18e5), new Date(+e.to + 18e5)); if (!g.length) return; const cc = Math.round(S.avg(g, 'cc')), el = $(`[data-id="${e.id}"] [data-w]`, root); if (el) { el.hidden = false; el.textContent = `Weather: ${cc < 30 ? 'clear' : cc < 65 ? 'some cloud' : 'cloudy'}, ${cc}%`; } })).catch(() => {});
  });

  // ---------- one event ----------
  const KNAME = { meteor: 'Meteor shower', newmoon: 'Moon phase', fullmoon: 'Moon phase', lunar: 'Lunar eclipse', solar: 'Solar eclipse', planet: 'Planet', conj: 'Two objects close together', comet: 'Comet' };
  screen('EventDetail', async (root, q) => {
    const loc = S.getLoc(); page(root, 'EventDetail', '', '<p class="sub" style="padding:80px 20px;text-align:center">Working out what you can see from here…</p>');
    await S.eventsReady(loc); if (!root.isConnected) return; const ev = S.events(loc, new Date()), e = ev.find(x => x.id === q.e) || A.pickHi(ev); if (!e) return go('Events');
    const n = S.eventNight(e, loc), nt = n.nt, mo = nt.moon, body = n.body, top = n.top, L = [], line = (i, t, s) => L.push([i, t, s]), sun = e.kind === 'solar', dark = e.kind === 'newmoon';
    if (dark) line('tonight', `Dark from ${T(e.from)} to ${T(e.to)}`, 'No Moonlight: the best night of the month for faint stars'); else line(sun ? 'sun' : 'best-time-star', `Best time ${T(e.best)}`, `You can see it from ${T(e.from)} to ${T(e.to)}`);
    if (!dark && top.alt > 0) line('clarity-eye', `Look ${way(top.az)}, ${Math.round(top.alt)}° up`, e.zhr ? 'The meteors seem to come from there, but watch the whole sky' : 'Point your phone at it in the Sky Map');
    if (e.zhr) { const a = Math.sin(Math.max(0, top.alt) * Math.PI / 180) * (1 - .6 * mo.illum * mo.upFrac) * e.zhr, f = v => v < 1 ? 'under 1' : Math.round(v); line('meteor', `About ${f(a * (1 - (loc.b - 1) / 10))} meteors an hour here`, `About ${f(a)} from a dark place`); }
    if (sun) line('safety', 'Use a certified solar filter', 'Never look at the Sun without one, even for a second');
    else { if (body === 'Moon') line('full-moon', `The Moon is ${Math.round(mo.illum * 100)}% lit`, mo.set ? `Sets at ${T(mo.set)}` : 'Up all night'); else if (!dark) line('moon', mo.illum < .05 || mo.upFrac === 0 ? 'No Moon in the way' : `The Moon is ${Math.round(mo.illum * 100)}% lit`, mo.set && mo.set < nt.sunrise ? `Sets at ${T(mo.set)}` : mo.rise ? `Rises at ${T(mo.rise)}` : 'In the sky all night'); if (!dark && nt.darkS) line('tonight', `Dark from ${T(nt.darkS)} to ${T(nt.darkE)}`, `Sky darkness ${loc.b} out of 9 where you are, 1 is the darkest`); }
    line('cloud', 'Cloud forecast from ' + S.fmtDate(new Date(+e.date - 6 * 864e5), { day: 'numeric', month: 'long' }), 'It opens a week before the event');
    const w = e.score >= 60 ? 'Good' : e.score >= 30 ? 'Fair' : 'Poor';
    page(root, 'EventDetail', '', `<section class="v-hero ${A.bgOf(e)}"><img src="assets/ev/${A.bgOf(e).slice(3)}-b.webp" alt=""><button data-back aria-label="Back">${arw('M15 6l-6 6 6 6')}</button><button data-share aria-label="Share with friends">${ai('share')}</button><div><p class="or">${KNAME[e.kind] || 'Celestial event'}</p><h1>${esc(e.name)}</h1><p>${A.nightOf(e)}</p></div></section>
      <section class="v-sc"><b class="n" style="color:${colScore(e.score)}">${e.score}</b><div><b style="color:${colScore(e.score)}">${w} from ${esc(short(loc.n))}</b><small>Scored on height and darkness, not on weather</small></div></section>
      <section class="sec" style="padding-top:12px">${L.map(([i, t, s], k) => `<div class="v-l"${k === L.length - 1 ? ' data-wx' : ''}>${im(i)}<div><b>${t}</b><small>${s}</small></div></div>`).join('')}
        ${dark ? '' : '<button class="pill" data-map style="margin-top:24px">See it in the Sky Map</button>'}<button class="${dark ? 'pill' : 'v-b'}" data-rem ${dark ? 'style="margin-top:24px"' : ''}></button><button class="lnk" data-ics style="width:100%;justify-content:center;font-size:14px">Add to my calendar</button></section>`);
    $('[data-back]', root).onclick = goBack('Events'); const b = $('[data-rem]', root), paint = () => { const on = isSet(e); b.textContent = on ? 'Reminder set, tap to remove' : 'Remind me'; b.classList.toggle('set', on); }; paint(); b.onclick = async () => { if (isSet(e)) Reminders.forget(e.name); else await Reminders.remindEvent(e); paint(); };
    $('[data-ics]', root).onclick = () => A.eventIcs(e); $('[data-share]', root).onclick = () => A.share(e.name + ' from Mauritius', 'Score ' + e.score + ' in Astro Sky App'); const mp = $('[data-map]', root); if (mp) mp.onclick = () => openMap(A.skyLink(e));
    A.wx(loc).then(wx => { if (!wx || !root.isConnected || e.from - Date.now() > 7 * 864e5) return; const g = S.between(wx, new Date(e.from - 18e5), new Date(+e.to + 18e5)); if (!g.length) return; const cc = Math.round(S.avg(g, 'cc')), x = $('[data-wx]', root); $('b', x).textContent = `${cc}% cloud forecast`; $('small', x).textContent = cc < 30 ? 'It looks clear' : cc < 65 ? 'Some cloud, look between the gaps' : 'It looks cloudy, check again later'; }).catch(() => {});
  });

  window.Clean = { shell, tabs, page, head, bar, goBack, pickDate };
})();
