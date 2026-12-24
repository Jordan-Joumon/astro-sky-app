/* Astro Sky App V2 — Weather tab, live: best-hours ring, quality colours, tooltips, 7 nights, cloud layers */
(function () {
  const A = window.App, C = A.C, S = window.Sky, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RED = '#E6504D', ORANGE = '#F09D51', GREEN = '#3DD68C';
  // one rule everywhere: 80 % and above is good (green), 50–79 fair (orange), under 50 poor (red)
  const col = v => v == null ? 'rgba(196,200,210,.3)' : v >= 80 ? GREEN : v >= 50 ? ORANGE : RED;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // quality of one forecast hour for observing, 0–100
  const hourQ = x => x ? Math.round(clamp(100 * (0.7 * (1 - x.cc / 100) + 0.15 * (1 - Math.max(0, x.rh - 60) / 40) + 0.15 * (1 - Math.min(1, x.wind / 30))), 0, 100)) : null;
  const goodRh = rh => rh == null ? null : Math.round(clamp(100 - Math.max(0, rh - 50) * 2, 0, 100));
  const goodWind = w => w == null ? null : Math.round(clamp(100 - w * 4, 0, 100));
  const goodSeeing = s => ({ Excellent: 95, Good: 82, Fair: 60, Poor: 30 })[s] ?? 60;
  const goodDew = d => ({ Low: 90, Med: 60, Medium: 60, High: 25 })[d] ?? 60;

  // orange tooltip, opened under the tapped element; tap anywhere to close
  let tipEl = null, tipAnchor = null;
  const TIP_P = 'assets/i/tooltip-closed.svg', TIP_A = 'assets/i/tooltip-active.svg';
  const tipImg = (a, on) => { const im = a && a.querySelector('img.tipi'); if (im) im.src = on ? TIP_A : TIP_P; };
  window.TipIcon = (size) => `<img class="tipi" src="${TIP_P}" alt="" style="width:${size || 20}px;height:${size || 20}px;display:block">`;
  function tip(anchor, title, text) {
    closeTip(); tipAnchor = anchor; tipImg(anchor, true);
    const host = anchor.closest('.screen, #view') || document.body, hr = host.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    tipEl = document.createElement('div'); tipEl.setAttribute('role', 'tooltip');
    tipEl.style.cssText = 'position:absolute;z-index:40;left:16px;right:16px;padding:12px 14px;border-radius:16px;background:#F09D51;color:#011124;box-shadow:0 10px 30px rgba(0,0,0,.45);font-family:Montserrat,sans-serif';
    tipEl.innerHTML = `<b style="display:block;font-size:13px;font-weight:700;margin-bottom:3px">${esc(title)}</b><span style="font-size:12px;line-height:1.45;font-weight:500">${esc(text)}</span>`;
    const arrow = document.createElement('i'); arrow.style.cssText = `position:absolute;top:-6px;width:12px;height:12px;background:#F09D51;transform:rotate(45deg);left:${clamp(ar.left + ar.width / 2 - hr.left - 22, 14, hr.width - 50)}px`; tipEl.appendChild(arrow);
    host.appendChild(tipEl); tipEl.style.top = (ar.bottom - hr.top + host.scrollTop + 8) + 'px';
    setTimeout(() => document.addEventListener('click', closeTip, { once: true, capture: true }), 0);
  }
  function closeTip() { if (tipEl) { tipEl.remove(); tipEl = null; } if (tipAnchor) { tipImg(tipAnchor, false); tipAnchor = null; } }
  window.AstroTip = tip;

  const INFO = {
    Seeing: ['Seeing', 'How steady the air is. Steady air keeps stars sharp and planets detailed in a telescope; turbulent air makes them shimmer. Green is steady.'],
    Clarity: ['Clarity', 'How transparent the sky is tonight, from cloud, humidity and haze. High clarity shows faint stars and the Milky Way. 80 or more is excellent.'],
    Humidity: ['Humidity', 'Moisture in the air overnight. Below about 60% the sky stays crisp; above 85% expect haze and dew on lenses.'],
    Wind: ['Wind', 'Average wind speed overnight in km/h. Under 5 km/h is ideal for telescopes and long photo exposures; strong wind shakes tripods.'],
    Dew: ['Dew risk', 'Chance of dew forming on lenses and mirrors, from the gap between air temperature and dew point. Low is good; on High nights bring a cloth or a lens heater.'],
    Best: ['Best hours', 'Each bar is one hour from 18h to 06h. Longer bars mean a clearer sky. Green is a good hour (80% or more), orange is fair, red is poor. The white dot is now.']
  };
  const infoBtn = (k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'About ' + INFO[k][0]); b.innerHTML = window.TipIcon(16);
    b.style.cssText = 'width:20px;height:20px;border:0;display:inline-grid;place-items:center;padding:0;margin-left:3px;background:transparent;vertical-align:middle';
    b.addEventListener('click', e => { e.stopPropagation(); tip(b, INFO[k][0], INFO[k][1]); }); return b; };

  // ---------- Sun & twilight v2: photo rows, orange tooltips, live Sun position ----------
  const TW = {
    'Golden hour': 'Low, warm sunlight just before sunset and after sunrise. Best for landscapes, too bright for stars.',
    'Blue hour': 'Sun just below the horizon (0° to 6°): the sky turns deep blue and the brightest planets and stars appear.',
    'Nautical twilight': 'Sun 6° to 12° below the horizon. The horizon fades and the main constellations are easy to see.',
    'Astronomical twilight': 'Sun 12° to 18° below the horizon. Dark to the eye, but faint light still hides the faintest objects.',
    'Full darkness': 'Sun more than 18° below the horizon: the darkest sky of the night, best for the Milky Way and deep sky.',
    'How to read': 'The curve is the Sun’s path. Above the line it is day; below it is night. The orange dot is the Sun now and its depth below the horizon (−6°, −12°, −18° are the twilight limits). The strip under it shows the colour of the sky from 18h to 06h, and the white line is now.'
  };
  // keep the card's footer and the screen height in step with an open tooltip, and keep the tip above the tab bar
  function fitTw(card) {
    const scr = card.closest('.scr'); if (!scr) return;
    const bottom = card.offsetTop + card.offsetHeight, h0 = +scr.dataset.h || 0;
    const foot = $$('div', scr).find(d => /^Open-Meteo/.test(d.textContent.trim()) && !d.querySelector('div'));
    if (foot) { if (!foot.dataset.top0) foot.dataset.top0 = parseFloat(foot.style.top) || 0; foot.style.top = Math.max(+foot.dataset.top0, bottom + 24) + 'px'; }
    scr.style.height = `max(100dvh, ${Math.max(h0, bottom + 230)}px)`;
  }
  function inlineTip(after, key, onClose) {
    const box = after.parentElement; $$('.tw2tip', box).forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'tw2tip'; t.setAttribute('role', 'tooltip');
    t.style.cssText = 'position:relative;margin-top:8px;border-radius:16px;background:#F09D51;color:#011124;padding:11px 14px;cursor:pointer';
    t.innerHTML = `<i style="position:absolute;top:-6px;right:20px;width:12px;height:12px;background:#F09D51;transform:rotate(45deg)"></i><b style="display:block;font-size:13px;font-weight:700;margin-bottom:3px">${esc(key)}</b><span style="font-size:12px;line-height:1.45;font-weight:500">${esc(TW[key])}</span>`;
    after.insertAdjacentElement('afterend', t); t.style.scrollMarginBottom = '130px'; t.style.scrollMarginTop = '90px';
    const card = t.closest('[data-tw2]'); if (card) fitTw(card);
    requestAnimationFrame(() => { try { t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { t.scrollIntoView(false); } });
    t.onclick = () => { t.remove(); if (card) fitTw(card); onClose && onClose(); };
    return t;
  }
  function twilight2(root) {
    const card = $('[data-tw2]', root); if (!card) return;
    const loc = S.getLoc(), now = new Date(), nt = S.night(loc, now), tw = nt.tw || {}, T = d => d ? S.fmtT(d) : '—';
    const span = (a, b) => (a && b) ? `${T(a)}–${T(b)}` : '—';
    // header
    const sub = $$('div', card).find(d => /^Tonight at /.test(d.textContent) && !d.children.length); if (sub) sub.textContent = 'Tonight at ' + loc.n.replace(/ \(Rodrigues\)$/, '');
    const dk = $$('div', card).find(d => d.textContent === '7h 50'); if (dk) dk.textContent = nt.darkS ? `${Math.floor(nt.darkH)}h ${String(Math.round(nt.darkH % 1 * 60)).padStart(2, '0')}` : 'None';
    const bs = $$('b', card); const ssb = bs.find(b => b.textContent === '18:47' && b.parentElement.textContent.includes('Sunset')), srb = bs.find(b => b.textContent === '05:26' && b.parentElement.textContent.includes('Sunrise'));
    if (ssb) ssb.textContent = T(nt.sunset); if (srb) srb.textContent = T(nt.sunrise);
    // rows
    const times = { 'Golden hour': [span(tw.goldE, nt.sunset), span(nt.sunrise, tw.goldM)], 'Blue hour': [span(nt.sunset, tw.civilE), span(tw.civilM, nt.sunrise)],
      'Nautical twilight': [span(tw.civilE, tw.nautE), span(tw.nautM, tw.civilM)], 'Astronomical twilight': [span(tw.nautE, tw.astroE), span(tw.astroM, tw.nautM)], 'Full darkness': [T(nt.darkS), T(nt.darkE)] };
    const rows = $$('div', card).filter(d => /background-image:linear-gradient\(90deg,rgba\(1,17,36,\.96\)/.test(d.getAttribute('style') || ''));
    const reset = () => { requestAnimationFrame(() => fitTw(card)); rows.forEach(r => { r.style.borderColor = 'rgba(196,200,210,.14)'; const im = $('img', r); if (im) im.src = TIP_P; }); const hb = $('button[aria-label="How to read"] img', card); if (hb) hb.src = TIP_P; };
    rows.forEach(r => {
      const name = $('b', r).textContent, tb = $$('span > span > b', r); if (times[name] && tb.length >= 2) { tb[0].textContent = times[name][0]; tb[1].textContent = times[name][1]; }
      const i = $('button', r); if (!i) return;
      i.onclick = e => { e.stopPropagation(); const open = r.nextElementSibling && r.nextElementSibling.classList.contains('tw2tip');
        reset(); $$('.tw2tip', card).forEach(t => t.remove()); if (open) return;
        r.style.borderColor = '#F09D51'; const im = $('img', i); if (im) im.src = TIP_A; inlineTip(r, name, reset); };
      r.style.cursor = 'pointer'; r.onclick = () => i.click();
    });
    // how to read: tooltip icon next to the title
    const how = $('button[aria-label="How to read"]', card), head = card.firstElementChild;
    if (how && head) how.onclick = e => { e.stopPropagation(); const ex = head.nextElementSibling && head.nextElementSibling.classList.contains('tw2tip');
      $$('.tw2tip', card).forEach(t => t.remove()); reset(); if (!ex) { $('img', how).src = TIP_A; const t = inlineTip(head, 'How to read', reset), ar = $('i', t), hb = how.getBoundingClientRect(), cb = t.getBoundingClientRect(); if (ar) { ar.style.right = 'auto'; ar.style.left = Math.max(12, hb.left + hb.width / 2 - cb.left - 6) + 'px'; } } };
    // Sun position on the curve
    const svg = $('svg', card), dots = svg ? $$('circle', svg) : [];
    if (svg && dots.length >= 2 && nt.sunset && nt.sunrise) {
      const sunAlt = S.horiz('Sun', now, nt.obs).alt; let x, y;
      const qb = (t, y1) => { const u = 1 - t; return [u * u * 20 + 2 * u * t * 152 + t * t * 284, u * u * 54 + 2 * u * t * y1 + t * t * 54]; };
      if (sunAlt < 0 && now >= nt.sunset && now <= nt.sunrise) { [x, y] = qb((now - nt.sunset) / (nt.sunrise - nt.sunset), 146); }
      else { const rise = new Date(nt.sunset.getTime() - 12 * 3600e3); [x, y] = qb(Math.max(0, Math.min(1, 1 - (now - rise) / (nt.sunset - rise))), -16); }
      dots.forEach(c => { c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); });
      const lab = $$('text', svg).find(d => /^Now · Sun/.test(d.textContent)); if (lab) { lab.textContent = `Now · Sun ${sunAlt < 0 ? '−' : '+'}${Math.abs(Math.round(sunAlt))}°`; const rt = x > 152; lab.setAttribute('text-anchor', rt ? 'end' : 'start'); lab.setAttribute('x', (rt ? x - 16 : x + 16).toFixed(1)); lab.setAttribute('y', (y < 54 ? Math.max(14, y + 4) : Math.min(124, y + 4)).toFixed(1)); }
    }
    // colour strip 18h → 06h and the now line
    const band = $$('div', card).find(d => /linear-gradient\(90deg,#AFC3E0/i.test(d.getAttribute('style') || '') || /175, 195, 224/.test(d.style.background || ''));
    if (band && nt.sunset) {
      const b0 = new Date(nt.sunset); b0.setHours(18, 0, 0, 0); const t0 = b0.getTime(), t1 = t0 + 12 * 3600e3, pc = t => Math.max(0, Math.min(100, (t - t0) / (t1 - t0) * 100));
      const st = [[t0, '#AFC3E0'], [tw.goldE, '#E9C08A'], [nt.sunset, '#F09D51'], [tw.civilE, '#4F72AE'], [tw.nautE, '#2E4D80'], [tw.astroE, '#0E2142'], [nt.darkS || tw.astroE, '#030B18'], [nt.darkE || tw.astroM, '#030B18'], [tw.astroM, '#0E2142'], [tw.nautM, '#2E4D80'], [tw.civilM, '#4F72AE'], [nt.sunrise, '#F09D51'], [tw.goldM, '#E9C08A'], [t1, '#AFC3E0']].filter(x => x[0]);
      band.style.background = 'linear-gradient(90deg,' + st.map(([t, c]) => `${c} ${pc(+t).toFixed(1)}%`).join(',') + ')';
      const nl = band.querySelector('span'); if (nl) { const n = Date.now(); nl.style.left = pc(n) + '%'; nl.style.display = n > t0 && n < t1 ? '' : 'none'; }
    }
  }

  const orig = C.Weather;
  C.Weather = async (root, q) => {
    const lg = root.querySelector('[data-lplogo]'); if (lg && /Rodrigues/.test(S.getLoc().n)) lg.src = 'assets/lp/logo_rod.png';
    if (orig) await orig(root, q);
    try { twilight2(root); } catch (e) { console.error('twilight2', e); }
    try { await live(root); } catch (e) { console.error('weather2', e); }
  };

  async function live(root) {
    const loc = S.getLoc(), now = new Date();
    let w = null; try { w = await S.weather(loc); } catch (e) {}
    const nt = S.night(loc, now);
    // tonight's hours 18h → 06h
    const base = new Date(now); base.setHours(18, 0, 0, 0); if (now.getHours() < 6) base.setDate(base.getDate() - 1);
    const hours = Array.from({ length: 12 }, (_, i) => new Date(base.getTime() + i * 3600e3));
    const at = t => w ? w.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a) : null;
    const hx = hours.map(at), hq = hx.map(hourQ);

    // 1. ring
    const ring = $$('svg', root).find(s => [...s.querySelectorAll('text')].some(t => t.textContent === '21h'));
    if (ring) {
      $$('path', ring).forEach(p => p.remove());
      const ns = 'http://www.w3.org/2000/svg', cx = 115, cy = 115, r0 = 74, P = (r, a) => [(cx + r * Math.cos(a)).toFixed(1), (cy + r * Math.sin(a)).toFixed(1)];
      hq.forEach((v, i) => {
        const a0 = (-90 + i * 30 + 1.6) * Math.PI / 180, a1 = (-90 + (i + 1) * 30 - 1.6) * Math.PI / 180, r1 = r0 + 8 + 18 * (v == null ? 0.2 : v / 100);
        const d = `M${P(r0, a0)} L${P(r1, a0)} A${r1} ${r1} 0 0 1 ${P(r1, a1)} L${P(r0, a1)} A${r0} ${r0} 0 0 0 ${P(r0, a0)}Z`;
        const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); p.setAttribute('fill', col(v)); p.setAttribute('opacity', v == null ? '.4' : '.92');
        const tt = document.createElementNS(ns, 'title'); tt.textContent = `${String(hours[i].getHours()).padStart(2, '0')}h · ${v == null ? 'no data' : v + '% clear sky'}`; p.appendChild(tt);
        ring.insertBefore(p, ring.firstChild);
      });
      const dot = $$('circle', ring).find(c => c.getAttribute('r') === '4');
      if (dot) { const f = (now - base) / 3600e3; if (f >= 0 && f <= 12) { const a = (-90 + f * 30) * Math.PI / 180, [x, y] = P(r0 + 30, a); dot.setAttribute('cx', x); dot.setAttribute('cy', y); dot.style.display = ''; } else dot.style.display = 'none'; }
    }
    const leg = A.findText(root, 'Best hours'); const legRow = leg && leg.closest('div');
    if (legRow && !legRow.dataset.live) {
      legRow.dataset.live = 1; legRow.style.alignItems = 'center'; legRow.style.gap = '10px';
      legRow.innerHTML = [[GREEN, 'Good'], [ORANGE, 'Fair'], [RED, 'Poor']].map(([c, t]) => `<span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${c};margin-right:5px"></i>${t}</span>`).join('') + '<span>Ring = tonight, by hour</span>';
      legRow.appendChild(infoBtn('Best'));
    }

    // 2. gauges: same colour rule + tooltip
    const night = nt.sunset && nt.sunrise && w ? S.between(w, nt.sunset, nt.sunrise) : [];
    const rh = night.length ? S.avg(night, 'rh') : null, wind = night.length ? S.avg(night, 'wind') : null, cc = night.length ? S.avg(night, 'cc') : null;
    const cur = at(now);
    const seeing = S.seeing(wind ?? 10, rh ?? 70), clarity = cur ? S.clarity(cc ?? cur.cc, rh ?? cur.rh, cur.vis) : null, dew = cur ? S.dewRisk(cur.temp, cur.dew) : null;
    const goods = { Seeing: cur ? goodSeeing(seeing) : null, Clarity: clarity == null ? null : +clarity, Humidity: goodRh(rh), Wind: goodWind(wind), Dew: dew ? goodDew(dew) : null };
    Object.keys(goods).forEach(k => {
      const lab = $$('div', root).find(d => (d.dataset.g === k) || (d.children.length === 0 && /font-size:\s*11px/.test(d.getAttribute('style') || '') && d.textContent.split(' ')[0] === k)); if (lab) lab.dataset.g = k;
      if (!lab) return; const colm = lab.parentElement, arc = colm.querySelector('path.gfill'), v = goods[k];
      if (arc) { arc.setAttribute('stroke', col(v)); arc.setAttribute('stroke-dasharray', `${v == null ? 0 : Math.max(4, v)} 100`); arc.style.setProperty('--v', v ?? 0); }
      if (!colm.querySelector('button[aria-label^="About"]')) { colm.style.position = 'relative'; const ib = infoBtn(k); ib.style.position = 'absolute'; ib.style.top = '-6px'; ib.style.right = '2px'; ib.style.margin = '0'; colm.appendChild(ib); }
      colm.style.cursor = 'pointer'; colm.onclick = () => tip(lab, INFO[k][0], INFO[k][1]);
    });

    // 3. next 7 nights, straight from the forecast (no sample values left behind)
    const strip = $$('div', root).find(d => d.children.length === 7 && [...d.children].every(b => b.tagName === 'BUTTON'));
    if (strip) [...strip.children].forEach((b, i) => {
      const d = new Date(now.getTime() + i * 864e5), n2 = S.night(loc, d), sp = w && n2.sunset && n2.sunrise ? S.between(w, n2.sunset, n2.sunrise) : [];
      const sc = sp.length ? S.score({ cloud: S.avg(sp, 'cc'), moonIllum: n2.moon.illum, moonUpFrac: n2.moon.upFrac, darkH: n2.darkH, bortle: loc.b, rh: S.avg(sp, 'rh') }) : null;
      const sps = b.querySelectorAll(':scope > span'); const day = sps[0], val = sps[1], bar = sps[2];
      if (day) day.textContent = S.fmtDay(d);
      if (val) { val.textContent = sc == null ? '–' : sc; val.style.color = sc == null ? '#8D93A1' : col(sc); }
      if (bar) bar.style.background = sc == null ? 'rgba(196,200,210,.2)' : col(sc);
      const ic = b.querySelector('img'); if (ic) { ic.src = 'assets/i/report-' + (sc == null || sc < 30 ? 'cloudy' : sc >= 60 ? 'clear' : 'partly') + '.svg'; ic.style.opacity = sc == null ? '.45' : ''; }      b.setAttribute('aria-label', `${S.fmtDay(d)}: night score ${sc == null ? 'not available yet' : sc}`);
    });
    if (!w) { const h = A.findText(root, 'Night score'); h && (h.textContent = 'Forecast offline · tap to retry'); h && (h.onclick = () => { localStorage.removeItem('astro.wx.' + loc.lat.toFixed(2) + loc.lon.toFixed(2)); A.route(); }); }

    // 4. cloud layers: one tile per hour 18h → 05h, brightness = that layer's cover, now outlined
    const rows = ['High', 'Mid', 'Low'].map(k => $$('span', root).find(s => s.textContent === k && /width:34px/.test(s.getAttribute('style') || ''))).filter(Boolean);
    const key = { High: 'hi', Mid: 'mid', Low: 'lo' };
    const fNow = Math.floor((now - base) / 3600e3);
    rows.forEach(lab => {
      const k = key[lab.textContent], row = lab.parentElement, tiles = row.querySelector('div') ? [...row.querySelector('div').children] : [], pct = row.lastElementChild;
      tiles.forEach((t, i) => { const x = hx[i], v = x ? Math.round(x[k]) : null;
        t.style.background = v == null ? 'rgba(196,200,210,.08)' : `rgba(220,226,236,${(0.08 + 0.8 * v / 100).toFixed(2)})`;
        t.style.outline = i === fNow ? '1.5px solid #F09D51' : 'none'; t.style.outlineOffset = '1px';
        t.title = `${String(hours[i].getHours()).padStart(2, '0')}h · ${v == null ? 'no data' : v + '%'}`;
        t.onclick = () => tip(t, `${lab.textContent} clouds · ${String(hours[i].getHours()).padStart(2, '0')}h`, v == null ? 'No forecast for this hour yet.' : `${v}% of the sky covered by ${lab.textContent.toLowerCase()} clouds.`); });
      const vNow = hx[clamp(fNow, 0, 11)]; if (pct && vNow) pct.textContent = Math.round(vNow[k]) + '%';
    });
    const lbl = rows[0] && rows[0].parentElement.parentElement.nextElementSibling; if (lbl) [...lbl.querySelectorAll('span')].forEach((sp, i) => { sp.style.color = i === fNow ? '#F09D51' : '#8D93A1'; if (i === fNow && !sp.textContent) sp.textContent = String(hours[i].getHours()).padStart(2, '0'); });
    const hdr = A.findText(root, 'Brighter tile = more cloud'); if (hdr) hdr.textContent = 'Brighter tile = more cloud · tap a tile';
  }
})();
