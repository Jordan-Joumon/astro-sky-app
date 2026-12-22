/* Overnight preview arc for the Tonight screen: sunset on the left, sunrise on the right, hours along the night. */
(function () {
  const C = 160, Y = 150, R = 128;
  const pt = (f, r = R) => { const a = Math.PI * (1 - f); return [C + r * Math.cos(a), Y - r * Math.sin(a)]; };
  const arc = (f0, f1, st, w, extra = '') => { f0 = Math.max(0, Math.min(1, f0)); f1 = Math.max(0, Math.min(1, f1)); if (f1 - f0 < .002) return ''; const [x0, y0] = pt(f0), [x1, y1] = pt(f1); return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${st}" stroke-width="${w}" stroke-linecap="round"${extra}/>`; };
  // times are Date objects; tzh: local offset hours for the hour labels
  function svg({ sunset, sunrise, darkS, darkE, best, now, tzh = 4 }) {
    const t0 = +sunset, t1 = +sunrise, f = t => (+t - t0) / (t1 - t0);
    let s = `<svg width="320" height="160" viewBox="0 0 320 160" aria-hidden="true" style="overflow:visible">`;
    s += `<line x1="18" y1="${Y}" x2="302" y2="${Y}" stroke="rgba(196,200,210,.18)" stroke-width="1" stroke-dasharray="2 4"/>`;
    s += arc(0, 1, 'rgba(196,200,210,.16)', 2);
    if (darkS && darkE) s += arc(f(darkS), f(darkE), 'rgba(196,200,210,.42)', 2);
    if (best && best[0] && best[1]) s += arc(f(best[0]), f(best[1]), '#F09D51', 4, ' pathLength="100" class="draw"');
    // hour ticks every 2 h
    const h0 = Math.ceil((t0 + tzh * 3600e3) / 3600e3);
    for (let h = h0; (h * 3600e3 - tzh * 3600e3) < t1; h++) {
      const t = h * 3600e3 - tzh * 3600e3, hh = ((h % 24) + 24) % 24; if (hh % 2) continue; const k = f(t); if (k < .06 || k > .94) continue;
      const [a, b] = pt(k, R + 3), [c, d] = pt(k, R + 8), [lx, ly] = pt(k, R + 18);
      s += `<line x1="${a.toFixed(1)}" y1="${b.toFixed(1)}" x2="${c.toFixed(1)}" y2="${d.toFixed(1)}" stroke="rgba(196,200,210,.45)" stroke-width="1"/>`;
      s += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" fill="#8D93A1" font-size="9.5" font-family="Montserrat" font-weight="500">${String(hh).padStart(2, '0')}h</text>`;
    }
    // ends: sunset and sunrise
    s += `<circle cx="${C - R}" cy="${Y}" r="3" fill="#F09D51"/><circle cx="${C + R}" cy="${Y}" r="3" fill="#C4C8D2"/>`;
    // now
    if (now && +now > t0 && +now < t1) {
      const [x, y] = pt(f(now)), [lx, ly] = pt(f(now), R - 17);
      s += `<circle class="pulse" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="#F09D51" opacity=".5" style="transform-origin:${x.toFixed(1)}px ${y.toFixed(1)}px"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5" fill="#FFFFFF" stroke="#F09D51" stroke-width="3"/>`;
      s += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" fill="#FFFFFF" font-size="9.5" font-family="Montserrat" font-weight="700" letter-spacing=".08em">NOW</text>`;
    }
    return s + '</svg>';
  }
  window.NightArc = { svg };
  if (typeof module !== 'undefined') module.exports = { svg };
})();
