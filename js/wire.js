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
    list.push({ name, t: +date, note }); rem.save(list); window.Push && Push.sync();
    try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) {}
    sheet(`<h3>Reminder set</h3><p><b>${esc(name)}</b><br>${esc(S.fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' }))} · ${S.fmtT(date)}</p>
      <p>We'll remind you in the app. Add it to your phone calendar to get an alert even when the app is closed.</p>
      <button class="sh-btn" data-cal>Add to my calendar</button><button class="sh-row" data-close>Done</button>`, c => { $('[data-cal]', c).onclick = () => { ics(name, date, note); closeSheet(); }; });
  }
  function checkDue() { // alert for reminders due within the hour while the app is open
    const now = Date.now(); let list = rem.all(), changed = false;
    list.forEach(r => { if (!r.done && r.t - now < 3600e3 && r.t > now - 3 * 3600e3) { r.done = true; changed = true;
      try { if ('Notification' in window && Notification.permission === 'granted') navigator.serviceWorker && navigator.serviceWorker.ready.then(reg => reg.showNotification(r.name, { body: 'Starts at ' + S.fmtT(new Date(r.t)), icon: 'icon-192.png', badge: 'icon-192.png' })); } catch (e) {}
      toast(r.name + ' · ' + S.fmtT(new Date(r.t))); } });
    list = list.filter(r => r.t > now - 2 * 864e5); if (changed || list.length !== rem.all().length) rem.save(list);
  }
  setInterval(checkDue, 60e3); setTimeout(checkDue, 4000);
  // event reminder: at the start of the best viewing window from here (not the astronomical instant)
  function eventTime(e) { try { const n = evNight(e, S.getLoc()); return e.from || (n.good[0] || {}).d || (n.top.alt > 0 ? n.top.d : null) || new Date(e.date); } catch (er) { return new Date(e.date); } }
  const remindEvent = e => remind(e.name, eventTime(e), 'Celestial event');
  const forget = name => { rem.save(rem.all().filter(r => r.name !== name)); window.Push && Push.sync(); toast('Reminder removed'); };
  window.Reminders = { remind, remindEvent, forget, eventTime, all: rem.all };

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
    const IC = { reminder: 'ai-notification', comment: 'ai-comment', like: 'ai-contest-winner', post: 'ai-add-photo', report: 'ai-comment' };
    close = topPanel(`<div class="ntop-h"><h3>Notifications</h3><button data-cl aria-label="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${items.length ? items.map((r, i) => `<div class="sh-row" data-i="${i}" style="display:flex;align-items:center;gap:10px;cursor:${r.href || r.fn ? 'pointer' : 'default'}"><span class="ai ${IC[r.kind] || 'ai-notification'}" style="width:20px;height:20px;flex:none;background:${r.new ? '#F09D51' : '#8D93A1'}"></span><span style="flex:1;min-width:0">${esc(r.title)}<small>${esc(r.sub || '')}</small></span>${r.kind === 'reminder' ? `<button data-x="${i}" aria-label="Remove reminder" style="color:#F09D51;font-size:12px;font-weight:600">Remove</button>` : ''}</div>`).join('') : '<p>Nothing new. Set reminders from Events, and community news will appear here.</p>'}
      <button class="sh-btn" data-set>Notification settings</button>`, (c, cl) => {
      $('[data-cl]', c).onclick = cl;
      $$('[data-x]', c).forEach(b => b.onclick = e => { e.stopPropagation(); const r = items[+b.dataset.x]; rem.save(rem.all().filter(x => !(x.name === r.title && x.t === +r.t))); cl(); bell(); });
      $$('[data-i]', c).forEach(el => el.onclick = () => { const r = items[+el.dataset.i]; if (r.fn) { cl(); r.fn(); } else if (r.href) { cl(); location.hash = r.href; } });
      $('[data-set]', c).onclick = () => { cl(); notifSettings(); };
    });
    window.Notifs && Notifs.markSeen(); $$('[aria-label="Notifications"] [data-badge]').forEach(b => b.style.display = 'none');
  }
  // notification settings for everyone (no account needed): master switch, topics, test
  const swHtml = on => `<span class="nsw" style="width:46px;height:28px;border-radius:999px;position:relative;flex:none;background:${on ? '#F09D51' : 'rgba(196,200,210,.18)'}"><span style="position:absolute;top:3px;${on ? 'right' : 'left'}:3px;width:22px;height:22px;border-radius:50%;background:${on ? '#FFFFFF' : '#C4C8D2'}"></span></span>`;
  function notifSettings() {
    const P = window.Push, st = P ? P.state() : 'unsupported', on = st === 'on';
    const why = { ios: 'On iPhone, add Astro Sky App to your Home Screen first (Share › Add to Home Screen), then open it from there.', denied: 'Notifications are blocked for this app. Allow them in your phone settings, then come back.', unsupported: 'This browser cannot receive notifications.' }[st] || '';
    sheet(`<h3>Notifications</h3><p>Alerts arrive even when the app is closed. No account needed.</p>
      <div class="sh-row" data-master style="display:flex;align-items:center;gap:10px;cursor:pointer"><span style="flex:1">Allow notifications on this phone</span>${swHtml(on)}</div>
      ${why ? `<p style="color:#F09D51;font-size:12px">${why}</p>` : ''}
      ${Object.entries(P ? P.TOPICS : {}).map(([k, label]) => `<div class="sh-row" data-t="${esc(label)}" style="display:flex;align-items:center;gap:10px;cursor:pointer;${on ? '' : 'opacity:.45'}"><span style="flex:1">${esc(label)}</span>${swHtml(store.get('notif.' + label, true))}</div>`).join('')}
      <button class="sh-btn" data-test ${on ? '' : 'disabled style="opacity:.45"'}>Send me a test notification</button>`, c => {
      $('[data-master]', c).onclick = async () => { if (!P) return; if (P.state() === 'on') { await P.disable(); toast('Notifications off'); } else { const r = await P.enable(); toast(r.ok ? 'Notifications on' : r.why === 'ios' ? 'Add the app to your Home Screen first' : r.why === 'denied' ? 'Allow notifications in your phone settings' : 'Could not turn notifications on'); } notifSettings(); };
      $$('[data-t]', c).forEach(r => r.onclick = () => { if (!P || P.state() !== 'on') return; const k = 'notif.' + r.dataset.t, v = !store.get(k, true); store.set(k, v); r.lastElementChild.outerHTML = swHtml(v); P.sync(); });
      const t = $('[data-test]', c); t && (t.onclick = async () => { t.disabled = true; t.textContent = 'Sending…'; const ok = P && await P.test(); t.disabled = false; t.textContent = 'Send me a test notification'; toast(ok ? 'Test sent: check your notifications' : 'Test failed. Try again later'); });
    });
  }
  A.notifSettings = notifSettings;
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
        <p style="font-size:32px;font-weight:700;color:#F09D51;margin:6px 0">${sc == null ? '–' : sc}<small style="font-size:13px;color:#C4C8D2;font-weight:500"> ${sc == null ? 'No forecast yet' : S.label(sc).toLowerCase()}</small></p>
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
    const night = (root._mw && root._mw.night) || c;
    const up = night.samples.filter(s => s.alt > 8 && (!night.nt.darkS || (s.t >= new Date(night.nt.darkS.getTime() - 3600e3) && s.t <= new Date(night.nt.darkE.getTime() + 3600e3))));
    const imgs = {}; cards.forEach(b => { const lab = b.textContent.match(/(Rising low|Diagonal|Overhead arch)/)[1]; imgs[lab] = $('img', b) && $('img', b).getAttribute('src'); });
    let picks = [];
    if (up.length >= 3) picks = [up[0], night.best.t ? night.best : up[Math.floor(up.length / 2)], up[up.length - 1]];
    else if (up.length) picks = up;
const mw = root._mw;
    cards.forEach((b, i) => {
      const p = picks[i], tm = b.querySelector('span span span') || textNodes(b)[0].parentElement, lab = textNodes(b)[1];
      if (!p) { b.style.opacity = '.35'; b.disabled = true; return; }
      const tn = textNodes(b); tn[0].nodeValue = T(p.t); tn[1].nodeValue = shape(p.alt);
      const im = $('img', b); if (im && imgs[shape(p.alt)]) im.src = imgs[shape(p.alt)];
      tap(b, () => {
        cards.forEach(x => { const f = $('span', x); if (f) { f.style.outline = x === b ? '2px solid #F09D51' : '1px solid rgba(196,200,210,.14)'; f.style.outlineOffset = x === b ? '2px' : '0'; } const t0 = textNodes(x)[0]; t0 && (t0.parentElement.style.color = x === b ? '#F09D51' : '#FFFFFF'); });
        if (mw) mw.set(+p.t);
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
  const KIND = { Moon: ['newmoon', 'fullmoon', 'moon'], Meteors: ['meteor'], Eclipses: ['solar', 'lunar'], Comets: ['comet'], Planets: ['planet', 'conj'] };
  wrap('Events', async root => {
    if (!root.isConnected) return;
    const loc = S.getLoc(), ev = S.events(loc, new Date());
    const chips = $$('button', root).filter(b => ['All', 'Moon', 'Meteors', 'Eclipses', 'Comets', 'Planets'].includes(b.textContent.trim()));
    const rows = () => $$('[data-ev]', root), hi = A.pickHi(ev);
    const hiBtn = $$('button', root).find(b => /Notify me/.test(b.textContent) && !b.closest('[data-ev]')); if (hiBtn && hi) tap(hiBtn, () => remindEvent(hi));
    // booking link: once, after the first month of the list, hidden when a filter is on
    { const months = $$('.ev-mon', root); if (months.length && !$('.book-row', root)) months[1] ? months[1].insertAdjacentHTML('beforebegin', A.bookRow('events')) : months[0].parentElement.insertAdjacentHTML('beforeend', A.bookRow('events')); }
    chips.forEach(b => tap(b, () => {
      const k = b.textContent.trim(), bk = $('.book-row', root); if (bk) bk.style.display = k === 'All' ? '' : 'none';
      chips.forEach(x => { const on = x === b; x.style.background = on ? '#F09D51' : 'transparent'; x.style.color = on ? '#011124' : '#C4C8D2'; x.style.border = on ? '0' : '1px solid rgba(196,200,210,.14)'; });
      let n = 0; rows().forEach(r => { const show = k === 'All' || (KIND[k] || []).some(x => r.dataset.ev.includes(x)); r.style.display = show ? '' : 'none'; if (show) n++; });
      $$('.ev-mon', root).forEach(m => { let x = m.nextElementSibling, any = false; while (x && !x.classList.contains('ev-mon')) { if (x.style.display !== 'none' && x.dataset.ev) any = true; x = x.nextElementSibling; } m.style.display = any ? '' : 'none'; });
      let em = $('.ev-empty', root); if (!n) { if (!em) { em = document.createElement('div'); em.className = 'empty-note ev-empty'; rows()[0] && rows()[0].parentElement.appendChild(em); } em.textContent = k === 'Comets' ? 'No comet in the list. A bright one will be added here when it can be seen.' : `No ${k.toLowerCase()} event visible from here in the next 12 months.`; em.style.display = ''; } else if (em) em.style.display = 'none';
      place();
    }));
    // highlight: chips and the live line from the event night
    if (hi) { try {
      const n = evNight(hi, loc), T = S.fmtT, chipsBox = $$('div', root).find(d => /After midnight/.test(d.textContent) && d.children.length >= 2 && !d.querySelector('div'));
      const first = n.good[0], h = first ? (new Date(first.d.getTime() + 4 * 3600e3).getUTCHours()) : null;
      const when = !first ? (n.top.alt > 0 ? 'Low all night' : 'Not visible here') : h >= 18 && h < 21 ? 'Early evening' : h >= 21 ? 'Before midnight' : h < 4 ? 'After midnight' : 'Before sunrise';
      const chips2 = [when];
      if (n.top.alt > 0) chips2.push('Look ' + ({ N: 'north', S: 'south', E: 'east', W: 'west', NE: 'north-east', NW: 'north-west', SE: 'south-east', SW: 'south-west' }[S.dir(n.top.az)] || S.dir(n.top.az)));
      if (n.body !== 'Moon') { const fn = S.night(loc, new Date(+hi.day)), m = fn.moon, ss = fn.sunset, sr = fn.sunrise, inN = d => d && ss && sr && d > ss && d < sr;
        chips2.push(m.illum < 0.05 || m.upFrac === 0 ? 'No Moon' : inN(m.set) ? 'Moon sets ' + T(m.set) : inN(m.rise) ? 'Moon rises ' + T(m.rise) : 'Moon up all night'); }
      if (chipsBox) { const tpl = chipsBox.firstElementChild; chipsBox.innerHTML = ''; chips2.forEach(c => { const x = tpl.cloneNode(true); x.textContent = c; chipsBox.appendChild(x); }); }
      const live = textNodes(root).find(t => /^Live · GPS/.test(t.nodeValue.trim()));
      if (live) { const wn = n.body ? n.what : 'radiant'; live.nodeValue = n.top.alt > 0 ? `${loc.src === 'gps' ? 'Live · GPS' : 'Live'} · ${wn} ${Math.round(n.top.alt)}° at ${T(n.top.d)}` : `${loc.src === 'gps' ? 'Live · GPS' : 'Live'} · ${wn} below the horizon`; }
      const sw = $$('span[style*="width:46px;height:28px"]', root)[0];
      if (sw) { A.setSwitch(sw, !!Reminders.all().find(r => r.name === hi.name && Math.abs(r.t - hi.best) < 2 * 864e5)); sw.addEventListener('sw', ev2 => { if (ev2.detail) remindEvent(hi); else forget(hi.name); }); }
      if (hi.kind !== 'meteor') { const st = $$('svg', root).find(s => s.getAttribute('viewBox') === '0 0 328 120'); st && (st.style.display = 'none'); }
      const ico = $('.ai-shooting', root); if (ico && hi.kind !== 'meteor') ico.className = 'ai ai-' + (hi.kind === 'planet' && hi.body ? 'planet-' + hi.body.toLowerCase() : hi.kind === 'fullmoon' && hi.name === 'Supermoon' ? 'supermoon' : hi.kind === 'lunar' && hi.type !== 'total' ? 'lunar-' + hi.type : { newmoon: 'new-moon', fullmoon: 'full-moon', lunar: 'lunar-eclipse', solar: 'solar-eclipse', conj: 'conjunction' }[hi.kind] || 'celestial-event');
    } catch (er) { console.error('hi', er); } }
    // score badges take the colour of their score (red poor, amber fair, green good)
    const col = v => v >= 60 ? 'rgb(61,214,140)' : v >= 30 ? 'rgb(242,181,68)' : 'rgb(230,80,77)';
    rows().forEach(r => { const bd = r.querySelector('.ev-sc'); if (bd) bd.style.background = col(+bd.textContent || 0); });
    { const hb = $$('span', root).find(s => /width:\s*38px/.test(s.getAttribute('style') || '') && /^\d+$/.test(s.textContent.trim())); if (hb) hb.style.background = col(+hb.textContent); }
    // the "tap the bell" hint follows the list, the screen grows with it
    const place = () => { const list = rows()[0] && rows()[0].parentElement, hint = $('[data-evhint]', root); if (list && hint) hint.style.top = (list.offsetTop + list.offsetHeight + 16) + 'px'; A.fit(root); };
    place(); setTimeout(place, 600);
    const lst = rows()[0] && rows()[0].parentElement; if (lst && window.ResizeObserver) new ResizeObserver(place).observe(lst);
  });

  // ---------- Event detail: live chart and score breakdown for the event night ----------
  const evNight = (e, loc) => S.eventNight(e, loc);
  wrap('EventDetail', async (root, q) => {
    if (!root.isConnected) return;
    const hd = $('.phv-meteor', root);
    const loc = S.getLoc(), ev = S.events(loc, new Date()), e = ev.find(x => x.id === q.e) || A.pickHi(ev); if (!e) return;
    if (hd) { hd.className = 'fin phv ' + A.bgOf(e); }
    const T = S.fmtT, { obs, startH, t0, body, what, pts, fine, top, nt, dark, good } = evNight(e, loc);
    // score ring follows the score
    const ring = $$('circle', root).find(c => c.getAttribute('stroke-dasharray')); if (ring) { ring.setAttribute('stroke-dasharray', (e.score / 100 * 251.3).toFixed(1) + ' 251.3'); ring.setAttribute('stroke', e.score >= 60 ? 'rgb(61,214,140)' : e.score >= 30 ? 'rgb(231,188,83)' : 'rgb(230,80,77)'); }
    const svg = $$('svg', root).find(s => s.getAttribute('viewBox') === '0 0 300 142');
    const Y = a => (120 - Math.max(0, Math.min(90, a)) / 90 * 120).toFixed(1), X = k => (k * 25).toFixed(1);
    if (svg) {
      const soft = a => a > 25 ? a : a < -25 ? 0 : 4 * Math.log(1 + Math.exp(a / 4)); // eases into the horizon instead of a sharp corner
      const curve = A.smooth((fine.length > pts.length ? fine.map(p => [(p.d - t0) / 3600e3 * 25, +Y(soft(p.alt))]).filter(p => p[0] >= 0 && p[0] <= 300) : pts.map((p, k) => [+X(k), +Y(soft(p.alt))])));
      const pl = $('[data-line]', svg), ar = $('[data-area]', svg); pl && pl.setAttribute('d', curve); if (ar) { const x1 = curve.slice(1).split(',')[0], x2 = curve.split(' ').pop().split(',')[0]; ar.setAttribute('d', `M${x1},120 L${curve.slice(1)} L${x2},120 Z`); }
      $$('text', svg).forEach(tx => { if (/^\d\dh$/.test(tx.textContent)) { const k = Math.round(+tx.getAttribute('x') / 25); tx.textContent = String((startH + k) % 24).padStart(2, '0') + 'h'; } });
      const rects = $$('rect', svg), lbl = $$('text', svg);
      const xOf = d => Math.max(0, Math.min(300, (d - t0) / 3600e3 * 25));
      // Moon up band (not for Moon events)
      const mr = rects[0], ml = lbl.find(x => x.textContent === 'Moon up');
      const mUp = fine.filter(p => S.horiz('Moon', p.d, obs).alt > 0);
      if (mr && body !== 'Moon' && body !== 'Sun' && mUp.length) { const a = xOf(mUp[0].d), b = xOf(mUp[mUp.length - 1].d) + 9.4; mr.setAttribute('x', a); mr.setAttribute('width', Math.max(0, Math.min(300, b) - a)); ml && ml.setAttribute('x', a + 4); }
      else { mr && mr.setAttribute('width', 0); ml && (ml.textContent = ''); }
      // best window: above 20° (above 10° for planets), inside full darkness when it matters
      const br = rects[1], bl = lbl.find(x => /^Best /.test(x.textContent));
      if (ml) ml.setAttribute('y', 26);
      if (good.length && br) { const a = xOf(good[0].d), b = xOf(good[good.length - 1].d); br.setAttribute('x', a); br.setAttribute('width', Math.max(8, b - a)); bl && (bl.textContent = `Best ${T(good[0].d)}–${T(good[good.length - 1].d)}`, bl.setAttribute('x', Math.min(296, Math.max(a + 70, b)))); }
      else { br && br.setAttribute('width', 0); bl && (bl.textContent = top.alt > 0 ? 'Low all night' : 'Below the horizon'); bl && bl.setAttribute('x', 296); }
      const pk = lbl.find(x => /^\d+°$/.test(x.textContent));
      const dot = $$('circle', svg).find(c => c.getAttribute('r') === '4');
      if (dot) { if (top.alt > 0) { dot.setAttribute('cx', ((top.d - t0) / 3600e3 * 25).toFixed(1)); dot.setAttribute('cy', Y(top.alt)); } else dot.style.display = 'none'; }
      if (pk) { if (top.alt > 0) { const k = (top.d - t0) / 3600e3; pk.textContent = Math.round(top.alt) + '°'; pk.setAttribute('x', Math.max(26, Math.min(296, k * 25 + 4))); pk.setAttribute('y', Math.max(14, +Y(top.alt) - 6)); } else pk.textContent = ''; }
    }
    txt(root, 'Radiant height', what + ' height', 'all');
    const rows = $$('div', root).filter(d => d.style.padding === '10px 0px' || d.getAttribute('style') === 'padding:10px 0;' || /^padding:10px 0;border-top/.test(d.getAttribute('style') || ''));
    const setRow = (label, text, frac, bad) => { const r = rows.find(x => x.firstElementChild && x.firstElementChild.firstElementChild && x.firstElementChild.firstElementChild.textContent.trim() === label); if (!r) return;
      const spans = r.firstElementChild.children; if (text != null && spans[1]) spans[1].textContent = text;
      const track = r.children[1]; if (!track) return; let bar = track.firstElementChild; if (!bar) { bar = document.createElement('div'); bar.style.cssText = 'height:6px;border-radius:3px'; track.appendChild(bar); }
      const f = Math.max(0, Math.min(1, frac)); bar.style.width = Math.round(f * 100) + '%'; bar.style.background = f >= .66 ? 'rgb(61,214,140)' : f >= .33 ? 'rgb(231,188,83)' : 'rgb(230,80,77)'; };
    const dirW = az => ({ N: 'due north', S: 'due south', E: 'due east', W: 'due west' })[S.dir(az)] || 'toward ' + S.dir(az);
    setRow(what + ' height', top.alt > 0 ? `${Math.round(top.alt)}° at ${T(top.d)}, ${dirW(top.az)}` : 'Never rises from here', Math.sin(Math.max(0, top.alt) * Math.PI / 180));
    const mf = nt.moon.illum * nt.moon.upFrac; setRow('Moonlight', null, body === 'Moon' ? 1 : 1 - mf);
    setRow('Darkness', null, Math.min(1, nt.darkH / 8));
    setRow('Your sky', null, 1 - (loc.b - 1) / 8); txt(root, 'Your sky', 'Your sky (hint)'); txt(root, 'Updated hourly', 'Weather not counted');
    // weather: Open-Meteo covers about 7 days
    let wtxt = 'Forecast from ' + S.fmtDate(new Date(e.date.getTime() - 6 * 864e5), { day: 'numeric', month: 'short' }), wf = 0;
    try { const wx = await S.weather(loc), seg = S.between(wx, t0, new Date(t0.getTime() + 12 * 3600e3)); if (seg.length >= 4) { const cc = Math.round(S.avg(seg, 'cc')); wtxt = cc + '% cloud forecast'; wf = 1 - cc / 100; } } catch (er) {}
    setRow('Weather', wtxt, wf); txt(root, 'Weather', 'Weather (hint)');
    if (e.kind === 'solar') rows.forEach(r => { if (/^(Moonlight|Darkness|Your sky)/.test(r.textContent.trim())) r.style.display = 'none'; });
    if (e.kind === 'newmoon') { const r = rows.find(x => /^Moon height/.test(x.textContent.trim())); if (r) r.style.display = 'none'; const t = svg && $$('text', svg).find(x => x.textContent === 'Below the horizon' || x.textContent === 'Low all night'); if (t) t.textContent = 'No Moon in the night sky'; }
    // meteor rate
    if (e.zhr) {
      const sinA = Math.sin(Math.max(0, top.alt) * Math.PI / 180), moonF = 1 - 0.6 * mf, here = e.zhr * sinA * moonF * (1 - (loc.b - 1) / 10), darkSite = e.zhr * sinA * moonF;
      const f = n => n < 1 ? 'under 1' : String(Math.round(n));
      const el = $$('div', root).find(d => /meteors an hour/.test(d.textContent) && !d.children.length);
      if (el) el.textContent = top.alt <= 0 ? 'Its radiant stays below the horizon from here' : `About ${f(here)} meteors an hour here, ${f(darkSite)} at a dark site`;
    }
    // remind: the evening of the event, 1 h before the best window
    const at = new Date(+e.from - 3600e3);
    const sub = $$('span', root).find(x => /if the sky is clear/.test(x.textContent) && !x.children.length);
    if (sub) sub.textContent = `${S.fmtDate(at, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')} at ${T(at)}, if the sky is clear`;
    const sw = $$('span[style*="width:46px;height:28px"]', root)[0];
    const set = !!(Reminders.all() || []).find(r => r.name === e.name && Math.abs(r.t - e.best) < 2 * 864e5);
    if (sw) { A.setSwitch(sw, set); sw.addEventListener('sw', ev2 => { if (!ev2.detail) forget(e.name); }); }
    // darker-site card: only worth it where the sky is brighter than Bortle 3 and the event is up
    const card = $$('a[href="#/LightMap"]', root)[0];
    if (card) { const same = p => /Rodrigues/.test(p.n) === /Rodrigues/.test(loc.n), km = p => Math.hypot((p.lat - loc.lat) * 111, (p.lon - loc.lon) * 111 * Math.cos(loc.lat * Math.PI / 180));
      const lq = loc.q || 20.6, c = S.PLACES.filter(p => p.m && same(p) && p.q >= lq + .6 && p.b < loc.b).map(p => ({ p, km: km(p) })).sort((a, b) => a.km - b.km)[0];
      if (!c || top.alt <= 0 || !['meteor', 'planet', 'conj'].includes(e.kind)) card.style.display = 'none';
      else { const b = card.querySelector('b'); b && (b.textContent = A.short(c.p.n)); const sm = card.querySelector('span span'); sm && (sm.textContent = `${Math.max(5, Math.round(c.km * 1.6))} min drive · Bortle ${c.p.b}`);
        const badge = card.firstElementChild; badge && (badge.textContent = c.p.b);
        const lead = textNodes(card).find(n => /Double the meteors/.test(n.nodeValue)); lead && (lead.nodeValue = e.zhr ? `${c.p.q - lq >= 1.6 ? 'Double the' : 'More'} meteors at ` : 'Darker sky at '); } }
    const smb = textNodes(root).find(t => t.nodeValue.trim() === 'Show the radiant in Sky Map'); if (smb && body) smb.nodeValue = `Show ${body === 'Moon' || body === 'Sun' ? 'the ' + body : body} in Sky Map`;
    A.fit(root);
  });

  // ---------- Light pollution map: real Mauritius / Rodrigues map, modelled skyglow layer, zoom to towns ----------
  wrap('LightMap', async root => {
    const loc = S.getLoc(), frame = $('.fin', root);
    const zi = $('[aria-label="Zoom in"]', root), zo = $('[aria-label="Zoom out"]', root), me = $('[aria-label="My location"]', root);
    const mu = $$('button', root).find(b => b.textContent.trim() === 'Mauritius'), ro = $$('button', root).find(b => b.textContent.trim() === 'Rodrigues');
    const paint = on => [[mu, on === 'mru'], [ro, on === 'rod']].forEach(([b, a]) => { if (!b) return; b.style.background = a ? '#F09D51' : 'transparent'; b.style.color = a ? '#011124' : '#C4C8D2'; b.style.border = a ? '0' : '1px solid rgba(196,200,210,.2)'; });
    // legend and source line follow the real layer
    const leg = $$('span', root).find(d => /linear-gradient\(90deg,#1FA34A/.test(d.getAttribute('style') || '')); if (leg) leg.style.background = IslandMap.RAMP;
    const foot = findText(root, 'Sample layer from 109 Astro Sky App localities'); if (foot) foot.textContent = 'Estimated from NASA night lights 2025 · map © OpenStreetMap';
    if (!frame || !window.IslandMap) return;
    const keep = [zi, zo, me].map(b => b && b.closest('.fin > *')).filter(Boolean);
    [...frame.children].forEach(ch => { if (!keep.includes(ch)) ch.style.display = 'none'; else ch.style.zIndex = 2; });
    let isl = /Rodrigues/.test(loc.n) ? 'rod' : 'mru'; paint(isl);
    let im; try { im = await IslandMap.create(frame, { lp: true, island: isl }); } catch (e) { toast('Map needs a connection'); return; }
    tap(zi, () => im.zoom(1)); tap(zo, () => im.zoom(-1));
    const show = k => { isl = k; paint(k); im.island(k); info(); }; tap(mu, () => show('mru')); tap(ro, () => show('rod'));
    if (loc.src === 'gps' || loc.src === 'pick' || loc.src === 'default') im.setMe(loc.lat, loc.lon);
    // tap anywhere: modelled sky at that spot
    im.map.on('click', async e => { const q = await IslandMap.sqmAt(e.lngLat.lat, e.lngLat.lng); if (q == null) return; const b = Math.round(S.bortleOf(q));
      toast(`Bortle ${b} (estimated) · ${q.toFixed(1)} mag/arcsec² · ${['', 'Excellent dark', 'Truly dark', 'Rural', 'Rural/suburban', 'Suburban', 'Bright suburban', 'Suburban/urban', 'City', 'Inner city'][b]}`); });
    tap(me, async () => { try { const v = await S.useGPS(); im.setMe(v.lat, v.lon); im.fly(v.lat, v.lon, 12); const m = await IslandMap.bortleAt(v.lat, v.lon); toast('You are near ' + A.short(v.n) + (m ? ' · Bortle ' + Math.round(m) : '')); } catch (e) { toast('Location is off. Allow it in your browser settings'); } });
    // find any town or locality on the map
    const fb = document.createElement('button'); fb.className = 'lp-find'; fb.innerHTML = '<img src="assets/i/search.svg" width="15" height="15" alt="">Find a place'; (ro || mu).parentElement.appendChild(fb);
    tap(fb, () => A.choosePlace({ title: isl === 'rod' ? 'Find a place in Rodrigues' : 'Find a place in Mauritius', text: 'See how dark the sky is there.', current: loc.n, island: isl, onPick: p => {
      closeSheet(); const k = /Rodrigues/.test(p.n) ? 'rod' : 'mru'; paint(k); im.setMe(p.lat, p.lon); im.fly(p.lat, p.lon, 12.5);
      setTimeout(() => sheet(`<h3>${esc(A.short(p.n))}</h3><p>${esc(p.d)} · Bortle ${p.b} (estimated)<br>Sky brightness ${p.q.toFixed(1)} mag/arcsec². The higher the number, the darker the sky.</p><button class="sh-btn" data-use>Use as my observing place</button>`, c => { $('[data-use]', c).onclick = () => { S.setLoc({ ...p, src: 'pick' }); closeSheet(); A.route(); }; }), 1100); } }));
    // card under the map: your place on your island, the main town on the other one, and a darker place nearby
    const kmOf = (p, o) => Math.hypot((p.lat - o.lat) * 111, (p.lon - o.lon) * 111 * Math.cos(o.lat * Math.PI / 180)), SKY = ['', 'Excellent dark', 'Truly dark', 'Rural', 'Rural/suburban', 'Suburban', 'Bright suburban', 'Suburban/urban', 'City', 'Inner city'];
    const WHAT = ['', 'Milky Way bright, down to the horizon', 'Milky Way bright and detailed', 'Milky Way clear, a glow near the horizon', 'Milky Way good overhead', 'Milky Way faint near the horizon', 'Milky Way only just visible overhead', 'Milky Way almost lost', 'Only the bright stars', 'Only the brightest stars'];
    const COL = b => IslandMap.colorAt(b), ink = b => b <= 2 ? '#FFFFFF' : '#011124';
    const row = (findText(root, 'Darker sky nearby') || $$('a', root).find(b => /Darker sky nearby/.test(b.textContent))), link = row && (row.closest('a,button') || row), card = link && link.parentElement, head = card && card.firstElementChild;
    let cand = null, at = loc;
    function info() {
      if (!head) return; const mine = (/Rodrigues/.test(loc.n) ? 'rod' : 'mru') === isl; at = mine ? loc : S.PLACES.find(p => p.n === (isl === 'rod' ? 'Port Mathurin (Rodrigues)' : 'Port Louis')) || loc;
      const b = Math.max(1, Math.min(9, Math.round(at.b))), sq = head.firstElementChild, tx = head.lastElementChild; sq.textContent = b; sq.style.background = COL(b); sq.style.color = ink(b);
      tx.firstElementChild.textContent = `${A.short(at.n)} · ${SKY[b]} sky`; tx.lastElementChild.textContent = WHAT[b];
      const pool = S.PLACES.filter(p => p.m && /Rodrigues/.test(p.n) === (isl === 'rod') && p.b < b).map(p => ({ p, km: kmOf(p, at) }));
      cand = pool.filter(x => x.p.b <= b - 2 && x.km < 45).sort((x, y) => x.km - y.km)[0] || pool.sort((x, y) => x.km - y.km)[0] || null;
      const [bd, t, ar] = link.children; bd.style.display = cand ? 'grid' : 'none'; ar.style.display = cand ? '' : 'none'; link.style.cursor = cand ? 'pointer' : 'default';
      if (cand) { bd.textContent = cand.p.b; bd.style.background = COL(cand.p.b); bd.style.color = ink(cand.p.b); t.innerHTML = `Darker sky nearby: <b style="font-weight:600">${esc(A.short(cand.p.n))}</b> <span style="color:#8D93A1;white-space:nowrap">· ${Math.max(5, Math.round(cand.km * 1.6))} min</span>`; }
      else t.textContent = isl === 'rod' ? 'All of Rodrigues has a dark sky. No darker town nearby.' : 'You are under one of the darkest skies';
    }
    if (link) tap(link, () => { if (!cand) return; const c0 = cand; sheet(`<h3>${esc(A.short(c0.p.n))}</h3><p>Bortle ${c0.p.b} sky, about ${Math.round(c0.km)} km from ${esc(A.short(at.n))}.</p><button class="sh-btn" data-dir>Directions</button><button class="sh-row" data-use>Use as my observing place</button>`, c => {
      $('[data-dir]', c).onclick = () => { window.open(`https://www.google.com/maps/dir/?api=1&destination=${c0.p.lat},${c0.p.lon}`, '_blank'); closeSheet(); };
      $('[data-use]', c).onclick = () => { S.setLoc({ ...c0.p, src: 'pick' }); closeSheet(); A.route(); }; }); });
    info();
  });

  // ---------- Tonight: Learn more about the score (changes with tonight's data) ----------
  wrap('Tonight', root => {
    const cs = $('a[href="#/ClearSky"]', root); if (cs && !$('.book-row', root)) cs.insertAdjacentHTML('afterend', A.bookRow('tonight'));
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
      if (loc.b >= 5) { const dk = S.PLACES.filter(p => p.m && p.b <= 3 && /Rodrigues/.test(p.n) === /Rodrigues/.test(loc.n)).map(p => ({ p, km: Math.hypot((p.lat - loc.lat) * 111, (p.lon - loc.lon) * 104) })).sort((a, b) => a.km - b.km)[0]; if (dk) tips.push(`Your sky is bright (Bortle ${loc.b}). ${dk.p.n} (Bortle ${dk.p.b}) is about ${Math.round(dk.km)} km away.`); }
      if (rh != null && rh > 85) tips.push('High humidity: expect dew on lenses and telescopes; bring a cloth or lens heater.');
      if (wind != null && wind > 25) tips.push('Windy: keep tripods low and weighted.');
      tips.push('Give your eyes 20 minutes in the dark and use the red night mode (moon icon) to keep your night vision.');
      sheet(`<h3>Tonight's score: ${sc}</h3><p style="margin-top:2px">${esc(S.label(sc))} at ${esc(A.short(loc.n))}</p>
        <p><b>How to read the arc.</b> It is tonight, from sunset on the left to sunrise on the right. Hour marks run along it, the white dot is now, the light segment is full darkness and the orange segment is the best window to observe.</p>
        <p style="margin-bottom:4px"><b>What makes the score</b></p>
        ${parts.map(([n, w, v, s]) => `<div class="sh-row" style="display:block"><div style="display:flex;justify-content:space-between;font-size:13px"><span>${n} <small style="display:inline;color:#8D93A1">· ${w}%</small></span><b style="color:#F09D51">${Math.round(v * w)}/${w}</b></div><div style="height:4px;border-radius:2px;background:rgba(196,200,210,.15);margin:6px 0 4px"><i style="display:block;height:100%;width:${pct(v)}%;border-radius:2px;background:#F09D51"></i></div><small>${esc(s)}</small></div>`).join('')}
        <p style="margin:14px 0 4px"><b>Tips for tonight</b></p>${tips.map(x => `<div class="sh-row" style="display:block;font-size:12px;line-height:1.45">${esc(x)}</div>`).join('')}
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
    <div class="sh-row">Light pollution<small>Estimated by Astro Sky App from NASA Black Marble night lights, 2025 (VNP46A4, and NOAA-20 nightly images from NASA GIBS for Rodrigues) · NASA does not endorse this app</small></div><div class="sh-row">Place names<small>© OpenStreetMap contributors, ODbL · GeoNames, CC BY 4.0</small></div>
    <div class="sh-row">Messier photos<small>NSF NOIRLab and ESA/Hubble · CC BY 4.0 · cropped and resized · credit on each photo page</small></div><div class="sh-row">Event artwork<small>Moon and Milky Way: NASA Scientific Visualization Studio (LRO, Deep Star Maps 2020) · Solar eclipse: based on a photo by NASA/Carla Thomas, corona extended · Saturn: NASA, ESA, A. Simon (GSFC), M.H. Wong (UC Berkeley), CC BY 4.0, cut out, recoloured and placed on a new background · Stars: HYG Database, CC BY-SA 4.0 · NASA and ESA do not endorse this app</small></div><div class="sh-row">Constellation figures<small>Johan Meuris, from Stellarium · Free Art Licence 1.3 (resized and tinted)</small></div><div class="sh-row">Constellation lines<small>Stellarium · CC BY-SA 4.0</small></div><div class="sh-row">satellite.js<small>MIT licence · ISS orbits from CelesTrak</small></div><div class="sh-row">heic-to and libheif<small>LGPL 3.0 · opens high-efficiency phone photos</small></div><div class="sh-row">Phosphor Icons<small>MIT licence · some one-colour icons</small></div><div class="sh-row">MapLibre GL JS<small>BSD 3-Clause · MapLibre contributors</small></div><div class="sh-row">Base maps<small>OpenFreeMap · © OpenMapTiles · data © OpenStreetMap contributors (ODbL)</small></div><div class="sh-row">Light pollution layer<small>Modelled by Astro Mauritius from NASA Black Marble 2016 night lights (public domain)</small></div>
    <div class="sh-row">Fonts<small>Montserrat and League Spartan · SIL Open Font Licence</small></div><button class="sh-btn" data-close>Close</button>`)); });

})();

/* Sky Map opens in compass mode: ask for motion access on the tap that opens it (browsers only allow it during a tap) */
(function () {
  window.openSkyMap = href => { const D = window.DeviceOrientationEvent; let done = false; const goNow = () => { if (!done) { done = true; location.href = href; } };
    if (!D || typeof D.requestPermission !== 'function') return goNow(); try { D.requestPermission().then(goNow, goNow); } catch (err) { goNow(); } setTimeout(goNow, /iPhone|iPad/.test(navigator.userAgent) ? 8000 : 900); }; // iPhone: leave time to answer the question
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href*="skymap/"], [data-skymap]'); if (!a) return;
    const D = window.DeviceOrientationEvent; if (!D || typeof D.requestPermission !== 'function') return;
    e.preventDefault(); openSkyMap(a.getAttribute('href') || 'skymap/');
  }, true);
})();
