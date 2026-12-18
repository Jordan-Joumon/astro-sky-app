/* Astro Sky App V2 — Weather tab, live: best-hours ring, quality colours, tooltips, 7 nights, cloud layers */
(function () {
  const A = window.App, C = A.C, S = window.Sky, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RED = '#E5534B', ORANGE = '#F09D51', GREEN = '#3DBE7A';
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
  let tipEl = null;
  function tip(anchor, title, text) {
    closeTip();
    const host = anchor.closest('.screen, #view') || document.body, hr = host.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    tipEl = document.createElement('div'); tipEl.setAttribute('role', 'tooltip');
    tipEl.style.cssText = 'position:absolute;z-index:40;left:16px;right:16px;padding:12px 14px;border-radius:16px;background:#F09D51;color:#011124;box-shadow:0 10px 30px rgba(0,0,0,.45);font-family:Montserrat,sans-serif';
    tipEl.innerHTML = `<b style="display:block;font-size:13px;font-weight:700;margin-bottom:3px">${esc(title)}</b><span style="font-size:12px;line-height:1.45;font-weight:500">${esc(text)}</span>`;
    const arrow = document.createElement('i'); arrow.style.cssText = `position:absolute;top:-6px;width:12px;height:12px;background:#F09D51;transform:rotate(45deg);left:${clamp(ar.left + ar.width / 2 - hr.left - 22, 14, hr.width - 50)}px`; tipEl.appendChild(arrow);
    host.appendChild(tipEl); tipEl.style.top = (ar.bottom - hr.top + host.scrollTop + 8) + 'px';
    setTimeout(() => document.addEventListener('click', closeTip, { once: true, capture: true }), 0);
  }
  function closeTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
  window.AstroTip = tip;

  const INFO = {
    Seeing: ['Seeing', 'How steady the air is. Steady air keeps stars sharp and planets detailed in a telescope; turbulent air makes them shimmer. Green is steady.'],
    Clarity: ['Clarity', 'How transparent the sky is tonight, from cloud, humidity and haze. High clarity shows faint stars and the Milky Way. 80 or more is excellent.'],
    Humidity: ['Humidity', 'Moisture in the air overnight. Below about 60% the sky stays crisp; above 85% expect haze and dew on lenses.'],
    Wind: ['Wind', 'Average wind speed overnight in km/h. Under 5 km/h is ideal for telescopes and long photo exposures; strong wind shakes tripods.'],
    Dew: ['Dew risk', 'Chance of dew forming on lenses and mirrors, from the gap between air temperature and dew point. Low is good; on High nights bring a cloth or a lens heater.'],
    Best: ['Best hours', 'Each bar is one hour from 18h to 06h. Longer bars mean a clearer sky. Green is a good hour (80% or more), orange is fair, red is poor. The white dot is now.']
  };
  const infoBtn = (k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'About ' + INFO[k][0]); b.textContent = 'i';
    b.style.cssText = 'width:16px;height:16px;border-radius:50%;border:1px solid rgba(240,157,81,.7);color:#F09D51;font:700 10px "League Spartan",Montserrat,sans-serif;display:inline-grid;place-items:center;padding:0;margin-left:4px;background:transparent;vertical-align:middle';
    b.addEventListener('click', e => { e.stopPropagation(); tip(b, INFO[k][0], INFO[k][1]); }); return b; };

  const orig = C.Weather;
  C.Weather = async (root, q) => {
    if (orig) await orig(root, q);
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
      legRow.innerHTML = [[GREEN, 'Good'], [ORANGE, 'Fair'], [RED, 'Poor']].map(([c, t]) => `<span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${c};margin-right:5px"></i>${t}</span>`).join('') + '<span>Longer bar = clearer sky</span>';
      legRow.appendChild(infoBtn('Best'));
    }

    // 2. gauges: same colour rule + tooltip
    const night = nt.sunset && nt.sunrise && w ? S.between(w, nt.sunset, nt.sunrise) : [];
    const rh = night.length ? S.avg(night, 'rh') : null, wind = night.length ? S.avg(night, 'wind') : null, cc = night.length ? S.avg(night, 'cc') : null;
    const cur = at(now);
    const seeing = S.seeing(wind ?? 10, rh ?? 70), clarity = cur ? S.clarity(cc ?? cur.cc, rh ?? cur.rh, cur.vis) : null, dew = cur ? S.dewRisk(cur.temp, cur.dew) : null;
    const goods = { Seeing: goodSeeing(seeing), Clarity: clarity == null ? null : +clarity, Humidity: goodRh(rh), Wind: goodWind(wind), Dew: goodDew(dew) };
    Object.keys(goods).forEach(k => {
      const lab = $$('div', root).find(d => (d.dataset.g === k) || (d.children.length === 0 && /9\.5px/.test(d.getAttribute('style') || '') && d.textContent.split(' ')[0] === k)); if (lab) lab.dataset.g = k;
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
      const ic = b.querySelector('svg'); if (ic) { ic.setAttribute('stroke', sc == null ? '#8D93A1' : col(sc)); ic.querySelector('path').setAttribute('d', sc != null && sc >= 60 ? 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z' : 'M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z'); }
      b.setAttribute('aria-label', `${S.fmtDay(d)}: night score ${sc == null ? 'not available yet' : sc}`);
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
