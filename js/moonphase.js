/* Realistic Moon phase renderer: near-side photo map (south up, as seen from Mauritius), real lunar scattering
   (Lommel-Seeliger), crisp naked-eye terminator and relief near it. Only the sunlit face is drawn. */
(function () {
  const SRC = ['assets/moon/disk_albedo.webp', 'assets/moon/disk_bump.webp'];
  const img = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; });
  const ready = Promise.all(SRC.map(img));
  const bases = {};
  function pixels(im, n) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.drawImage(im, 0, 0, n, n); return g.getImageData(0, 0, n, n).data; }
  function base(n, ims) {
    if (bases[n]) return bases[n];
    const a = pixels(ims[0], n), b = pixels(ims[1], n), N = n * n;
    const alb = new Float32Array(N), bump = new Float32Array(N);
    for (let i = 0; i < N; i++) { alb[i] = a[i * 4] / 255; bump[i] = b[i * 4] / 255; }
    // light blur of the relief map, then normals (relief shows mostly near the terminator)
    const bl = new Float32Array(N);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < n && yy < n) { s += bump[yy * n + xx]; c++; } } bl[y * n + x] = s / c; }
    const k = n * 2.2 / 100, nx = new Float32Array(N), ny = new Float32Array(N), nz = new Float32Array(N), gx = new Float32Array(N), gy = new Float32Array(N), gz = new Float32Array(N), edge = new Float32Array(N);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, X = (x + .5) / n * 2 - 1, Y = 1 - (y + .5) / n * 2, r2 = X * X + Y * Y;
      if (r2 >= 1) { edge[i] = 0; continue; }
      const Z = Math.sqrt(1 - r2); gx[i] = X; gy[i] = Y; gz[i] = Z; edge[i] = Math.min(1, (1 - Math.sqrt(r2)) * n / 2);
      const dX = (bl[y * n + Math.min(n - 1, x + 1)] - bl[y * n + Math.max(0, x - 1)]) / 2 * k, dY = -(bl[Math.min(n - 1, y + 1) * n + x] - bl[Math.max(0, y - 1) * n + x]) / 2 * k;
      let ax = X - dX * Z, ay = Y - dY * Z, az = Z; const l = Math.hypot(ax, ay, az) || 1; nx[i] = ax / l; ny[i] = ay / l; nz[i] = az / l;
    }
    return (bases[n] = { n, alb, nx, ny, nz, gx, gy, gz, edge });
  }
  // elong: Moon–Sun elongation in degrees, 0 = new, 90 = first quarter, 180 = full (Astronomy.MoonPhase)
  async function draw(canvas, elong, px) {
    const ims = await ready; const n = px <= 96 ? 96 : px <= 200 ? 200 : px <= 420 ? 420 : 768, B = base(n, ims);
    canvas.width = canvas.height = n; const g = canvas.getContext('2d'), out = g.createImageData(n, n), d = out.data;
    const e = elong * Math.PI / 180, sx = -Math.sin(e), sy = 0, sz = -Math.cos(e); // south up: mirror x
    const newMoon = elong < 8 || elong > 352, glow = .10 + .17 * (1 + Math.cos(e)) / 2; // full Earth in the Moon's sky at new Moon
    for (let i = 0; i < n * n; i++) {
      const ed = B.edge[i]; if (!ed) continue;
      const mu0 = Math.max(0, B.nx[i] * sx + B.ny[i] * sy + B.nz[i] * sz), mu = Math.max(1e-3, B.gz[i]);
      const g0 = Math.max(0, B.gx[i] * sx + B.gy[i] * sy + B.gz[i] * sz);
      let L = 2 * mu0 / (mu0 + mu) * Math.min(1, g0 * 40);
      let I = Math.pow(Math.min(1, B.alb[i] * 1.18 * L), .92); I = Math.min(1, Math.max(0, (I - .04) * 1.12));
      // night side: the background navy with a faint earthshine, light reflected by the Earth. The seas stay darker than the
      // highlands, the glow is strongest on a thin crescent, fades towards the edge and is drowned next to the bright side.
      const a = Math.min(1, L * 6), j = i * 4, lit = B.gx[i] * sx + B.gz[i] * sz, far = Math.min(1, Math.max(0, .25 - lit * .95));
      const hi = Math.pow(B.alb[i], 1.7), es = hi * glow * (.45 + .55 * Math.sqrt(mu)) * (.35 + .65 * far), k = 1 - a;
      d[j] = Math.min(255, (I * a + (2 / 255 + es * .74) * k) * 255); d[j + 1] = Math.min(255, (I * .984 * a + (13 / 255 + es * .88) * k) * 255); d[j + 2] = Math.min(255, (I * .96 * a + (28 / 255 + es * 1.12) * k) * 255); d[j + 3] = ed * 255;
    }
    g.putImageData(out, 0, 0);
    if (newMoon) { g.globalAlpha = .6; g.strokeStyle = 'rgba(196,200,210,.28)'; g.lineWidth = Math.max(1, n / 90); g.beginPath(); g.arc(n / 2, n / 2, n / 2 - g.lineWidth, 0, 7); g.stroke(); }
    return canvas;
  }
  async function url(elong, px) { const c = document.createElement('canvas'); await draw(c, elong, px); return c.toDataURL('image/png'); }
  window.MoonPhase = { draw, url, ready };
})();
