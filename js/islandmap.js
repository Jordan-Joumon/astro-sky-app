/* Astro Sky App V2 — real maps of Mauritius and Rodrigues.
   Base map: OpenFreeMap vector tiles (© OpenMapTiles, data © OpenStreetMap contributors, ODbL), restyled in Astro navy.
   Light pollution layer: modelled zenith sky brightness computed from NASA Black Marble night lights, year 2025
   (yearly file VNP46A4 for Mauritius; average of the 365 NOAA-20 nights for Rodrigues, which the yearly file leaves empty). Rendering: MapLibre GL JS (BSD-3-Clause). */
(function () {
  const ISL = {
    mru: { name: 'Mauritius', bounds: [[57.29, -20.54], [57.81, -19.96]] },
    rod: { name: 'Rodrigues', bounds: [[63.32, -19.77], [63.50, -19.65]] }
  };
  let libP = null, styleP = null, gridP = null;
  function lib() {
    if (window.maplibregl) return Promise.resolve(window.maplibregl);
    return libP || (libP = new Promise((res, rej) => {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'js/vendor/maplibre-gl.css'; document.head.appendChild(l);
      const s = document.createElement('script'); s.src = 'js/vendor/maplibre-gl.js'; s.onload = () => res(window.maplibregl); s.onerror = rej; document.head.appendChild(s);
    }));
  }
  const NAVY = '#011124', LAND = '#0C2340', LAND2 = '#10294A', SILVER = '#C4C8D2';
  function brandStyle() {
    return styleP || (styleP = fetch('https://tiles.openfreemap.org/styles/dark').then(r => r.json()).then(st => {
      st.layers = st.layers.filter(l => !/aeroway|railway|road_oneway|boundary_country_z0|place_country|place_state|place_continent|ne2_shaded/.test(l.id));
      for (const l of st.layers) {
        const p = l.paint || (l.paint = {}), id = l.id;
        if (id === 'background') p['background-color'] = LAND;
        else if (id === 'water' || id === 'waterway') { p[l.type + '-color'] = NAVY; }
        else if (/landcover|landuse/.test(id)) { p['fill-color'] = LAND2; p['fill-opacity'] = 0.6; }
        else if (id === 'building') { p['fill-color'] = '#132D52'; p['fill-outline-color'] = '#173560'; }
        else if (l.type === 'line' && /highway|road|path/.test(id)) { p['line-color'] = /motorway|major/.test(id) ? 'rgba(196,200,210,.34)' : 'rgba(196,200,210,.16)'; if (p['line-dasharray'] && /casing/.test(id)) delete p['line-dasharray']; }
        else if (l.type === 'line' && /boundary/.test(id)) p['line-color'] = 'rgba(196,200,210,.18)';
        if (l.type === 'symbol') {
          p['text-color'] = /water/.test(id) ? 'rgba(196,200,210,.45)' : /highway/.test(id) ? 'rgba(196,200,210,.55)' : /city|town/.test(id) ? '#FFFFFF' : SILVER;
          p['text-halo-color'] = 'rgba(1,17,36,.9)'; p['text-halo-width'] = 1.4; p['text-halo-blur'] = 0.5;
          if (/place_(village|suburb|other)/.test(id)) l.minzoom = Math.max(l.minzoom || 0, 10.5);
        }
      }
      return st;
    }));
  }
  function grid() {
    return gridP || (gridP = fetch('assets/lp/grid.json?v=2025').then(r => r.json()).then(g => {
      for (const k in g) { const s = atob(g[k].d), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); g[k].a = a; }
      return g;
    }));
  }
  // Web-Mercator lookup in the modelled grid → sky brightness in mag/arcsec² (stored as (22 - value) × 60)
  const my = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
  async function sqmAt(lat, lon) {
    const g = await grid(), k = lon > 60 ? 'rod' : 'mru', t = g[k]; const [w, s, e, n] = t.b;
    const fx = (lon - w) / (e - w), fy = (my(n) - my(lat)) / (my(n) - my(s));
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return null;
    return t.a[Math.min(t.h - 1, Math.floor(fy * t.h)) * t.w + Math.min(t.w - 1, Math.floor(fx * t.w))] / -60 + 22;
  }
  async function bortleAt(lat, lon) { const q = await sqmAt(lat, lon); return q == null ? null : window.Sky.bortleOf(q); }
  const RAMP = 'linear-gradient(90deg,#1E3C78 0%,#1E5AC8 12%,#28AA5A 30%,#E1D73C 48%,#F09D51 62%,#E63C32 76%,#DC3CAA 88%,#FFEBEB 100%)';

  // keep the attribution as a small (i) that opens on tap, never covering the map at load
  const $$attr = host => setTimeout(() => { const a = host.querySelector('.maplibregl-ctrl-attrib'); a && a.classList.remove('maplibregl-compact-show'); a && a.removeAttribute('open'); }, 60);
  async function create(frame, opts = {}) {
    const ml = await lib(), style = await brandStyle();
    const host = document.createElement('div'); host.className = 'isl-map';
    host.style.cssText = 'position:absolute;inset:0;z-index:0;background:' + NAVY;
    frame.insertBefore(host, frame.firstChild); frame.style.border = '1px solid rgba(196,200,210,.16)';
    const map = new ml.Map({ container: host, style, bounds: ISL[opts.island || 'mru'].bounds, fitBoundsOptions: { padding: 18 },
      attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 15.5, minZoom: 7, cooperativeGestures: false, renderWorldCopies: false });
    map.touchZoomRotate.disableRotation();
    map.addControl(new ml.AttributionControl({ compact: true, customAttribution: opts.lp ? 'Night lights: NASA Black Marble 2025' : '' }), 'bottom-left');
    await new Promise(r => map.loaded() ? r() : map.once('load', r));
    $$attr(host);
    if (opts.lp) {
      const g = await grid(); const before = style.layers.find(l => l.type === 'symbol') || {};
      for (const k of ['mru', 'rod']) { const [w, s, e, n] = g[k].b;
        map.addSource('lp-' + k, { type: 'image', url: `assets/lp/lp_${k}.png?v=2025b`, coordinates: [[w, n], [e, n], [e, s], [w, s]] });
        map.addLayer({ id: 'lp-' + k, type: 'raster', source: 'lp-' + k, paint: { 'raster-opacity': 0.88, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } }, before.id); }
    }
    const api = {
      map, host,
      island(k) { map.fitBounds(ISL[k].bounds, { padding: 18, duration: 700 }); },
      zoom(d) { map.easeTo({ zoom: map.getZoom() + d, duration: 300 }); },
      fly(lat, lon, z = 12) { map.flyTo({ center: [lon, lat], zoom: z, duration: 900 }); },
      me: null,
      setMe(lat, lon) { if (!api.me) { const el = document.createElement('div'); el.style.cssText = 'width:14px;height:14px;border-radius:50%;background:#F09D51;border:2px solid #fff;box-shadow:0 0 0 6px rgba(240,157,81,.25)'; api.me = new ml.Marker({ element: el }).setLngLat([lon, lat]).addTo(map); } else api.me.setLngLat([lon, lat]); },
      marker(lat, lon, el, onTap) { const lab = el.getAttribute('aria-label'); const m = new ml.Marker({ element: el }).setLngLat([lon, lat]).addTo(map); if (lab) el.setAttribute('aria-label', lab); if (onTap) el.addEventListener('click', e => { e.stopPropagation(); onTap(); }); return m; }
    };
    return api;
  }
  // colour of a Bortle class, the same as the legend and the layer
  const STOPS = RAMP.match(/#\w{6} \d+/g).map(x => [+x.slice(8), [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16))]);
  const colorAt = b => { const p = Math.max(0, Math.min(100, (b - 1) * 12.5)); let i = STOPS.findIndex(s => s[0] >= p); if (i < 1) i = 1; const [p0, c0] = STOPS[i - 1], [p1, c1] = STOPS[i], k = (p - p0) / (p1 - p0); return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k)).join(',')})`; };
  window.IslandMap = { create, bortleAt, sqmAt, ISL, RAMP, colorAt };
})();
