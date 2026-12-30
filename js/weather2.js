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
  A.wx2 = { hourQ, goodRh, goodWind, goodSeeing, goodDew };

  const INFO = {
    Seeing: ['Seeing', 'How steady the air is. Steady air keeps stars sharp and planets detailed in a telescope; turbulent air makes them shimmer. Green is steady.'],
    Clarity: ['Clarity', 'How transparent the sky is tonight, from cloud, humidity and haze. High clarity shows faint stars and the Milky Way. 80 or more is excellent.'],
    Humidity: ['Humidity', 'Moisture in the air overnight. Below about 60% the sky stays crisp; above 85% expect haze and dew on lenses.'],
    Wind: ['Wind', 'Average wind speed overnight in km/h. Under 5 km/h is ideal for telescopes and long photo exposures; strong wind shakes tripods.'],
    Dew: ['Dew risk', 'Chance of dew forming on lenses and mirrors, from the gap between air temperature and dew point. Low is good; on High nights bring a cloth or a lens heater.'],
    Best: ['Best hours', 'Each part of the ring is one hour, from 6 pm to 6 am. Green is a good hour (80% or more), amber is fair, red is poor. The white dot is now.']
  };
  A.wxInfo = INFO;
})();
