/* Astro Sky App: language. English is the written language of the code; in French this file swaps what is shown on the screen,
   using the phrases of js/fr.js. The code keeps reading the English words, so nothing else changes. English loads none of it. */
(function () {
  let L = null; try { L = JSON.parse(localStorage.getItem('astro.lang')); } catch (e) {}
  if (L !== 'fr') L = 'en'; // French is shown to those who choose it; once approved, French phones can start in French
  window.Lang = { now: L, fr: L === 'fr', set(l) { try { localStorage.setItem('astro.lang', JSON.stringify(l)); } catch (e) {} if (l !== L) location.reload(); }, t: s => s, clean: s => s };
  if (L !== 'fr') return;
  document.documentElement.lang = 'fr';

  // ---------- phrases ----------
  const DAY = { mon: 'lun.', tue: 'mar.', wed: 'mer.', thu: 'jeu.', fri: 'ven.', sat: 'sam.', sun: 'dim.' }, DAYL = { mon: 'lundi', tue: 'mardi', wed: 'mercredi', thu: 'jeudi', fri: 'vendredi', sat: 'samedi', sun: 'dimanche' };
  const MO = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], MOL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const MI = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const mon = m => { const i = MI.indexOf(m.slice(0, 3).toLowerCase()); return m.replace('.', '').length > 4 || /^(may|june|july)$/i.test(m) ? MOL[i] : MO[i]; }, day = w => (w.length > 4 ? DAYL : DAY)[w.slice(0, 3).toLowerCase()];
  const W = '(?:Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)', M = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
  const rT = '\\d{1,2}(?::\\d\\d)? (?:am|pm)', rD = `(?:${W},? )?\\d{1,2} ${M}(?: \\d{4})?|${W} \\d{1,2}|${M} \\d{4}`, rN = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?', rB = '(?:Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune)';
  const NB = '\u00a0', PL = { Mercury: 'Mercure', Venus: 'Vénus', Saturn: 'Saturne' };
  const time = s => s.replace(/^(\d{1,2})(?::(\d\d))? (am|pm)$/i, (_, h, m, p) => (+h % 12 + (/pm/i.test(p) ? 12 : 0)) + NB + 'h' + (m ? NB + m : ''));
  const date = s => { const m = s.match(new RegExp(`^(?:(${W}),?)? ?(?:(\\d{1,2})(?: |$))?(?:(${M}))?(?: (\\d{4}))?$`)); return m ? [m[1] && day(m[1]), m[2] && (m[2] === '1' ? '1er' : m[2]), m[3] && mon(m[3]), m[4]].filter(Boolean).join(' ') : s; };
  const num = s => s.replace(/,(?=\d{3})/g, NB).replace('.', ',');
  const TOK = new RegExp(`\\b(${rT})\\b|\\b(${rD})\\b|(${rN})|\\b(${rB})\\b`, 'g');
  const lock = (s, out) => s.replace(TOK, (x, t, d, n, b) => { const k = t ? 't' : d ? 'd' : n ? 'n' : 'b'; out && out.push([k, t ? time(x) : d ? date(x) : n ? num(x) : PL[x] || x]); return `{${k}}`; });
  const tidy = s => s.replace(/\b(d)e (Uranus|avril|août|octobre)/g, '$1’$2').replace(/\ble (août|avril|octobre)\b/g, '$1').replace(/ ([?!:;%»])/g, NB + '$1').replace(/(\d)%/g, '$1' + NB + '%').replace(/« /g, '«' + NB).replace(/'/g, '’').replace(/([a-zéû])\.\.(?!\.)/g, '$1.');
  const EX = new Map(), LO = new Map(), PAT = []; let ready = false;
  const RX = { t: `(${rT})`, d: `(${rD})`, n: `(${rN})`, b: `(${rB})`, '*': '(.+?)' };
  function load() {
    ready = true;
    for (const l of (window.FR_TEXT || '').split('\n')) { const i = l.indexOf('|'); if (i < 1) continue; const k = l.slice(0, i), v = l.slice(i + 1);
      EX.set(k, v); const kk = /\{\*\}/.test(k) ? null : lock(k); if (kk && kk !== k && !EX.has(kk) && /\{[tdnb]\}/.test(v)) EX.set(kk, v); LO.set(k.toLowerCase(), v);
      if (/\{\*\}/.test(k)) PAT.push([new RegExp('^' + k.split(/(\{[tdnb*]\})/).map(p => /^\{.\}$/.test(p) ? RX[p[1]] : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('') + '$'), v, [...k.matchAll(/\{([tdnb*])\}/g)].map(x => x[1]), k.replace(/\{.\}/g, '').length]); }
    PAT.sort((a, b) => b[3] - a[3]);
  }
  // {1}, {2}: a value by its place in the English phrase; {t} {d} {n} {b} {*}: the next one of that kind
  const fill = (v, vals) => { const left = vals.map(x => x.slice()); return v.replace(/\{([tdnb*]|\d)\}/g, (x, k) => { if (/\d/.test(k)) return (vals[k - 1] || ['', ''])[1]; const i = left.findIndex(y => y && y[0] === k); if (i < 0) return x; const r = left[i][1]; left[i] = null; return r; }); };
  const cap = s => s && s[0].toUpperCase() + s.slice(1), low = s => s && s[0].toLowerCase() + s.slice(1);
  const memo = new Map(), missed = window.__miss = new Map();
  function look(s) {
    if (EX.has(s)) return EX.get(s);
    const vals = [], k = lock(s, vals); if (k !== s && EX.has(k)) return fill(EX.get(k), vals);
    if (/^(\{[tdn]\}|[^A-Za-zÀ-ÿ{}])+$/.test(k) || /^(\{n\}|[^A-Za-z{}])+ ?(km|km\/h|mm|min|h|s|g|M|MB|°C)?$/.test(k) || /^\{b\}$/.test(k)) { const r = fill(k, vals); return k === '{d}' && /^(janv|févr|mars|avr|mai|jui|août|sept|oct|nov|déc)[^.]* \d{4}$/.test(r) ? cap(r) : r; }
    const lo = s.toLowerCase(); if (LO.has(lo)) { const v = LO.get(lo); return s === s.toUpperCase() && /[A-Z]{2}/.test(s) ? v.toUpperCase() : s[0] === lo[0] ? low(v) : cap(v); }
    const pat = (min, max) => { for (const [re, v, kinds, n] of PAT) { if (n < min || n >= max) continue; const m = s.match(re); if (!m) continue; return fill(v, kinds.map((q, i) => { const x = m[i + 1]; let y = q === 't' ? time(x) : q === 'd' ? date(x) : q === 'n' ? num(x) : q === 'b' ? PL[x] || x : tr(x); if (q === '*' && MOL.includes(low(y).split(' ')[0])) y = low(y); return [q, y]; })); } return null; };
    const one = pat(9, 1e9); if (one != null) return one;
    for (const sep of [' · ', '. ', ', ', ' – ']) if (s.includes(sep)) { const p = s.split(sep), q = p.map(x => look(x)); if (q.some(x => x != null) && (sep !== ', ' && sep !== ' – ' || q.every(x => x != null) || (sep === ', ' && s.length < 70 && (q[0] != null || q[q.length - 1] != null)))) return p.map((x, i) => q[i] != null ? q[i] : (note(x), rough(x))).join(sep); }
    return pat(0, 9);
  }
  const rough = s => lock(s, []) === s ? s : (() => { const v = []; const k = s.replace(TOK, (x, t, d) => t ? time(x) : d ? date(x) : x); return k; })();
  const OKM = /^(\W*[A-Z]{1,3}\W*|km|\W*\d+ (min|h) \d+ (s|min))$/, note = s => { if (!OKM.test(s) && /[A-Za-z]{2}/.test(s)) missed.set(s, (missed.get(s) || 0) + 1); };
  function tr(s) {
    if (!ready) load(); if (memo.has(s)) return memo.get(s);
    let c = s.replace(/[\u00a0\s]+/g, ' '); const a = c.match(/^[ ·]*/)[0], z = c.length > a.length ? c.match(/ *$/)[0] : ''; let k = c.slice(a.length).trim(); if (!k) return s;
    k = k.replace(/\b(\d{1,2}(?::\d\d)?) – (\d{1,2}(?::\d\d)? (am|pm))\b/g, '$1 $3 – $2'); // "9:00 – 11:00 pm"
    let v = look(k); if (v == null) { note(k); v = rough(k); if (v === k) v = null; }
    const r = v == null ? s : a + tidy(v) + z; if (memo.size > 6000) memo.clear(); memo.set(s, r); return r;
  }
  // one English word, two French ones: decided by the words around it
  const CTX = [[/(Mon(?!th)|Tue|Wed|Thu|Fri|Sat(?!u))/, { Sun: 'dim.' }], [/Seeing/, { Good: 'Faible', Fair: 'Moyenne', Poor: 'Forte' }], [/Middle/, { Low: 'Bas', High: 'Hauts' }], [/All.*Meteors/, { All: 'Tous' }], [/^\s*Astro\s*Community\s*$/, { Community: 'Community' }],
    [/NewFirst|First.*Last/, { First: '1er', Last: 'Dern.' }], [/Check/, { tonight: 'votre soirée' }], [/Correct it/, { 'Delete it': 'Les supprimer' }], [/^Moon\d+% lit$/, s => s.replace(/(\d+)% lit/, '$1' + NB + '%')]], TIGHT = { 'Best time': 'Au mieux', 'Best tonight': 'Au mieux' };
  function inCtx(n, s) { if (TIGHT[s] && n.parentElement.closest('.t-best,.sh-row')) return TIGHT[s]; for (const [re, m] of CTX) if (typeof m === 'function' ? /lit$/.test(s) : m[s]) { let e = n.parentElement; for (let i = 0; i < 4 && e; i++, e = e.parentElement) { const t = text(e); if (t.length > 420) break; if (re.test(t)) return typeof m === 'function' ? m(s) : m[s]; } } return null; }

  // ---------- screen ----------
  const cd = Object.getOwnPropertyDescriptor(CharacterData.prototype, 'data'), raw = n => cd.get.call(n), put = (n, v) => cd.set.call(n, v);
  const tcd = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
  const SKIP = '[translate=no],script,style,textarea,noscript,[data-user],.th-t,.th-b,.f-r b', ATTR = ['aria-label', 'placeholder', 'title', 'alt'];
  const clear = n => { if (n.__en != null) { delete n.__en; delete n.__fr; delete n.nodeValue; delete n.data; delete n.textContent; } };
  function node(n) {
    const v = raw(n); if (n.__fr === v) return; if (n.__en != null) clear(n); if (!/[A-Za-z\d]/.test(v) || !n.parentElement || n.parentElement.closest(SKIP)) return;
    const w = v.trim(), f = (w.length < 13 && inCtx(n, w)) || tr(v); if (f === v) return;
    n.__en = v; n.__fr = f; put(n, f); const d = { configurable: true, get: () => n.__en, set: x => { clear(n); put(n, x == null ? '' : String(x)); } };
    Object.defineProperties(n, { nodeValue: d, data: d, textContent: d });
  }
  function attr(el, a) {
    const v = el.getAttribute(a); if (!v || (el.__a && el.__a[a] && el.__a[a][1] === v)) return; if (!/[A-Za-z]/.test(v) || el.closest('[data-user]')) return;
    const f = tr(v); if (f === v) { if (a === 'aria-label' && el.dataset.en) delete el.dataset.en; return; }
    (el.__a = el.__a || {})[a] = [v, f]; if (a === 'aria-label') el.setAttribute('data-en', v); el.setAttribute(a, f);
  }
  function walk(r) {
    if (r.nodeType === 3) return node(r); if (r.nodeType !== 1) return;
    const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let n; const l = []; while ((n = w.nextNode())) l.push(n); l.forEach(node);
    ATTR.forEach(a => { if (r.hasAttribute(a)) attr(r, a); }); r.querySelectorAll('[aria-label],[placeholder],[title],[alt]').forEach(e => ATTR.forEach(a => e.hasAttribute(a) && attr(e, a)));
  }
  const text = e => { let s = ''; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) s += n.__en != null ? n.__en : raw(n); return s; };
  Object.defineProperty(Node.prototype, 'textContent', { configurable: true, enumerable: true, set: tcd.set, get() { return this.nodeType === 1 || this.nodeType === 11 ? text(this) : tcd.get.call(this); } });
  const cn = Node.prototype.cloneNode; Node.prototype.cloneNode = function (deep) { // copies start again from the English
    const c = cn.call(this, deep), fix = (a, b) => { if (a.nodeType === 3) { if (a.__en != null) put(b, a.__en); return; } if (a.__a) for (const k in a.__a) b.setAttribute(k, a.__a[k][0]); if (deep) for (let x = a.firstChild, y = b.firstChild; x && y; x = x.nextSibling, y = y.nextSibling) fix(x, y); };
    fix(this, c); return c; };
  const sel = s => typeof s === 'string' && s.includes('[aria-label') ? s.replace(/\[aria-label([$^*]?=(?:"[^"]*"|[^\]]*))\]/g, ':is([aria-label$1],[data-en$1])') : s;
  [Element.prototype, Document.prototype, DocumentFragment.prototype].forEach(P => ['querySelector', 'querySelectorAll', 'closest', 'matches'].forEach(k => { const f = P[k]; if (f) P[k] = function (s) { return f.call(this, sel(s)); }; }));
  const X = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype; if (X) ['fillText', 'strokeText', 'measureText'].forEach(k => { const f = X[k]; X[k] = function (s, ...r) { return f.call(this, typeof s === 'string' && !this.__raw ? tr(s) : s, ...r); }; });
  const mo = new MutationObserver(ms => { for (const m of ms) { if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'characterData') node(m.target); else attr(m.target, m.attributeName); } });
  mo.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
  Object.assign(window.Lang, { t: tr, walk });
  const here = document.currentScript ? document.currentScript.src : 'js/i18n.js'; document.write('<script src="' + here.replace(/i18n\.js.*$/, 'fr.js') + '"><\/script>');
})();
