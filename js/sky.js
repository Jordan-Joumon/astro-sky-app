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

  // ---------- events ----------
  const SHOWERS = [ // peak (UTC), radiant RA h, Dec °, ZHR — IMO 2026–27 calendar
    ['Geminids', '2026-12-14T07:00Z', 7.47, 32.2, 150], ['Ursids', '2026-12-22T09:00Z', 14.47, 75.4, 10],
    ['Quadrantids', '2027-01-04T02:00Z', 15.33, 49.7, 110], ['Lyrids', '2027-04-23T00:00Z', 18.07, 33.3, 18],
    ['Eta Aquariids', '2027-05-06T00:00Z', 22.53, -1.0, 50], ['Southern Delta Aquariids', '2027-07-30T00:00Z', 22.7, -16.4, 25],
    ['Perseids', '2027-08-13T00:00Z', 3.2, 58.0, 100], ['Orionids', '2027-10-21T00:00Z', 6.33, 15.6, 20],
    ['Leonids', '2027-11-17T00:00Z', 10.27, 21.6, 15], ['Geminids', '2027-12-14T12:00Z', 7.47, 32.2, 150]
  ];
  function events(loc, now = new Date(), count = 12) {
    const obs = observer(loc), list = [];
    let t = now;
    for (let i = 0; i < 8; i++) { const q = A.SearchMoonQuarter(t); if (q.quarter === 0 || q.quarter === 2) list.push({ kind: q.quarter ? 'fullmoon' : 'newmoon', name: q.quarter ? 'Full Moon' : 'New Moon', date: q.time.date }); t = new Date(q.time.date.getTime() + 864e5); }
    try { let le = A.SearchLunarEclipse(now); for (let i = 0; i < 3; i++) { const vis = horiz('Moon', le.peak.date, obs).alt > 0; list.push({ kind: 'lunar', name: (le.kind[0].toUpperCase() + le.kind.slice(1)) + ' lunar eclipse', date: le.peak.date, visible: vis }); le = A.NextLunarEclipse(le.peak); } } catch (e) {}
    try { let se = A.SearchLocalSolarEclipse(now, obs); for (let i = 0; i < 2; i++) { list.push({ kind: 'solar', name: (se.kind[0].toUpperCase() + se.kind.slice(1)) + ' solar eclipse', date: se.peak.time.date, visible: true }); se = A.NextLocalSolarEclipse(se.peak.time, obs); } } catch (e) {}
    // planets: oppositions of the outer planets, greatest elongations of Mercury and Venus (next 12 months)
    const lim = now.getTime() + 365 * 864e5;
    for (const b of ['Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']) { try { const o = A.SearchRelativeLongitude(b, 0, now); if (o && o.date.getTime() < lim) list.push({ kind: 'planet', name: b + ' opposition', date: o.date, body: b }); } catch (e) {} }
    for (const b of ['Mercury', 'Venus']) { try { const m = A.SearchMaxElongation(b, now); if (m && m.time.date.getTime() < lim) list.push({ kind: 'planet', name: b + (m.visibility === 'morning' ? ', morning star' : ', evening star'), date: m.time.date, body: b }); } catch (e) {} }
    for (const [n, iso, ra, dec, zhr] of SHOWERS) { const d = new Date(iso); if (d > now - 864e5) list.push({ kind: 'meteor', name: n, date: d, ra, dec, zhr }); }
    list.sort((a, b) => a.date - b.date);
    return list.slice(0, count).map(e => ({ ...e, score: eventScore(e, loc) }));
  }
  function eventScore(e, loc) {
    const obs = observer(loc);
    if (e.kind === 'newmoon') return 95;
    if (e.kind === 'fullmoon') return 100;
    if (e.kind === 'lunar') return e.visible ? 90 : 5;
    if (e.kind === 'solar') return 60;
    if (e.kind === 'planet') return 80;
    if (e.kind === 'meteor') {
      // radiant altitude at 02:00 local on peak night, Moon penalty
      const d = new Date(e.date); const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 22, 0));
      const alt = A.Horizon(t, obs, e.ra, e.dec, 'normal').altitude; const mi = A.Illumination('Moon', t).phase_fraction;
      const mup = horiz('Moon', t, obs).alt > 0 ? mi : 0;
      return Math.max(3, Math.round(Math.max(0, Math.sin(Math.max(0, alt) * Math.PI / 180)) * 100 * (1 - 0.6 * mup)));
    }
    return 50;
  }

  window.Sky = { A, TZ, PLACES, getLoc, setLoc, useGPS, nearest, night, weather, between, avg, score, label, clarity, seeing, dewRisk, coreNight, coreAt, events, fmtT, fmtDay, fmtHead, fmtDate, dir, horiz, observer, nightStart, phaseName, BODIES };
})();
