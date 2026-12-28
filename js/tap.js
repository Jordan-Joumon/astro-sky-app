/* Tap areas: every small button or link reacts on up to 44 x 44 px, without changing how it looks.
   The extra area is invisible, and stops half way to the next button so two buttons never compete. */
(function () {
  const MIN = 44, SEL = 'a[href],button,[role=button],[role=link],[role=switch],[role=tab],input,select,textarea,label,[data-id]';
  const css = document.createElement('style');
  css.textContent = '.tapx{position:relative}.tapx::after{content:"";position:absolute;left:var(--tl);right:var(--tr);top:var(--tt);bottom:var(--tb);background:transparent;border-radius:0}';
  document.head.appendChild(css);
  const seen = e => { const r = e.getBoundingClientRect(); return r.width && r.height ? r : null; };
  function run(root) {
    const all = [...(root || document).querySelectorAll(SEL)].map(e => ({ e, r: seen(e) })).filter(x => x.r);
    const set = [];
    all.forEach(({ e, r }) => {
      if (!/^(A|BUTTON)$/.test(e.tagName) && !/button|switch|tab/.test(e.getAttribute('role') || '')) return;
      if (e.dataset.notap !== undefined || (r.width >= MIN && r.height >= MIN)) return;
      const nx = Math.max(0, (MIN - r.width) / 2), ny = Math.max(0, (MIN - r.height) / 2), m = { l: nx, r: nx, t: ny, b: ny };
      all.forEach(({ e: o, r: q }) => {
        if (o === e || o.contains(e) || e.contains(o)) return;
        const L = r.left - q.right, R = q.left - r.right, T = r.top - q.bottom, B = q.top - r.bottom, dx = Math.max(L, R), dy = Math.max(T, B);
        if (dx < 0 && dy < 0 || dx > MIN || dy > MIN) return;
        if (dx >= dy) { const k = L > R ? 'l' : 'r'; m[k] = Math.min(m[k], dx / 2); } else { const k = T > B ? 't' : 'b'; m[k] = Math.min(m[k], dy / 2); }
      });
      m.l += e.clientLeft; m.r += e.clientLeft; m.t += e.clientTop; m.b += e.clientTop; // the border is part of the button
      set.push([e, m]);
    });
    set.forEach(([e, m]) => { const k = [m.l, m.r, m.t, m.b].map(v => v.toFixed(1)).join(); if (e.__tap === k) return; e.__tap = k; // measured first, written after, so the page is laid out only once
      if (!e.classList.contains('tapx')) { const c = getComputedStyle(e); if (c.overflow !== 'visible' || getComputedStyle(e, '::after').content !== 'none') return; if (c.position !== 'static') e.style.position = c.position; e.classList.add('tapx'); }
      e.style.setProperty('--tl', -m.l.toFixed(1) + 'px'); e.style.setProperty('--tr', -m.r.toFixed(1) + 'px'); e.style.setProperty('--tt', -m.t.toFixed(1) + 'px'); e.style.setProperty('--tb', -m.b.toFixed(1) + 'px');
    });
  }
  // again when the content of the page changes (screens, lists, forecasts, pop-ups)
  let t = 0; const later = () => { if (t) return; t = setTimeout(() => { t = 0; run(); }, 500); }; // at most twice a second, also on pages that never stop moving
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); addEventListener('resize', later); addEventListener('load', later); later();
  window.TapAreas = run;
})();
