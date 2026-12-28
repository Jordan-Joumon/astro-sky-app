/* Astro Sky App V2 — shell, router and sky screens. Screens are the approved mockup boards, made live here. */
(function () {
  const S = window.Sky;
  const view = document.getElementById('view');
  const $ = (q, r = document) => r.querySelector(q);
  const $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const cache = {};
  const store = { get: (k, d) => { try { const v = localStorage.getItem('astro.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
                  set: (k, v) => { try { localStorage.setItem('astro.' + k, JSON.stringify(v)); } catch (e) {} } };

  // ---------- text helpers: the boards carry sample values; we swap them for live ones ----------
  function textNodes(root) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const out = []; let n; while ((n = w.nextNode())) if (n.nodeValue.trim()) out.push(n); return out; }
  function txt(root, from, to, nth = 0) {
    const hits = textNodes(root).filter(n => n.nodeValue.trim() === from);
    const list = nth === 'all' ? hits : hits[nth] ? [hits[nth]] : [];
    list.forEach(n => { n.nodeValue = n.nodeValue.replace(from, to == null ? '–' : String(to)); });
    return list.length ? list[0].parentElement : null;
  }
  // replace a run of sample values in document order (grab all nodes first, then write)
  function txtSeq(root, samples, values) {
    const nodes = textNodes(root); let i = 0; const hits = [];
    for (const n of nodes) { if (i < samples.length && n.nodeValue.trim() === samples[i]) { hits.push(n); i++; } }
    hits.forEach((n, k) => n.nodeValue = n.nodeValue.replace(samples[k], values[k] == null ? '–' : String(values[k])));
    return hits.length;
  }
  const findText = (root, t, nth = 0) => { const h = textNodes(root).filter(n => n.nodeValue.trim() === t); return h[nth] ? h[nth].parentElement : null; };
  const findIncl = (root, t, nth = 0) => { const h = textNodes(root).filter(n => n.nodeValue.includes(t)); return h[nth] ? h[nth].parentElement : null; };
  function itemOf(el, stop) { // climb to the repeated item that holds el
    for (let e = el; e && e.parentElement && e !== stop; e = e.parentElement) {
      const p = e.parentElement, sib = [...p.children].filter(c => c.tagName === e.tagName && (c.getAttribute('style') || '').slice(0, 24) === (e.getAttribute('style') || '').slice(0, 24));
      if (sib.length >= 3) return e;
    }
    return null;
  }
  const onTap = (el, fn) => { const t = el && (el.closest('a,button,[role=button]') || el); if (t) t.addEventListener('click', e => { e.preventDefault(); fn(e); }); };
  const bind = (root, key, v) => $$(`[data-b="${key}"]`, root).forEach(e => { e.textContent = v; });
  function countUp(el, to, ms = 1400, fmt = v => Math.round(v)) { if (!el) return; const t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }

  // ---------- toast and sheets ----------
  let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); }
  const sheetEl = $('#sheet');
  function sheet(html, onMount) { sheetEl.classList.remove('tall'); const c = $('.sheet-card', sheetEl); c.innerHTML = '<div class="grab"></div>' + html; sheetEl.hidden = false; onMount && onMount(c); return c; }
  function closeSheet() { sheetEl.hidden = true; }
  sheetEl.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });

  // ---------- router ----------
  const EXTERNAL = { Planets: 'explore/#planets', PlanetsLoading: 'explore/#planets', SkyMap: 'skymap/', SkyFind: 'skymap/', SkyNotVisible: 'skymap/', TonightNight: '#/Tonight' };
  const ALIAS = { Me: 'Profile', ModMail: 'Forum', PushDiscussion: 'Forum', WebLink: 'Contest', Planet: 'Planets' };
  const C = {}; // controllers
  let lastIn = '';
  async function route() {
    let name = (location.hash.match(/^#\/(\w+)/) || [])[1];
    if (!name) name = store.get('onboarded', false) ? 'Tonight' : 'Main';
    name = ALIAS[name] || name;
    if (EXTERNAL[name] && !EXTERNAL[name].startsWith('#')) { // these screens are pages of their own: replace this step in the history, so Back returns to the last screen and the button works again
      location.replace(EXTERNAL[name]); return; }
    if (EXTERNAL[name]) { location.hash = EXTERNAL[name]; return; }
    lastIn = location.hash.replace(/^#\/?/, '') || name;
    let html = cache[name];
    if (!html) { const r = await fetch('screens/' + name + '.html'); if (!r.ok) { location.hash = '#/Tonight'; return; } html = cache[name] = await r.text(); }
    view.innerHTML = html; window.scrollTo(0, 0);
    const root = view.firstElementChild;
    common(root, name);
    try { await (C[name] && C[name](root, params())); } catch (e) { console.error(name, e); }
    fit(root); setTimeout(() => fit(root), 400); setTimeout(() => fit(root), 1500);
  }
  // grow a screen when live content runs past its designed height (keeps the last items clear of the tab bar)
  function fit(root) {
    if (!root || !root.isConnected || !root.classList.contains('scr')) return;
    let max = 0;
    for (const el of root.children) {
      if (el.tagName === 'NAV' || el.tagName === 'svg' || el.tagName === 'SVG') continue;
      const cs = getComputedStyle(el); if (cs.position !== 'absolute' || cs.display === 'none' || cs.bottom !== 'auto' && el.style.bottom) continue;
      max = Math.max(max, el.offsetTop + el.offsetHeight);
    }
    const need = Math.ceil(max + 104), base = +root.dataset.h || 0;
    root.style.height = need > base ? `max(100dvh, ${need}px)` : `max(100dvh, ${base}px)`;
  }
  const params = () => Object.fromEntries(new URLSearchParams((location.hash.split('?')[1]) || ''));
  // a page restored by the Back button can still carry the address of the Sky Map or 3D planets: a second tap must open it again
  const outside = () => { const n = (location.hash.match(/^#\/(\w+)/) || [])[1], x = EXTERNAL[ALIAS[n] || n]; return !!x && !x.startsWith('#'); };
  addEventListener('pageshow', e => { if (e.persisted && outside()) { history.replaceState(null, '', '#/' + (lastIn || 'Tonight')); route(); } });
  document.addEventListener('click', e => { const l = e.target.closest('a[href^="#/"]'); if (l && l.getAttribute('href') === location.hash && outside()) { e.preventDefault(); route(); } });
  addEventListener('hashchange', () => { closeSheet(); const n = document.getElementById('ntop'); if (n) n.remove(); route(); });
  function go(name, q) { location.hash = '#/' + name + (q ? '?' + new URLSearchParams(q) : ''); }

  // ---------- shared behaviour on every screen ----------
  function common(root, name) {
    const loc = S.getLoc();
    txt(root, 'Thu 3 Dec · 22:27', S.fmtHead(new Date()), 'all');
    // location chip
    $$('button', root).filter(b => b.textContent.trim() === 'Flic en Flac').forEach(b => {
      const tn = textNodes(b).find(n => n.nodeValue.trim() === 'Flic en Flac'); if (tn) tn.nodeValue = short(loc.n);
      b.addEventListener('click', placePicker);
    });
    // display mode
    const grp = $('[aria-label="Display mode"]', root);
    if (grp) {
      grp.style.cssText = 'height:36px;padding:0;border:0;display:flex;align-items:center';
      grp.innerHTML = '<button type="button" style="padding:0;border:0;background:none;height:36px;display:flex;align-items:center"><img alt="" style="height:30px;width:auto;display:block"></button>';
      const btn = $('button', grp), im = $('img', grp);
      const paint = () => { const n = document.body.classList.contains('night'); im.src = 'assets/i/' + (n ? 'night' : 'day') + '-mode.svg'; btn.setAttribute('aria-label', n ? 'Red night mode on: switch to day mode' : 'Day mode: switch to red night mode'); };
      btn.onclick = () => { const n = !document.body.classList.contains('night'); document.body.classList.toggle('night', n); store.set('night', n); paint(); };
      paint();
    }
    // universal tooltip icon in place of the round "i"
    $$('span,button', root).filter(e => e.textContent.trim() === 'i' && /border-radius:50%/.test(e.getAttribute('style') || '')).forEach(e => {
      e.innerHTML = '<img class="tipi" src="assets/i/tooltip-closed.svg" alt="" style="width:18px;height:18px;display:block">';
      e.style.border = '0'; e.style.background = 'none'; e.style.width = '20px'; e.style.height = '20px';
    });
    // switches: any label/row holding a 46x28 track toggles
    $$('span[style*="width:46px;height:28px"]', root).forEach(tr => {
      const row = tr.closest('label,a,div'); if (!row || row.dataset.sw) return; row.dataset.sw = 1; row.style.cursor = 'pointer';
      row.addEventListener('click', e => { if (e.target.closest('a[href^="#/"]') && !e.target.closest('label')) return; e.preventDefault(); setSwitch(tr, !isOn(tr)); tr.dispatchEvent(new CustomEvent('sw', { bubbles: true, detail: isOn(tr) })); });
    });
    // dead sample links
    $$('a[href="#"]', root).forEach(a => a.addEventListener('click', e => e.preventDefault()));
    // tab bar: Explore points at the Moon tab (explore page)
  }
  const short = n => n.replace(/ \(Rodrigues\)$/, '');
  const isOn = tr => /F09D51|240, 157, 81/.test(tr.style.background);
  function setSwitch(tr, on) { tr.style.background = on ? '#F09D51' : 'rgba(196,200,210,.18)'; const k = tr.firstElementChild; if (k) { k.style.left = on ? '' : '3px'; k.style.right = on ? '3px' : ''; k.style.background = on ? '#FFFFFF' : '#C4C8D2'; } }

  // one place picker for the whole app: search all localities, or open a district
  // smooth line through points (monotone cubic: never overshoots the real values)
  function smooth(p) {
    const n = p.length; if (n < 2) return ''; const f = v => (+v).toFixed(1), d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / ((p[i + 1][0] - p[i][0]) || 1e-6));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    let s = 'M' + f(p[0][0]) + ',' + f(p[0][1]);
    for (let i = 0; i < n - 1; i++) { const h = (p[i + 1][0] - p[i][0]) / 3; s += ` C${f(p[i][0] + h)},${f(p[i][1] + m[i] * h)} ${f(p[i + 1][0] - h)},${f(p[i + 1][1] - m[i + 1] * h)} ${f(p[i + 1][0])},${f(p[i + 1][1])}`; }
    return s;
  }
  // discreet booking link, same look as the other rows; opens the stargazing page of the website
  const bookRow = from => `<a class="book-row" href="https://www.astromauritius.com/stargazing/?utm_source=astro_sky_app&utm_medium=app&utm_campaign=${from}" target="_blank" rel="noopener"><img class="ici" src="assets/i/calendar.svg" alt=""><span><b>Stargazing with a guide</b><small>Private sessions by Astro Mauritius</small></span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8D93A1" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>`;
  // dots under a swipe list: one per item, the orange bar follows the swipe, tap a dot to go there
  function carDots(list) {
    const old = list.nextElementSibling, items = [...list.children].filter(x => x.tagName === 'A' || x.tagName === 'BUTTON'); if (!old || !old.querySelector('span')) return;
    old.className = 'cdots'; old.removeAttribute('style'); old.innerHTML = items.length > 1 ? items.map(it => `<button aria-label="Show ${it.dataset.n}"><i></i></button>`).join('') : '';
    const dots = $$('i', old), mid = el => el.offsetLeft + el.offsetWidth / 2, first = () => mid(items[0]);
    const paint = () => { if (items.length < 2) return; const step = mid(items[1]) - first(), pos = Math.max(0, Math.min(items.length - 1, list.scrollLeft / step));
      dots.forEach((d, i) => { const k = Math.max(0, 1 - Math.abs(i - pos)); d.style.width = (5 + 11 * k).toFixed(1) + 'px'; d.style.background = `rgba(${196 + 44 * k | 0},${200 - 43 * k | 0},${210 - 129 * k | 0},${(.3 + .7 * k).toFixed(2)})`; });
      old.dataset.at = Math.round(pos); };
    let raf = 0; list.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); }, { passive: true });
    $$('button', old).forEach((b, i) => b.onclick = () => list.scrollTo({ left: mid(items[i]) - first(), behavior: 'smooth' }));
    // the whole strip under the planets reacts: a tap goes to the nearest dot, and beside the dots to the next or previous planet
    old.addEventListener('click', e => { if (e.target.closest('button') || items.length < 2) return; const at = +old.dataset.at || 0, bs = $$('button', old), L = bs[0].getBoundingClientRect().left, R = bs[bs.length - 1].getBoundingClientRect().right;
      const n = e.clientX > R ? at + 1 : e.clientX < L ? at - 1 : bs.reduce((b, x, i) => { const c = x.getBoundingClientRect(), d = Math.abs(c.left + c.width / 2 - e.clientX); return d < b[0] ? [d, i] : b; }, [1e9, at])[1];
      list.scrollTo({ left: mid(items[Math.max(0, Math.min(items.length - 1, n))]) - first(), behavior: 'smooth' }); });
    paint();
  }
  // island: 'mru' or 'rod' limits the list to that island
  function choosePlace({ title, text, current, gps, island, onPick }) {
    const onIsle = p => !island || /Rodrigues/.test(p.n) === (island === 'rod'), POOL = S.PLACES.filter(onIsle), DS = S.DISTRICTS.filter(d => POOL.some(p => p.d === d));
    const row = p => `<button class="sh-row" data-i="${S.PLACES.indexOf(p)}"><span>${short(p.n).replace(/</g, '&lt;')}</span><small>${p.n === current ? 'Selected · ' : ''}Bortle ${p.b}</small></button>`;
    const cur = S.PLACES.find(p => p.n === current);
    sheet(`<h3>${title}</h3>${text ? `<p>${text}</p>` : ''}${gps ? '<button class="sh-btn" data-gps>Use my location (GPS)</button>' : ''}
      <input class="sh-in" data-q type="search" autocomplete="off" placeholder="Search ${POOL.length} places" aria-label="Search a place" style="margin-top:12px">
      <div data-list></div>`, c => {
      const list = $('[data-list]', c), q = $('[data-q]', c); let open = cur && onIsle(cur) ? cur.d : DS.length === 1 ? DS[0] : null;
      const pick = () => $$('[data-i]', list).forEach(b => b.onclick = () => onPick(S.PLACES[+b.dataset.i]));
      const all = () => { list.innerHTML = DS.map(d => { const L = POOL.filter(p => p.d === d), o = d === open;
          return `<button class="sh-row pl-d" data-d="${d}" aria-expanded="${o}"><b>${d}</b><small>${L.length} places</small><i class="pl-a" aria-hidden="true"></i></button>${o ? `<div class="pl-in">${[...L].sort((a, b) => b.m - a.m).map(row).join('')}</div>` : ''}`; }).join('');
        $$('[data-d]', list).forEach(b => b.onclick = () => { open = open === b.dataset.d ? null : b.dataset.d; all(); const x = $(`[data-d="${b.dataset.d}"]`, list); x && x.scrollIntoView({ block: 'nearest' }); }); pick(); };
      q.oninput = () => { if (!q.value.trim()) return all(); const r = S.findPlaces(q.value, island ? 400 : 40).filter(onIsle).slice(0, 40); list.innerHTML = r.length ? r.map(p => row(p).replace('<small>', `<small>${p.d} · `)).join('') : '<p style="margin-top:14px">No place with that name. Pick the nearest one, or use GPS.</p>'; pick(); };
      const g = $('[data-gps]', c); if (g) g.onclick = async () => { try { const v = await S.useGPS(); toast('Location: ' + short(v.n)); closeSheet(); route(); } catch (e) { toast('Location is off. Allow it in your phone settings.'); } };
      all();
    });
  }
  function placePicker() {
    choosePlace({ title: 'Your observing place', text: 'Sky times, weather, light pollution and the Sky Map follow this place.', current: S.getLoc().n, gps: true, onPick: p => { S.setLoc({ ...p, src: 'pick' }); closeSheet(); route(); } });
  }

  // ---------- onboarding ----------
  C.Main = root => {
    const lang = $$('button', root).filter(b => /^(EN|FR)$/.test(b.textContent.trim()));
    lang.forEach(b => b.onclick = () => toast(b.textContent.trim() === 'FR' ? 'Version française bientôt disponible' : 'English'));
    const use = findText(root, 'Use my location'), choose = findText(root, 'Choose a place in Mauritius');
    const done = () => { store.set('onboarded', true); go('Permissions'); };
    use && use.closest('a,button').addEventListener('click', async e => { e.preventDefault(); try { await S.useGPS(); } catch (er) {} done(); });
    onTap(choose, e => { store.set('onboarded', true); placePicker(); });
  };
  C.Permissions = root => {
    const rows = ['Location', 'Notifications', 'Motion sensors', 'Camera'].map(t => { const el = findText(root, t); return el && el.closest('label'); });
    const tracks = rows.map(r => r && $('span[style*="width:46px"]', r));
    async function ask(i) {
      try {
        if (i === 0) await S.useGPS();
        if (i === 1) { if (window.Push) { const r = await Push.enable(); if (!r.ok) return false; } else if ('Notification' in window) await Notification.requestPermission(); }
        if (i === 2 && window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission();
        if (i === 3 && navigator.mediaDevices) { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); s.getTracks().forEach(t => t.stop()); }
        return true;
      } catch (e) { return false; }
    }
    tracks.forEach((tr, i) => tr && tr.addEventListener('sw', async e => { if (e.detail && !(await ask(i))) { setSwitch(tr, false); toast('Permission declined. You can allow it later in Settings.'); } }));
    const all = findText(root, 'Allow all'), not = findText(root, 'Not now');
    all && all.closest('a').addEventListener('click', async e => { e.preventDefault(); for (let i = 0; i < 4; i++) if (tracks[i] && isOn(tracks[i])) await ask(i); store.set('perms', true); go('Tonight'); });
    not && not.closest('a').addEventListener('click', () => store.set('perms', true));
  };

  // ---------- Tonight ----------
  let wxCache = null;
  async function wx(loc) { if (wxCache && wxCache.k === loc.n) return wxCache.d; try { const d = await S.weather(loc); wxCache = { k: loc.n, d }; return d; } catch (e) { return null; } }
  // swap a sample planet picture for a live 3D render (Moon: realistic phase for tonight)
  function livePlanet(im, name, css) {
    const id = name.toLowerCase(), c = document.createElement('canvas');
    c.setAttribute('style', im.getAttribute('style')); c.setAttribute('role', 'img'); c.setAttribute('aria-label', name);
    if (id === 'moon') { MoonPhase.draw(c, S.A.MoonPhase(new Date()), css * 2).then(() => { c.style.width = c.style.height = Math.round(css * .76) + 'px'; c.style.margin = `-${Math.round(css * .38)}px 0 0 -${Math.round(css * .38)}px`; im.replaceWith(c); }); return; }
    if (!window.MiniPlanets) { let n = 0; const w = () => window.MiniPlanets ? livePlanet(im, name, css) : (n++ < 40 && im.isConnected && setTimeout(w, 100)); w(); return; }
    im.replaceWith(c); MiniPlanets.mount(c, id, css).then(ok => { if (!ok) c.replaceWith(im); });
  }
  const PIMG = {}; // planet artwork from the boards
  C.Tonight = async root => {
    const loc = S.getLoc(), now = new Date(), nt = S.night(loc, now);
    txt(root, '18:42', S.fmtT(nt.sunset)); txt(root, '05:22', S.fmtT(nt.sunrise));
    const w = await wx(loc); const span = w && nt.sunset && nt.sunrise ? S.between(w, nt.sunset, nt.sunrise) : [];
    const cloud = span.length ? S.avg(span, 'cc') : null, rh = span.length ? S.avg(span, 'rh') : null, wind = span.length ? S.avg(span, 'wind') : null;
    const sc = S.score({ cloud, moonIllum: nt.moon.illum, moonUpFrac: nt.moon.upFrac, darkH: nt.darkH, bortle: loc.b, rh });
    countUp($('[data-b="score"]', root), sc);
    txt(root, 'GREAT NIGHT', S.label(sc));
    // best window: darkest, clearest 4–6 h stretch
    let best = [nt.darkS, nt.darkE];
    if (span.length && nt.darkS) { const dk = S.between(w, nt.darkS, nt.darkE); if (dk.length > 3) { let bi = 0, bv = 1e9; for (let i = 0; i + 3 < dk.length; i++) { const v = dk.slice(i, i + 4).reduce((s, x) => s + x.cc, 0); if (v < bv) { bv = v; bi = i; } } best = [dk[bi].t, new Date(dk[Math.min(dk.length - 1, bi + 5)].t)]; } }
    txt(root, 'Best 22:00 – 04:00', `Best ${S.fmtT(best[0])} – ${S.fmtT(best[1])}`);
    window.__tonight = { sc, cloud, rh, wind, nt, best, loc, now };
    const arcBox = $('[data-arc]', root); if (arcBox && window.NightArc && nt.sunset && nt.sunrise) arcBox.innerHTML = NightArc.svg({ sunset: nt.sunset, sunrise: nt.sunrise, darkS: nt.darkS, darkE: nt.darkE, best, now });
    // four stats
    const stat = (from, v) => { const el = txt(root, from, v); return el; };
    stat('18%', cloud == null ? '–' : Math.round(cloud) + '%');
    stat('25%', Math.round(nt.moon.illum * 100) + '%');
    stat('13', wind == null ? '–' : Math.round(wind));
    stat('77', cloud == null ? '–' : S.clarity(cloud, rh || 70, 20000));
    // next event chip
    const vis = nt.planets.filter(p => p.visible);
    const upcoming = [...nt.planets.filter(p => p.rise && p.rise > now).map(p => ({ n: p.name + ' rises', t: p.rise })), ...(nt.moon.rise && nt.moon.rise > now ? [{ n: 'Moon rises', t: nt.moon.rise }] : []), ...(nt.darkS && nt.darkS > now ? [{ n: 'Full darkness', t: nt.darkS }] : [])].sort((a, b) => a.t - b.t)[0];
    if (upcoming) { const chipImg = $('img[alt="Jupiter"]', root); if (chipImg) { const body = upcoming.n.split(' ')[0]; if (body === 'Full') chipImg.parentElement.style.display = 'none'; else { chipImg.alt = body; livePlanet(chipImg, body, 34); } } const m = Math.round((upcoming.t - now) / 60e3); txt(root, 'Jupiter rises', upcoming.n); txt(root, 'in 1h 15', 'in ' + (m >= 60 ? Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') : m + ' min')); txt(root, '23:42', S.fmtT(upcoming.t)); }
    // visible tonight carousel
    const first = findText(root, 'Saturn'); const tpl = first && itemOf(first, root);
    if (tpl) {
      const list = tpl.parentElement; $$('img', list).forEach(im => { const it = itemOf(im, list) || im; const nm = textNodes(it).map(n => n.nodeValue.trim()).find(t => /^(Saturn|Jupiter|Mars|Moon|Neptune)$/.test(t)); if (nm) PIMG[nm] = im.getAttribute('src'); });
      const items = [...vis.map(p => ({ n: p.name, alt: Math.round(p.best.alt) + '°', dir: S.dir(p.best.az), t: S.fmtT(p.best.t), img: PIMG[p.name] || 'explore/thumbs/' + p.name.toLowerCase() + '.webp' }))];
      if (nt.moon.illum > 0.03) items.push({ n: 'Moon', alt: 'rise', dir: S.dir(S.horiz('Moon', nt.moon.rise || now, nt.obs).az), t: S.fmtT(nt.moon.rise), img: PIMG.Moon || 'explore/thumbs/moon.webp' });
      const proto = tpl.cloneNode(true); [...list.children].filter(c => c.tagName === tpl.tagName).forEach(c => c.remove());
      items.forEach(p => {
        const el = proto.cloneNode(true); const tn = textNodes(el);
        const set = (i, v) => { if (tn[i]) tn[i].nodeValue = v; };
        // sample order in an item: name, alt, ·, dir, ·, time
        const vals = tn.map(n => n.nodeValue.trim()); const iN = vals.findIndex(v => /^(Saturn|Jupiter|Mars|Moon|Neptune)$/.test(v));
        set(iN, p.n); set(iN + 1, p.alt); set(iN + 3, p.dir); set(iN + 5, p.t);
        const im = $('img', el); if (im) { const z = p.n === 'Saturn' ? 212 : 121; im.src = p.img; im.alt = p.n; Object.assign(im.style, { width: z + 'px', height: z + 'px', margin: `-${z / 2}px 0 0 -${z / 2}px` }); livePlanet(im, p.n, z); }
        if (el.tagName === 'A') el.setAttribute('href', 'explore/#planets/' + p.n.toLowerCase());
        el.dataset.n = p.n; list.appendChild(el);
      });
      carDots(list);
      if (!items.length) list.insertAdjacentHTML('beforeend', '<div class="empty-note">No bright planet is up tonight.</div>');
    }
    const ns = findText(root, 'Point your phone at the sky'); ns && ns.closest('a,div').addEventListener('click', () => (window.openSkyMap ? openSkyMap('skymap/') : location.href = 'skymap/'));
  };

  // ---------- Moon ----------
  const MU = 4 * 3600e3; // Mauritius is UTC+4 all year
  const mLocal = d => { const t = new Date(d.getTime() + MU); return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() }; };
  const mAt = (y, m, d, h = 22) => new Date(Date.UTC(y, m, d, h) - MU);
  const MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const MON3 = MON.map(x => x.slice(0, 3)), WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  let moonSel = null, moonView = null;
  C.Moon = async root => {
    const A = S.A, loc = S.getLoc(), obs = S.observer(loc);
    const today = mLocal(new Date());
    if (!moonSel) moonSel = today; if (!moonView) moonView = { y: moonSel.y, m: moonSel.m };
    // main moon: swap the sample picture for a live, realistic render
    const mainImg = $$('img[alt="Moon phase"]', root)[0];
    const cv = document.createElement('canvas'); if (mainImg) { cv.setAttribute('style', mainImg.getAttribute('style')); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Moon phase'); mainImg.replaceWith(cv); }
    const dot = $('.dotgo', root), ring = $('.ringdraw', root);
    const nameEl = findText(root, 'Waning Crescent'), dayNode = textNodes(root).find(n => /day 24\.6 of 29\.5/.test(n.nodeValue));
    const chips = ['01:21', 'Rise · Thu', '13:47', 'Set · Thu', '389k'].map(t => findText(root, t));
    function showDay(sel) {
      const at = mAt(sel.y, sel.m, sel.d), el = A.MoonPhase(at), il = A.Illumination('Moon', at).phase_fraction;
      MoonPhase.draw(cv, el, 196 * (devicePixelRatio || 2));
      if (dot) { dot.style.setProperty('--a', el.toFixed(1) + 'deg'); dot.style.transform = ''; }
      if (ring) { ring.style.setProperty('--r', (el / 360 * 100).toFixed(1)); ring.setAttribute('stroke-dasharray', `${(el / 360 * 100).toFixed(1)} 100`); }
      if (nameEl) nameEl.textContent = S.phaseName(el);
      bind(root, 'lit', Math.round(il * 100));
      if (dayNode) dayNode.nodeValue = dayNode.nodeValue.replace(/day [\d.]+ of 29\.5/, `day ${(el / 360 * 29.53).toFixed(1)} of 29.5`);
      const d0 = mAt(sel.y, sel.m, sel.d, 0); let rise = null, set = null;
      try { const r = A.SearchRiseSet('Moon', obs, +1, d0, 1); rise = r && r.date; } catch (e) {}
      try { const r = A.SearchRiseSet('Moon', obs, -1, rise || d0, rise ? 1.1 : 1); set = r && r.date; } catch (e) {}
      const wd = d => WD[new Date(d.getTime() + MU).getUTCDay()];
      if (chips[0]) chips[0].textContent = rise ? S.fmtT(rise) : '—'; if (chips[1]) chips[1].textContent = rise ? 'Rise · ' + wd(rise) : 'No rise';
      if (chips[2]) chips[2].textContent = set ? S.fmtT(set) : '—'; if (chips[3]) chips[3].textContent = set ? 'Set · ' + wd(set) : 'No set';
      const km = S.horiz('Moon', at, obs).dist * 149597870.7; if (chips[4]) chips[4].textContent = Math.round(km / 1000) + 'k';
    }
    // four key phases of the month in view
    const keys = $$('img[alt="Moon phase"]', root).slice(0, 4), keyDates = ['9 Dec', '17 Dec', '24 Dec', '30 Dec'].map(t => findText(root, t));
    keys.forEach((im, i) => MoonPhase.url([0, 90, 180, 270][i], 96).then(u => im.src = u));
    // calendar
    const grid = (() => { const b = $('button[aria-label="1 December"]', root); return b && b.parentElement; })();
    const proto = grid && $('button[aria-label="2 December"]', grid).cloneNode(true);
    const title = findText(root, 'December 2026');
    function quarters(y, m) {
      const out = [null, null, null, null]; let q; try { q = A.SearchMoonQuarter(mAt(y, m, 1, 0)); } catch (e) { return out; }
      for (let k = 0; k < 8 && q; k++) { const l = mLocal(q.time.date); if (l.m === m && l.y === y && !out[q.quarter]) out[q.quarter] = l; q = A.NextMoonQuarter(q); }
      return out;
    }
    async function renderMonth() {
      const { y, m } = moonView; if (title) title.textContent = `${MON[m]} ${y}`;
      const qs = quarters(y, m);
      // key phases: the next New, 1st Qtr, Full and Last Qtr from the selected day
      const nx = [null, null, null, null]; try { let q = A.SearchMoonQuarter(mAt(moonSel.y, moonSel.m, moonSel.d, 0)); for (let k = 0; k < 6 && q; k++) { if (!nx[q.quarter]) nx[q.quarter] = mLocal(q.time.date); q = A.NextMoonQuarter(q); } } catch (e) {}
      keyDates.forEach((e, i) => { if (e) e.textContent = nx[i] ? `${nx[i].d} ${MON3[nx[i].m]}` : '—'; });
      if (!grid || !proto) return;
      [...grid.children].filter(c => c.tagName === 'BUTTON' || (c.tagName === 'SPAN' && !c.textContent.trim())).forEach(c => c.remove());
      const first = new Date(Date.UTC(y, m, 1)).getUTCDay(), lead = (first + 6) % 7, days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      for (let i = 0; i < lead; i++) grid.appendChild(document.createElement('span'));
      const marks = new Set([qs[0] && qs[0].d, qs[2] && qs[2].d]);
      for (let d = 1; d <= days; d++) {
        const b = proto.cloneNode(true), isSel = moonSel.y === y && moonSel.m === m && moonSel.d === d;
        b.setAttribute('aria-label', `${d} ${MON[m]}`);
        b.style.background = isSel ? 'rgba(240,157,81,.12)' : ''; b.style.borderColor = isSel ? 'rgba(240,157,81,.45)' : 'transparent';
        const num = [...b.querySelectorAll('span')].pop(); num.textContent = d; num.style.color = isSel ? '#F09D51' : '#FFFFFF'; num.style.fontWeight = isSel ? 600 : 400;
        const ph = b.querySelector('.mph'); const c = document.createElement('canvas'); c.style.cssText = 'width:20px;height:20px;display:block'; ph.replaceWith(c);
        MoonPhase.draw(c, A.MoonPhase(mAt(y, m, d)), 60);
        if (marks.has(d)) { const i = document.createElement('i'); i.style.cssText = 'position:absolute;bottom:3px;right:8px;width:5px;height:5px;border-radius:3px;background:#F09D51'; b.appendChild(i); }
        b.addEventListener('click', e => { e.preventDefault(); moonSel = { y, m, d }; showDay(moonSel); renderMonth(); });
        grid.appendChild(b);
      }
    }
    onTap($('button[aria-label="Previous month"]', root), () => { moonView.m--; if (moonView.m < 0) { moonView.m = 11; moonView.y--; } renderMonth(); });
    onTap($('button[aria-label="Next month"]', root), () => { moonView.m++; if (moonView.m > 11) { moonView.m = 0; moonView.y++; } renderMonth(); });
    onTap(findText(root, 'Today'), () => { moonSel = mLocal(new Date()); moonView = { y: moonSel.y, m: moonSel.m }; showDay(moonSel); renderMonth(); });
    await MoonPhase.ready; showDay(moonSel); renderMonth();
  };

  // ---------- Weather ----------
  C.Weather = async root => {
    const loc = S.getLoc(), now = new Date(), nt = S.night(loc, now), w = await wx(loc);
    if (w) {
    const cur = w.reduce((a, b) => Math.abs(b.t - now) < Math.abs(a.t - now) ? b : a);
    const cond = cur.cc < 20 ? 'Clear' : cur.cc < 50 ? 'Partly' : cur.cc < 80 ? 'Cloudy' : 'Overcast';
    { const wi = $('[data-wx]', root), hr = new Date(Date.now() + 4 * 3600e3).getUTCHours(); if (wi) wi.src = 'assets/i/' + (cur.cc >= 50 ? 'cloud' : hr >= 6 && hr < 18 ? 'sun' : 'moon') + '.svg'; }
    txt(root, 'Clear', cond); txt(root, '18% cloud · 22°C', `${Math.round(cur.cc)}% cloud · ${Math.round(cur.temp)}°C`);
    const night = nt.sunset && nt.sunrise ? S.between(w, nt.sunset, nt.sunrise) : [cur];
    const rh = S.avg(night, 'rh'), wind = S.avg(night, 'wind'), cc = S.avg(night, 'cc');
    bind(root, 'seeing', S.seeing(wind, rh));
    txt(root, '77', S.clarity(cc, rh, cur.vis)); txt(root, '85%', Math.round(rh) + '%'); txt(root, '13', Math.round(wind)); txt(root, 'Med', S.dewRisk(cur.temp, cur.dew));
    // next 7 nights
    const sample = ['Thu', '86', 'Fri', '49', 'Sat', '40', 'Sun', '70', 'Mon', '66', 'Tue', '69', 'Wed', '70'], vals = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getTime() + i * 864e5), n2 = S.night(loc, d), sp = n2.sunset && n2.sunrise ? S.between(w, n2.sunset, n2.sunrise) : [];
      const s2 = sp.length ? S.score({ cloud: S.avg(sp, 'cc'), moonIllum: n2.moon.illum, moonUpFrac: n2.moon.upFrac, darkH: n2.darkH, bortle: loc.b, rh: S.avg(sp, 'rh') }) : '–';
      vals.push(S.fmtDay(d), s2);
    }
    txtSeq(root, sample, vals);
    // cloud layers
    txt(root, '30%', Math.round(S.avg(night, 'hi')) + '%'); txt(root, '5%', Math.round(S.avg(night, 'mid')) + '%'); txt(root, '6%', Math.round(S.avg(night, 'lo')) + '%');
    } else { // no forecast: say so, never leave sample numbers
      toast('No forecast right now. Sky times are still right.');
      txt(root, 'Clear', 'No data'); txt(root, '18% cloud · 22°C', 'Forecast offline'); bind(root, 'seeing', '–'); ['77', '85%', '13', 'Med', '30%', '5%', '6%'].forEach(v => txt(root, v, '–'));
      const wi = $('[data-wx]', root); if (wi) { wi.src = 'assets/i/cloud.svg'; wi.style.opacity = '.45'; }
    }
    txt(root, '5', String(loc.b));
    // twilight
    const T = S.fmtT, tw = nt.tw;
    txt(root, '7h 50', `${Math.floor(nt.darkH)}h ${String(Math.round(nt.darkH % 1 * 60)).padStart(2, '0')}`);
    [['18:12–18:42', `${T(tw.goldE)}–${T(nt.sunset)}`], ['05:22–06:02', `${T(nt.sunrise)}–${T(tw.goldM)}`], ['18:42–19:11', `${T(nt.sunset)}–${T(tw.civilE)}`], ['05:02–05:22', `${T(tw.civilM)}–${T(nt.sunrise)}`],
     ['19:11–19:42', `${T(tw.civilE)}–${T(tw.nautE)}`], ['04:29–05:02', `${T(tw.nautM)}–${T(tw.civilM)}`], ['19:42–20:12', `${T(tw.nautE)}–${T(tw.astroE)}`], ['04:02–04:29', `${T(tw.astroM)}–${T(tw.nautM)}`]].forEach(([a, b]) => txt(root, a, b));
    txt(root, '18:42', T(nt.sunset), 'all'); txt(root, '05:22', T(nt.sunrise), 'all'); txt(root, '20:12', T(nt.darkS), 'all'); txt(root, '04:02', T(nt.darkE), 'all');
    txt(root, 'Open-Meteo · updated 22:15', 'Open-Meteo · updated ' + T(new Date()));
  };

  // ---------- Milky Way ----------
  C.MilkyWay = (root, q = {}) => {
    const loc = S.getLoc(), now = q.d ? new Date(q.d + 'T18:00:00+04:00') : new Date(), c = S.coreNight(loc, now), T = S.fmtT, H = 3600e3;
    let up = c.best.alt > 5, n = c;
    if (!up) for (let k = 1; k < 300; k++) { const c2 = S.coreNight(loc, new Date(now.getTime() + k * 864e5)); if (c2.best.alt > 20) { n = c2; break; } } // next night with the core in a dark sky
    txt(root, 'Perfect night · 100%', up ? 'Core up tonight' : 'Core down tonight'); if (q.d) txt(root, up ? 'Core up tonight' : 'Core down tonight', up ? 'Core up this night' : 'Core down this night');
    txt(root, 'Fri 17 Apr', S.fmtDate(now, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''));
    const head = findText(root, 'CORE AT'), tEl = findText(root, '01:00'), hEl = findText(root, '46°'), dEl = findText(root, 'ESE'), aEl = findText(root, '111°'), mEl = findText(root, '0%'), mLab = mEl && mEl.nextElementSibling, fEl = findText(root, 'Facing ESE');
    const track = tEl.closest('.fin').querySelector('div[style*="height:30px"]'), bar = track.children[1], thumb = track.children[2];
    const t19 = Date.parse(new Date(n.nt.sunset.getTime() + 4 * H).toISOString().slice(0, 10) + 'T19:00:00+04:00'), span = 10 * H;
    const good = n.samples.filter(s => s.alt > 8 && n.nt.darkS && s.t >= n.nt.darkS && s.t <= n.nt.darkE), pc = t => Math.max(0, Math.min(100, (t - t19) / span * 100));
    if (good.length) { bar.style.left = pc(+good[0].t) + '%'; bar.style.width = Math.max(1, pc(+good[good.length - 1].t) - pc(+good[0].t)) + '%'; } else bar.style.display = 'none';
    function set(t) {
      t = Math.max(t19, Math.min(t19 + span, Math.round(t / 3e5) * 3e5)); const d = new Date(t), k = S.coreAt(d, n.nt.obs), m = S.horiz('Moon', d, n.nt.obs), on = k.alt > 0;
      head.textContent = (up ? 'CORE ON ' : 'CORE BACK · ') + S.fmtDate(d, { day: 'numeric', month: 'short' }).toUpperCase(); tEl.textContent = T(d); hEl.textContent = on ? Math.round(k.alt) + '°' : 'Below'; dEl.textContent = on ? S.dir(k.az) : '–'; aEl.textContent = on ? Math.round(k.az) + '°' : 'horizon';
      mEl.textContent = Math.round(S.A.Illumination('Moon', d).phase_fraction * 100) + '%'; if (mLab) mLab.textContent = m.alt > 0 ? 'Moon, up' : 'Moon, down'; if (fEl) fEl.textContent = on ? 'Facing ' + S.dir(k.az) : 'Core below the horizon';
      thumb.style.left = pc(t) + '%'; thumb.style.background = on ? '#FFFFFF' : '#8D93A1'; track.setAttribute('aria-valuenow', t); track.setAttribute('aria-valuetext', `${T(d)}, ${on ? 'core ' + Math.round(k.alt) + ' degrees high' : 'core below the horizon'}`); track._t = t; }
    track.setAttribute('role', 'slider'); track.setAttribute('aria-label', 'Time of night'); track.setAttribute('aria-valuemin', t19); track.setAttribute('aria-valuemax', t19 + span); track.tabIndex = 0; track.style.cssText += ';cursor:pointer;touch-action:pan-y;height:44px;margin:7px 0 -7px'; [0, 1].forEach(i => track.children[i].style.top = '20px'); thumb.style.top = '10px';
    const at = e => { const r = track.getBoundingClientRect(); set(t19 + (e.clientX - r.left) / r.width * span); };
    track.onpointerdown = e => { try { track.setPointerCapture(e.pointerId); } catch (er) {} track._on = 1; at(e); }; track.onpointermove = e => track._on && at(e); track.onpointerup = track.onpointercancel = () => { track._on = 0; };
    track.onkeydown = e => { const s = { ArrowRight: 9e5, ArrowUp: 9e5, ArrowLeft: -9e5, ArrowDown: -9e5 }[e.key]; if (s) { e.preventDefault(); set(track._t + s); } };
    set(+n.best.t || t19 + 6 * H); root._mw = { set, night: n };
    const open = findText(root, 'Open in Sky Map'); onTap(open, e => { (window.openSkyMap ? openSkyMap('skymap/?q=Sagittarius') : location.href = 'skymap/?q=Sagittarius'); });
  };

  // ---------- Events ----------
  // next highlight: the first good event (score 50+) of the next 60 days, meteors, eclipses and planets first
  const pickHi = (ev, now = new Date()) => ev.find(e => e.date - now < 60 * 864e5 && e.score >= 50 && ['meteor', 'lunar', 'solar', 'planet', 'conj'].includes(e.kind)) || ev.find(e => e.date - now < 60 * 864e5 && e.score >= 50) || ev[0];
  C.Events = async root => {
    const loc = S.getLoc(), now = new Date(), t0 = 0; if (S.eventsReady) { root.classList.add('evl'); const n = document.createElement('p'); n.className = 'ev-wait'; n.style.cssText = 'position:absolute;left:0;right:0;top:190px'; n.textContent = 'Working out what you can see from here…'; root.appendChild(n); await S.eventsReady(loc, now); n.remove(); root.classList.remove('evl'); if (!root.isConnected) return; }
    const ev = S.events(loc, now);
    const hi = pickHi(ev, now);
    if (hi) {
      txt(root, 'Geminids', hi.name);
      txt(root, 'Peak night Sun 13 → Mon 14 Dec', nightOf(hi));
      { const dk = d => new Date(d.getTime() + 4 * 3600e3).toISOString().slice(0, 10), dd = Math.round((Date.parse(dk(evDay(hi))) - Date.parse(dk(now))) / 864e5);
        const num = $('[data-b="days"]', root), lab = num && num.parentElement.nextElementSibling;
        if (dd <= 0) { bind(root, 'days', 'Tonight'); num.parentElement.style.fontSize = '20px'; if (lab) lab.textContent = 'peak'; }
        else { bind(root, 'days', dd); if (lab) lab.textContent = dd === 1 ? 'day' : 'days'; } }
      txt(root, '72', hi.score); txt(root, 'Good from Flic en Flac', (hi.score >= 60 ? 'Good' : hi.score >= 30 ? 'Fair' : 'Poor') + ' from ' + short(loc.n));
      const card = findText(root, 'NEXT HIGHLIGHT'); card && card.closest('div[style*="border-radius"]') && card.closest('div[style*="border-radius"]').addEventListener('click', () => go('EventDetail', { e: hi.id }));
    }
    if (hi) { const cd = findText(root, 'NEXT HIGHLIGHT').closest('a'), im = cd && $('img', cd); if (im) { const pr = document.createElement('i'); pr.className = 'phv ' + bgOf(hi); pr.style.display = 'none'; root.appendChild(pr); pr.remove(); im.src = 'assets/ev/' + bgOf(hi).slice(3) + '-s.webp'; im.style.opacity = '.95'; im.style.objectPosition = '70% 20%'; const sh = im.nextElementSibling; if (sh) sh.style.background = 'linear-gradient(180deg,rgba(1,17,36,.05),rgba(1,17,36,.5) 45%,rgba(1,17,36,.94))'; } }
    // list: one card per event, grouped by month, for the next 12 months
    const first = findText(root, 'New Moon'); const tpl = first && itemOf(first, root);
    if (tpl) {
      const list = tpl.parentElement, T = S.fmtT, IC = { newmoon: 'new-moon', fullmoon: 'full-moon', meteor: 'shooting', lunar: 'lunar-eclipse', solar: 'solar-eclipse', planet: 'explore', conj: 'conjunction' }, icOf = e => e.kind === 'planet' && e.body ? 'planet-' + e.body.toLowerCase() : e.kind === 'fullmoon' && e.name === 'Supermoon' ? 'supermoon' : e.kind === 'lunar' && e.type !== 'total' ? 'lunar-' + e.type : IC[e.kind];
      let mon = '', h = '';
      [...ev].sort((x, y) => x.from - y.from).forEach(e => {
        const ed = evDay(e), m = S.fmtDate(ed, { month: 'long', year: 'numeric' }); if (m !== mon) { mon = m; h += `<div class="ev-mon">${m}</div>`; }
        h += `<div class="ev-row ${bgOf(e)}" data-ev="${e.kind}" data-id="${e.id}" role="link" tabindex="0"><div class="ev-d"><small>${S.fmtDay(ed)}</small><b>${S.fmtDate(ed, { day: 'numeric' })}</b><small>${S.fmtDate(ed, { month: 'short' })}</small></div>
          <div class="ev-t"><div class="ev-n"><span class="ai ai-${icOf(e)}" aria-hidden="true"></span><b>${e.name}</b></div><small>${T(e.from)} – ${T(e.to)}${e.kind === 'newmoon' ? '' : ` · best ${T(e.best)}`}</small>${late(e) ? `<small class="ev-s">${nightOf(e)}</small>` : ''}<small class="ev-s">${evSub(e)}</small><small class="ev-w" hidden></small></div>
          <span class="ev-r"><span class="ev-sc" aria-label="Visibility score ${e.score} out of 100">${e.score}</span><button class="ev-b" aria-label="Remind me: ${e.name}"><span class="ai ai-notification" aria-hidden="true"></span></button></span></div>`;
      });
      list.innerHTML = h || '<p class="empty-note">No visible event in the next 12 months from here.</p>';
      list.onclick = ev2 => { const r = ev2.target.closest('.ev-row'); if (!r) return; const e = ev.find(x => x.id === r.dataset.id); if (ev2.target.closest('.ev-b')) { ev2.preventDefault(); remind(e); return; } go('EventDetail', { e: e.id }); };
      list.onkeydown = ev2 => { if (ev2.key === 'Enter' && ev2.target.matches('.ev-row')) go('EventDetail', { e: ev2.target.dataset.id }); };
      // weather hint for the next few nights: never part of the score
      S.weather(loc).then(wx => ev.forEach(e => { if (e.from - now > 7 * 864e5) return; const g = S.between(wx, new Date(e.from - 18e5), new Date(+e.to + 18e5)); if (!g.length) return; const cc = Math.round(S.avg(g, 'cc')), el = $(`[data-id="${e.id}"] .ev-w`, list);
        if (el) { el.hidden = false; el.textContent = `Weather: ${cc < 30 ? 'clear' : cc < 65 ? 'some cloud' : 'cloudy'}, ${cc}%`; } })).catch(() => {});
    }
  };
  // Sky Map opened at the best moment, with the arrow on the event
  const skyLink = e => 'skymap/?' + new URLSearchParams({ ev: 1, t: +e.best, n: e.name, ...(e.kind === 'meteor' ? { ra: e.ra, dec: e.dec } : { b: e.kind === 'solar' ? 'Sun' : e.body || 'Moon' }) });
  const bgOf = e => 'ev-' + (e.kind === 'fullmoon' && e.name === 'Supermoon' ? 'supermoon' : e.kind === 'planet' ? (/opposition/.test(e.name) ? 'opposition' + (/Saturn/.test(e.name) ? '' : '-' + e.name.split(' ')[0].toLowerCase()) : 'elongation') : e.kind === 'lunar' ? 'lunar-' + e.type : e.kind);
  const dm = (d, y) => S.fmtDate(d, { weekday: 'short', day: 'numeric', ...(y ? { month: 'short' } : {}) }).replace(',', '');
  const lh = d => new Date(+d + 4 * 3600e3).getUTCHours(), late = e => lh(e.from) < 12; // the whole window is after midnight
  const evDay = e => late(e) ? new Date(e.from) : new Date(e.day);
  const nightOf = e => { const a = new Date(late(e) ? +e.from - 12 * 3600e3 : +e.from), b = new Date(+a + 864e5); return `Night of ${dm(a, S.fmtDate(a, { month: 'short' }) !== S.fmtDate(b, { month: 'short' }))} to ${dm(b, 1)}`; };
  const evSub = e => { const d = { N: 'north', S: 'south', E: 'east', W: 'west', NE: 'north-east', NW: 'north-west', SE: 'south-east', SW: 'south-west' }, look = d[['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(e.az / 45) % 8]] + `, ${e.alt}° high`;
    return e.kind === 'newmoon' ? 'Darkest sky of the month' : e.kind === 'meteor' ? `Up to ${Math.max(1, Math.round(e.zhr * Math.sin(e.alt * Math.PI / 180) * (e.moonF || 1)))} an hour · ${look}` : e.kind === 'solar' ? `${Math.round((e.obsc || 0) * 100)}% covered · solar filter needed` : e.kind === 'conj' ? `${e.sep < 1 ? 'Under 1' : e.sep.toFixed(1)}° apart · ${look}` : /Uranus/.test(e.name) ? `Binoculars · ${look}` : /Neptune/.test(e.name) ? `Telescope · ${look}` : look[0].toUpperCase() + look.slice(1); };
  C.EventDetail = async (root, q) => {
    const loc = S.getLoc(); root.classList.add('evl'); await S.eventsReady(loc); root.classList.remove('evl'); if (!root.isConnected) return;
    const ev = S.events(loc, new Date()), e = ev.find(x => x.id === q.e) || pickHi(ev); if (!e) return;
    txt(root, 'Geminids', e.name);
    txt(root, 'Meteor shower · Sun 13 → Mon 14 Dec', ({ meteor: 'Meteor shower', newmoon: 'Moon phase', fullmoon: 'Moon phase', lunar: 'Lunar eclipse', solar: 'Solar eclipse', planet: 'Planet', conj: 'Conjunction' })[e.kind] + ' · ' + nightOf(e));
    txt(root, 'Live · recalculated for your GPS', 'Live · calculated for ' + (loc.src === 'gps' ? 'your GPS position' : short(loc.n)));
    countUp($('[data-b="score"]', root), e.score);
    txt(root, 'Good from Flic en Flac', (e.score >= 60 ? 'Good' : e.score >= 30 ? 'Fair' : 'Poor') + ' from ' + short(loc.n));
    txt(root, 'Bortle 5 · Flic en Flac', `Bortle ${loc.b} · ${short(loc.n)}`);
    const nt = S.night(loc, new Date(+e.day)); txt(root, 'Full dark 20:12 – 04:02', `Full dark ${S.fmtT(nt.darkS)} – ${S.fmtT(nt.darkE)}`);
    txt(root, '19% crescent, sets 22:05', `${Math.round(nt.moon.illum * 100)}% ${nt.moon.name.toLowerCase()}, sets ${S.fmtT(nt.moon.set)}`);
    if (!e.zhr) txt(root, 'About 35 meteors an hour here, 75 at a dark site', ({ newmoon: 'No moonlight: the darkest nights of the month for faint stars and the Milky Way', fullmoon: 'The Moon rises at sunset and lights the whole night', lunar: e.type === 'penumbral' ? 'A soft grey shade on the Moon. Safe to watch with your eyes' : 'The Moon passes through Earth\'s shadow. Safe to watch with your eyes', conj: 'Two bright objects close together, easy with the naked eye', planet: /opposition/.test(e.name) ? 'Up all night, at its brightest and closest' : 'At its best distance from the Sun\'s glare', solar: 'Use a certified solar filter, never look directly at the Sun' })[e.kind] || '');
    if (e.zhr) txt(root, 'About 35 meteors an hour here, 75 at a dark site', `About ${Math.round(e.zhr * e.score / 100 * (1 - (loc.b - 1) / 10))} meteors an hour here, ${Math.round(e.zhr * e.score / 100)} at a dark site`);
    const back = $('a[href="#/Events"]', root) || $('a', root);
    const rem = findText(root, 'Remind me'); onTap(rem, ev2 => { const tr = $('span[style*="width:46px;height:28px"]', rem.closest('div[style*="min-height"]') || root); if (!(tr && isOn(tr))) remind(e); });
    const cal = findText(root, 'Add to my calendar'); onTap(cal, ev2 => { ics(e); });
    const sh = findText(root, 'Share with friends'); onTap(sh, ev2 => { share(e.name + ' from Mauritius', 'Score ' + e.score + ' in Astro Sky App'); });
    const sm = findText(root, 'Show the radiant in Sky Map'); onTap(sm, ev2 => { (window.openSkyMap || (u => location.href = u))(skyLink(e)); }); if (e.kind === 'newmoon' && sm) { const a = sm.closest('a,button') || sm; a.style.display = 'none'; }
  };
  function remind(e) { if (window.Reminders) return Reminders.remindEvent ? Reminders.remindEvent(e) : Reminders.remind(e.name, e.date, 'Celestial event'); if ('Notification' in window && Notification.permission !== 'granted') Notification.requestPermission(); const r = store.get('reminders', []); r.push({ n: e.name, t: +e.date }); store.set('reminders', r); toast('We will remind you on the day'); }
  function ics(e) {
    const d = new Date(e.best || e.date), z = x => x.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const body = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Astro Mauritius//Astro Sky App//EN\nBEGIN:VEVENT\nUID:${+d}@astromauritius.com\nDTSTAMP:${z(new Date())}\nDTSTART:${z(new Date(+d - 3600e3))}\nDTEND:${z(new Date(+d + 3600e3))}\nSUMMARY:${e.name} · Astro Sky App\nEND:VEVENT\nEND:VCALENDAR`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' })); a.download = e.name.replace(/\W+/g, '-') + '.ics'; a.click();
  }
  async function share(title, text, url = 'https://www.astromauritius.com') { try { if (navigator.share) await navigator.share({ title, text, url }); else { await navigator.clipboard.writeText(text + ' ' + url); toast('Link copied'); } } catch (e) {} }

  // ---------- Weather sub-pages ----------
  C.LightMap = root => { const loc = S.getLoc(); txt(root, '5', String(loc.b), 0); txt(root, 'Flic en Flac · Suburban sky', `${short(loc.n)} · ${['', 'Excellent dark', 'Truly dark', 'Rural', 'Rural/suburban', 'Suburban', 'Bright suburban', 'Suburban/urban', 'City', 'Inner city'][loc.b]} sky`); };
  C.ClearSky = root => { const b = findText(root, 'Clear here'); onTap(b, e => { window.Community ? Community.report('clear') : toast('Thanks! Report sent'); }); const c = findText(root, 'Cloudy'); c && c.closest('a,button') && c.closest('a,button').addEventListener('click', e => { e.preventDefault(); window.Community ? Community.report('cloudy') : toast('Thanks! Report sent'); }); };

  // ---------- legal / about ----------
  C.Legal = C.Privacy = C.Credits = C.About = root => { $$('a[href="#"]', root).forEach(a => { const t = a.textContent; if (/full Privacy/i.test(t)) a.href = 'https://www.astromauritius.com/app/privacy/'; if (/full Terms/i.test(t)) a.href = 'https://www.astromauritius.com/app/terms/'; if (/delete-account/.test(t)) a.href = 'https://www.astromauritius.com/delete-account/'; if (a.href.includes('astromauritius')) a.target = '_blank'; }); };

  window.App = { bookRow, smooth, choosePlace, bgOf, evSub, fit, pickHi, $, $$, txt, findText, findIncl, itemOf, textNodes, bind, toast, sheet, closeSheet, go, route, store, C, countUp, setSwitch, isOn, share, short };
  const syncNight = () => document.body.classList.toggle('night', !!store.get('night', false)); syncNight();
  addEventListener('pageshow', syncNight); addEventListener('storage', e => { if (e.key === 'astro.night') syncNight(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNight(); });
  addEventListener('DOMContentLoaded', () => setTimeout(route, 0));
})();
