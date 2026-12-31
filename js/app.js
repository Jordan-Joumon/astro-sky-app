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
  function sheet(html, onMount) { sheetEl.classList.remove('tall'); const c = $('.sheet-card', sheetEl); c.innerHTML = html + '<button class="sh-x" data-close aria-label="Close"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'; c.scrollTop = 0; sheetEl.hidden = false; document.body.classList.add('dim'); onMount && onMount(c); return c; }
  function closeSheet() { sheetEl.hidden = true; document.body.classList.remove('dim'); }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheetEl.hidden) closeSheet(); });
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
    if (window.Clean) Clean.shell(root, name);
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
  const bookRow = from => `<a class="book-row" href="https://www.astromauritius.com/${window.Lang && Lang.fr ? 'fr/' : ''}stargazing/?utm_source=astro_sky_app&utm_medium=app&utm_campaign=${from}" target="_blank" rel="noopener"><img class="ici" src="assets/i/calendar.svg" alt=""><span><b>Stargazing with a guide</b><small>Private sessions by Astro Mauritius</small></span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8D93A1" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>`;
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
    choosePlace({ title: 'Choose a place', text: 'Every time and score follows this place.', current: S.getLoc().n, gps: true, onPick: p => { S.setLoc({ ...p, src: 'pick' }); closeSheet(); route(); } });
  }

  // EN / FR: the page is loaded again in the chosen language
  function langSwitch(root) {
    const en = $$('span,button', root).find(e => !e.children.length && e.textContent.trim() === 'EN' && e.nextElementSibling && e.nextElementSibling.textContent.trim() === 'FR'); if (!en) return; const box = en.parentElement;
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Language'); box.style.padding = '0'; box.style.overflow = 'hidden';
    box.innerHTML = [['en', 'English'], ['fr', 'Français']].map(([l, n]) => `<button type="button" data-lang="${l}" lang="${l}" aria-pressed="${Lang.now === l}" aria-label="${n}" style="min-width:46px;height:44px;border:0;border-radius:15px;font:600 12px Montserrat,sans-serif;background:${Lang.now === l ? '#F09D51' : 'none'};color:${Lang.now === l ? '#011124' : '#C4C8D2'}">${l.toUpperCase()}</button>`).join('');
    $$('[data-lang]', box).forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); Lang.set(b.dataset.lang); });
  }

  // ---------- onboarding ----------
  C.Main = root => {
    langSwitch(root);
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
  // ---------- Events ----------
  // next highlight: the first good event (score 50+) of the next 60 days, meteors, eclipses and planets first
  const pickHi = (ev, now = new Date()) => ev.find(e => e.date - now < 60 * 864e5 && e.score >= 50 && ['meteor', 'lunar', 'solar', 'planet', 'conj'].includes(e.kind)) || ev.find(e => e.date - now < 60 * 864e5 && e.score >= 50) || ev[0];
  // Sky Map opened at the best moment, with the arrow on the event
  const skyLink = e => 'skymap/?' + new URLSearchParams({ ev: 1, t: +e.best, n: Lang.t(e.name), ...(e.kind === 'meteor' ? { ra: e.ra, dec: e.dec } : { b: e.kind === 'solar' ? 'Sun' : e.body || 'Moon' }) });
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
    const body = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Astro Mauritius//Astro Sky App//EN\nBEGIN:VEVENT\nUID:${+d}@astromauritius.com\nDTSTAMP:${z(new Date())}\nDTSTART:${z(new Date(+d - 3600e3))}\nDTEND:${z(new Date(+d + 3600e3))}\nSUMMARY:${Lang.t(e.name)} · Astro Sky App\nEND:VEVENT\nEND:VCALENDAR`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' })); a.download = e.name.replace(/\W+/g, '-') + '.ics'; a.click();
  }
  async function share(title, text, url = 'https://www.astromauritius.com') { title = Lang.t(title); text = Lang.t(text); try { if (navigator.share) await navigator.share({ title, text, url }); else { await navigator.clipboard.writeText(text + ' ' + url); toast('Link copied'); } } catch (e) {} }

  // ---------- Weather sub-pages ----------
  C.LightMap = root => { const loc = S.getLoc(); txt(root, '5', String(loc.b), 0); txt(root, 'Flic en Flac · Suburban sky', `${short(loc.n)} · ${['', 'Excellent dark', 'Truly dark', 'Rural', 'Rural/suburban', 'Suburban', 'Bright suburban', 'Suburban/urban', 'City', 'Inner city'][loc.b]} sky`); };
  C.ClearSky = root => { const b = findText(root, 'Clear here'); onTap(b, e => { window.Community ? Community.report('clear') : toast('Thanks! Report sent'); }); const c = findText(root, 'Cloudy'); c && c.closest('a,button') && c.closest('a,button').addEventListener('click', e => { e.preventDefault(); window.Community ? Community.report('cloudy') : toast('Thanks! Report sent'); }); };

  // ---------- legal / about ----------
  C.Legal = C.Privacy = C.Credits = C.About = root => { $$('a[href="#"]', root).forEach(a => { const t = a.textContent; if (/full Privacy/i.test(t)) a.href = Lang.fr ? 'legal/fr/confidentialite.html' : 'https://www.astromauritius.com/app/privacy/'; if (/full Terms/i.test(t)) a.href = Lang.fr ? 'legal/fr/conditions.html' : 'https://www.astromauritius.com/app/terms/'; if (/delete-account/.test(t)) a.href = 'https://www.astromauritius.com/delete-account/'; if (a.href.includes('astromauritius')) a.target = '_blank'; }); };

  window.App = { langSwitch, late, evDay, nightOf, placePicker, wx, bookRow, smooth, choosePlace, bgOf, evSub, fit, pickHi, $, $$, txt, findText, findIncl, itemOf, textNodes, bind, toast, sheet, closeSheet, go, route, store, C, countUp, setSwitch, isOn, share, short, eventIcs: ics, skyLink };
  const syncNight = () => document.body.classList.toggle('night', !!store.get('night', false)); syncNight();
  addEventListener('pageshow', syncNight); addEventListener('storage', e => { if (e.key === 'astro.night') syncNight(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNight(); });
  addEventListener('DOMContentLoaded', () => setTimeout(route, 0));
})();
