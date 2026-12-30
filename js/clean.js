/* Astro Sky App: the main screens in the cleaner style (v40).
   Tonight, Weather, Moon, Milky Way and Events are drawn here; the calculations stay in sky.js. */
(function () {
  const A = window.App, S = window.Sky, C = A.C, { $, $$, sheet, closeSheet, go, toast, short } = A, T = S.fmtT, H = 3600e3, MU = 4 * H;
  const TB = d => T(d).replace(/\u00a0([ap]m)$/, '<i class="ap">$1</i>'), TR = (a, c) => { const x = T(a), y = T(c); return x.slice(-2) === y.slice(-2) ? x.slice(0, -3) + ' – ' + y : x + ' – ' + y; }; // big times get a small am or pm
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
  const TAB = { Tonight: 0, Weather: 1, LightMap: 1, ClearSky: 1, Moon: 3, MilkyWay: 3, Events: 3, EventDetail: 3, Community: 4, Forum: 4, Contest: 4, Profile: 4, Thread: 4, Photo: 4, Settings: 4 };
  const navHtml = name => NAV.map(([h, n, i], k) => i ? `<a href="#/${h}"${TAB[name] === k ? ' aria-current="page"' : ''}><img src="assets/i/${i}.svg" alt="">${n}</a>` : `<a class="map" href="#/SkyMap"><span><i class="ai ai-sky-map mono" aria-hidden="true"></i></span>${n}</a>`).join('');
  const EXP = [['Moon', 'Moon'], ['MilkyWay', 'Milky Way'], ['Planets', 'Planets'], ['Events', 'Events']], COM = [['Community', 'Feed'], ['Forum', 'Forum'], ['Contest', 'Contest'], ['Profile', 'Profile']];
  const tabs = (list, on) => `<nav class="c-tabs" aria-label="Pages">${list.map(([h, n]) => `<a href="#/${h}"${h === on ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
  const head = t => `<header class="c-head"><div><h1>${t}</h1><button class="c-loc" data-loc aria-label="Change place"><img src="assets/i/location.svg" alt=""><span>${esc(short(S.getLoc().n))}</span><span>, <i data-clock style="font-style:normal"></i></span></button></div>
    <div class="c-tools"><button class="c-ib" aria-label="Notifications">${ai('notification')}<span data-badge style="display:none"></span></button><div aria-label="Display mode"></div></div></header>`;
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

  // ---------- Tonight ----------
  let picked = null;
  function arc(nt, best, now) {
    const t0 = +nt.sunset, t1 = +nt.sunrise, f = t => Math.max(0, Math.min(1, (t - t0) / (t1 - t0))), P = (k, r) => { const a = Math.PI * (1 - k); return [180 + r * Math.cos(a), 205 - r * Math.sin(a)].map(v => v.toFixed(1)); };
    const seg = (a, b, c, w) => b - a < .004 ? '' : `<path d="M${P(a, 150)} A150 150 0 0 1 ${P(b, 150)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
    let s = seg(0, 1, '#33445E', 3) + (best[0] ? seg(f(+best[0]), f(+best[1]), ORANGE, 8) : '');
    for (let h = Math.ceil((t0 + MU) / H); h * H - MU < t1; h++) { const k = f(h * H - MU), hh = ((h % 24) + 24) % 24; if (hh % 2 || k < .06 || k > .94) continue; const [x, y] = P(k, 169); s += `<text x="${x}" y="${+y + 4}" text-anchor="middle" fill="#A9AFBC" font-size="11" font-family="Montserrat">${S.fmtH(hh)}</text>`; }
    if (+now > t0 && +now < t1) { const [x, y] = P(f(+now), 150); s += `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="${ORANGE}" stroke-width="3"/>`; }
    return `<svg viewBox="0 0 360 230" role="img" aria-label="Night from sunset ${T(nt.sunset)} to sunrise ${T(nt.sunrise)}${best[0] ? `, best from ${T(best[0])} to ${T(best[1])}` : ''}">${s}</svg>`;
  }
  screen('Tonight', async root => {
    const loc = S.getLoc(), nt = theNight(loc);
    setTimeout(() => S.eventsReady && S.eventsReady(S.getLoc()), 3500); // events ready before the user opens them
    // planets above 10° tonight, then the Moon
    const bodies = nt.planets.filter(p => p.visible).map(p => ({ n: p.name, best: p.best, ...riseSet(p.name, nt.obs, p.best.t) }));
    if (nt.moon.illum > .03 && nt.sunset && nt.sunrise) { let b = { alt: -90 }; for (let t = +nt.sunset; t <= +nt.sunrise; t += 9e5) { const h = S.horiz('Moon', new Date(t), nt.obs); if (h.alt > b.alt) b = { ...h, t: new Date(t) }; } if (b.alt > 3) bodies.push({ n: 'Moon', best: b, ...riseSet('Moon', nt.obs, b.t) }); }
    const stars = A.bestList(loc, nt.sunset ? new Date(+nt.sunset + H) : new Date());
    await withWeather(root, (w, wait) => {
      const n = nightAvg(w, nt), sc = nightScore(loc, nt, n), now = new Date();
      let best = [nt.darkS, nt.darkE]; // clearest stretch of the dark hours
      if (n.s.length && nt.darkS) { const dk = S.between(w, nt.darkS, nt.darkE); if (dk.length > 3) { let bi = 0, bv = 1e9; for (let i = 0; i + 3 < dk.length; i++) { const v = dk.slice(i, i + 4).reduce((s, x) => s + x.cc, 0); if (v < bv) { bv = v; bi = i; } } best = [dk[bi].t, new Date(dk[Math.min(dk.length - 1, bi + 5)].t)]; } }
      window.__tonight = { sc, cloud: n.cc, rh: n.rh, wind: n.wind, nt, best, loc, now };
      const four = [['cloud', pc(n.cc), 'Cloud'], ['moon', Math.round(nt.moon.illum * 100) + '%', 'Moonlight'], ['wind', n.wind == null ? '–' : Math.round(n.wind), 'Wind km/h'], ['clarity-eye', n.cc == null ? '–' : S.clarity(n.cc, n.rh || 70, 20000), 'Clarity']];
      page(root, 'Tonight', 'Tonight', `
        <section class="t-hero" aria-label="Night score">${nt.sunset && nt.sunrise ? arc(nt, best, now) : ''}
          <div class="t-mid"><div class="ls" data-sc>${wait ? '…' : sc}</div><div class="lb" style="color:${colNight(wait ? null : sc)}">${wait ? 'Checking the weather' : cap(S.label(sc).toLowerCase()) + (w ? '' : ', no forecast')}</div><p>${best[0] ? `Best from <b>${T(best[0])}</b> to <b>${T(best[1])}</b>` : 'No full darkness tonight'}</p></div>
          <div class="t-ends ends"><span>${im('sunset')}<span>Sunset <b>${T(nt.sunset)}</b></span></span><span><span>Sunrise <b>${T(nt.sunrise)}</b></span>${im('sunrise')}</span></div></section>
        <section class="sec" style="padding-top:20px"><div class="t-four">${four.map(([i, v, l]) => `<div>${im(i)}<b class="n">${v}</b><small>${l}</small></div>`).join('')}</div>
          <button class="t-how" data-learn2><img src="assets/i/tooltip-closed.svg" alt="">How this score is made</button></section>
        <section style="padding-top:28px"><div style="padding:0 20px">${h2('Planets and Moon')}<p class="sub" data-next></p></div><div data-pl></div><div class="t-pick"></div></section>
        <section class="sec">${h2('Best tonight', 'Scored on height in the sky, not on weather')}<div data-best></div></section>
        <section style="padding-top:36px"><div style="display:flex;justify-content:space-between;align-items:center;padding:0 20px"><h2 style="color:#C4C8D2"><span class="or">Astro</span> Community</h2><a class="lnk" href="#/Community">See all</a></div><div data-photo style="min-height:61cqw"></div>
          <div style="padding:0 20px">${row(im('report-clear'), 'Is your sky clear?', '<span data-rep>No reports yet tonight, add yours</span>', '#/ClearSky')}${A.bookRow('tonight')}</div></section>`);
      $('[data-learn2]', root).onclick = A.learn;
      if (!wait && !root.dataset.counted) { root.dataset.counted = 1; A.countUp($('[data-sc]', root), sc); }
      planets(root, bodies); bestRows(root, stars); feed(root);
      ticks.push(now => { const el = $('[data-next]', root), up = [...bodies.map(b => ({ n: b.n + ' rises', t: b.rise })), { n: 'sunset', t: nt.sunset }, { n: 'full darkness', t: nt.darkS }, { n: 'sunrise', t: nt.sunrise }].filter(x => x.t && x.t > now).sort((a, b) => a.t - b.t)[0];
        if (el) el.textContent = up ? `Next: ${up.n} in ${span(up.t - now)}` : 'Tap a planet to see where and when'; }); tick();
    });
  });
  function planets(root, list) {
    const box = $('[data-pl]', root), bar = $('.t-pick', root);
    if (!list.length) { box.innerHTML = '<p class="sub" style="padding:8px 20px">No bright planet is up tonight.</p>'; return; }
    const src = n => n === 'Moon' ? 'assets/n/moon.webp' : `assets/n/p-${n.toLowerCase()}.webp`, moonEl = S.A.MoonPhase(new Date());
    bar.innerHTML = list.map(b => `<button data-n="${b.n}"><img src="${b.n === 'Moon' ? 'data:,' : src(b.n)}" alt="">${b.n}</button>`).join('');
    const mi = $('[data-n="Moon"] img', bar); if (mi) { const c = document.createElement('canvas'); MoonPhase.draw(c, moonEl, 96, 1).then(() => mi.src = c.toDataURL()); }
    const show = n => { const b = list.find(x => x.n === n) || list[0]; picked = b.n; $$('button', bar).forEach(x => x.setAttribute('aria-pressed', x.dataset.n === b.n));
      box.innerHTML = `<div class="t-pl"><a class="t-pic" href="explore/#planets/${b.n.toLowerCase()}" aria-label="Open ${b.n} in 3D">${b.n === 'Moon' ? '<canvas></canvas>' : `<img src="${src(b.n)}" alt="${b.n}">`}</a><div><h3>${b.n}</h3><p class="sub">${Math.round(b.best.alt)}° up, in the ${way(b.best.az)}</p>
        <div class="t-3"><span>Rises<b>${TB(b.rise)}</b></span><span>Best time<b class="or">${TB(b.best.t)}</b></span><span>Sets<b>${TB(b.set)}</b></span></div><button class="lnk" data-find3>Find it in the sky</button></div></div>`;
      if (b.n === 'Moon') { const a = $('.t-pic', box); a.href = '#/Moon'; a.setAttribute('aria-label', 'Open the Moon page'); MoonPhase.draw($('canvas', box), moonEl, 420, 1); } else live(box, b.n);
      $('[data-find3]', box).onclick = () => openMap('skymap/?q=' + encodeURIComponent(b.n)); };
    $$('button', bar).forEach(b => b.onclick = () => show(b.dataset.n)); show(picked);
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
  screen('Weather', async root => {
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
        <section class="sec" style="padding-top:24px">${h2('Tonight’s conditions', 'Tap a line to learn what it means')}<div style="margin-top:8px">${cond5.map(([k, v, g]) => `<button class="w-c" data-i="${k}"><i class="dot" style="background:${g == null ? '#33445E' : colNight(g)}"></i><span>${k === 'Dew' ? 'Dew risk' : k}</span><b class="n">${v}</b><img class="tipi" src="assets/i/tooltip-closed.svg" alt=""></button>`).join('')}</div></section>
        <section class="sec">${h2('Next 7 nights', 'Night score out of 100')}<div class="w-7">${week.map((x, i) => `<button data-d="${i}" aria-label="${S.fmtDay(x.d)}: night score ${x.sc == null ? 'not available yet' : x.sc}"><span>${S.fmtDay(x.d)}</span><img src="assets/i/report-${x.sc == null || x.sc < 30 ? 'cloudy' : x.sc >= 60 ? 'clear' : 'partly'}.svg" alt="" style="${x.sc == null ? 'filter:grayscale(1) opacity(.5)' : ''}"><b class="n" style="color:${colNight(x.sc)}">${x.sc == null ? '–' : x.sc}</b></button>`).join('')}</div></section>
        <section class="sec">${h2('Clouds tonight', 'Brighter means more cloud')}<div style="margin-top:12px">${lay.map(([t, k]) => `<div class="w-l"><span>${t}</span><span>${hx.map((x, i) => `<button data-notap data-c="${k}|${i}|${t}" aria-label="${t} clouds at ${hh(hours[i])}" style="background:rgba(220,226,236,${x && f <= 24 ? (.08 + .8 * x[k] / 100).toFixed(2) : .08});${i === fi ? 'outline:2px solid ' + ORANGE : ''}"></button>`).join('')}</span><b class="n">${hx[iNow] ? pc(hx[iNow][k]) : '–'}</b></div>`).join('')}</div><div class="w-h">${hours.filter((_, i) => !(i % 2)).map(d => `<span>${hh(d)}</span>`).join('')}</div></section>
        <section style="padding-top:36px"><div style="padding:0 20px">${h2('When will it be dark?')}<p class="d-big">${nt.darkS ? `${TB(nt.darkS)} to ${TB(nt.darkE)}` : 'Not fully dark'}</p><p style="margin-top:8px;line-height:1.5">${nt.darkS ? `That is ${span(nt.darkH * H)} of full darkness, the best time for faint stars.` : 'The sky keeps a little light all night.'}</p></div>
          <div class="d-sky"><img src="assets/n/night.webp" alt="The sky over the sea from sunset, through the dark night, to sunrise"><span class="d-now" hidden></span></div>
          <ul class="d-4"><li><b class="n">${TB(nt.sunset)}</b>Sun sets</li><li class="or"><b class="n">${TB(nt.darkS)}</b>Fully dark</li><li class="or"><b class="n">${TB(nt.darkE)}</b>First light</li><li><b class="n">${TB(nt.sunrise)}</b>Sun rises</li></ul><p class="d-line" data-phase></p>
          <div style="padding:32px 20px 0">${h2('How the light changes', 'Tap a line to learn more')}</div><div class="d-h"><span></span><span>Evening</span><span>Morning</span></div>
          ${LIGHT.map(([t, s, p], i) => `<button class="d-r" data-l="${t}" style="--p:url(${location.pathname.replace(/[^/]*$/, '')}assets/b/${p}.webp)"><span><b>${t}</b><small>${s}</small></span><span>${LT[i][0]}</span><span>${LT[i][1]}</span></button>`).join('')}</section>
        <section class="sec">${h2('Around the island')}${row(`<img class="ic" style="width:32px;height:32px;object-fit:contain" src="assets/lp/logo_${/Rodrigues/.test(loc.n) ? 'rod' : 'mru'}.png" alt="">`, 'Light pollution map', `Bortle ${loc.b} where you are`, '#/LightMap')}${row(im('report-clear'), 'Clear sky reports', '<span data-rep>See what others report right now</span>', '#/ClearSky')}
          <p style="margin-top:20px;font-size:12px;color:#A9AFBC">Forecast by Open-Meteo, checked at ${T(now)}</p></section>`);
      $$('[data-i]', root).forEach(x => x.onclick = () => AstroTip(x, ...INFO[x.dataset.i])); $$('[data-l]', root).forEach(x => x.onclick = () => AstroTip(x, x.dataset.l, LTXT[x.dataset.l]));
      $$('[data-c]', root).forEach(x => x.onclick = () => { const [k, i, t] = x.dataset.c.split('|'), v = hx[+i]; AstroTip(x, `${t} clouds at ${hh(hours[+i])}`, v ? `${Math.round(v[k])}% of the sky covered.` : 'No forecast for this hour yet.'); });
      $$('[data-d]', root).forEach(x => x.onclick = () => nightSheet(loc, week[+x.dataset.d])); const re = $('[data-retry]', root); if (re) re.onclick = () => A.route();
      ticks.push(t => { const p = $('[data-phase]', root), m = $('.d-now', root), x = nowAt(+t, nt); if (p) p.textContent = phase(t, nt); if (m) { m.hidden = x == null; if (x != null) { m.style.left = x * 100 + '%'; m.classList.toggle('r', x > .8); } } }); tick();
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
  screen('Moon', async root => {
    const E = S.A, loc = S.getLoc(), obs = S.observer(loc); sel = loc3(new Date()); view = { y: sel.y, m: sel.m };
    const ch = d => `<svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    page(root, 'Moon', 'Explore', `<section class="m-hero" aria-label="Moon phase"><canvas role="img"></canvas><svg viewBox="0 0 360 372" aria-hidden="true"><circle cx="180" cy="186" r="138" fill="none" stroke="#33445E" stroke-width="2"/><path data-arc fill="none" stroke="${ORANGE}" stroke-width="3"/><circle data-dot r="9" fill="${ORANGE}"/><g fill="#C4C8D2" font-family="Montserrat" font-size="12" text-anchor="middle"><text x="180" y="36">New</text><text x="180" y="346">Full</text><text x="338" y="190">First</text><text x="22" y="190">Last</text></g></svg></section>
      <div class="m-name"><h2 data-nm></h2><p data-lit></p></div><div class="m-3"></div>
      <section class="sec">${h2('Next phases')}<div class="m-4"></div></section>
      <section class="sec"><div class="m-h"><h2 data-mon></h2><div><button class="lnk" data-today>Today</button><button data-p aria-label="Previous month">${ch('M10 2 2 10l8 8')}</button><button data-n aria-label="Next month">${ch('M2 2l8 8-8 8')}</button></div></div><div class="m-g"></div>
        <p class="m-k"><span><i style="background:#6FB1FF"></i>New Moon</span><span><i style="background:${ORANGE}"></i>Full Moon</span></p></section>`, EXP);
    const cv = $('.m-hero canvas', root), wd = d => S.fmtDate(d, { weekday: 'short' });
    function day() {
      const t = at22(sel.y, sel.m, sel.d), el = E.MoonPhase(t), a = Math.max(.5, Math.min(359.5, el)) * Math.PI / 180, x = (180 + 138 * Math.sin(a)).toFixed(1), y = (186 - 138 * Math.cos(a)).toFixed(1), nm = S.phaseName(el);
      MoonPhase.draw(cv, el, 246 * Math.min(3, devicePixelRatio || 2)); cv.setAttribute('aria-label', nm); $('[data-arc]', root).setAttribute('d', `M180 48 A138 138 0 ${el > 180 ? 1 : 0} 1 ${x} ${y}`); const o = $('[data-dot]', root); o.setAttribute('cx', x); o.setAttribute('cy', y);
      $('[data-nm]', root).textContent = nm; $('[data-lit]', root).innerHTML = `<b>${Math.round(E.Illumination('Moon', t).phase_fraction * 100)}%</b> lit, day ${(el / 360 * 29.53).toFixed(1)} of 29.5`;
      const d0 = at22(sel.y, sel.m, sel.d, 0); let up = null, dn = null; try { const r = E.SearchRiseSet('Moon', obs, +1, d0, 1); up = r && r.date; } catch (e) {} try { const r = E.SearchRiseSet('Moon', obs, -1, up || d0, up ? 1.1 : 1); dn = r && r.date; } catch (e) {}
      $('.m-3', root).innerHTML = `<div>${im('moonrise', '')}<b class="n">${TB(up)}</b><small>${up ? 'Rises ' + wd(up) : 'No rise'}</small></div><div>${im('moonset', '')}<b class="n">${TB(dn)}</b><small>${dn ? 'Sets ' + wd(dn) : 'No set'}</small></div><div><b class="n">${Math.round(S.horiz('Moon', t, obs).dist * 149597.8707)}k km</b><small>Distance</small></div>`;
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
    await MoonPhase.ready; day(); month();
  });

  // ---------- Milky Way ----------
  const SEASON = [[18, '#EE7A4B'], [42, '#EDBD52'], [58, '#E3CC52'], [76, '#A6D264'], [90, '#86D06F'], [100, '#6FCF7C'], [100, '#6FCF7C'], [88, '#86D06F'], [72, '#BFCD5A'], [54, '#E6C552'], [28, '#EE8A4C'], [10, RED]];
  screen('MilkyWay', (root, q) => {
    const loc = S.getLoc(), base = q.d ? new Date(q.d + 'T18:00:00+04:00') : new Date(), c = S.coreNight(loc, base), up = c.best.alt > 5; let n = c;
    if (!up) for (let k = 1; k < 300; k++) { const c2 = S.coreNight(loc, new Date(+base + k * 864e5)); if (c2.best.alt > 20) { n = c2; break; } } // next night with the core in a dark sky
    const day = d => S.fmtDate(d, { day: 'numeric', month: 'long' }), bt = n.best.t || new Date(+n.nt.sunset + 5 * H), bh = new Date(+bt + MU).getUTCHours(), part = bh >= 3 && bh < 12 ? 'before sunrise' : bh < 3 ? 'after midnight' : bh < 21 ? 'in the evening' : 'before midnight';
    page(root, 'MilkyWay', 'Explore', `<section class="y-hero" style="--p:url(${location.pathname.replace(/[^/]*$/, '')}assets/b/d2843383ce86af2405a2add0ee000c5d.jpg)"><button class="y-date" data-date aria-label="Choose another night"><img src="assets/i/calendar.svg" alt="">${S.fmtDate(base, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')}</button>
        <div class="y-txt"><h2>The core is ${up ? 'up' : 'down'} ${q.d ? 'on ' + day(base) : 'tonight'}</h2><p>${up ? `Best at ${T(bt)}, ${Math.round(n.best.alt)}° high` : `It comes back on ${day(bt)}, ${part}`}</p><button class="pill" data-map>Open in Sky Map</button></div></section>
      <section class="sec" style="padding-top:28px"><span class="sub" data-day></span><b class="n y-t" data-t></b><div class="y-tr" role="slider" tabindex="0" aria-label="Time of night"><i></i><b></b></div><div class="y-hh">${['7 pm', '9 pm', '11 pm', '1 am', '3 am', '5 am'].map(h => `<span>${h}</span>`).join('')}</div>
        <div class="y-3"><div><b class="n" data-h></b><small>Height</small></div><div><b class="n" data-a></b><small data-az></small></div><div><b class="n" data-m></b><small data-mu></small></div></div></section>
      <section class="sec">${h2('Core season', 'February to October, at its best in winter')}<div class="y-s" role="img" aria-label="How easy the core is to see each month, best in June and July">${SEASON.map(([v, k], i) => `<span class="${i === new Date(+base + MU).getUTCMonth() ? 'on' : ''}"><i style="height:${Math.round(v * .8)}px;background:${k}"></i>${MON[i][0]}</span>`).join('')}</div><p style="margin-top:10px;font-size:12px;color:#A9AFBC">Taller means easier to see. ${q.d ? 'You chose' : 'We are in'} ${MON[new Date(+base + MU).getUTCMonth()]}.</p></section>
      <section class="sec">${h2('Best windows in 2027')}<ul class="y-w" style="margin-top:8px">${['5 to 15 April', '28 April to 15 May', '25 May to 14 June', '22 June to 12 July'].map(t => `<li><i class="dot" style="background:${GREEN}"></i>${t}</li>`).join('')}</ul></section>
      <section style="padding-top:36px"><div style="padding:0 20px">${h2('Photograph it', 'Start with these settings on your camera')}</div><button class="y-ph" data-ph aria-label="Open the photo guide">${[['left:20px;top:20px', 'left', 'top'], ['right:20px;top:20px', 'right', 'top'], ['left:20px;bottom:88px', 'left', 'bottom'], ['right:20px;bottom:88px', 'right', 'bottom']].map(([p, a, b]) => `<i style="${p};border-${a}-width:2px;border-${b}-width:2px"></i>`).join('')}<svg width="44" height="44" viewBox="0 0 44 44" fill="none" stroke="${ORANGE}" stroke-width="2" aria-hidden="true"><path d="M2 12V2h10M32 2h10v10M42 32v10H32M12 42H2V32"/></svg>
        <span class="y-v">${[['25 s', 'Shutter'], ['f/2.8', 'Aperture'], ['3200', 'ISO'], ['20 mm', 'Lens']].map(([v, l]) => `<span><b class="n">${v}</b>${l}</span>`).join('')}</span></button><button class="lnk" data-ph style="gap:10px;padding:0 20px;min-height:48px;font-size:14px">${im('camera')}Open the photo guide</button></section>`, EXP);
    // time slider, 19h to 05h
    const tr = $('.y-tr', root), bar = $('i', tr), th = $('b', tr), t19 = Date.parse(new Date(+n.nt.sunset + MU).toISOString().slice(0, 10) + 'T19:00:00+04:00'), len = 10 * H, p = t => Math.max(0, Math.min(100, (t - t19) / len * 100)), put = (k, v) => $(`[data-${k}]`, root).textContent = v;
    const good = n.samples.filter(s => s.alt > 8 && n.nt.darkS && s.t >= n.nt.darkS && s.t <= n.nt.darkE); if (good.length) { bar.style.left = p(+good[0].t) + '%'; bar.style.width = Math.max(1, p(+good[good.length - 1].t) - p(+good[0].t)) + '%'; } else bar.hidden = true;
    let cur = 0; function set(t) { t = cur = Math.max(t19, Math.min(t19 + len, Math.round(t / 3e5) * 3e5)); const d = new Date(t), k = S.coreAt(d, n.nt.obs), m = S.horiz('Moon', d, n.nt.obs), on = k.alt > 0;
      put('day', day(d) + ' at'); put('t', T(d)); put('h', on ? Math.round(k.alt) + '°' : 'Below'); put('a', on ? S.dir(k.az) : '–'); put('az', on ? `Direction, ${Math.round(k.az)}°` : 'Under the horizon'); put('m', Math.round(S.A.Illumination('Moon', d).phase_fraction * 100) + '%'); put('mu', m.alt > 0 ? 'Moon, in the sky' : 'Moon, not up');
      th.style.left = p(t) + '%'; th.style.background = on ? '#fff' : '#8D93A1'; tr.setAttribute('aria-valuemin', t19); tr.setAttribute('aria-valuemax', t19 + len); tr.setAttribute('aria-valuenow', t); tr.setAttribute('aria-valuetext', `${T(d)}, ${on ? 'core ' + Math.round(k.alt) + ' degrees high' : 'core below the horizon'}`); }
    const pick = e => { const r = tr.getBoundingClientRect(); set(t19 + (e.clientX - r.left) / r.width * len); }; let hold = 0;
    tr.onpointerdown = e => { try { tr.setPointerCapture(e.pointerId); } catch (er) {} hold = 1; pick(e); }; tr.onpointermove = e => hold && pick(e); tr.onpointerup = tr.onpointercancel = () => { hold = 0; };
    tr.onkeydown = e => { const s = { ArrowRight: 9e5, ArrowUp: 9e5, ArrowLeft: -9e5, ArrowDown: -9e5 }[e.key]; if (s) { e.preventDefault(); set(cur + s); } }; set(+bt);
    $('[data-map]', root).onclick = () => openMap('skymap/?q=Sagittarius'); $$('[data-ph]', root).forEach(b => b.onclick = photoGuide);
    $('[data-date]', root).onclick = () => { const rows = Array.from({ length: 30 }, (_, k) => { const d = new Date(Date.now() + k * 864e5), cn = S.coreNight(loc, d), ok = cn.best.alt > 5; return { d, s: `${ok ? `Core ${Math.round(cn.best.alt)}° at ${T(cn.best.t)}` : 'Core not up in the dark'}, Moon ${Math.round(cn.nt.moon.illum * 100)}%` }; });
      sheet(`<h3>Choose a night</h3><p>Core height at its best, and how much Moon.</p>${rows.map((r, i) => `<button class="sh-row" data-k="${i}">${esc(S.fmtDate(r.d, { weekday: 'short', day: 'numeric', month: 'short' }))}<small>${r.s}</small></button>`).join('')}`, k => $$('[data-k]', k).forEach(b => b.onclick = () => { closeSheet(); go('MilkyWay', { d: new Date(+rows[+b.dataset.k].d + MU).toISOString().slice(0, 10) }); })); };
  });
  const photoGuide = () => sheet(`<h3>Photo guide</h3><p>For the Milky Way core from ${esc(short(S.getLoc().n))}.</p>${[['Camera on a tripod', 'Manual mode, RAW, 2 s timer or remote'], ['Lens', 'Widest you have (14 to 24 mm), aperture wide open (f/1.8 to f/2.8)'], ['Shutter', '500 ÷ focal length: 25 s at 20 mm on full frame (15 s on APS-C)'], ['ISO', '3200 to 6400, white balance 3800 to 4200 K'], ['Focus', 'Manual, on a bright star in live view, zoomed in'], ['Phone', 'Night mode on, phone on a support, 10 to 30 s exposure']].map(([a, b]) => `<div class="sh-row" style="display:block;padding:10px 4px">${a}<small style="display:block;margin:2px 0 0;white-space:normal;font-size:12px;color:#C4C8D2">${b}</small></div>`).join('')}<button class="sh-btn" data-close>Got it</button>`);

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

  window.Clean = { shell, tabs, page };
})();
