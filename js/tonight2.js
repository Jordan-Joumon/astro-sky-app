/* Astro Sky App V2 — Tonight as a dashboard: Best tonight list, community feed, notification badge */
(function () {
  const A = window.App, C = A.C, S = window.Sky, { $, $$, findText, sheet, closeSheet, go, toast } = A;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // bright Messier objects with a Hubble photo: [code, name, RA hours, Dec, mag, type]
  const DSO = [["M42", "Orion Nebula", 5.59, -5.45, 4, "Nebula"], ["M45", "Pleiades", 3.7833, 24.117, 1.2, "Star cluster"], ["M31", "Andromeda", 0.7117, 41.267, 3.4, "Galaxy"], ["M8", "Lagoon Nebula", 18.0633, -24.383, 5.8, "Nebula"], ["M7", "Ptolemy's Cluster", 17.8983, -34.817, 3.3, "Star cluster"], ["M44", "Praesepe", 8.6683, 19.983, 3.1, "Star cluster"], ["M13", "Great Hercules Cluster", 16.695, 36.467, 5.9, "Globular cluster"], ["M22", "NGC 6656", 18.6067, -23.9, 5.1, "Globular cluster"], ["M4", "NGC 6121", 16.3933, -26.533, 5.9, "Globular cluster"], ["M104", "Sombrero", 12.6667, -11.617, 8.3, "Galaxy"], ["M83", "Southern Pinwheel", 13.6167, -29.867, 7.6, "Galaxy"], ["M11", "Wild Duck Cluster", 18.8517, -6.267, 5.8, "Star cluster"], ["M20", "Trifid Nebula", 18.0433, -23.033, 8.5, "Nebula"], ["M33", "Triangulum", 1.565, 30.65, 5.7, "Galaxy"], ["M35", "NGC 2168", 6.1483, 24.333, 5.1, "Star cluster"], ["M46", "NGC 2437", 7.6967, -14.817, 6.1, "Star cluster"], ["M1", "Crab Nebula", 5.575, 22.017, 8.4, "Supernova remnant"], ["M57", "Ring Nebula", 18.8933, 33.033, 9, "Planetary nebula"], ["M27", "Dumbbell Nebula", 19.9933, 22.717, 8.1, "Planetary nebula"], ["M16", "Eagle Nebula", 18.3133, -13.783, 6, "Nebula"], ["M17", "Omega Nebula", 18.3467, -16.183, 7, "Nebula"], ["M5", "NGC 5904", 15.31, 2.083, 5.8, "Globular cluster"], ["M3", "NGC 5272", 13.7033, 28.383, 6.4, "Globular cluster"], ["M15", "NGC 7078", 21.5, 12.167, 6.4, "Globular cluster"], ["M2", "NGC 7089", 21.5583, -0.817, 6.5, "Globular cluster"], ["M55", "NGC 6809", 19.6667, -30.967, 7, "Globular cluster"], ["M24", "Milky Way patch", 18.2817, -18.483, 4.5, "Deep sky"], ["M62", "NGC 6266", 17.02, -30.117, 6.6, "Globular cluster"], ["M80", "NGC 6093", 16.2833, -22.983, 7.2, "Globular cluster"], ["M68", "NGC 4590", 12.6583, -26.75, 8.2, "Globular cluster"], ["M77", "Cetus A", 2.7117, -0.017, 8.8, "Galaxy"], ["M79", "NGC 1904", 5.4083, -24.55, 8, "Globular cluster"], ["M87", "Virgo A", 12.5133, 12.4, 8.6, "Galaxy"], ["M51", "Whirlpool", 13.4983, 47.2, 8.1, "Galaxy"], ["M81", "Bode's Galaxy", 9.9266, 69.067, 6.8, "Galaxy"], ["M82", "Cigar Galaxy", 9.93, 69.683, 8.4, "Galaxy"], ["M64", "Blackeye Galaxy", 12.945, 21.683, 8.5, "Galaxy"]];
  const NOTE = { 'Nebula': 'A cloud of glowing gas where stars are born.', 'Star cluster': 'A family of young stars born together; lovely in binoculars.', 'Globular cluster': 'A ball of hundreds of thousands of ancient stars.', 'Galaxy': 'Another galaxy, millions of light years away.', 'Planetary nebula': 'The glowing shell left by a dying Sun-like star.', 'Supernova remnant': 'The debris of an exploded star.', 'Star cloud': 'A dense patch of the Milky Way.', 'Deep sky': 'A deep-sky object from the Messier catalogue.' };
  let CREDIT = null; fetch('skymap/cat/cat.json').then(r => r.json()).then(d => { CREDIT = {}; Object.values(d.dso).forEach(r => CREDIT[r.code] = r); }).catch(() => {});
  const P_DESC = { Mercury: 'Planet · hard to catch, low near twilight', Venus: 'Planet · the brightest point after the Moon', Mars: 'Planet · the red planet', Jupiter: 'Planet · four moons in binoculars', Saturn: 'Planet · rings visible in a small telescope', Uranus: 'Planet · a faint green dot in binoculars', Neptune: 'Planet · needs a telescope' };

  function bestOf(loc, nt, raH, dec) { // highest point of a fixed object between sunset and sunrise
    if (!nt.sunset || !nt.sunrise) return null; let best = null, up = 0;
    for (let t = nt.sunset.getTime() + 3600e3; t < nt.sunrise.getTime() - 1800e3; t += 1800e3) {
      const h = S.A.Horizon(new Date(t), nt.obs, raH, dec, 'normal'); if (h.altitude >= 10) up += .5; if (!best || h.altitude > best.alt) best = { t: new Date(t), alt: h.altitude, az: h.azimuth };
    }
    if (best) best.score = Math.round(100 * Math.max(0, Math.min(1, (best.alt - 5) / 55)) * (.7 + .3 * Math.min(1, up / 4)));
    return best;
  }
  function riseSet(nt, raH, dec) {
    try { const A = S.A; A.DefineStar(A.Body.Star1, raH, dec, 1000); const t0 = new Date(nt.sunset.getTime() - 12 * 3600e3);
      const r = A.SearchRiseSet(A.Body.Star1, nt.obs, +1, t0, 1.5), st = r ? A.SearchRiseSet(A.Body.Star1, nt.obs, -1, r, 1.2) : null, hi = A.SearchHourAngle(A.Body.Star1, nt.obs, 0, r || t0);
      return { rise: r && r.date, set: st && st.date, high: hi && hi.time.date, highAlt: hi && hi.hor.altitude, highAz: hi && hi.hor.azimuth }; } catch (e) { return {}; }
  }
  function list(loc, now) {
    const nt = S.night(loc, now);
    return DSO.map(d => { const b = bestOf(loc, nt, d[2], d[3]); if (!b || b.alt < 30) return null; const rs = riseSet(nt, d[2], d[3]);
      return { kind: 'dso', code: d[0], n: d[1] ? `${d[1]} · ${d[0]}` : d[0], sub: `${d[5]} · ${/Galaxy|Globular|Planetary/.test(d[5]) ? 'binoculars' : d[4] < 4.5 ? 'naked eye' : 'binoculars'}`, type: d[5], t: b.t, score: b.score, alt: b.alt, az: b.az, rise: rs.rise, set: rs.set, high: rs.high, img: 'skymap/cat/mt/' + d[0] + '.webp', big: 'skymap/cat/m/' + d[0] + '.webp', w: 60 - d[4] * 4 + b.alt / 5 }; })
      .filter(Boolean).sort((a, b) => b.w - a.w).slice(0, 3);
  }
  function detail(x) {
    if (x.kind !== 'dso') { location.href = 'explore/#planets/' + x.n.toLowerCase(); return; }
    const R = (CREDIT && CREDIT[x.code]) || {}, cr = R.credit || 'NSF NOIRLab, ESA/Hubble';
    sheet(`<div style="border-radius:20px;overflow:hidden;margin:-4px 0 12px"><img src="${x.big || x.img}" alt="${esc(x.n)}" style="display:block;width:100%;aspect-ratio:1/1;object-fit:cover"></div>
      <h3 style="margin-bottom:2px">${esc(x.n)}</h3><p style="margin-top:0;color:#C4C8D2">${esc(x.type)} · ${esc(R.description || NOTE[x.type] || '')}</p>
      <div class="sh-row" style="display:flex;justify-content:space-between"><span>Best tonight</span><b>${S.fmtT(x.t)} · ${S.dir(x.az)} · ${Math.round(x.alt)}° high</b></div>
      <div class="sh-row" style="display:flex;justify-content:space-between"><span>How to see it</span><b>${/Galaxy|Globular|Planetary/.test(x.type) ? 'Binoculars or a telescope' : 'Binoculars, or the naked eye from a dark site'}</b></div>
      <p style="font-size:10px;color:#8D93A1;margin:10px 0 0">Photo: ${esc(cr)} · CC BY 4.0 · cropped and resized</p>
      <button class="sh-btn" data-go>Locate in Sky Map</button>`, c => { $('[data-go]', c).onclick = () => { closeSheet(); (window.openSkyMap || (u => location.href = u))('skymap/?q=' + encodeURIComponent(x.code)); }; });
  }

  const orig = C.Tonight;
  C.Tonight = async (root, q) => {
    if (orig) await orig(root, q);
    setTimeout(() => S.eventsReady && S.eventsReady(S.getLoc()), 3500); // events ready before the user opens them
    try { fillBest(root); } catch (e) { console.error('tonight best', e); }
    try { await fillFeed(root); } catch (e) { console.error('tonight feed', e); }
    try { badge(root); } catch (e) {}
  };
  function fillBest(root) {
    const h = findText(root, 'Best tonight'); if (!h) return; const box = h.closest('div').parentElement;
    const rows = $$(':scope > a', box); const proto = rows[0]; if (!proto) return; rows.forEach(r => r.remove());
    const items = list(S.getLoc(), new Date()), T = d => d ? S.fmtT(d) : '—';
    if (!items.length) { box.insertAdjacentHTML('beforeend', '<p style="font-size:12px;color:#C4C8D2;margin:10px 0">No bright deep-sky object is high tonight. Try the Sky Map search.</p>'); return; }
    items.forEach((x, i) => {
      const el = proto.cloneNode(true); el.removeAttribute('href'); el.setAttribute('role', 'button'); el.style.cursor = 'pointer'; el.style.borderTop = i ? '1px solid rgba(196,200,210,.1)' : '0';
      const im = $('img', el); im.src = x.img; im.alt = x.n;
      const bs = $$('b', el); bs[0].textContent = x.n; $('small', el).textContent = x.sub;
      if (bs[1]) bs[1].textContent = T(x.rise); if (bs[2]) bs[2].textContent = T(x.high || x.t); if (bs[3]) bs[3].textContent = T(x.set);
      const pos = [...el.children].find(c => c.tagName === 'SPAN' && /text-align:right/.test(c.getAttribute('style') || '')); if (pos) { const cl = x.score >= 60 ? '#3DD68C' : x.score >= 30 ? '#F2B544' : '#E6504D'; pos.innerHTML = `<i aria-label="Visibility score ${x.score}" style="display:inline-grid;place-items:center;min-width:32px;height:22px;border-radius:8px;font:700 12.5px 'League Spartan',Montserrat,sans-serif;background:${cl};color:#011124;margin-bottom:3px">${x.score}</i><br>${S.dir(x.az)} · ${Math.round(x.alt)}°`; }
      el.addEventListener('click', e => { e.preventDefault(); detail(x); });
      box.appendChild(el);
    });
  }
  async function fillFeed(root) {
    const h = findText(root, 'Astro') && [...root.querySelectorAll('span')].find(s => /^Astro\s+Community$/.test(s.textContent.trim())); if (!h) return; const box = h.closest('div').parentElement;
    const post = $('a[href*="Photo"]', box) || $$(':scope > a', box)[0], clear = $$(':scope > a', box).find(a => /clear-sky|ClearSky/.test(a.textContent + a.getAttribute('href')));
    if (!window.Community || !Community.latest) return;
    const { posts, reports, guest } = await Community.latest(1); const p = posts[0];
    if (post && p) {
      post.setAttribute('href', '#/Photo?id=' + p.id);
      const av = post.querySelector('span'); if (av) { if (p.av) { av.textContent = ''; av.style.backgroundImage = `url(${p.av})`; av.style.backgroundSize = 'cover'; } else av.textContent = p.ini; }
      const nm = post.querySelector('b'); nm && (nm.textContent = p.who); const sm = post.querySelector('small'); sm && (sm.textContent = (p.region ? p.region + ' · ' : '') + p.ago.replace(' ago', ''));
      const im = $('img', post); im.src = p.img; im.alt = p.caption || 'Night sky photo';
      const act = im.parentElement.nextElementSibling; if (act) { const sp = act.children; if (sp[0]) sp[0].lastChild.nodeValue = p.likes || 0; if (sp[1]) sp[1].lastChild.nodeValue = p.comments || 0; }
      const cap = $('p', post); if (cap) cap.innerHTML = `<b style="color:#FFFFFF;font-weight:600">${esc(p.first)}</b> ${esc(p.caption || 'shared a new photo')}`;
    } else if (post) { post.outerHTML = '<a href="#/Community" style="display:block;padding:20px 14px;border-radius:24px;background:rgba(196,200,210,.05);border:1px solid rgba(196,200,210,.14);color:#C4C8D2;text-decoration:none;font-size:12.5px;text-align:center">' + (guest ? 'Photos from local stargazers · <b style="color:#F09D51">sign in to see them</b>' : 'No photos shared yet · <b style="color:#F09D51">share the first one</b>') + '</a>'; }
    if (clear) { const sp = $$('span', clear)[1]; sp && (sp.textContent = reports ? `${reports} clear-sky report${reports > 1 ? 's' : ''} in the last 2 hours` : 'No sky reports yet tonight · add yours'); clear.setAttribute('href', '#/ClearSky'); }
  }
  async function badge(root) {
    const b = $('[aria-label="Notifications"] [data-badge]', root); if (!b) return;
    const n = window.Notifs ? await Notifs.count() : 0; b.textContent = n > 9 ? '9+' : n; b.style.display = n ? 'grid' : 'none';
  }
})();
