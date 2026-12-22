/* Astro Sky App V2 — sky calculations (astronomy-engine, MIT) and weather (Open-Meteo, CC BY 4.0) */
(function () {
  const A = window.Astronomy;
  const TZ = 'Indian/Mauritius';

  // Localities with approximate Bortle class (to be replaced by the full 104-locality dataset)
  const PLACES = [
    ['Flic en Flac', -20.2744, 57.3711, 5], ['Tamarin', -20.3256, 57.3708, 4], ['Black River', -20.3608, 57.3700, 4],
    ['Le Morne', -20.4550, 57.3122, 3], ['Chamarel', -20.4272, 57.3811, 3], ['Case Noyale', -20.4056, 57.3628, 4],
    ['Bel Ombre', -20.5022, 57.4069, 3], ['Souillac', -20.5167, 57.5167, 4], ['Rivière des Anguilles', -20.4875, 57.5536, 4],
    ['Mahébourg', -20.4081, 57.7000, 5], ['Blue Bay', -20.4447, 57.7111, 4], ['Plaine Magnien', -20.4294, 57.6519, 5],
    ['Curepipe', -20.3162, 57.5166, 6], ['Vacoas', -20.2981, 57.4783, 6], ['Quatre Bornes', -20.2654, 57.4791, 7],
    ['Rose Hill', -20.2425, 57.4696, 7], ['Port Louis', -20.1609, 57.5012, 7], ['Moka', -20.2189, 57.4958, 6],
    ['Grand Baie', -20.0064, 57.5817, 6], ['Pereybère', -19.9944, 57.5900, 6], ['Cap Malheureux', -19.9844, 57.6136, 4],
    ['Goodlands', -20.0350, 57.6431, 5], ['Triolet', -20.0547, 57.5450, 6], ['Belle Mare', -20.1897, 57.7714, 4],
    ['Trou d\'Eau Douce', -20.2381, 57.7856, 4], ['Poste de Flacq', -20.1631, 57.7306, 4], ['Grand Bassin', -20.4181, 57.4917, 2],
    ['Plaine Champagne', -20.4167, 57.4500, 2], ['Albion', -20.2081, 57.4017, 5], ['Pointe aux Sables', -20.1700, 57.4600, 6],
    ['Port Mathurin (Rodrigues)', -19.6833, 63.4167, 3], ['Anse aux Anglais (Rodrigues)', -19.6731, 63.4364, 3],
    ['Graviers (Rodrigues)', -19.7500, 63.4500, 1], ['Mont Lubin (Rodrigues)', -19.7333, 63.4167, 2]
  ].map(([n, lat, lon, b]) => ({ n, lat, lon, b }));

  const DEFAULT = PLACES[0];
  function getLoc() {
    try { const v = JSON.parse(localStorage.getItem('astro.loc')); if (v && isFinite(v.lat)) return v; } catch (e) {}
    return { ...DEFAULT, src: 'default' };
  }
  function setLoc(v) { try { localStorage.setItem('astro.loc', JSON.stringify(v)); } catch (e) {} }
  function nearest(lat, lon) {
    let best = null, bd = 1e9;
    for (const p of PLACES) { const d = (p.lat - lat) ** 2 + ((p.lon - lon) * Math.cos(lat * Math.PI / 180)) ** 2; if (d < bd) { bd = d; best = p; } }
    return { place: best, km: Math.sqrt(bd) * 111 };
  }
  function useGPS() {
    return new Promise((res, rej) => {
      if (!navigator.geolocation) return rej(new Error('no-gps'));
      navigator.geolocation.getCurrentPosition(p => {
        const { latitude: lat, longitude: lon } = p.coords; const n = nearest(lat, lon);
        const v = { n: n.km < 12 ? n.place.n : 'Your location', lat, lon, b: n.place.b, src: 'gps' };
        setLoc(v); res(v);
      }, rej, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
    });
  }

  // ---------- time helpers (Mauritius has no DST: UTC+4) ----------
  const fmtT = d => d ? new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(d) : '–';
  const fmtDay = d => new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: TZ }).format(d);
  const fmtHead = d => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ }).format(d).replace(',', '') + ' · ' + fmtT(d);
  const fmtDate = (d, o) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(d);
  const localHour = d => (d.getUTCHours() + 4 + d.getUTCMinutes() / 60) % 24;
  // "Night of" a date: from local noon of that day to local noon next day
  function nightStart(now) { const d = new Date(now); const h = localHour(d); const t = new Date(d.getTime() - ((h - 12 + 24) % 24) * 3600e3); t.setUTCSeconds(0, 0); return t; }

  const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const dir = az => DIRS[Math.round(((az % 360) + 360) % 360 / 22.5) % 16];
  const BODIES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];

  function observer(loc) { return new A.Observer(loc.lat, loc.lon, 10); }
  function horiz(body, date, obs) { const e = A.Equator(body, date, obs, true, true); const h = A.Horizon(date, obs, e.ra, e.dec, 'normal'); return { alt: h.altitude, az: h.azimuth, dist: e.dist }; }
  function riseSet(body, start, obs, dir1, days = 1.2) { try { const r = A.SearchRiseSet(body, obs, dir1, start, days); return r ? r.date : null; } catch (e) { return null; } }
  function altTime(body, start, obs, dir1, alt, days = 1.2) { try { const r = A.SearchAltitude(body, obs, dir1, start, days, alt); return r ? r.date : null; } catch (e) { return null; } }

  // ---------- tonight ----------
  function night(loc, now = new Date()) {
    const obs = observer(loc), ns = nightStart(now);
    const sunset = riseSet('Sun', ns, obs, -1), sunrise = riseSet('Sun', sunset || ns, obs, +1);
    const tw = {};
    for (const [k, a] of [['civil', -6], ['naut', -12], ['astro', -18]]) { tw[k + 'E'] = altTime('Sun', ns, obs, -1, a); tw[k + 'M'] = altTime('Sun', tw[k + 'E'] || ns, obs, +1, a); }
    tw.goldE = altTime('Sun', ns, obs, -1, 6); tw.goldM = altTime('Sun', sunrise || ns, obs, +1, 6, 0.5);
    const darkS = tw.astroE, darkE = tw.astroM;
    // Moon
    const mi = A.Illumination('Moon', now), phase = A.MoonPhase(now);
    const mrise = riseSet('Moon', ns, obs, +1), mset = riseSet('Moon', ns, obs, -1);
    // Moon brightness during darkness: sample
    let moonDark = 0, n = 0;
    if (darkS && darkE) for (let t = darkS.getTime(); t <= darkE.getTime(); t += 1800e3) { n++; if (horiz('Moon', new Date(t), obs).alt > 0) moonDark++; }
    const moonUpFrac = n ? moonDark / n : 0;
    // planets
    const planets = BODIES.map(b => {
      const now_h = horiz(b, now, obs); const rise = riseSet(b, ns, obs, +1), set = riseSet(b, ns, obs, -1);
      let best = { alt: -90 };
      if (sunset && sunrise) for (let t = sunset.getTime(); t <= sunrise.getTime(); t += 900e3) { const h = horiz(b, new Date(t), obs); if (h.alt > best.alt) best = { ...h, t: new Date(t) }; }
      const mag = A.Illumination(b, now).mag;
      return { name: b, alt: now_h.alt, az: now_h.az, dist: now_h.dist, rise, set, best, mag, visible: best.alt > 10 && mag < 6.5 };
    });
    const moonH = horiz('Moon', now, obs);
    return { obs, ns, sunset, sunrise, tw, darkS, darkE, darkH: darkS && darkE ? (darkE - darkS) / 3600e3 : 0,
      moon: { illum: mi.phase_fraction, phase, name: phaseName(phase), rise: mrise, set: mset, upFrac: moonUpFrac, alt: moonH.alt, az: moonH.az, km: moonH.dist * 149597870.7 }, planets };
  }
  function phaseName(p) { return p < 6 || p > 354 ? 'New Moon' : p < 84 ? 'Waxing Crescent' : p < 96 ? 'First Quarter' : p < 174 ? 'Waxing Gibbous' : p < 186 ? 'Full Moon' : p < 264 ? 'Waning Gibbous' : p < 276 ? 'Last Quarter' : 'Waning Crescent'; }

  // ---------- weather (Open-Meteo, rounded coordinates only) ----------
  async function weather(loc) {
    const key = 'astro.wx.' + loc.lat.toFixed(2) + loc.lon.toFixed(2);
    try { const c = JSON.parse(localStorage.getItem(key)); if (c && Date.now() - c.t < 30 * 60e3 && c.d && c.d.length) return c.d.map(x => ({ ...x, t: new Date(x.t) })); } catch (e) {}
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat.toFixed(2)}&longitude=${loc.lon.toFixed(2)}&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,relative_humidity_2m,temperature_2m,dew_point_2m,wind_speed_10m,visibility&timezone=${encodeURIComponent(TZ)}&forecast_days=8`;
    const r = await fetch(u); if (!r.ok) throw new Error('weather ' + r.status);
    const j = await r.json(); const h = j.hourly;
    const d = h.time.map((t, i) => ({ t: new Date(t + ':00+04:00'), cc: h.cloud_cover[i], lo: h.cloud_cover_low[i], mid: h.cloud_cover_mid[i], hi: h.cloud_cover_high[i], rh: h.relative_humidity_2m[i], temp: h.temperature_2m[i], dew: h.dew_point_2m[i], wind: h.wind_speed_10m[i], vis: h.visibility[i] }));
    try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
    return d.map(x => ({ ...x, t: new Date(x.t) }));
  }
  const between = (wx, a, b) => wx.filter(x => x.t >= a && x.t <= b);
  const avg = (arr, k) => arr.length ? arr.reduce((s, x) => s + x[k], 0) / arr.length : null;

  // Night score 0–100: clouds 50 %, Moon 20 %, darkness length 10 %, light pollution 10 %, humidity 10 %
  function score({ cloud, moonIllum, moonUpFrac, darkH, bortle, rh }) {
    const c = cloud == null ? 0.6 : 1 - cloud / 100;
    const m = 1 - moonIllum * moonUpFrac;
    const d = Math.min(1, darkH / 8);
    const lp = 1 - (bortle - 1) / 8;
    const h = rh == null ? 0.7 : Math.max(0, 1 - Math.max(0, rh - 60) / 40);
    return Math.round(100 * (0.5 * c + 0.2 * m + 0.1 * d + 0.1 * lp + 0.1 * h));
  }
  const label = s => s >= 80 ? 'GREAT NIGHT' : s >= 65 ? 'GOOD NIGHT' : s >= 45 ? 'FAIR NIGHT' : s >= 25 ? 'POOR NIGHT' : 'STAY IN';
  const clarity = (cc, rh, vis) => Math.round(Math.max(0, Math.min(100, (100 - cc) * 0.7 + (100 - Math.max(0, rh - 50) * 2) * 0.2 + Math.min(1, (vis || 20000) / 24000) * 10)));
  const seeing = (wind, rh) => wind < 10 && rh < 85 ? 'Good' : wind < 20 ? 'Fair' : 'Poor';
  const dewRisk = (t, dew) => t - dew < 2 ? 'High' : t - dew < 4 ? 'Med' : 'Low';

  // ---------- Milky Way core ----------
  const CORE = { ra: 17.761, dec: -29.008 };
  function coreAt(date, obs) { const h = A.Horizon(date, obs, CORE.ra, CORE.dec, 'normal'); return { alt: h.altitude, az: h.azimuth }; }
  function coreNight(loc, now = new Date()) {
    const nt = night(loc, now), obs = nt.obs, out = [];
    let best = { alt: -90 };
    if (nt.sunset && nt.sunrise) for (let t = nt.sunset.getTime(); t <= nt.sunrise.getTime(); t += 900e3) {
      const d = new Date(t), c = coreAt(d, obs); out.push({ t: d, ...c });
      const dark = nt.darkS && nt.darkE && d >= nt.darkS && d <= nt.darkE;
      if (dark && c.alt > best.alt) best = { t: d, ...c };
    }
    return { nt, samples: out, best };
  }

  // ---------- events: the next 12 months, only what can be seen from this place ----------
  const SHOWERS = [ // IMO Meteor Shower Calendar 2027, Table 5: name, solar longitude (J2000), radiant RA°, Dec°, ZHR (night showers, ZHR 5+)
    ['Quadrantids', 283.15, 230, 49, 80], ['Alpha Centaurids', 319.4, 211, -58, 6], ['Lyrids', 32.32, 271, 34, 18], ['Eta Aquariids', 45.5, 338, -1, 50],
    ['July Gamma Draconids', 125.13, 280, 51, 5], ['Alpha Capricornids', 128, 307, -10, 5], ['Southern Delta Aquariids', 128, 340, -16, 25], ['Perseids', 140, 48, 58, 110],
    ['Aurigids', 158.6, 91, 39, 6], ['September Perseids', 166.7, 48, 40, 8], ['Draconids', 195.4, 263, 56, 5], ['Orionids', 208, 95, 16, 20], ['Southern Taurids', 223, 52, 15, 7],
    ['Northern Taurids', 230, 58, 22, 5], ['Leonids', 235.27, 152, 22, 15], ['Puppid-Velids', 255, 123, -45, 10], ['Sigma Hydrids', 257, 125, 2, 7], ['Geminids', 262.2, 112, 33, 150], ['Ursids', 270.7, 217, 76, 10]
  ];
  const MUo = 4 * 3600e3, MIN_SCORE = 20, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), cap = x => x[0].toUpperCase() + x.slice(1);
  function nightLite(loc, now, obs) { // sunset, sunrise, twilight and Moon only (fast)
    const ns = nightStart(now), alts = []; for (let k = 0; k <= 96; k++) { const d = new Date(+ns + k * 9e5); alts.push([+d, horiz('Sun', d, obs).alt]); }
    const x = (a, dn) => { for (let k = 1; k < alts.length; k++) { const p = alts[k - 1], q = alts[k]; if (dn ? p[1] > a && q[1] <= a : p[1] < a && q[1] >= a) return new Date(p[0] + (a - p[1]) / (q[1] - p[1]) * 9e5); } return null; };
    const darkS = x(-18, 1), darkE = x(-18, 0), mid = new Date(+ns + 12 * 3600e3); let up = 0, n = 0;
    if (darkS && darkE) for (let t = +darkS; t <= +darkE; t += 36e5) { n++; if (horiz('Moon', new Date(t), obs).alt > 0) up++; }
    const phase = A.MoonPhase(mid);
    return { ns, sunset: x(-.3, 1), sunrise: x(-.3, 0), darkS, darkE, darkH: darkS && darkE ? (darkE - darkS) / 36e5 : 0, tw: { civilE: x(-6, 1), civilM: x(-6, 0) }, moon: { illum: (1 - Math.cos(phase * Math.PI / 180)) / 2, phase, name: phaseName(phase), upFrac: n ? up / n : 0 } };
  }
  // the event night, 18:00 to 06:00 (06:00 to 18:00 for a solar eclipse): heights, best window, Moon
  function eventNight(e, loc) {
    const obs = observer(loc), solar = e.kind === 'solar';
    const day0 = new Date(Math.floor((e.date.getTime() + MUo - (solar ? 0 : 12 * 3600e3)) / 864e5) * 864e5 - MUo);
    const startH = solar ? 6 : 18, t0 = new Date(day0.getTime() + startH * 3600e3), nt = nightLite(loc, new Date(day0.getTime() + 18 * 3600e3), obs);
    const body = e.kind === 'meteor' ? null : solar ? 'Sun' : e.body || 'Moon', what = body || 'Radiant';
    const altAz = d => { if (!body) { const h = A.Horizon(d, obs, e.ra, e.dec, 'normal'); return { alt: h.altitude, az: h.azimuth }; } const h = horiz(body, d, obs); if (e.body2) h.alt = Math.min(h.alt, horiz(e.body2, d, obs).alt); return h; };
    const at = (k, m) => { const d = new Date(t0.getTime() + k * m); return { d, ...altAz(d) }; };
    const pts = [], fine = []; for (let k = 0; k <= 12; k++) pts.push(at(k, 3600e3)); for (let k = 0; k <= 48; k++) fine.push(at(k, 900e3));
    const lo = solar || !nt.sunset ? null : body === 'Moon' && !e.body2 ? [nt.sunset, nt.sunrise] : body ? [nt.tw.civilE, nt.tw.civilM] : [nt.darkS, nt.darkE];
    const dark = p => !lo || (lo[0] && lo[1] && p.d >= lo[0] && p.d <= lo[1]);
    const need = body ? (e.kind === 'fullmoon' ? 5 : 8) : 15;
    let good = fine.filter(p => p.alt >= need && dark(p));
    if (e.from && e.to) good = fine.filter(p => p.alt > 0 && p.d >= e.from - 9e5 && p.d <= +e.to + 9e5);
    const pool = good.length ? good : fine.filter(dark), top = e.p1 || solar ? (pool.length ? pool : fine).reduce((a, b) => Math.abs(b.d - e.date) < Math.abs(a.d - e.date) ? b : a) : (pool.length ? pool : fine).reduce((a, b) => b.alt > a.alt ? b : a);
    return { obs, startH, t0, body, what, pts, fine, top, nt, dark, good, hours: good.length * .25 };
  }
  // 0-100 from height, hours visible, moonlight and how strong the event is. The weather never counts.
  function eventScore(e, n) {
    const a = n.good.length ? n.top.alt : 0, hf = .7 + .3 * Math.min(1, n.hours / 4), high = cl((a - 5) / 55), low = cl((a - 5) / 25);
    let v = 0;
    if (e.kind === 'newmoon') v = cl(n.nt.darkH / 8);
    else if (e.kind === 'fullmoon') v = high * hf;
    else if (e.kind === 'meteor') { const up = n.good.filter(p => horiz('Moon', p.d, n.obs).alt > 0).length / (n.good.length || 1); e.moonF = 1 - .6 * n.nt.moon.illum * up; v = high * hf * e.moonF * (e.zhr >= 50 ? 1 : e.zhr >= 15 ? .9 : e.zhr >= 10 ? .8 : .65); }
    else if (e.kind === 'lunar') v = low * ({ total: 1, partial: .9, penumbral: .45 * cl(((e.p2 || 0) - (e.p1 || 0)) / 144e5) }[e.type] || 0);
    else if (e.kind === 'solar') v = low * (.5 + .5 * (e.obsc || 0));
    else if (e.kind === 'conj') v = low * (1 - .3 * cl(e.sep / 4)) * (.8 + .2 * Math.min(1, n.hours / 2));
    else if (e.kind === 'planet') v = /opposition/.test(e.name) ? high * hf : low * (.8 + .2 * Math.min(1, n.hours / 2));
    return Math.round(100 * v);
  }
  const PLAN = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
  function meetings(t0, lim, obs) { // close pairs of bright planets, and the Moon passing close to a bright planet
    const out = [], memo = {}, vec = (b, ms) => memo[b + ms] || (memo[b + ms] = b === 'Moon' ? A.GeoMoon(A.MakeTime(new Date(ms))) : A.GeoVector(b, A.MakeTime(new Date(ms)), false)), sepAt = (a, b, ms) => A.AngleBetween(vec(a, ms), vec(b, ms));
    const run = (a, b, step, max) => { let p2 = null, p1 = null; for (let t = t0 - step; t <= lim + step; t += step) { const v = sepAt(a, b, t); if (p2 && p1.v < p2.v && p1.v <= v && p1.v < max * 3.2) {
      let m = p1; for (let st = step / 4; st > 9e5; st /= 2) for (const d of [-st, st]) { const x = sepAt(a, b, m.t + d); if (x < m.v) m = { t: m.t + d, v: x }; } if (m.v < max * 1.35 && m.t >= t0 && m.t <= lim) out.push([a, b, m.t]); } p2 = p1; p1 = { t, v }; } };
    for (let i = 0; i < PLAN.length; i++) for (let k = i + 1; k < PLAN.length; k++) run(PLAN[i], PLAN[k], 2 * 864e5, 2.5);
    for (const b of ['Venus', 'Mars', 'Jupiter', 'Saturn']) run('Moon', b, 864e5 / 2, 3.5);
    return out;
  }
  let evCache = null, evJob = null;
  const evKey = (loc, now) => [new Date(now.getTime() + MUo).toISOString().slice(0, 10), loc.lat.toFixed(1), loc.lon.toFixed(1)].join('|');
  // the 12-month list is worked out in a background worker, so taps never wait for it
  function eventsReady(loc, now = new Date()) {
    const key = evKey(loc, now); if (evCache && evCache.key === key) return Promise.resolve();
    let saved = null; try { saved = JSON.parse(localStorage.getItem('astro.ev4')); } catch (e) {}
    if (saved && saved.key === key) { events(loc, now, 1); return Promise.resolve(); }
    if (evJob && evJob.key === key) return evJob.p;
    const p = new Promise(ok => {
      let w; const plain = () => { try { events(loc, now, 1); } catch (e) { console.error('events', e); } ok(); };
      try { w = new Worker('js/events.worker.js'); } catch (e) { return plain(); }
      const tm = setTimeout(() => { w.terminate(); plain(); }, 25000);
      w.onmessage = m => { clearTimeout(tm); w.terminate(); if (!m.data) return plain(); evCache = { key, list: m.data }; try { localStorage.setItem('astro.ev4', JSON.stringify({ key, list: m.data })); } catch (e) {} ok(); };
      w.onerror = () => { clearTimeout(tm); w.terminate(); plain(); };
      w.postMessage({ loc: { n: loc.n, lat: loc.lat, lon: loc.lon, b: loc.b }, now: +now });
    }).then(() => { evJob = null; });
    evJob = { key, p }; return p;
  }
  function events(loc, now = new Date(), count = 200) {
    const key = [new Date(now.getTime() + MUo).toISOString().slice(0, 10), loc.lat.toFixed(1), loc.lon.toFixed(1)].join('|');
    if (!evCache || evCache.key !== key) {
      let list = null; try { const c = JSON.parse(localStorage.getItem('astro.ev4')); if (c && c.key === key) list = c.list.map(e => ({ ...e, date: new Date(e.date), day: new Date(e.day), from: e.from && new Date(e.from), to: e.to && new Date(e.to), best: e.best && new Date(e.best) })); } catch (e) {}
      if (!list) { list = build(loc, now); try { localStorage.setItem('astro.ev4', JSON.stringify({ key, list })); } catch (e) {} }
      evCache = { key, list };
    }
    return evCache.list.filter(e => (e.to || e.date) > now - 36e5).slice(0, count);
  }
  function build(loc, now) {
    const obs = observer(loc), list = [], t0 = nightStart(now).getTime(), lim = now.getTime() + 365 * 864e5, S0 = new Date(t0), safe = f => { try { f(); } catch (e) { console.error('events', e); } };
    safe(() => { let q = A.SearchMoonQuarter(S0); while (q.time.date.getTime() < lim) { const d = q.time.date;
      if (q.quarter === 0) list.push({ kind: 'newmoon', name: 'New Moon', date: d });
      if (q.quarter === 2) { const km = A.GeoMoon(q.time).Length() * 149597870.7; list.push({ kind: 'fullmoon', name: km < 360000 ? 'Supermoon' : 'Full Moon', date: d, km: Math.round(km) }); }
      q = A.NextMoonQuarter(q); } });
    safe(() => { let le = A.SearchLunarEclipse(S0); while (le.peak.date.getTime() < lim) { const sd = (le.kind === 'penumbral' ? le.sd_penum : le.sd_partial) * 6e4, d = le.peak.date; list.push({ kind: 'lunar', type: le.kind, name: cap(le.kind) + ' lunar eclipse', date: d, p1: d - sd, p2: +d + sd, from: new Date(+d - sd), to: new Date(+d + sd) }); le = A.NextLunarEclipse(le.peak); } });
    safe(() => { let se = A.SearchLocalSolarEclipse(S0, obs); while (se.peak.time.date.getTime() < lim) { list.push({ kind: 'solar', type: se.kind, name: cap(se.kind) + ' solar eclipse', date: se.peak.time.date, from: se.partial_begin.time.date, to: se.partial_end.time.date, obsc: se.obscuration }); se = A.NextLocalSolarEclipse(se.peak.time, obs); } });
    for (const b of ['Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']) safe(() => { const o = A.SearchRelativeLongitude(b, 0, S0); if (o && o.date.getTime() < lim) list.push({ kind: 'planet', name: b + ' at opposition', date: o.date, body: b }); });
    for (const b of ['Mercury', 'Venus']) safe(() => { let t = S0; for (let k = 0; k < 9; k++) { const m = A.SearchMaxElongation(b, t); if (!m || m.time.date.getTime() > lim) break; list.push({ kind: 'planet', name: b + (m.visibility === 'morning' ? ', morning star' : ', evening star'), date: m.time.date, body: b }); t = new Date(m.time.date.getTime() + 20 * 864e5); } });
    for (const [n, L, ra, dec, zhr] of SHOWERS) safe(() => { const sl = (L + .0139697 * (now.getUTCFullYear() + .5 - 2000)) % 360; const d = A.SearchSunLongitude(sl, S0, 370); if (d && d.date.getTime() < lim) list.push({ kind: 'meteor', name: n, date: d.date, ra: ra / 15, dec, zhr }); });
    safe(() => { for (const [a, b, t] of meetings(t0, lim, obs)) list.push({ kind: 'conj', name: a === 'Moon' ? `Moon meets ${b}` : `${a} meets ${b}`, date: new Date(t), body: b, body2: a }); });
    return list.map(e => {
      const n = eventNight(e, loc), g = n.good;
      if (e.kind === 'conj' && g.length) { const t = A.MakeTime(n.top.d), eq = x => { const q = A.Equator(x, t, n.obs, true, true); return q.vec; }; e.sep = A.AngleBetween(eq(e.body), eq(e.body2)); if (e.sep > (e.body2 === 'Moon' ? 4 : 3)) return null; e.date = n.top.d; }
      e.score = eventScore(e, n); if (e.kind === 'newmoon') { e.from = n.nt.darkS; e.to = n.nt.darkE; }
      else if (g.length) { if (e.kind !== 'lunar' && e.kind !== 'solar') { e.from = g[0].d; e.to = g[g.length - 1].d; } else { e.from = new Date(Math.max(+e.from, +g[0].d)); e.to = new Date(Math.min(+e.to, +g[g.length - 1].d + 9e5)); } }
      e.best = (e.kind === 'lunar' || e.kind === 'solar') && e.date >= e.from && e.date <= e.to ? e.date : n.top.d; e.alt = Math.round(n.top.alt); e.az = n.top.az;
      e.day = new Date(+(e.kind === 'solar' ? e.date : n.t0)); // the evening to go out
      e.id = e.kind + '-' + e.name.replace(/\W+/g, '') + '-' + new Date(+e.day + MUo).toISOString().slice(0, 10); return e;
    }).filter(e => e && e.score >= MIN_SCORE).sort((a, b) => a.day - b.day || a.date - b.date);
  }

  window.Sky = { A, TZ, PLACES, getLoc, setLoc, useGPS, nearest, night, weather, between, avg, score, label, clarity, seeing, dewRisk, coreNight, coreAt, events, eventsReady, buildEvents: build, eventNight, fmtT, fmtDay, fmtHead, fmtDate, dir, horiz, observer, nightStart, phaseName, BODIES };
})();
