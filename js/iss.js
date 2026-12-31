/* Next visible passes of the International Space Station, for the Tonight widget.
   Same rules as the Sky Map: at least 10° high, lit by the Sun, and the sky dark enough. */
(function () {
  const S = window.Sky, A = S.A, R = 180 / Math.PI, TLE0 = ['1 25544U 98067A   26337.07034294  .00006563  00000-0  12413-3 0  9994', '2 25544  51.6310 184.3015 0007384  89.8975 270.2860 15.49694823597937'], K = 'astrosky_tle_v1';
  let lib = null, mem = null; const rest = () => new Promise(r => setTimeout(r, 0));
  const load = () => window.satellite ? Promise.resolve() : lib || (lib = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/vendor/satellite.min.js'; s.onload = ok; s.onerror = () => { lib = null; no(new Error('satellite')); }; document.head.appendChild(s); }));
  const epoch = l => { const y = +l.substr(18, 2); return Date.UTC(y < 57 ? 2000 + y : 1900 + y, 0, 1) + (+l.substr(20, 12) - 1) * 864e5; };
  const saved = () => { try { const c = JSON.parse(localStorage.getItem(K) || 'null'); return c && c.l1 && c.ep > epoch(TLE0[0]) ? [c.l1, c.l2] : TLE0; } catch (e) { return TLE0; } };
  async function orbit() { // a newer orbit once a day, else the one on the phone
    let t = saved(); if (Date.now() - epoch(t[0]) < 1.5 * 864e5) return t;
    try { const c = new AbortController(), id = setTimeout(() => c.abort(), 6000), r = await fetch('https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE', { signal: c.signal }); clearTimeout(id);
      const L = r.ok ? (await r.text()).split('\n').map(x => x.trim()).filter(x => /^[12] 25544/.test(x)) : []; if (L.length === 2 && epoch(L[0]) >= epoch(t[0])) { t = L; localStorage.setItem(K, JSON.stringify({ l1: L[0], l2: L[1], ep: epoch(L[0]) })); } } catch (e) {}
    return t;
  }
  async function next(loc, days = 10) {
    await load(); const tle = await orbit(), key = [loc.lat.toFixed(2), loc.lon.toFixed(2), tle[0]].join('|');
    if (mem && mem.key === key && (mem.p ? mem.p.end > Date.now() : Date.now() - mem.at < 6 * 36e5)) return mem.p;
    const sat = window.satellite, rec = sat.twoline2satrec(tle[0], tle[1]), og = { latitude: loc.lat / R, longitude: loc.lon / R, height: 0 }, obs = S.observer(loc);
    const at = (ms, sun) => { const d = new Date(ms), pv = sat.propagate(rec, d); if (!pv || !pv.position) return null; const r = pv.position, la = sat.ecfToLookAngles(og, sat.eciToEcf(r, sat.gstime(d))), o = { el: la.elevation * R, az: la.azimuth * R };
      if (sun) { const v = A.GeoVector('Sun', d, false), q = Math.hypot(v.x, v.y, v.z), pr = (r.x * v.x + r.y * v.y + r.z * v.z) / q; o.lit = !(pr < 0 && Math.sqrt(Math.max(0, r.x * r.x + r.y * r.y + r.z * r.z - pr * pr)) < 6371); } return o; };
    const now = Date.now(); let up = false, found = null;
    for (let t = now - 10 * 6e4, n = 0; t < now + days * 864e5; t += 6e4) {
      if (++n % 400 === 0) await rest(); const p = at(t); if (!p) break;
      if (p.el > 0 && !up) { let rise = null, max = null, set = null, a = null, z = null;
        for (let q = t - 6e4; q < t + 29 * 6e4; q += 5000) { const x = at(q); if (!x) break; if (x.el > 0) { if (!rise) rise = { t: q, az: x.az }; if (!max || x.el > max.el) max = { t: q, el: x.el }; set = { t: q, az: x.az }; if (x.el >= 10 && at(q, true).lit) { if (!a) a = q; z = q; } } else if (rise) break; }
        if (rise && a && max.el >= 10 && z > now && S.horiz('Sun', new Date(max.t), obs).alt < -6) { found = { rise, max, set, from: a, to: z, end: set.t }; break; }
        t = Math.max(t, (set ? set.t : t) + 6e4); up = false; continue; }
      up = p.el > 0; }
    mem = { key, at: Date.now(), p: found }; return found;
  }
  // reminders, written the same way as in the Sky Map so both know about them
  const mine = p => (window.Reminders ? Reminders.all() : []).find(r => /^ISS /.test(r.name) && Math.abs(r.t - p.rise.t) < 6e5);
  const nameOf = p => `ISS pass, up to ${Math.round(p.max.el)}° high`;
  window.ISS = { next, mine, toggle: async p => { const r = mine(p); if (r) Reminders.forget(r.name); else await Reminders.remind(nameOf(p), new Date(Math.round(p.rise.t / 6e4) * 6e4), 'Celestial event'); } };
})();
