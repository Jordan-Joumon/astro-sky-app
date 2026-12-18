/* Astro Sky App V2 — makes the remaining display-only controls work (loaded after app.js and community.js). */
(function () {
  const A = window.App, S = window.Sky, { $, $$, txt, findText, textNodes, toast, sheet, closeSheet, go, store, C } = A;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wrap = (name, fn) => { const orig = C[name]; C[name] = async (root, q) => { if (orig) await orig(root, q); try { await fn(root, q || {}); } catch (e) { console.error('wire', name, e); } }; };
  const tap = (el, fn) => { if (!el) return; el.style.cursor = 'pointer'; el.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); fn(e); }); };
  const btnOf = el => el && (el.closest('a,button,[role=button]') || el);
  const MU = 4 * 3600e3, dayKey = d => new Date(d.getTime() + MU).toISOString().slice(0, 10);

  // ---------- reminders (stored on this phone; shown in the bell; alert when the app is open; add to calendar) ----------
  const rem = { all: () => store.get('reminders', []), save: v => store.set('reminders', v) };
  function ics(name, date, note) {
    const f = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const s = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Astro Mauritius//Astro Sky App//EN', 'BEGIN:VEVENT', 'UID:' + Date.now() + '@astromauritius.com', 'DTSTAMP:' + f(new Date()),
      'DTSTART:' + f(date), 'DTEND:' + f(new Date(date.getTime() + 3600e3)), 'SUMMARY:' + name, 'DESCRIPTION:' + (note || 'Reminder from Astro Sky App'),
      'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:' + name, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/calendar' })); a.download = name.replace(/[^\w ]+/g, '') + '.ics'; a.click();
  }
  async function remind(name, date, note) {
    const list = rem.all(); if (list.some(r => r.name === name && r.t === +date)) { toast('Reminder already set'); return; }
    list.push({ name, t: +date, note }); rem.save(list);
    try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) {}
    sheet(`<h3>Reminder set</h3><p><b>${esc(name)}</b><br>${esc(S.fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' }))} · ${S.fmtT(date)}</p>
      <p>We'll remind you in the app. Add it to your phone calendar to get an alert even when the app is closed.</p>
      <button class="sh-btn" data-cal>Add to my calendar</button><button class="sh-row" data-close>Done</button>`, c => { $('[data-cal]', c).onclick = () => { ics(name, date, note); closeSheet(); }; });
  }
  function checkDue() { // alert for reminders due within the hour while the app is open
    const now = Date.now(); let list = rem.all(), changed = false;
    list.forEach(r => { if (!r.done && r.t - now < 3600e3 && r.t > now - 3 * 3600e3) { r.done = true; changed = true;
      try { if ('Notification' in window && Notification.permission === 'granted') navigator.serviceWorker && navigator.serviceWorker.ready.then(reg => reg.showNotification(r.name, { body: 'Starts at ' + S.fmtT(new Date(r.t)), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' })); } catch (e) {}
      toast(r.name + ' · ' + S.fmtT(new Date(r.t))); } });
    list = list.filter(r => r.t > now - 2 * 864e5); if (changed || list.length !== rem.all().length) rem.save(list);
  }
  setInterval(checkDue, 60e3); setTimeout(checkDue, 4000);
  window.Reminders = { remind, all: rem.all };

  // ---------- bell: notifications sheet on every screen ----------
  // panel that drops from the top of the screen
  function topPanel(html, bind) {
    let ov = document.getElementById('ntop'); if (ov) ov.remove();
    ov = document.createElement('div'); ov.id = 'ntop';
    ov.innerHTML = `<div class="ntop-bg"></div><div class="ntop-box" role="dialog" aria-label="Notifications">${html}</div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('open'));
    const close = () => { ov.classList.remove('open'); setTimeout(() => ov.remove(), 220); };
    ov.querySelector('.ntop-bg').onclick = close; bind && bind(ov.querySelector('.ntop-box'), close); return close;
  }
  async function bell() {
    let close = topPanel('<div class="ntop-h"><h3>Notifications</h3></div><p style="color:#8D93A1;margin:6px 0 4px">Loading…</p>');
    const items = window.Notifs ? await Notifs.items() : rem.all().filter(r => r.t > Date.now() - 864e5).map(r => ({ t: new Date(r.t), kind: 'reminder', title: r.name, sub: S.fmtT(new Date(r.t)) }));
    const IC = { reminder: 'ai-notification', comment: 'ai-comment', like: 'ai-contest-winner', post: 'ai-add-photo' };
    close = topPanel(`<div class="ntop-h"><h3>Notifications</h3><button data-cl aria-label="Close">✕</button></div>${items.length ? items.map((r, i) => `<div class="sh-row" data-i="${i}" style="display:flex;align-items:center;gap:10px;cursor:${r.href ? 'pointer' : 'default'}"><span class="ai ${IC[r.kind] || 'ai-notification'}" style="width:20px;height:20px;flex:none;background:${r.new ? '#F09D51' : '#8D93A1'}"></span><span style="flex:1;min-width:0">${esc(r.title)}<small>${esc(r.sub || '')}</small></span>${r.kind === 'reminder' ? `<button data-x="${i}" aria-label="Remove reminder" style="color:#F09D51;font-size:12px;font-weight:600">Remove</button>` : ''}</div>`).join('') : '<p>Nothing new. Set reminders from Events, and community news will appear here.</p>'}
      <button class="sh-btn" data-set>Notification settings</button>`, (c, cl) => {
      $('[data-cl]', c).onclick = cl;
      $$('[data-x]', c).forEach(b => b.onclick = e => { e.stopPropagation(); const r = items[+b.dataset.x]; rem.save(rem.all().filter(x => !(x.name === r.title && x.t === +r.t))); cl(); bell(); });
      $$('[data-i]', c).forEach(el => el.onclick = () => { const r = items[+el.dataset.i]; if (r.href) { cl(); location.hash = r.href; } });
      $('[data-set]', c).onclick = () => { cl(); go('Settings'); };
    });
    window.Notifs && Notifs.markSeen(); $$('[aria-label="Notifications"] [data-badge]').forEach(b => b.style.display = 'none');
  }
  document.addEventListener('click', e => { const b = e.target.closest('[aria-label="Notifications"]'); if (!b || !e.target.closest('#view')) return; e.preventDefault(); e.stopImmediatePropagation(); bell(); }, true);

  // ---------- Weather: night bars and the twilight "?" buttons ----------
  const TERMS = {
    'Golden hour': 'The hour around sunset and sunrise when sunlight is low, warm and soft. Best for landscapes, not for stars.',
    'Blue hour': 'Just after sunset and before sunrise, when the sun is 4° to 6° below the horizon. The sky turns deep blue; the brightest planets and stars appear.',
    'Civil twilight': 'Sun 0° to 6° below the horizon. Still light enough to see the landscape without a torch.',
    'Nautical twilight': 'Sun 6° to 12° below the horizon. The horizon fades; bright stars and constellations are easy to see.',
    'Astronomical twilight': 'Sun 12° to 18° below the horizon. The sky looks dark to the eye, but faint light still hides the faintest objects.',
    'Full darkness': 'Sun more than 18° below the horizon. The sky is as dark as it gets: the best time for the Milky Way, galaxies and nebulae.'
  };
  wrap('Weather', async root => {
    // twilight popover, like the mockup: opens under the tapped row, one at a time
    const pop = $$('div', root).find(d => d.style.top === '290px' && d.style.zIndex === '2' && /#13284A/i.test(d.getAttribute('style')));
    const v2 = !!$('[data-tw2]', root);
    const qs = v2 ? [] : $$('button[aria-label^="What is"]', root);
    const showPop = (b, term) => {
      if (!pop) return sheet(`<h3>${esc(term)}</h3><p>${esc(TERMS[term] || '')}</p><button class="sh-btn" data-close>Got it</button>`);
      const open = pop.dataset.term === term && pop.style.display !== 'none';
      qs.forEach(x => { x.style.background = ''; x.style.border = '1px solid rgba(196,200,210,.14)'; });
      if (open) { pop.style.display = 'none'; pop.dataset.term = ''; return; }
      const row = b.parentElement, sw = row.querySelector('span'), host = pop.offsetParent || pop.parentElement;
      pop.querySelector('b').textContent = term; pop.querySelector('p').textContent = TERMS[term] || '';
      const dot = pop.querySelector('div span'); if (dot && sw) dot.style.background = sw.style.background;
      const hr = host.getBoundingClientRect(), rr = row.getBoundingClientRect();
      pop.style.top = (rr.bottom - hr.top + 4) + 'px'; pop.style.display = ''; pop.dataset.term = term;
      b.style.background = 'rgba(240,157,81,.18)'; b.style.border = '0';
    };
    if (pop) { pop.style.display = 'none'; pop.style.cursor = 'pointer'; pop.addEventListener('click', () => { pop.style.display = 'none'; pop.dataset.term = ''; qs.forEach(x => { x.style.background = ''; x.style.border = '1px solid rgba(196,200,210,.14)'; }); }); }
    qs.forEach(b => { b.style.background = ''; b.style.border = '1px solid rgba(196,200,210,.14)'; const term = b.getAttribute('aria-label').replace(/^What is /, '').replace(/\?$/, ''); tap(b, () => showPop(b, term)); });
    // live twilight bar: real colours, sunrise/sunset and darkness markers, and "now"
    (() => {
      if (v2) return;
      const loc0 = S.getLoc(), nt = S.night(loc0, new Date()), tw = nt.tw; if (!nt.sunset || !nt.sunrise) return;
      const t0 = nt.sunset.getTime() - 72 * 60e3, t1 = nt.sunrise.getTime() + 68 * 60e3, pc = t => Math.max(0, Math.min(100, (t - t0) / (t1 - t0) * 100));
      const bar = $$('div', root).find(d => /linear-gradient\(90deg,\s*#AFC3E0/i.test(d.getAttribute('style') || '') || /linear-gradient\(90deg, rgb\(175, 195, 224\)/.test(d.style.background || ''));
      if (!bar) return;
      const st = [[t0, '#AFC3E0'], [tw.goldE, '#E9C08A'], [nt.sunset, '#F09D51'], [tw.civilE, '#4F72AE'], [tw.nautE, '#2E4D80'], [tw.astroE, '#0E2142'], [nt.darkS || tw.astroE, '#030B18'], [nt.darkE || tw.astroM, '#030B18'], [tw.astroM, '#0E2142'], [tw.nautM, '#2E4D80'], [tw.civilM, '#4F72AE'], [nt.sunrise, '#F09D51'], [tw.goldM, '#E9C08A'], [t1, '#AFC3E0']].filter(x => x[0]);
      bar.style.background = 'linear-gradient(90deg,' + st.map(([t, c]) => `${c} ${pc(+t).toFixed(1)}%`).join(',') + ')';
      const nowM = [...bar.children].filter(x => /left:\s*\d/.test(x.getAttribute('style') || ''));
      const now = Date.now(), nowPos = pc(now), inWin = now > t0 && now < t1; nowM.forEach(x => { x.style.left = nowPos + '%'; x.style.display = inWin ? '' : 'none'; });
      const top = bar.previousElementSibling, bot = bar.nextElementSibling;
      if (top) { const m = [...top.children]; if (m[0]) m[0].style.left = pc(+nt.sunset) + '%'; if (m[1]) m[1].style.left = pc(+nt.sunrise) + '%'; }
      if (bot) { const m = [...bot.children]; if (m[0]) { m[0].style.left = pc(+(nt.darkS || tw.astroE)) + '%'; m[0].style.display = nt.darkS ? '' : 'none'; } if (m[1]) { m[1].style.left = pc(+(nt.darkE || tw.astroM)) + '%'; m[1].style.display = nt.darkE ? '' : 'none'; } }
    })();
    const loc = S.getLoc(); let w = null; try { w = await S.weather(loc); } catch (e) {}
    const days = $$('button', root).filter(b => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s*(\d+|–)$/.test(b.textContent.replace(/\s+/g, ' ').trim()));
    days.forEach((b, i) => tap(b, () => {
      const d = new Date(Date.now() + i * 864e5), nt = S.night(loc, d), sp = w && nt.sunset && nt.sunrise ? S.between(w, nt.sunset, nt.sunrise) : [];
      const cc = sp.length ? Math.round(S.avg(sp, 'cc')) : null, rh = sp.length ? S.avg(sp, 'rh') : null;
      const sc = sp.length ? S.score({ cloud: cc, moonIllum: nt.moon.illum, moonUpFrac: nt.moon.upFrac, darkH: nt.darkH, bortle: loc.b, rh }) : null;
      const vis = nt.planets.filter(p => p.visible).map(p => p.name).join(', ') || 'No bright planet';
      sheet(`<h3>${esc(S.fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' }))}</h3>
        <p style="font-size:30px;font-weight:700;color:#F09D51;margin:6px 0">${sc == null ? '–' : sc}<small style="font-size:13px;color:#C4C8D2;font-weight:500"> ${sc == null ? 'No forecast yet' : S.label(sc).toLowerCase()}</small></p>
        <div class="sh-row">Cloud<small>${cc == null ? 'No forecast yet' : cc + '% on average overnight'}</small></div>
        <div class="sh-row">Moon<small>${Math.round(nt.moon.illum * 100)}% lit · ${nt.moon.name}</small></div>
        <div class="sh-row">Full darkness<small>${nt.darkS ? S.fmtT(nt.darkS) + ' – ' + S.fmtT(nt.darkE) : 'None tonight'}</small></div>
        <div class="sh-row">Planets up<small>${esc(vis)}</small></div>
        <button class="sh-btn" data-close>Close</button>`);
    }));
  });

  // ---------- Milky Way: date, time cards, photo settings ----------
  const shape = alt => alt < 25 ? 'Rising low' : alt < 60 ? 'Diagonal' : 'Overhead arch';
  wrap('MilkyWay', async (root, q) => {
    const loc = S.getLoc(), base = q.d ? new Date(q.d + 'T18:00:00+04:00') : new Date(), c = S.coreNight(loc, base), T = S.fmtT;
    // date chip → pick another night
    const dEl = $$('button', root).find(b => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2} [A-Z][a-z]{2}$/.test(b.textContent.replace(/\s+/g, ' ').trim()));
    if (dEl) { if (q.d) { const tn = textNodes(dEl); const lab = S.fmtDate(base, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''); if (tn.length === 1) tn[0].nodeValue = lab; } tap(dEl, () => {
      const rows = []; for (let k = 0; k < 30; k++) { const d = new Date(Date.now() + k * 864e5), cn = S.coreNight(loc, d), ok = cn.best.alt > 5; rows.push({ d, alt: ok ? Math.round(cn.best.alt) : null, t: ok ? cn.best.t : null, m: Math.round(cn.nt.moon.illum * 100) }); }
      sheet(`<h3>Choose a night</h3><p>Core height at its best, and how much Moon.</p>${rows.map((r, i) => `<button class="sh-row" data-k="${i}">${esc(S.fmtDate(r.d, { weekday: 'short', day: 'numeric', month: 'short' }))}<small>${r.alt == null ? 'Core not up in the dark' : 'Core ' + r.alt + '° at ' + T(r.t)} · Moon ${r.m}%</small></button>`).join('')}`,
        cc => $$('[data-k]', cc).forEach(b => b.onclick = () => { closeSheet(); go('MilkyWay', { d: dayKey(rows[+b.dataset.k].d) }); }));
    }); }
    // three time cards
    const cards = $$('button', root).filter(b => /^(\d\d:\d\d)\s*(Rising low|Diagonal|Overhead arch)$/.test(b.textContent.replace(/\s+/g, ' ').trim()));
    let night = c; if (!(night.best.alt > 8)) { for (let k = 1; k < 240; k++) { const c2 = S.coreNight(loc, new Date(base.getTime() + k * 864e5)); if (c2.best.alt > 20) { night = c2; break; } } }
    const nightLabel = night === c ? '' : ' on ' + S.fmtDate(night.best.t, { day: 'numeric', month: 'short' });
    const up = night.samples.filter(s => s.alt > 8 && (!night.nt.darkS || (s.t >= new Date(night.nt.darkS.getTime() - 3600e3) && s.t <= new Date(night.nt.darkE.getTime() + 3600e3))));
    const imgs = {}; cards.forEach(b => { const lab = b.textContent.match(/(Rising low|Diagonal|Overhead arch)/)[1]; imgs[lab] = $('img', b) && $('img', b).getAttribute('src'); });
    let picks = [];
    if (up.length >= 3) picks = [up[0], night.best.t ? night.best : up[Math.floor(up.length / 2)], up[up.length - 1]];
    else if (up.length) picks = up;
    const altEl = findText(root, c.best.alt > 5 ? Math.round(c.best.alt) + '°' : 'below'), dirEl = findText(root, c.best.alt > 5 ? S.dir(c.best.az) : '–');
    cards.forEach((b, i) => {
      const p = picks[i], tm = b.querySelector('span span span') || textNodes(b)[0].parentElement, lab = textNodes(b)[1];
      if (!p) { b.style.opacity = '.35'; b.disabled = true; return; }
      const tn = textNodes(b); tn[0].nodeValue = T(p.t); tn[1].nodeValue = shape(p.alt);
      const im = $('img', b); if (im && imgs[shape(p.alt)]) im.src = imgs[shape(p.alt)];
      tap(b, () => {
        cards.forEach(x => { const f = $('span', x); if (f) { f.style.outline = x === b ? '2px solid #F09D51' : '1px solid rgba(196,200,210,.14)'; f.style.outlineOffset = x === b ? '2px' : '0'; } const t0 = textNodes(x)[0]; t0 && (t0.parentElement.style.color = x === b ? '#F09D51' : '#FFFFFF'); });
        if (night === c) { if (altEl) altEl.textContent = Math.round(p.alt) + '°'; if (dirEl) dirEl.textContent = S.dir(p.az); }
        toast(`${T(p.t)}${nightLabel}: core ${Math.round(p.alt)}° high, towards ${S.dir(p.az)}`);
      });
    });
    // photo settings
    const ps = findText(root, 'Photo settings'); tap(btnOf(ps), () => sheet(`<h3>Photo settings</h3><p>For the Milky Way core from ${esc(A.short(loc.n))}.</p>
      <div class="sh-row">Camera on a tripod<small>Manual mode · RAW · 2 s timer or remote</small></div>
      <div class="sh-row">Lens<small>Widest you have (14–24 mm), aperture wide open (f/1.8–f/2.8)</small></div>
      <div class="sh-row">Shutter<small>500 ÷ focal length: 25 s at 20 mm on full frame (15 s on APS-C)</small></div>
      <div class="sh-row">ISO<small>3200 to 6400 · white balance 3800–4200 K</small></div>
      <div class="sh-row">Focus<small>Manual, on a bright star in live view, zoomed in</small></div>
      <div class="sh-row">Phone<small>Night mode on, phone on a support, 10–30 s exposure</small></div>
      <button class="sh-btn" data-close>Got it</button>`));
  });

  // ---------- Events: filter chips and Notify me ----------
  const KIND = { Moon: ['newmoon', 'fullmoon', 'moon'], Meteors: ['meteor'], Eclipses: ['eclipse', 'solar', 'lunar'], Comets: ['comet'], Planets: ['planet', 'opposition', 'conjunction'] };
  wrap('Events', async root => {
    const loc = S.getLoc(), ev = S.events(loc, new Date(), 30);
    const chips = $$('button', root).filter(b => ['All', 'Moon', 'Meteors', 'Eclipses', 'Comets', 'Planets'].includes(b.textContent.trim()));
    const rows = () => $$('[data-ev]', root), hi = ev.find(e => e.kind === 'meteor') || ev[0];
    const hiBtn = $$('button', root).find(b => /Notify me/.test(b.textContent) && !b.closest('[data-ev]')); if (hiBtn && hi) tap(hiBtn, () => remind(hi.name, hi.date, 'Peak night'));
    chips.forEach(b => tap(b, () => {
      const k = b.textContent.trim();
      chips.forEach(x => { const on = x === b; x.style.background = on ? '#F09D51' : 'transparent'; x.style.color = on ? '#011124' : '#C4C8D2'; x.style.border = on ? '0' : '1px solid rgba(196,200,210,.14)'; });
      let n = 0; rows().forEach(r => { const show = k === 'All' || (KIND[k] || []).some(x => r.dataset.ev.includes(x)); r.style.display = show ? '' : 'none'; if (show) n++; });
      let em = $('.ev-empty', root); if (!n) { if (!em) { em = document.createElement('div'); em.className = 'empty-note ev-empty'; rows()[0] && rows()[0].parentElement.appendChild(em); } em.textContent = `No ${k.toLowerCase()} event in the next weeks.`; em.style.display = ''; } else if (em) em.style.display = 'none';
    }));
  });

  // ---------- Light pollution map: real Mauritius / Rodrigues map, modelled skyglow layer, zoom to towns ----------
  wrap('LightMap', async root => {
    const loc = S.getLoc(), frame = $('.fin', root);
    const zi = $('[aria-label="Zoom in"]', root), zo = $('[aria-label="Zoom out"]', root), me = $('[aria-label="My location"]', root);
    const mu = $$('button', root).find(b => b.textContent.trim() === 'Mauritius'), ro = $$('button', root).find(b => b.textContent.trim() === 'Rodrigues');
    const paint = on => [[mu, on === 'mru'], [ro, on === 'rod']].forEach(([b, a]) => { if (!b) return; b.style.background = a ? '#F09D51' : 'transparent'; b.style.color = a ? '#011124' : '#C4C8D2'; b.style.border = a ? '0' : '1px solid rgba(196,200,210,.2)'; });
    // legend and source line follow the real layer
    const leg = $$('span', root).find(d => /linear-gradient\(90deg,#1FA34A/.test(d.getAttribute('style') || '')); if (leg) leg.style.background = IslandMap.RAMP;
    const foot = findText(root, 'Sample layer from 109 Astro Sky App localities'); if (foot) foot.textContent = 'Modelled from NASA night lights · map © OpenStreetMap';
    if (!frame || !window.IslandMap) return;
    const keep = [zi, zo, me].map(b => b && b.closest('.fin > *')).filter(Boolean);
    [...frame.children].forEach(ch => { if (!keep.includes(ch)) ch.style.display = 'none'; else ch.style.zIndex = 2; });
    const isl = /Rodrigues/.test(loc.n) ? 'rod' : 'mru'; paint(isl);
    let im; try { im = await IslandMap.create(frame, { lp: true, island: isl }); } catch (e) { toast('Map needs a connection'); return; }
    tap(zi, () => im.zoom(1)); tap(zo, () => im.zoom(-1));
    tap(mu, () => { paint('mru'); im.island('mru'); }); tap(ro, () => { paint('rod'); im.island('rod'); });
    if (loc.src === 'gps' || loc.src === 'pick' || loc.src === 'default') im.setMe(loc.lat, loc.lon);
    // tap anywhere: modelled sky at that spot
    im.map.on('click', async e => { const v = await IslandMap.bortleAt(e.lngLat.lat, e.lngLat.lng); if (v == null) return; const b = Math.round(v);
      toast(`Sky here ≈ class ${b} · ${['', 'Excellent dark', 'Truly dark', 'Rural', 'Rural/suburban', 'Suburban', 'Bright suburban', 'Suburban/urban', 'City', 'Inner city'][b]}`); });
    tap(me, async () => { try { const v = await S.useGPS(); im.setMe(v.lat, v.lon); im.fly(v.lat, v.lon, 12); const m = await IslandMap.bortleAt(v.lat, v.lon); toast('You are near ' + A.short(v.n) + (m ? ' · sky class ' + Math.round(m) : '')); } catch (e) { toast('Location is off. Allow it in your browser settings'); } });
    // darker sky nearby
    const dk = findText(root, 'Darker sky nearby: Le Morne · 25 min') || $$('a,button', root).map(b => b).find(b => /Darker sky nearby/.test(b.textContent));
    const same = p => /Rodrigues/.test(p.n) === /Rodrigues/.test(loc.n), dist = p => Math.hypot((p.lat - loc.lat) * 111, (p.lon - loc.lon) * 111 * Math.cos(loc.lat * Math.PI / 180));
    const pool = S.PLACES.filter(p => same(p) && p.b < loc.b).map(p => ({ p, km: dist(p) }));
    const cand = (pool.filter(x => x.p.b <= loc.b - 2 && x.km < 45).sort((a, b) => a.km - b.km)[0]) || pool.sort((a, b) => a.km - b.km)[0];
    const row = dk && (dk.closest('a,button') || dk);
    if (row) {
      const label = textNodes(row).find(n => /Darker sky nearby/.test(n.nodeValue)), box = label && label.parentElement;
      if (box) { const nm = cand ? cand.p.n.replace(' (Rodrigues)', '') : ''; box.textContent = cand ? `Darker sky nearby: ${nm} · ${Math.max(5, Math.round(cand.km * 1.6))} min` : 'You are under one of the darkest skies';
        const badge = [...row.querySelectorAll('*')].find(x => x.childElementCount === 0 && /^\d$/.test(x.textContent.trim())); if (badge && cand) badge.textContent = cand.p.b; }
      tap(row, () => { if (!cand) return; sheet(`<h3>${esc(cand.p.n)}</h3><p>Bortle ${cand.p.b} sky, about ${Math.round(cand.km)} km from ${esc(A.short(loc.n))}.</p><button class="sh-btn" data-dir>Directions</button><button class="sh-row" data-use>Use as my observing place</button>`, c => {
        $('[data-dir]', c).onclick = () => { window.open(`https://www.google.com/maps/dir/?api=1&destination=${cand.p.lat},${cand.p.lon}`, '_blank'); closeSheet(); };
        $('[data-use]', c).onclick = () => { S.setLoc({ ...cand.p, src: 'pick' }); closeSheet(); A.route(); }; }); });
    }
  });

  // ---------- Tonight: Learn more about the score (changes with tonight's data) ----------
  wrap('Tonight', root => {
    const b = $('[data-learn]', root); if (!b) return;
    tap(b, () => {
      const t = window.__tonight; if (!t) return toast('Loading tonight…');
      const { sc, cloud, rh, wind, nt, best, loc } = t, T = S.fmtT, pct = v => Math.round(v * 100);
      const c = cloud == null ? .6 : 1 - cloud / 100, m = 1 - nt.moon.illum * nt.moon.upFrac, d = Math.min(1, nt.darkH / 8), lp = 1 - (loc.b - 1) / 8, h = rh == null ? .7 : Math.max(0, 1 - Math.max(0, rh - 60) / 40);
      const parts = [['Clouds', 50, c, cloud == null ? 'No forecast yet' : Math.round(cloud) + '% cloud overnight'], ['Moon', 20, m, `${pct(nt.moon.illum)}% lit, up ${pct(nt.moon.upFrac)}% of the night`],
        ['Darkness', 10, d, nt.darkS ? `${Math.floor(nt.darkH)}h ${String(Math.round(nt.darkH % 1 * 60)).padStart(2, '0')} of full darkness` : 'No full darkness'], ['Light pollution', 10, lp, `Bortle ${loc.b} at ${A.short(loc.n)}`], ['Humidity', 10, h, rh == null ? 'No forecast yet' : Math.round(rh) + '% humidity']];
      const tips = [];
      if (cloud != null && cloud > 60) tips.push('Heavy cloud is forecast. Check the Weather tab for a clearer night this week, or look for gaps after midnight.');
      else if (cloud != null && cloud > 30) tips.push('Some cloud around: the best window in orange is when the sky should be clearest.');
      else if (cloud != null) tips.push('Clear sky forecast. A great night to be outside.');
      if (best && best[0] && best[1]) tips.push(`Plan your session between ${T(best[0])} and ${T(best[1])}, the orange part of the arc.`);
      if (nt.moon.illum > .6 && nt.moon.upFrac > .4) tips.push(`Bright Moon (${pct(nt.moon.illum)}%): perfect for the Moon, planets and double stars; the Milky Way will be washed out.` + (nt.moon.set ? ` It sets at ${T(nt.moon.set)}.` : ''));
      else if (nt.moon.illum < .25 || nt.moon.upFrac < .2) tips.push('Little moonlight tonight: ideal for the Milky Way, nebulae and meteors.');
      const planets = (nt.planets || []).filter(p => p.visible).map(p => p.name); if (planets.length) tips.push('Planets up tonight: ' + planets.join(', ') + '. Swipe the carousel to see where.');
      if (loc.b >= 5) { const dk = S.PLACES.filter(p => p.b <= 3 && /Rodrigues/.test(p.n) === /Rodrigues/.test(loc.n)).map(p => ({ p, km: Math.hypot((p.lat - loc.lat) * 111, (p.lon - loc.lon) * 104) })).sort((a, b) => a.km - b.km)[0]; if (dk) tips.push(`Your sky is bright (Bortle ${loc.b}). ${dk.p.n} (Bortle ${dk.p.b}) is about ${Math.round(dk.km)} km away.`); }
      if (rh != null && rh > 85) tips.push('High humidity: expect dew on lenses and telescopes; bring a cloth or lens heater.');
      if (wind != null && wind > 25) tips.push('Windy: keep tripods low and weighted.');
      tips.push('Give your eyes 20 minutes in the dark and use the red night mode (moon icon) to keep your night vision.');
      sheet(`<h3>Tonight's score: ${sc}</h3><p style="margin-top:2px">${esc(S.label(sc))} at ${esc(A.short(loc.n))}</p>
        <p><b>How to read the arc.</b> It is tonight, from sunset on the left to sunrise on the right. Hour marks run along it, the white dot is now, the light segment is full darkness and the orange segment is the best window to observe.</p>
        <p style="margin-bottom:4px"><b>What makes the score</b></p>
        ${parts.map(([n, w, v, s]) => `<div class="sh-row" style="display:block"><div style="display:flex;justify-content:space-between;font-size:13px"><span>${n} <small style="display:inline;color:#8D93A1">· ${w}%</small></span><b style="color:#F09D51">${Math.round(v * w)}/${w}</b></div><div style="height:4px;border-radius:2px;background:rgba(196,200,210,.15);margin:6px 0 4px"><i style="display:block;height:100%;width:${pct(v)}%;border-radius:2px;background:#F09D51"></i></div><small>${esc(s)}</small></div>`).join('')}
        <p style="margin:14px 0 4px"><b>Tips for tonight</b></p>${tips.map(x => `<div class="sh-row" style="display:block;font-size:12.5px;line-height:1.45">${esc(x)}</div>`).join('')}
        <button class="sh-btn" data-close>Got it</button>`);
    });
  });

  // ---------- Clear sky: add a photo ----------
  wrap('ClearSky', root => { const ap = $('[aria-label="Add a photo"]', root) || findText(root, 'Add a photo'); tap(btnOf(ap), () => window.Community ? Community.report('clear', true) : go('Community')); });

  // ---------- Credits: open-source licences ----------
  wrap('Credits', root => { const l = findText(root, 'View all open-source licences'); tap(btnOf(l), () => sheet(`<h3>Open-source licences</h3>
    <div class="sh-row">astronomy-engine<small>MIT licence · Don Cross</small></div><div class="sh-row">three.js<small>MIT licence · three.js authors</small></div>
    <div class="sh-row">Supabase JS<small>MIT licence · Supabase</small></div><div class="sh-row">Planet textures<small>CC BY 4.0 · Solar System Scope, based on NASA data</small></div>
    <div class="sh-row">Star catalogue<small>Yale Bright Star Catalogue · public domain</small></div><div class="sh-row">Weather<small>Open-Meteo · CC BY 4.0</small></div>
    <div class="sh-row">Messier photos<small>NASA / ESA Hubble Messier Catalog · credits shown with each photo (ESA/Hubble images CC BY 4.0)</small></div><div class="sh-row">Constellation figures<small>Johan Meuris, from Stellarium · Free Art Licence 1.3 (resized and tinted)</small></div><div class="sh-row">Constellation lines<small>Stellarium · CC BY-SA 4.0</small></div><div class="sh-row">satellite.js<small>MIT licence · ISS orbits from CelesTrak</small></div><div class="sh-row">MapLibre GL JS<small>BSD 3-Clause · MapLibre contributors</small></div><div class="sh-row">Base maps<small>OpenFreeMap · © OpenMapTiles · data © OpenStreetMap contributors (ODbL)</small></div><div class="sh-row">Light pollution layer<small>Modelled by Astro Mauritius from NASA Black Marble 2016 night lights (public domain)</small></div>
    <div class="sh-row">Fonts<small>Montserrat and League Spartan · SIL Open Font Licence</small></div><button class="sh-btn" data-close>Close</button>`)); });

  // ---------- Thread: more options ----------
  wrap('Thread', root => { $$('[aria-label="More options"]', root).forEach(b => { if (b.dataset.wired) return; tap(b, () => sheet(`<h3>Discussion</h3><button class="sh-row" data-sh>Share this discussion</button><button class="sh-row" data-rp>Report</button><button class="sh-btn" data-close>Cancel</button>`, c => {
    $('[data-sh]', c).onclick = () => { const u = location.href; (navigator.share ? navigator.share({ title: 'Astro Forum', url: u }) : navigator.clipboard.writeText(u).then(() => toast('Link copied'))).catch(() => {}); closeSheet(); };
    $('[data-rp]', c).onclick = () => { closeSheet(); toast('Thanks. Our team will review this discussion.'); }; })); }); });
})();

/* Sky Map opens in compass mode: ask for motion access on the tap that opens it (browsers only allow it during a tap) */
(function () {
  window.openSkyMap = href => { const D = window.DeviceOrientationEvent; let done = false; const goNow = () => { if (!done) { done = true; location.href = href; } };
    if (!D || typeof D.requestPermission !== 'function') return goNow(); try { D.requestPermission().then(goNow, goNow); } catch (err) { goNow(); } setTimeout(goNow, 2500); };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href*="skymap/"], [data-skymap]'); if (!a) return;
    const D = window.DeviceOrientationEvent; if (!D || typeof D.requestPermission !== 'function') return;
    e.preventDefault(); openSkyMap(a.getAttribute('href') || 'skymap/');
  }, true);
})();
