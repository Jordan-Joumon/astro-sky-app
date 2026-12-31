/* Astro Sky App V2 — Astro Community, accounts and privacy controls (Supabase project "Astro Sky App") */
(function () {
  const SB_URL = 'https://qvslfxbmoldfvrxurpeo.supabase.co';
  const SB_KEY = 'sb_publishable_rKLwiEaiIYW8KhdMeeea8Q_WrqYM8P9';
  const A = window.App, S = window.Sky, { $, $$, txt, findText, textNodes, toast, sheet, closeSheet, go, store, C } = A;
  const tok = location.hash.match(/#((?:access_token|error|error_code|error_description)=.*)$/); // link opened from an email
  if (tok && location.hash.startsWith('#/')) history.replaceState(null, '', location.pathname + location.search + '#' + tok[1]);
  const th = new URLSearchParams(location.search), hash = th.get('token_hash'), hType = th.get('type'); if (hash) history.replaceState(null, '', location.pathname + location.hash);
  const fromMail = tok ? Object.fromEntries(new URLSearchParams(tok[1])) : null;
  const keep = store.get('keep', true);
  const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, storage: keep ? localStorage : sessionStorage, storageKey: 'astro.auth' } });
  const pub = (bucket, path) => path ? `${SB_URL}/storage/v1/object/public/${bucket}/${path}` : null;
  let me = null, myProfile = null;

  async function session() { const { data } = await sb.auth.getSession(); me = data.session ? data.session.user : null; return me; }
  async function profile(force) { if (!me) return null; if (myProfile && myProfile.id === me.id && !force) return myProfile; const { data } = await sb.rpc('my_profile').maybeSingle(); myProfile = data; return data; }
  const PUB = 'id,full_name,username,region,bio,avatar_path,cover_path,facebook_url,instagram_url,tiktok_url,show_region,created_at'; // what members may see of each other
  async function needAuth() { if (await session()) return true; location.replace('#/SignIn?next=' + encodeURIComponent(here())); return false; }
  const here = () => (location.hash.match(/^#\/(\w+(?:\?[\w=&%.-]*)?)$/) || [])[1] || 'Community';
  const goNext = (n, d) => { location.hash = '#/' + (/^\w+(\?[\w=&%.-]*)?$/.test(n || '') ? n : d); };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const why = e => !navigator.onLine || /fetch|network|timeout/i.test((e && e.message) || '') ? 'No connection. Try again.' : 'That did not work. Try again.' + (e && (e.code || e.statusCode || e.status) ? ` (${e.code || e.statusCode || e.status})` : '');
  // keep the design samples hidden until the real content is in place, and show a clear note when there is none
  function missing(root, title, text) {
    const sd = $('[aria-label="Send"]', root); sd && sd.parentElement.remove(); $$('.fin', root).forEach(e => e.remove());
    const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:20px;right:20px;top:200px;text-align:center';
    d.innerHTML = `<div style="font:600 20px 'League Spartan',sans-serif">${esc(title)}</div><p style="color:#C4C8D2;font-size:13px;line-height:1.5;margin:8px 0 14px">${esc(text)}</p><button class="sh-btn" style="max-width:220px;margin:0 auto">Try again</button>`;
    $('button', d).onclick = () => A.route(); root.appendChild(d);
  }
  // place blocks one under the other, whatever the length of the text
  function stack(root, els, gaps) {
    els = els.filter(Boolean); const lay = () => { if (!root.isConnected) return; for (let i = 1; i < els.length; i++) { const p = els[i - 1]; els[i].style.top = p.offsetTop + p.offsetHeight + (gaps[i - 1] == null ? 16 : gaps[i - 1]) + 'px'; } A.fit && A.fit(root); };
    lay(); if (window.ResizeObserver) { const ro = new ResizeObserver(() => root.isConnected ? lay() : ro.disconnect()); els.forEach(e => ro.observe(e)); }
  }
  // Facebook, Instagram and TikTok: accept a link or a name, keep only a safe https link of that network
  const NET = { facebook_url: ['facebook.com', /(^|\.)(facebook|fb)\.com$/i, ''], instagram_url: ['instagram.com', /(^|\.)instagram\.com$/i, ''], tiktok_url: ['tiktok.com', /(^|\.)tiktok\.com$/i, '@'] };
  function netUrl(field, v) {
    v = (v || '').trim(); if (!v) return null; const [host, ok, at] = NET[field];
    if (/^@?[\w.-]+$/.test(v) && !/\.com$/i.test(v)) return `https://www.${host}/${at}${v.replace(/^@/, '')}`;
    try { const u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v); if (!ok.test(u.hostname)) return undefined; u.protocol = 'https:'; return u.href; } catch (e) { return undefined; }
  }
  const initials = n => (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const shortName = n => { const p = (n || 'Member').trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[p.length - 1][0] + '.' : p[0]; };
  const ago = d => { const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 60e3)); return m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d'; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  async function profilesOf(ids) { ids = [...new Set(ids)].filter(Boolean); if (!ids.length) return {}; const { data } = await sb.from('profiles').select('id,full_name,username,region,avatar_path,show_region').in('id', ids); return Object.fromEntries((data || []).map(p => [p.id, p])); }
  async function blockedIds() { if (!me) return new Set(); const { data } = await sb.from('blocks').select('blocked_id').eq('blocker_id', me.id); return new Set((data || []).map(b => b.blocked_id)); }
  function avatar(el, p) { if (!el) return; if (p && p.avatar_path) { el.textContent = ''; el.style.backgroundImage = `url(${pub('avatars', p.avatar_path)})`; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center'; } else el.textContent = initials(p && p.full_name); }
  const region = p => p && p.show_region !== false && p.region ? p.region : 'Mauritius';

  // ---------- images: shrink before upload (max 2048 px JPEG) ----------
  const badPhoto = f => new Error(`This photo could not be opened (${((f && f.type) || 'unknown type').replace('image/', '')}, ${(((f && f.size) || 0) / 1048576).toFixed(1)} MB). Try another one, or take it with the camera.`);
  async function shrink(file, max = 2048, q = 0.85) {
    let im = null; try { im = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { /* older browsers: use an image element */ }
    if (!im) { const u = URL.createObjectURL(file); try { im = await new Promise((res, rej) => { const x = new Image(); x.onload = () => res(x); x.onerror = () => rej(badPhoto(file)); x.src = u; }); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } }
    const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close && im.close();
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (!b) throw badPhoto(file); return b;
  }

  // ---------- sign in / sign up ----------
  function makeInput(root, label, sample, type, name, auto) {
    const el = findText(root, sample); if (!el) return null;
    const i = document.createElement('input'); i.type = type; i.name = name; i.placeholder = { 'anais.r@email.com': 'you@email.com', 'Anaïs Rivière': 'Your name' }[sample] || (sample.startsWith('•') ? 'Your password' : sample); if (auto) i.autocomplete = auto;
    Object.assign(i.style, { background: 'transparent', border: '0', outline: 'none', color: '#fff', font: 'inherit', width: '100%', padding: '0', margin: '0' });
    el.replaceWith(i);
    if (type === 'password') { // the eye shows or hides what is typed
      const box = i.closest('label') || i.parentElement.parentElement, old = [...box.children].reverse().find(x => x.tagName === 'svg');
      const w = document.createElement('button'); w.type = 'button'; w.className = 'pw-eye'; const draw = () => { const sh = i.type === 'text'; w.setAttribute('aria-label', sh ? 'Hide password' : 'Show password'); w.setAttribute('aria-pressed', sh); w.classList.toggle('on', sh); };
      if (box.tagName === 'LABEL') { const d = document.createElement('div'); d.setAttribute('style', box.getAttribute('style')); d.append(...box.childNodes); box.replaceWith(d); d.addEventListener('click', e => { if (!w.contains(e.target)) i.focus(); }); i.setAttribute('aria-label', label); }
      old ? old.replaceWith(w) : i.parentElement.parentElement.appendChild(w); draw();
      w.addEventListener('pointerdown', e => e.preventDefault()); // keep the keyboard open
      w.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const at = i.selectionStart; i.type = i.type === 'password' ? 'text' : 'password'; draw(); try { i.setSelectionRange(at, at); } catch (er) {} });
    }
    return i;
  }
  function checkbox(root, label) { const el = findText(root, label); const row = el && el.closest('label,div,button'); const box = row && row.querySelector('span[style*="width:22px;height:22px"]'); return box ? { box, row, get on() { return /F09D51/.test(box.getAttribute('style')); } } : null; }
  function paintBox(cb, on) { cb.box.setAttribute('style', on ? 'width:22px;height:22px;border-radius:8px;background:#F09D51;display:grid;place-items:center;flex:none' : 'width:22px;height:22px;border-radius:8px;border:1.5px solid #8D93A1;flex:none;box-sizing:border-box'); cb.box.innerHTML = on ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#011124" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''; }
  function toggleBox(cb) { if (!cb) return; cb.row.style.cursor = 'pointer'; cb.row.addEventListener('click', e => { if (e.target.closest('a')) return; e.preventDefault(); const on = !cb.on; paintBox(cb, on); }); }

  C.SignIn = async (root, q) => {
    if (await session()) { goNext(q.next, 'Community'); return; }
    const email = makeInput(root, 'Email', 'anais.r@email.com', 'email', 'email', 'email'), pw = makeInput(root, 'Password', '••••••••••', 'password', 'password', 'current-password');
    const keepCb = checkbox(root, 'Keep me signed in'); toggleBox(keepCb);
    const fp = findText(root, 'Forgot password?');
    fp && fp.closest('a,button').addEventListener('click', async e => { e.preventDefault(); if (!email.value) return toast('Enter your email first'); const { error } = await sb.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: location.origin + location.pathname }); toast(error ? (error.status === 429 ? 'Please wait a minute, then try again' : why(error)) : 'Check your email to reset your password'); });
    pw && pw.addEventListener('keydown', e => { if (e.key === 'Enter') b && b.click(); });
    const btn = findText(root, 'Sign in'); const b = btn && btn.closest('a,button');
    b && b.addEventListener('click', async e => {
      e.preventDefault(); if (!email.value || !pw.value) return toast('Enter your email and password');
      store.set('keep', keepCb ? keepCb.on : true);
      if (b.dataset.busy) return; b.dataset.busy = 1; b.style.opacity = '.6';
      const { error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pw.value }); b.dataset.busy = ''; b.style.opacity = '';
      if (error && /confirm/i.test(error.message)) return sheet(`<h3>Confirm your email first</h3><p>Open the link we sent to <b>${esc(email.value.trim())}</b>, then sign in. Check your spam folder too.</p><button class="sh-btn" data-re>Send the link again</button><button class="sh-btn ghost" data-close>Close</button>`, c => { $('[data-re]', c).onclick = async () => { const r = await sb.auth.resend({ type: 'signup', email: email.value.trim(), options: { emailRedirectTo: location.origin + location.pathname } }); closeSheet(); toast(r.error ? 'Please wait a minute, then try again' : 'Link sent. Check your inbox'); }; });
      if (error) return toast(error.status === 400 || /credential/i.test(error.message) ? 'Wrong email or password' : why(error));
      await session(); toast('Welcome back'); goNext(q.next, 'Community');
    });
  };
  C.SignUp = async root => {
    const f = { name: makeInput(root, 'Full name', 'Anaïs Rivière', 'text', 'name', 'name'), email: makeInput(root, 'Email', 'anais.r@email.com', 'email', 'email', 'email'),
      phone: makeInput(root, 'Phone', '+230 5 123 4567', 'tel', 'phone', 'tel'), pw: makeInput(root, 'Password', 'At least 8 characters', 'password', 'password', 'new-password') };
    let regionName = S.getLoc().n; const rg = findText(root, 'Black River · Mauritius'); if (rg) { rg.textContent = regionName; const r = rg.closest('div[style*="border"],label,button') || rg; r.style.cursor = 'pointer'; r.addEventListener('click', () => A.choosePlace({ title: 'Your region', current: regionName, onPick: p => { regionName = p.n; rg.textContent = regionName; closeSheet(); } })); }
    const nl = checkbox(root, 'Send me the celestial events newsletter'), keepCb = checkbox(root, 'Keep me signed in'), terms = checkbox(root, 'I agree to the');
    [nl, keepCb, terms].forEach(toggleBox);
    let avatarFile = null; const pic = findText(root, 'Profile picture'); const pr = pic && pic.closest('div[style*="display:flex"]');
    if (pr) pr.style.display = 'none';
    const btn = findText(root, 'Create account', 1) || findText(root, 'Create account'); const b = btn && btn.closest('a,button');
    b && b.addEventListener('click', async e => {
      e.preventDefault();
      if (!f.name.value.trim() || !f.email.value.trim() || f.pw.value.length < 8) return toast('Name, email and a password of 8+ characters are needed');
      if (!terms || !terms.on) return toast('Please accept the Terms of use and Privacy policy');
      if (b.dataset.busy) return; b.dataset.busy = 1; b.style.opacity = '.6';
      store.set('keep', keepCb ? keepCb.on : true);
      const { data, error } = await sb.auth.signUp({ email: f.email.value.trim(), password: f.pw.value, options: { emailRedirectTo: location.origin + location.pathname,
        data: { full_name: f.name.value.trim(), phone: f.phone.value.trim(), newsletter: !!(nl && nl.on), terms_accepted: true, age_confirmed: true, lang: Lang.now } } });
      b.dataset.busy = ''; b.style.opacity = '';
      if (error) return toast(/not authorized|sending|rate limit/i.test(error.message) ? 'We could not send the email right now. Please try again later.' : error.message);
      if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) { // email already registered: Supabase sends no new email
        return sheet(`<h3>You already have an account</h3><p><b>${esc(f.email.value)}</b> is already registered. Sign in, or reset your password if you forgot it.</p><button class="sh-btn" data-in>Sign in</button><button class="sh-row" data-rs>Send me a password reset link</button>`, c => {
          $('[data-in]', c).onclick = () => { closeSheet(); go('SignIn'); };
          $('[data-rs]', c).onclick = async () => { await sb.auth.resetPasswordForEmail(f.email.value.trim(), { redirectTo: location.origin + location.pathname }); closeSheet(); toast('Reset link sent. Check your inbox and spam folder.'); }; });
      }
      if (data.session) { me = data.user; await sb.from('profiles').update({ region: regionName }).eq('id', me.id); if (avatarFile) await uploadAvatar(avatarFile); toast('Welcome to the Astro Community'); go('Community'); }
      else { store.set('pendingRegion', regionName); sheet(`<h3>Check your email</h3><p>Astro Sky App sent an email to <b>${esc(f.email.value)}</b>. Open it on this phone and tap <b>Activate my account</b>. Not there? Check your spam folder.</p><button class="sh-btn" data-close>OK</button>`); }
    });
  };
  let heicLib = null; // Samsung and iPhone "high efficiency" photos: the reader is loaded only when one is picked
  const loadHeic = () => heicLib || (heicLib = new Promise((res, rej) => { const t = document.createElement('script'); t.src = 'js/vendor/heic-to.js'; t.onload = () => res(window.HeicTo); t.onerror = () => { heicLib = null; rej(new Error('network')); }; document.head.appendChild(t); }));
  function pickRaw(cb, accept, capture) {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (capture) i.setAttribute('capture', capture); i.style.cssText = 'position:fixed;left:-200px;top:0;opacity:0'; document.body.appendChild(i);
    i.oncancel = () => i.remove();
    i.onchange = async () => { const f = i.files[0]; if (!f) return i.remove(); let buf = null;
      try { buf = await f.arrayBuffer(); } catch (e) { i.remove(); return toast('Your phone did not give access to this photo. If it is stored online, download it to the phone first.'); } // copied at once: phones close the file soon after
      i.remove(); const h = new Uint8Array(buf, 0, Math.min(32, buf.byteLength)), str = String.fromCharCode(...h), heic = str.slice(4, 8) === 'ftyp' && /hei[cxms]|hev[cxms]|mif1|msf1/.test(str.slice(8, 32)) && !/avif/.test(str);
      const type = h[0] === 0xff && h[1] === 0xd8 ? 'image/jpeg' : str.slice(1, 4) === 'PNG' ? 'image/png' : str.slice(8, 12) === 'WEBP' ? 'image/webp' : heic ? 'image/heic' : f.type;
      let out = new File([buf], f.name || 'photo', { type });
      if (heic) { let native = true; try { (await createImageBitmap(out)).close(); } catch (e) { native = false; } if (!native) { toast('Preparing your photo…'); try { const H = await loadHeic(), fn = H.heicTo || H; out = new File([await fn({ blob: out, type: 'image/jpeg', quality: .92 })], 'photo.jpg', { type: 'image/jpeg' }); } catch (e) { return toast(/network/.test(e.message) ? 'No connection. Try again.' : badPhoto(out).message); } } }
      cb(out); };
    i.click();
  }
  function pickFile(cb, accept = 'image/*', opts = {}) {
    if (!/image/.test(accept)) return pickRaw(cb, accept);
    const keep = document.querySelector('#sheet.open, .sheet.open') ? null : null;
    sheet(`<h3>${opts.title || 'Add a photo'}</h3>${opts.extra || ''}<button class="sh-row" data-cam style="display:flex;align-items:center;gap:12px;width:100%"><span class="ai ai-camera" style="width:22px;height:22px;background:#F09D51"></span><span>Take a photo<small>Use the camera now</small></span></button><button class="sh-row" data-gal style="display:flex;align-items:center;gap:12px;width:100%"><span class="ai ai-add-photo" style="width:22px;height:22px;background:#F09D51"></span><span>Choose from gallery<small>Pick a photo already on this phone</small></span></button>`, c => {
      $('[data-cam]', c).onclick = () => { closeSheet(); pickRaw(cb, accept, opts.selfie ? 'user' : 'environment'); };
      $('[data-gal]', c).onclick = () => { closeSheet(); pickRaw(cb, accept); }; opts.bind && opts.bind(c);
    });
  }
  const limit = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  async function putPhoto(bucket, file, max, tag) { // returns the stored path, or throws
    const blob = await limit(shrink(file, max, .84), 40000), path = `${me.id}/${tag}-${Date.now()}.jpg`;
    const { error } = await limit(sb.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg' }), 90000); if (error) throw error; return path;
  }
  const photoErr = e => /could not be opened/.test((e && e.message) || '') ? e.message : why(e);
  async function setCover(file) {
    const old = (await profile() || {}).cover_path; let path = null;
    try { if (file) path = await putPhoto('avatars', file, 1280, 'cover'); const { error } = await sb.from('profiles').update({ cover_path: path }).eq('id', me.id); if (error) throw error; }
    catch (e) { if (path) sb.storage.from('avatars').remove([path]); toast(photoErr(e)); return false; }
    if (old) sb.storage.from('avatars').remove([old]); myProfile = null; return true;
  }
  async function uploadAvatar(file) {
    try {
      const blob = await limit(shrink(file, 512, 0.82), 30000), path = `${me.id}/avatar-${Date.now()}.jpg`;
      const { error } = await limit(sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg' }), 30000); if (error) throw error;
      const r = await limit(sb.from('profiles').update({ avatar_path: path }).eq('id', me.id), 15000); if (r.error) throw r.error;
      myProfile = null; return true;
    } catch (e) { toast(photoErr(e)); return false; }
  }

  // ---------- feed ----------
  function guestCard(root, holder) {
    holder.innerHTML = `<div><h2>Join the stargazers</h2><p class="sub">Share your night-sky photos, report clear skies and talk astronomy with people in Mauritius and Rodrigues.</p><a href="#/SignIn" class="pill" style="margin-top:18px">Sign in</a><a href="#/SignUp" style="display:flex;align-items:center;justify-content:center;min-height:48px;font-weight:600">Create an account</a></div>`;
  }
  let contest = null;
  async function contestBanner(root) {
    const now = new Date().toISOString();
    const { data } = await sb.from('contests').select('*').eq('active', true).lte('month', new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10)).gt('ends_at', now).order('month', { ascending: false }).limit(1);
    const c = contest = (data && data[0]) || null; const card = $('a.fin[href="#/Contest"]', root);
    if (!c) { if (card) { txt(root, 'DECEMBER CONTEST', 'MONTHLY CONTEST'); txt(root, 'The Moon', 'Coming soon'); const e = findText(root, '· 64 entries'); if (e) e.style.display = 'none'; } return null; }
    txt(root, 'The Moon', c.theme, 'all'); const left = new Date(c.ends_at) - Date.now(), dd = Math.ceil(left / 864e5); A.bind(root, 'days', dd); if (dd === 1) txt(root, 'days', 'day');
    const mname = S.fmtDate(new Date(c.month + 'T12:00:00+04:00'), { month: 'long' }).toUpperCase(); txt(root, 'DECEMBER CONTEST', mname + ' CONTEST'); txt(root, 'DECEMBER CHALLENGE', mname + ' CHALLENGE');
    if (c.cover_path && card && $('img', card)) { const i = $('img', card); i.src = pub('posts', c.cover_path); i.classList.add('ph'); }
    let n = null; if (me) n = (await sb.from('posts').select('id', { count: 'exact', head: true }).eq('contest_entry', true).gte('created_at', c.month + 'T00:00:00+04:00')).count;
    txt(root, '· 64 entries', n == null ? ' ' : '· ' + plural(n, 'entry', 'entries')); txt(root, '64 entries · one photo per member', (n == null ? '' : plural(n, 'entry', 'entries') + ' · ') + 'one photo per member');
    return c;
  }
  // dim the + button while the feed moves
  { let t = 0; addEventListener('scroll', () => { document.body.classList.add('scrolling'); clearTimeout(t); t = setTimeout(() => document.body.classList.remove('scrolling'), 280); }, { passive: true }); }

  // ---------- search members and photos ----------
  function findCommunity() {
    sheet(`<h3>Search</h3><input class="sh-in" data-q type="search" autocomplete="off" autocapitalize="none" enterkeyhint="search" maxlength="60" placeholder="A member, a place, an object…" aria-label="Search members and photos"><div data-out></div>`, c => {
      document.getElementById('sheet').classList.add('tall');
      const q = $('[data-q]', c), out = $('[data-out]', c); let n = 0, timer = 0, hidden = null;
      const idle = async () => { const k = ++n; out.innerHTML = '<p style="margin-top:8px">Find members by name or place, and photos by caption or #tag.</p>';
        const { data } = await sb.from('post_stats').select('tags').order('created_at', { ascending: false }).limit(60); if (k !== n || !data) return;
        const cnt = {}; data.forEach(p => (p.tags || []).forEach(t => cnt[t] = (cnt[t] || 0) + 1)); const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 10).map(x => x[0]);
        if (top.length) { out.insertAdjacentHTML('beforeend', `<div class="fs-t">POPULAR TAGS</div><div class="fs-c">${top.map(t => `<button data-t="${esc(t)}">#${esc(t)}</button>`).join('')}</div>`); $$('[data-t]', out).forEach(b => b.onclick = () => { q.value = '#' + b.dataset.t; run(); }); } };
      const run = async () => { const v = q.value.trim(); if (v.replace(/^[@#]+/, '').length < 2) return idle(); const k = ++n; hidden = hidden || await blockedIds();
        const { data, error } = await sb.rpc('search_community', { q: v }); if (k !== n) return; if (error) { out.innerHTML = `<p style="margin-top:8px">${why(error)}</p>`; return; }
        const people = v[0] === '#' ? [] : data.people.filter(p => !hidden.has(p.id)), posts = v[0] === '@' ? [] : data.posts.filter(p => !hidden.has(p.user_id));
        out.innerHTML = (people.length ? `<div class="fs-t">MEMBERS</div>${people.map(p => `<a class="sh-row fs-p" href="#/Profile?u=${p.id}"><span class="av"></span><span style="min-width:0;overflow-wrap:anywhere"><b>${esc(p.full_name)}</b><small>${esc([p.username && '@' + p.username, region(p)].filter(Boolean).join(' · '))}</small></span></a>`).join('')}` : '')
          + (posts.length ? `<div class="fs-t">PHOTOS</div><div class="fs-g">${posts.map(p => `<a href="#/Photo?id=${p.id}"><img loading="lazy" src="${esc(pub('posts', p.image_path))}" alt="${esc(p.caption || 'Night sky photo')}"></a>`).join('')}</div>` : '')
          || `<p style="margin-top:8px">Nothing found for “${esc(v)}”. Try a shorter word.</p>`;
        $$('.fs-p .av', out).forEach((a, i) => avatar(a, people[i])); };
      q.oninput = () => { clearTimeout(timer); timer = setTimeout(run, 280); }; idle(); setTimeout(() => q.focus(), 300);
    });
  }
  C.Community = async root => {
    const feed = $('article', root) && $('article', root).parentElement; if (!feed) return;
    const tpl = $('article', root).cloneNode(true); feed.innerHTML = '';
    await session(); const ct = await contestBanner(root);
    { const k = $('.k1 span', root); if (k) k.textContent = k.textContent[0] + k.textContent.slice(1).toLowerCase(); const im = $('.k-hero>img', root), t = ct ? ct.theme : ''; if (im && !/moon/i.test(t)) { im.src = 'assets/n/tree.webp'; im.className = 'ph'; } const l = $('[data-see]', root); if (l && !ct) { l.textContent = 'How it works'; $('.k3', root).textContent = ''; } const n = $('.k3>span:last-child', root); if (n) n.textContent = n.textContent.replace('· ', ', ').trimEnd(); }
    const fab = $('[aria-label="Post a photo"]', root); fab && fab.addEventListener('click', e => { e.preventDefault(); newPost(); });
    if (!me) { const f0 = $('[data-find]', root); f0 && (f0.onclick = () => go('SignIn', { next: 'Community' })); return guestCard(root, feed); }
    const PAGE = 20, blocked = await blockedIds();
    feed.style.paddingBottom = '64px'; stack(root, [feed], []); // the page grows with the feed (A.fit measures it)
    const fs = $('[data-find]', root); fs && (fs.onclick = () => findCommunity());
    async function more(before) {
      let r = sb.from('post_stats').select('*').order('created_at', { ascending: false }).limit(PAGE); if (before) r = r.lt('created_at', before);
      const { data: posts, error } = await r;
      if (error) { if (!before) feed.innerHTML = `<div class="empty-note">${why(error)}<button class="sh-btn ghost" data-again style="margin-top:14px">Try again</button></div>`; else toast(why(error)); const a = $('[data-again]', feed); if (a) a.onclick = () => A.route(); return; }
      const list = posts.filter(p => !blocked.has(p.user_id));
      const [people, { data: mine }] = await Promise.all([profilesOf(list.map(p => p.user_id)), sb.from('likes').select('post_id').eq('user_id', me.id).in('post_id', list.map(p => p.id).concat([NIL]))]);
      const liked = new Set((mine || []).map(l => l.post_id));
      list.forEach(p => feed.appendChild(postCard(tpl, p, people[p.user_id], liked.has(p.id))));
      if (!$('article', feed) && posts.length < PAGE) feed.innerHTML = '<div class="empty-note">No photos yet. Be the first to share your sky with the + button.</div>';
      if (posts.length === PAGE) { const b = document.createElement('button'); b.className = 'sh-btn ghost'; b.textContent = 'Show older photos'; b.onclick = async () => { b.disabled = true; b.textContent = 'Loading…'; await more(posts[posts.length - 1].created_at); b.remove(); }; feed.appendChild(b); }
    }
    await more();
  };
  const NIL = '00000000-0000-0000-0000-000000000000';
  // like / unlike with the count, put back if the save fails
  function likeCtl(btn, countEl, p, isLiked) {
    let n = p.like_count, busy = false; const paint = on => { paintHeart(btn, on); countEl.textContent = n; btn.setAttribute('aria-pressed', !!on); };
    paint(isLiked); btn.style.cursor = 'pointer';
    btn.onclick = async () => { if (busy) return; busy = true; const on = !btn.dataset.on; n += on ? 1 : -1; paint(on);
      const { error } = on ? await sb.from('likes').insert({ post_id: p.id, user_id: me.id }) : await sb.from('likes').delete().eq('post_id', p.id).eq('user_id', me.id);
      if (error && error.code !== '23505') { n -= on ? 1 : -1; paint(!on); toast(why(error)); } busy = false; };
  }
  const saved = () => store.get('saved', []);
  function saveCtl(btn, id) { const paint = () => { const on = saved().includes(id); $$('path', btn).forEach(x => { x.setAttribute('fill', on ? '#F09D51' : 'none'); x.setAttribute('stroke', on ? '#F09D51' : '#C4C8D2'); }); btn.setAttribute('aria-pressed', on); }; paint();
    btn.onclick = () => { const on = saved().includes(id); store.set('saved', on ? saved().filter(x => x !== id) : [...saved(), id]); paint(); toast(on ? 'Removed from Saved' : 'Saved. Find it in your profile'); }; }
  function postCard(tpl, p, who, isLiked) {
    const el = tpl.cloneNode(true); const nm = who ? who.full_name : 'Member';
    const av = $('a[aria-label$="profile"]', el); av.href = '#/Profile?u=' + p.user_id; av.setAttribute('aria-label', esc(nm) + ' profile'); avatar($('span', av), who);
    const head = av.nextElementSibling; head.children[0].textContent = shortName(nm); head.children[1].textContent = region(who) + ' · ' + ago(p.created_at);
    const ph = $('a[aria-label="Open photo"]', el); ph.href = '#/Photo?id=' + p.id; const im = $('img', ph); im.src = pub('posts', p.image_path); im.alt = p.caption || 'Night sky photo'; im.loading = 'lazy';
    const btns = $$('div > button', el); const likeB = btns.find(b => $('[data-b="likes"]', b)), comB = btns.find(b => $('.ai-comment', b));
    likeCtl(likeB, $('[data-b="likes"]', likeB), p, isLiked);
    if (comB) { $$('span', comB).pop().textContent = p.comment_count; comB.onclick = () => go('Photo', { id: p.id, c: 1 }); }
    const shB = $('[aria-label="Share"]', el); shB && (shB.onclick = () => shareTemplate(p, who));
    const svB = $('[aria-label="Save"]', el); svB && saveCtl(svB, p.id);
    $('[aria-label="More"]', el).onclick = () => moreMenu({ type: 'post', id: p.id, owner: p.user_id, name: shortName(nm), path: p.image_path });
    const cap = $('p', el); cap.innerHTML = `<b style="font-weight:600;color:#FFFFFF">${esc(nm.split(' ')[0])}</b> <span data-user>${esc(p.caption || '')}</span>`;
    return el;
  }
  function paintHeart(b, on) { const s = $('svg', b); if (s) { s.querySelectorAll('path').forEach(pa => { pa.setAttribute('fill', on ? '#F09D51' : 'none'); pa.setAttribute('stroke', on ? '#F09D51' : '#C4C8D2'); }); } b.dataset.on = on ? '1' : ''; }

  async function newPost(enter) {
    if (!(await session())) return go('SignIn', { next: here() });
    let file = null;
    sheet(`<h3>${enter ? 'Enter the contest' : 'Share your sky'}</h3><p>A photo you took of the night sky.${contest ? ` This month's theme: <b>${esc(contest.theme)}</b>. One entry per member.` : ''}</p>
      <div style="display:flex;gap:8px;margin:6px 0"><button class="sh-btn ghost" data-cam style="flex:1;margin:0">Take a photo</button><button class="sh-btn ghost" data-gal style="flex:1;margin:0">Upload</button></div><div data-prev style="margin:10px 0;border-radius:16px;overflow:hidden;display:none"><img style="width:100%;display:block"></div>
      <textarea class="sh-in" data-cap placeholder="Caption: what, where, and your camera settings" maxlength="400"></textarea>
      <label class="sh-row" style="border:0;${contest ? '' : 'display:none'}"><input type="checkbox" data-contest ${enter && contest ? 'checked' : ''} style="accent-color:#F09D51;width:18px;height:18px"> Enter this month's contest</label>
      <p style="font-size:11px">By posting you confirm you took this photo and accept the <a href="#/Legal">community rules</a>.</p>
      <button class="sh-btn" data-go>Post</button>`, c => {
      const got = f => { file = f; const pv = $('[data-prev]', c); pv.style.display = 'block'; $('img', pv).src = URL.createObjectURL(f); };
      $('[data-cam]', c).onclick = () => pickRaw(got, 'image/*', 'environment'); $('[data-gal]', c).onclick = () => pickRaw(got, 'image/*');
      $('[data-go]', c).onclick = async () => {
        if (!file) return toast('Choose a photo first');
        const b = $('[data-go]', c); b.disabled = true; b.textContent = 'Uploading…'; let path = null, up = null;
        try {
          const blob = await limit(shrink(file), 40000); path = `${me.id}/${Date.now()}.jpg`; const cap = $('[data-cap]', c).value.trim();
          up = await limit(sb.storage.from('posts').upload(path, blob, { contentType: 'image/jpeg' }), 90000); if (up.error) throw up.error;
          const tags = [...new Set((cap.match(/#[\p{L}\p{N}_]+/gu) || []).map(t => t.slice(1)))].slice(0, 12);
          const { error } = await sb.from('posts').insert({ user_id: me.id, image_path: path, caption: cap, tags, contest_entry: $('[data-contest]', c).checked }); if (error) throw error;
          closeSheet(); toast('Posted'); /^#\/(Community|Contest|Profile)/.test(location.hash) ? A.route() : go('Community');
        } catch (e) { b.disabled = false; b.textContent = 'Post'; if (up && !up.error) sb.storage.from('posts').remove([path]); toast(e.code === '23505' ? 'You already entered this month. Untick the contest box to post it.' : photoErr(e)); }
      };
    });
  }

  // ---------- report / block / delete ----------
  const REASONS = ['Spam or advertising', 'Harassment or hate', 'Adult or inappropriate content', 'False or dangerous information', 'Off-topic', 'Not my photo / copyright'];
  const NOUN = { post: 'photo', comment: 'comment', thread: 'discussion', reply: 'reply' }, TBL = { post: 'posts', comment: 'comments', thread: 'forum_threads', reply: 'forum_replies' };
  async function removeItem(t) {
    const { data, error } = await sb.from(TBL[t.type]).delete().eq('id', t.id).select('id'); if (error || !data.length) { toast(why(error)); return false; }
    if (t.path) await sb.storage.from('posts').remove([t.path]); return true;
  }
  async function moreMenu(t) {
    const own = me && t.owner === me.id, p = own ? null : await profile(), admin = !!(p && p.is_admin), n = NOUN[t.type];
    sheet(`<h3>${own ? 'Your ' + n : esc(t.name)}</h3>${t.type === 'thread' ? '<button class="sh-row" data-sh>Share this discussion</button>' : ''}${own || admin ? `<button class="sh-row" data-del>Delete this ${n}${own ? '' : ' (moderator)'}</button>` : ''}${own ? '' : `<button class="sh-row" data-rep>Report this ${n}</button><button class="sh-row" data-blk>Block ${esc(t.name)}</button>`}<button class="sh-btn ghost" data-close>Cancel</button>`, c => {
      const h = $('[data-sh]', c); h && (h.onclick = () => { closeSheet(); shareLink('Astro Forum', t.title || 'A discussion on Astro Sky App', '#/Thread?id=' + t.id); });
      const d = $('[data-del]', c); d && (d.onclick = () => sheet(`<h3>Delete this ${n}?</h3><p>It is removed for everyone and cannot be recovered.</p><button class="sh-btn" data-y>Delete</button><button class="sh-btn ghost" data-close>Keep it</button>`, c2 => {
        $('[data-y]', c2).onclick = async e => { e.target.disabled = true; const ok = await removeItem(t); closeSheet(); if (!ok) return; toast('Deleted'); if (t.type === 'post' && /^#\/Photo/.test(location.hash)) location.replace('#/Community'); else if (t.type === 'thread') location.replace('#/Forum'); else A.route(); }; }));
      const r = $('[data-rep]', c); r && (r.onclick = () => reportSheet(t));
      const k = $('[data-blk]', c); k && (k.onclick = async () => { const { error } = await sb.from('blocks').insert({ blocker_id: me.id, blocked_id: t.owner }); closeSheet(); if (error && error.code !== '23505') return toast(why(error)); toast(t.name.replace(/\.$/, '') + ' is blocked. Undo it in Privacy & your data'); if (/^#\/(Photo|Profile|Thread)/.test(location.hash) && ['post', 'thread', 'profile'].includes(t.type)) location.replace(t.type === 'thread' ? '#/Forum' : '#/Community'); else A.route(); });
    });
  }
  const shareLink = (title, text, hash) => { title = Lang.t(title); text = Lang.t(text); const url = location.origin + location.pathname + hash; if (navigator.share) navigator.share({ title, text, url }).catch(() => {}); else navigator.clipboard.writeText(url).then(() => toast('Link copied'), () => toast('Could not copy the link')); };
  async function blockedSheet() {
    if (!(await needAuth())) return; const ids = [...await blockedIds()], ppl = await profilesOf(ids);
    sheet(`<h3>Blocked members</h3>${ids.length ? ids.map(i => `<div class="sh-row"><span style="flex:1">${esc((ppl[i] && ppl[i].full_name) || 'Member')}</span><button data-u="${i}" style="color:#F09D51;font-size:12px;font-weight:600;height:44px;padding:0 6px">Unblock</button></div>`).join('') : '<p>You have not blocked anyone.</p>'}<button class="sh-btn ghost" data-close>Close</button>`, c => $$('[data-u]', c).forEach(b => b.onclick = async () => { const { error } = await sb.from('blocks').delete().eq('blocker_id', me.id).eq('blocked_id', b.dataset.u); if (error) return toast(why(error)); toast('Unblocked'); blockedSheet(); }));
  }
  async function feedbackInbox() {
    const { data, error } = await sb.from('feedback').select('*').eq('status', 'new').order('created_at', { ascending: false }).limit(50); if (error) return toast(why(error)); const ppl = await profilesOf(data.map(x => x.user_id));
    sheet(`<h3>Feedback</h3>${data.length ? data.map(x => `<div style="padding:12px 0;border-bottom:1px solid rgba(196,200,210,.12)"><b style="font-size:13px">${esc((ppl[x.user_id] && ppl[x.user_id].full_name) || 'Member')}</b><div style="font-size:11px;color:#8D93A1;margin:2px 0 6px">${ago(x.created_at)} ago · ${esc(/iPhone|iPad/.test(x.device) ? 'iPhone' : /Android/.test(x.device) ? 'Android' : 'Computer')} · ${esc(x.app_version || '')}</div><div style="font-size:13px;line-height:1.5;color:#fff;white-space:pre-line;overflow-wrap:anywhere">${esc(x.message)}</div>
      <div style="display:flex;gap:8px;margin-top:8px"><a class="sh-btn ghost" style="flex:1;margin:0;height:44px;text-decoration:none" href="mailto:${esc(x.email || '')}?subject=${encodeURIComponent('Your feedback on Astro Sky App')}">Answer</a><button class="sh-btn" data-d="${x.id}" style="flex:1;margin:0;height:44px">Done</button></div></div>`).join('') : '<p>No new feedback.</p>'}<button class="sh-btn ghost" data-close>Close</button>`, c => $$('[data-d]', c).forEach(b => b.onclick = async () => { const { error: e } = await sb.from('feedback').update({ status: 'done' }).eq('id', b.dataset.d); if (e) return toast(why(e)); feedbackInbox(); }));
  }
  // moderator: open reports, see the item, delete it or dismiss the report
  async function moderation() {
    const { data: rs, error } = await sb.from('reports').select('*').eq('status', 'open').order('created_at').limit(50); if (error) return toast(why(error));
    const by = {}; rs.forEach(r => (by[r.target_type] = by[r.target_type] || []).push(r.target_id)); const items = {};
    await Promise.all(Object.keys(by).filter(k => TBL[k]).map(async k => { const { data } = await sb.from(TBL[k]).select('*').in('id', by[k]); (data || []).forEach(x => items[x.id] = x); }));
    const ppl = await profilesOf(Object.values(items).map(x => x.user_id));
    sheet(`<h3>Reports to review</h3>${rs.length ? rs.map((r, i) => { const it = items[r.target_id]; return `<div style="padding:12px 0;border-bottom:1px solid rgba(196,200,210,.12)"><b style="font-size:13px">${esc(r.reason)}</b><div style="font-size:11px;color:#8D93A1;margin:2px 0 6px">${esc(NOUN[r.target_type] || r.target_type)} by ${esc(it ? shortName(ppl[it.user_id] && ppl[it.user_id].full_name) : 'deleted')} · ${ago(r.created_at)} ago</div>
      ${it && it.image_path ? `<img src="${esc(pub('posts', it.image_path))}" alt="" style="width:100%;max-height:160px;object-fit:cover;border-radius:16px;display:block;margin-bottom:6px">` : ''}<div style="font-size:12px;color:#C4C8D2;overflow-wrap:anywhere">${it ? esc(it.title ? it.title + ': ' + (it.body || '') : it.body || it.caption || '') : 'This item is already deleted.'}</div>${r.details ? `<div style="font-size:12px;color:#fff;margin-top:6px">Note: ${esc(r.details)}</div>` : ''}
      <div style="display:flex;gap:8px;margin-top:8px">${it ? `<button class="sh-btn" data-d="${i}" style="flex:1;margin:0;height:44px">Delete it</button>` : ''}<button class="sh-btn ghost" data-k="${i}" style="flex:1;margin:0;height:44px">${it ? 'Keep it' : 'Close report'}</button></div></div>`; }).join('') : '<p>Nothing to review.</p>'}<button class="sh-btn ghost" data-close>Close</button>`, c => {
      const done = async (r, status) => { const { error: e } = await sb.from('reports').update({ status }).eq('target_id', r.target_id).eq('status', 'open'); toast(e ? why(e) : status === 'actioned' ? 'Deleted' : 'Report closed'); moderation(); };
      $$('[data-d]', c).forEach(b => b.onclick = async () => { b.disabled = true; const r = rs[+b.dataset.d], it = items[r.target_id]; if (await removeItem({ type: r.target_type, id: it.id, path: it.image_path })) done(r, 'actioned'); else b.disabled = false; });
      $$('[data-k]', c).forEach(b => b.onclick = () => done(rs[+b.dataset.k], 'dismissed')); });
  }
  function reportSheet(t) {
    sheet(`<h3>Report this ${NOUN[t.type] || t.type}</h3><p>Reports are private. Astro Mauritius reviews each one within 24 hours.</p>${REASONS.map((r, i) => `<label class="sh-row"><input type="radio" name="rr" value="${i}" style="accent-color:#F09D51"> ${r}</label>`).join('')}<textarea class="sh-in" data-d placeholder="Add details (optional)" maxlength="1000"></textarea><button class="sh-btn" data-send>Send report</button>`, c => {
      $('[data-send]', c).onclick = async () => { const v = c.querySelector('input[name=rr]:checked'); if (!v) return toast('Choose a reason'); const { error } = await sb.from('reports').insert({ reporter_id: me.id, target_type: t.type, target_id: t.id, reason: REASONS[+v.value], details: $('[data-d]', c).value.trim() || null }); closeSheet(); toast(error ? 'Could not send, try again' : 'Thanks, we will review it'); };
    });
  }

  // ---------- photo page ----------
  function viewer(src, alt) { const v = document.createElement('div'); v.className = 'pview'; v.innerHTML = `<img src="${esc(src)}" alt="${esc(alt)}"><button aria-label="Close photo"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`; const x = () => { v.remove(); removeEventListener('hashchange', x); }; v.onclick = x; addEventListener('hashchange', x); document.body.appendChild(v); }
  C.Photo = async (root, q) => {
    if (!(await needAuth())) return;
    const { data: p, error } = await sb.from('post_stats').select('*').eq('id', q.id || NIL).maybeSingle();
    if (!p) { const rb = $('[aria-label="Report"]', root); rb && rb.remove(); const h = $('img', root); h && (h.style.visibility = 'hidden'); return missing(root, error && error.code !== '22P02' ? 'Could not load the photo' : 'Photo not found', error && error.code !== '22P02' ? why(error) : 'It may have been deleted by its author.'); }
    const [ppl0, { data: lk }, mp] = await Promise.all([profilesOf([p.user_id]), sb.from('likes').select('post_id').eq('post_id', p.id).eq('user_id', me.id), profile()]);
    const who = ppl0[p.user_id], nm = shortName(who && who.full_name), src = pub('posts', p.image_path);
    const hero = $$('img', root).find(i => !i.closest('button')); if (hero) { hero.src = src; hero.alt = p.caption || 'Night sky photo'; hero.parentElement.style.cursor = 'pointer'; hero.parentElement.onclick = () => viewer(src, hero.alt); }
    const ar = findText(root, 'AR'), nmEl = findText(root, 'Anaïs R.'); avatar(ar, who); [ar, nmEl].forEach(e => { if (e) { e.style.cursor = 'pointer'; e.addEventListener('click', () => go('Profile', { u: p.user_id })); } });
    txt(root, 'Anaïs R.', nm, 0); txt(root, 'Le Morne · Black River', region(who) + ' · ' + ago(p.created_at));
    const capEl = txt(root, 'Both Magellanic Clouds rising over the lagoon.', p.caption || ''); if (capEl) { capEl.style.overflowWrap = 'anywhere'; if (p.caption) capEl.dataset.user = 1; }
    const tagsEl = findText(root, '#Magellanic'); if (tagsEl) { const box = tagsEl.parentElement; box.style.flexWrap = 'wrap'; const t0 = tagsEl.cloneNode(true); box.innerHTML = ''; [...(p.tags || []).map(t => '#' + t), ...(p.contest_entry ? ['Contest entry'] : [])].forEach(t => { const x = t0.cloneNode(true); x.textContent = t; x.style.maxWidth = '100%'; x.style.overflow = 'hidden'; box.appendChild(x); }); if (!box.children.length) box.style.display = 'none'; }
    txt(root, '32', p.comment_count); txt(root, '24 mm · f/1.4 · 20 s', '');
    const lc = $('[data-b="likes"]', root), lb = lc && lc.closest('span[style*="gap:6px"]'); if (lb) { lb.setAttribute('role', 'button'); lb.setAttribute('aria-label', 'Like'); lb.style.minHeight = '32px'; likeCtl(lb, lc, p, !!(lk && lk.length)); }
    const fol = findText(root, 'Follow'); followBtn(fol && fol.closest('button,a'), p.user_id);
    const rep = $('[aria-label="Report"]', root); if (rep) { rep.setAttribute('aria-label', 'More options'); rep.addEventListener('click', e => { e.preventDefault(); moreMenu({ type: 'post', id: p.id, owner: p.user_id, name: nm, path: p.image_path }); }); }
    // share row
    let shareBox = null; ['Instagram', 'Facebook', 'WhatsApp', 'TikTok', 'Copy link'].forEach(n => { const el = findText(root, n); const b = el && el.closest('button,a'); if (!b) return; b.style.width = b.style.height = ''; b.parentElement.style.width = '100%'; b.parentElement.style.height = 'auto'; shareBox = b.closest('.fin'); b.addEventListener('click', e => { e.preventDefault(); n === 'Copy link' ? copyLink(p) : shareTemplate(p, who, n); }); });
    if (shareBox) { shareBox.style.width = 'auto'; shareBox.style.height = 'auto'; }
    // comments
    const first = findText(root, 'Insane detail on the LMC! What lens?'), row = first && first.closest('div[style*="display:flex;gap:10px"]'), box = row && row.parentElement;
    async function comments() {
      const { data: cs, error: ce } = await sb.from('comments').select('*').eq('post_id', p.id).order('created_at'); if (ce) { box.innerHTML = `<div class="empty-note">${why(ce)}</div>`; return; }
      const [cp, blocked] = await Promise.all([profilesOf(cs.map(c => c.user_id)), blockedIds()]); box.innerHTML = '';
      cs.filter(c => !blocked.has(c.user_id)).forEach(c => { const el = row.cloneNode(true), w = cp[c.user_id], cn = shortName(w && w.full_name), sp = $('span', el), b = $('b', el); avatar(sp, w); b.textContent = cn; [sp, b].forEach(x => { x.style.cursor = 'pointer'; x.onclick = () => go('Profile', { u: c.user_id }); });
        b.nextElementSibling.textContent = region(w) + ' · ' + ago(c.created_at); const body = b.parentElement.nextElementSibling; body.textContent = c.body; body.dataset.user = 1; body.style.overflowWrap = 'anywhere'; body.parentElement.style.minWidth = '0';
        const h = $('svg', el), mb = document.createElement('button'); mb.setAttribute('aria-label', 'Comment options'); mb.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>'; mb.style.cssText = 'width:36px;height:36px;flex:none;color:#8D93A1;font-size:16px;margin:-6px -8px 0 0'; mb.onclick = () => moreMenu({ type: 'comment', id: c.id, owner: c.user_id, name: cn }); h ? h.replaceWith(mb) : el.appendChild(mb); box.appendChild(el); });
      if (!box.children.length) box.innerHTML = '<div class="empty-note">No comments yet. Be the first.</div>';
      const cc = $('.ai-comment', root); if (cc && cc.nextSibling) cc.nextSibling.nodeValue = cs.length;
    }
    if (box) await comments();
    const send = composer(root, 'Add a comment…', async body => { const { error: e } = await sb.from('comments').insert({ post_id: p.id, user_id: me.id, body }); if (!e) { await comments(); box.lastElementChild.scrollIntoView({ block: 'center', behavior: 'smooth' }); } return e; });
    avatar(findText(root, 'JJ'), mp);
    stack(root, [capEl && capEl.closest('.fin'), shareBox, box], [16, 18]);
    if (q.c && send) send.focus({ preventScroll: true });
  };
  function composer(root, sample, onSend, extra) {
    const el = findText(root, sample); if (!el) return; const i = document.createElement('input'); i.placeholder = sample; i.maxLength = 1000; i.enterKeyHint = 'send'; i.setAttribute('aria-label', sample.replace('…', ''));
    Object.assign(i.style, { flex: '1', background: 'transparent', border: '0', outline: 'none', color: '#fff', font: 'inherit', fontSize: '14px', minWidth: '0', height: '44px' }); el.replaceWith(i);
    const send = $('[aria-label="Send"]', root); send.parentElement.classList.add('cmp'); let busy = false;
    const go2 = async () => { const v = i.value.trim(); if ((!v && !(extra && extra())) || busy) return; busy = true; send.style.opacity = '.5'; const e = await onSend(v); busy = false; send.style.opacity = ''; if (e) toast(photoErr(e)); else i.value = ''; };
    send.addEventListener('click', e => { e.preventDefault(); go2(); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go2(); } }); return i;
  }
  async function followBtn(b, uid, onChange) {
    if (!b) return; if (!me || uid === me.id) { b.style.display = 'none'; return; }
    const { data } = await sb.from('follows').select('followee_id').eq('follower_id', me.id).eq('followee_id', uid).maybeSingle();
    const tn = textNodes(b).find(n => n.nodeValue.trim()); let on = !!data, busy = false;
    const paint = () => { if (tn) tn.nodeValue = on ? 'Following' : 'Follow'; b.style.background = on ? 'rgba(196,200,210,.12)' : '#F09D51'; b.style.color = on ? '#C4C8D2' : '#011124'; };
    paint(); b.addEventListener('click', async e => { e.preventDefault(); if (busy) return; busy = true; on = !on; paint(); onChange && onChange(on ? 1 : -1);
      const { error } = on ? await sb.from('follows').insert({ follower_id: me.id, followee_id: uid }) : await sb.from('follows').delete().eq('follower_id', me.id).eq('followee_id', uid);
      if (error && error.code !== '23505') { on = !on; paint(); onChange && onChange(on ? 1 : -1); toast(why(error)); } busy = false; });
  }
  function copyLink(p) { const u = location.origin + location.pathname + '#/Photo?id=' + p.id; navigator.clipboard ? navigator.clipboard.writeText(u).then(() => toast('Link copied'), () => toast('Could not copy the link')) : toast('Could not copy the link'); }

  // share template: photo + "Shared from Astro Sky App" + Developed by Astro Mauritius + website
  async function shareTemplate(p, who, target) {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.src = pub('posts', p.image_path);
    await new Promise(r => { im.onload = r; im.onerror = r; });
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = '#011124'; g.fillRect(0, 0, W, H);
    if (im.width) { const k = Math.max(W / im.width, 1040 / im.height); const w = im.width * k, h = im.height * k; g.save(); g.beginPath(); g.roundRect(40, 40, W - 80, 1000, 40); g.clip(); g.drawImage(im, (W - w) / 2, 40 + (1000 - h) / 2, w, h); g.restore(); }
    g.fillStyle = '#FFFFFF'; g.font = '600 44px "League Spartan", sans-serif'; g.fillText((p.caption || 'My night sky').slice(0, 42), 60, 1110);
    g.fillStyle = '#C4C8D2'; g.font = '400 28px Montserrat, sans-serif'; g.fillText('by ' + shortName(who && who.full_name) + ' · ' + region(who), 60, 1158);
    g.fillText('Shared from Astro Sky App, the first astronomical app developed', 60, 1218); g.fillText('for Mauritius and Rodrigues Island', 60, 1256);
    g.fillStyle = '#C4C8D2'; g.font = '500 26px Montserrat, sans-serif'; g.fillText('Developed by', 60, 1310); g.fillStyle = '#F09D51'; g.font = '700 30px "League Spartan", sans-serif'; const lg = new Image(); lg.src = 'assets/b/330355d70d1f8bb454285b691fe64d34.png'; await new Promise(r => { lg.onload = r; lg.onerror = r; }); if (lg.width) g.drawImage(lg, 254, 1281, 40 * lg.width / lg.height, 40); else g.fillText('Astro Mauritius', 236, 1311);
    g.fillStyle = '#8D93A1'; g.font = '400 24px Montserrat, sans-serif'; g.textAlign = 'right'; g.fillText('www.astromauritius.com', W - 60, 1310);
    c.toBlob(async blob => {
      const file = new File([blob], 'astro-sky.jpg', { type: 'image/jpeg' });
      try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Astro Sky App', text: 'Shared from Astro Sky App · www.astromauritius.com' }); return; } } catch (e) { return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'astro-sky.jpg'; a.click(); toast('Image saved: post it on ' + (target || 'your socials'));
    }, 'image/jpeg', 0.9);
  }

  // ---------- public profile ----------
  C.Profile = async (root, q) => {
    if (!(await needAuth())) return;
    const uid = q.u || me.id, own = uid === me.id; const { data: p, error } = await sb.from('profiles').select(PUB).eq('id', uid).maybeSingle();
    if (!p) return missing(root, error && error.code !== '22P02' ? 'Could not load the profile' : 'Member not found', error && error.code !== '22P02' ? why(error) : 'This account may have been deleted.');
    if (own) setTimeout(() => /^#\/Profile/.test(location.hash) && onboard(false), 700);
    const cv = $('img', root); if (cv) { if (p.cover_path) { cv.src = pub('avatars', p.cover_path); cv.alt = 'Cover photo'; cv.style.display = ''; } else cv.style.display = 'none'; }
    if (own && cv) { const cb = document.createElement('button'); cb.setAttribute('aria-label', 'Change cover photo'); cb.className = 'fin'; cb.style.cssText = 'position:absolute;right:20px;top:108px;height:44px;padding:0;display:flex;align-items:center;color:#fff;font-size:12px;font-weight:600;z-index:2'; cb.innerHTML = '<span style="height:36px;padding:0 12px;border-radius:999px;background:rgba(1,17,36,.72);border:1px solid rgba(196,200,210,.2);display:flex;align-items:center;gap:6px"><span class="ai ai-camera" style="width:18px;height:18px;background:#F09D51"></span>Cover</span>';
      cb.onclick = () => pickFile(async f => { toast('Uploading…'); if (await setCover(f)) { toast('Cover photo updated'); A.route(); } }, 'image/*', { title: 'Cover photo', extra: '<p>A wide photo works best.</p>' + (p.cover_path ? '<button class="sh-row" data-rm style="color:#C4C8D2">Remove my cover photo</button>' : ''), bind: c => { const r = $('[data-rm]', c); r && (r.onclick = async () => { closeSheet(); if (await setCover(null)) { toast('Cover photo removed'); A.route(); } }); } });
      root.appendChild(cb); }
    avatar(findText(root, 'KL'), p); const h1 = txt(root, 'Kevin L.', p.full_name); if (h1) { h1.style.overflowWrap = 'anywhere'; h1.parentElement.style.flexWrap = 'wrap'; } txt(root, '@kevin.sky', p.username ? '@' + p.username : ''); txt(root, 'Rodrigues · Port Mathurin', region(p));
    const bio = txt(root, 'Night owl and wide-field shooter. Chasing the darkest skies of Rodrigues.', p.bio || ''); if (bio) { bio.dataset.user = 1; bio.style.overflowWrap = 'anywhere'; if (!p.bio) bio.style.display = 'none'; }
    const [{ data: ps }, { count: fol }, blocked] = await Promise.all([sb.from('post_stats').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(300), sb.from('follows').select('follower_id', { count: 'exact', head: true }).eq('followee_id', uid), blockedIds()]);
    const posts = blocked.has(uid) ? [] : ps || []; let fn = fol || 0; const entries = posts.filter(x => x.contest_entry);
    A.bind(root, 'photos', posts.length); A.bind(root, 'followers', fn); txt(root, '1.2k', posts.reduce((s, x) => s + x.like_count, 0)); txt(root, '3', entries.length, 0); { const ce = txt(root, 'Contest wins', 'Contest entries'); if (ce) { ce.style.whiteSpace = 'nowrap'; ce.style.letterSpacing = '-.03em'; } }
    let any = false; ['Facebook', 'Instagram', 'TikTok'].forEach(n => { const f = n.toLowerCase() + '_url', a = $(`[aria-label="${n}"]`, root), u = p[f] && netUrl(f, p[f]); if (a) { if (u) { any = true; a.href = u; a.target = '_blank'; a.rel = 'noopener nofollow'; } else a.style.display = 'none'; if (!any && n === 'TikTok') a.parentElement.style.display = 'none'; } });
    const fl = findText(root, 'Follow'), fb = fl && fl.closest('button,a');
    if (own && fb) { textNodes(fb)[0].nodeValue = 'Edit profile'; fb.style.background = 'rgba(196,200,210,.12)'; fb.style.color = '#fff'; fb.onclick = () => go('Settings'); }
    else if (blocked.has(uid) && fb) { textNodes(fb)[0].nodeValue = 'Unblock'; fb.onclick = async () => { const { error: e } = await sb.from('blocks').delete().eq('blocker_id', me.id).eq('blocked_id', uid); toast(e ? why(e) : 'Unblocked'); A.route(); }; }
    else followBtn(fb, uid, d => { fn += d; A.bind(root, 'followers', fn); });
    // gallery, contest entries and (on your own profile) saved photos
    const a0 = $('a[href="#/Photo"]', root), grid = a0 && a0.parentElement, tabs = ['Gallery', 'Contest entries', 'Saved'].map(n => { const e = $$('span', root).filter(x => x.textContent.trim() === n).pop(); return e; });
    if (grid) {
      const tpl = a0.cloneNode(true); $$('span', tpl).forEach(s => s.remove());
      const draw = (list, empty, canAdd) => { grid.innerHTML = ''; list.forEach(x => { const el = tpl.cloneNode(true); el.href = '#/Photo?id=' + x.id; const im = $('img', el); im.src = pub('posts', x.image_path); im.alt = x.caption || 'Night sky photo'; im.loading = 'lazy'; grid.appendChild(el); }); if (!list.length) grid.innerHTML = `<div class="empty-note" style="grid-column:1/-1">${empty}</div>`; if (own && canAdd) { const ad = document.createElement('button'); ad.setAttribute('aria-label', 'Add a photo to your gallery'); ad.style.cssText = 'aspect-ratio:1;border-radius:16px;border:1.5px dashed rgba(240,157,81,.6);background:rgba(240,157,81,.06);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:#F09D51;font-size:12px;font-weight:600'; ad.innerHTML = '<span class="ai ai-add-photo" style="width:28px;height:28px;background:#F09D51"></span>Add photo'; ad.onclick = () => newPost(); if (!list.length) grid.innerHTML = ''; grid.prepend(ad); } A.fit && A.fit(root); };
      const show = async k => { tabs.forEach((t, i) => { if (!t) return; t.style.cssText = 'cursor:pointer;padding-bottom:6px;' + (i === k ? 'font-weight:600;color:#fff;border-bottom:2px solid #F09D51' : 'color:#8D93A1'); t.setAttribute('aria-pressed', i === k); });
        if (k === 0) return draw(posts, 'No photos yet.', true); if (k === 1) return draw(entries, 'No contest entries yet.');
        const ids = saved(); const { data } = ids.length ? await sb.from('post_stats').select('*').in('id', ids.slice(-100)).order('created_at', { ascending: false }) : { data: [] }; draw((data || []).filter(x => !blocked.has(x.user_id)), 'Nothing saved yet. Tap the bookmark on a photo to keep it here.'); };
      tabs.forEach((t, k) => { if (!t) return; if (k === 2 && !own) { t.style.display = 'none'; tabs[2] = null; return; } t.setAttribute('role', 'button'); t.onclick = () => show(k); }); await show(0);
      const st = $('[data-b="photos"]', root).closest('.fin'); stack(root, [h1 && h1.closest('.fin'), st, tabs[0] && tabs[0].closest('.fin'), grid], [16, 16, 10]);
    }
    const set = $('[data-set]', root); if (set && !own) set.remove();
    const sh = $('[aria-label="Share profile"]', root); if (sh) { if (!own) { const m = sh.cloneNode(false); m.setAttribute('aria-label', 'More options'); m.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>'; m.style.color = '#fff'; m.style.fontSize = '18px'; m.style.marginLeft = '8px'; m.onclick = () => profileMenu(uid, shortName(p.full_name)); const w = document.createElement('div'); w.style.display = 'flex'; sh.replaceWith(w); w.append(sh, m); } sh.addEventListener('click', e => { e.preventDefault(); shareLink(p.full_name + ' on Astro Sky App', 'See these night-sky photos on Astro Sky App', '#/Profile?u=' + uid); }); }
  };
  function profileMenu(uid, name) { sheet(`<h3>${esc(name)}</h3><button class="sh-row" data-rep>Report this member</button><button class="sh-row" data-blk>Block ${esc(name)}</button><button class="sh-btn ghost" data-close>Cancel</button>`, c => { $('[data-rep]', c).onclick = () => reportSheet({ type: 'profile', id: uid }); $('[data-blk]', c).onclick = async () => { const { error } = await sb.from('blocks').insert({ blocker_id: me.id, blocked_id: uid }); closeSheet(); if (error && error.code !== '23505') return toast(why(error)); toast(name.replace(/\.$/, '') + ' is blocked'); A.route(); }; }); }

  // ---------- contest ----------
  C.Contest = async root => {
    await session(); const c = await contestBanner(root);
    const tick = () => { if (!c) return; const ms = Math.max(0, new Date(c.ends_at) - Date.now()); A.bind(root, 'days', Math.floor(ms / 864e5)); A.bind(root, 'hours', String(Math.floor(ms / 3600e3) % 24).padStart(2, '0')); A.bind(root, 'mins', String(Math.floor(ms / 60e3) % 60).padStart(2, '0')); };
    if (!c) { ['DECEMBER CHALLENGE', 'The Moon', '64 entries · one photo per member'].forEach((x, i) => txt(root, x, ['MONTHLY CHALLENGE', 'Coming soon', 'The first theme will be announced here'][i])); const dy = findText(root, 'days'); dy && (dy.closest('.fin').style.visibility = 'hidden'); }
    tick(); const iv = setInterval(() => { if (!document.body.contains(root)) return clearInterval(iv); tick(); }, 30e3);
    const enter = findText(root, 'Enter with a photo'); enter && enter.closest('a,button').addEventListener('click', e => { e.preventDefault(); newPost(true); }); if (enter && !c) enter.closest('a,button').style.display = 'none';
    let data = []; if (me && c) { const [{ data: d }, blocked] = await Promise.all([sb.from('post_stats').select('*').eq('contest_entry', true).gte('created_at', c.month + 'T00:00:00+04:00').order('like_count', { ascending: false }).order('created_at').limit(20), blockedIds()]); data = (d || []).filter(x => !blocked.has(x.user_id)).slice(0, 3); }
    const people = await profilesOf((data || []).map(x => x.user_id));
    if (me) sb.from('contests').select('*').eq('active', true).lt('ends_at', new Date().toISOString()).order('month', { ascending: false }).limit(1).then(async ({ data: old }) => { const w = old && old[0]; if (!w || !w.winner_post_id) return; const { data: x } = await sb.from('post_stats').select('*').eq('id', w.winner_post_id).maybeSingle(); if (!x || !root.isConnected) return; const pp = await profilesOf([x.user_id]), el = findText(root, 'Winner featured on astromauritius.com'); if (!el) return;
      el.textContent = 'Winner of ' + w.theme; const nx = el.nextElementSibling; if (nx) nx.textContent = shortName(pp[x.user_id] && pp[x.user_id].full_name) + ', see the photo'; const bx = el.closest('.fin') || el.parentElement; bx.style.cursor = 'pointer'; bx.setAttribute('role', 'button'); bx.onclick = () => go('Photo', { id: x.id }); });
    profile().then(p => { if (!p || !p.is_admin || !root.isConnected) return; const a = document.createElement('a'); a.href = '#/ContestAdmin'; a.className = 'adm'; a.textContent = 'Manage contests'; root.appendChild(a); });
    // podium order in the board: 2nd (Mélanie), 1st (Anaïs), 3rd (Kevin)
    const slots = [['Mélanie', '196', 1], ['Anaïs', null, 0], ['Kevin', '171', 2]];
    slots.map(sl => [...sl, findText(root, sl[0])]).forEach(([nm, likes, rank, el]) => { const e = data && data[rank]; if (!el) return;
      let card = el; while (card.parentElement && !$('img', card)) card = card.parentElement;
      const im0 = $('img', card); if (!e) { card.style.opacity = '.4'; if (im0) im0.style.visibility = 'hidden'; el.textContent = ['1st place', '2nd place', '3rd place'][rank]; if (el.previousElementSibling) el.previousElementSibling.style.display = 'none'; const lk = likes ? findText(root, likes) : $('[data-b="top"]', root), lr = lk && lk.closest('div'); if (lr) lr.style.visibility = 'hidden'; return; }
      el.textContent = shortName(people[e.user_id] && people[e.user_id].full_name).split(' ')[0]; if (el.previousElementSibling) avatar(el.previousElementSibling, people[e.user_id]); if (likes) txt(root, likes, e.like_count); else A.bind(root, 'top', e.like_count);
      const img = card && $('img', card); if (img) img.src = pub('posts', e.image_path); card.style.cursor = 'pointer'; card.onclick = ev => { ev.preventDefault(); go('Photo', { id: e.id }); }; });
  };

  // ---------- forum ----------
  const CATS = ['Beginners', 'Astrophoto', 'Gear', 'Sightings', 'Events'], OFF = 'Off topic', X2 = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  let fTop = 0, fCat = 'All', fSort = 0; const agoF = d => { const a = ago(d); return a === '1 min' ? 'just now' : a + ' ago'; };
  const tools = () => '<div class="c-tools" style="margin-right:-8px"><button class="c-ib" aria-label="Search" data-q><img src="assets/i/search.svg" alt="" class="ic"></button><button class="c-ib" aria-label="Notifications"><span class="ai ai-notification" aria-hidden="true"></span><span class="nd"></span></button></div>';
  C.Forum = async root => {
    if (!(await needAuth())) return; const cl = window.Clean;
    root.innerHTML = `<main><header class="c-head"><div><h1 style="font-size:30px;white-space:nowrap"><span style="color:#F09D51">Astro</span> <span style="color:#C4C8D2">Community</span></h1><p style="margin-top:8px;font-size:13px;color:#C4C8D2">Every member can read every discussion</p></div>${tools()}</header>
      ${cl.tabs([['Community', 'Feed'], ['Forum', 'Forum'], ['Contest', 'Contest'], ['Profile', 'Profile']], 'Forum')}
      <div class="f-s" role="tablist" aria-label="Forum"><button role="tab">Astronomy</button><button role="tab">Off topic</button></div>
      <div class="f-c" data-cats>${['All', ...CATS].map(c => `<button data-c0="${c}">${c}</button>`).join('')}</div>
      <input class="f-q" data-find-in type="search" placeholder="Search discussions" aria-label="Search discussions" hidden>
      <div class="f-h"><h2 data-h></h2><button class="lnk" data-sort></button></div><div class="f-l" data-l data-ld></div></main>
      <button class="f-n" aria-label="New discussion">${X2}New discussion</button><nav aria-label="Sections"></nav>`;
    cl.shell(root, 'Forum'); let query = ''; const list = $('[data-l]', root), inp = $('[data-find-in]', root);
    const [{ data: th, error: te }, blocked] = await Promise.all([sb.from('thread_stats').select('*').order('created_at', { ascending: false }).limit(200), blockedIds()]);
    const threads = (th || []).filter(t => !blocked.has(t.user_id)), people = await profilesOf(threads.map(t => t.user_id));
    function draw() {
      $$('[role=tab]', root).forEach((b, i) => b.setAttribute('aria-selected', i === fTop)); $('[data-cats]', root).hidden = !!fTop; $$('[data-c0]', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.c0 === fCat));
      $('[data-h]', root).textContent = fTop ? 'Off topic' : fCat === 'All' ? 'All discussions' : fCat; $('[data-sort]', root).innerHTML = (fSort ? 'Most replies' : 'Newest') + ' <svg width="10" height="12" viewBox="0 0 10 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 4L5 .9 8.5 4M1.5 8L5 11.1 8.5 8"/></svg>';
      const shown = threads.filter(t => (query ? true : fTop ? t.category === OFF : t.category !== OFF && (fCat === 'All' || t.category === fCat)) && (!query || (t.title + ' ' + (t.body || '')).toLowerCase().includes(query)));
      shown.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (fSort ? b.reply_count - a.reply_count : 0) || new Date(b.created_at) - new Date(a.created_at));
      list.innerHTML = shown.map(t => { const w = people[t.user_id]; return `<a class="f-r" href="#/Thread?id=${t.id}"><span><b>${esc(t.title)}</b><small>${[t.pinned ? '<span class="or">Pinned</span>' : '', esc(t.category || ''), esc(shortName(w && w.full_name)), t.image_path ? 'with a photo' : '', agoF(t.created_at)].filter(Boolean).join(', ')}</small></span><span><b>${t.reply_count}</b><small>${t.reply_count === 1 ? 'reply' : 'replies'}</small></span></a>`; }).join('') || `<p class="f-0">${te ? why(te) : query ? 'No discussion matches.' : 'No discussion here yet. Start the first one.'}</p>`;
    }
    $$('[role=tab]', root).forEach((b, i) => b.onclick = () => { fTop = i; draw(); }); $$('[data-c0]', root).forEach(b => b.onclick = () => { fCat = b.dataset.c0; draw(); }); $('[data-sort]', root).onclick = () => { fSort = 1 - fSort; draw(); };
    $('[data-q]', root).onclick = () => { inp.hidden = !inp.hidden; if (inp.hidden) { inp.value = query = ''; draw(); } else inp.focus(); }; inp.oninput = () => { query = inp.value.trim().toLowerCase(); draw(); };
    $('[aria-label="New discussion"]', root).onclick = () => newThread(fTop ? OFF : fCat); draw();
  };
  function newThread(cur) {
    let file = null;
    sheet(`<h3>New discussion</h3><input class="sh-in" data-t placeholder="Title" maxlength="140"><select class="sh-in" data-c aria-label="Topic">${[...CATS, OFF].map(c => `<option${c === cur ? ' selected' : ''}>${c}</option>`).join('')}</select><textarea class="sh-in" data-b placeholder="Your question or story" maxlength="3000"></textarea>
      <small style="display:block;color:#8D93A1;margin-top:8px">Photo (optional)</small><div data-pick style="display:flex;gap:8px;margin:6px 0"><button class="sh-btn ghost" data-cam style="flex:1;margin:0">Take a photo</button><button class="sh-btn ghost" data-gal style="flex:1;margin:0">Upload</button></div>
      <div data-prev style="margin:10px 0;border-radius:16px;overflow:hidden;display:none;position:relative"><img alt="Your photo" style="width:100%;max-height:240px;object-fit:cover;display:block"><button data-x aria-label="Remove the photo" style="position:absolute;right:8px;top:8px;width:44px;height:44px;border-radius:50%;background:rgba(1,17,36,.75);color:#fff;font-size:16px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <button class="sh-btn" data-go>Post discussion</button>`, c => {
      const pv = $('[data-prev]', c), got = f => { file = f; pv.style.display = f ? 'block' : 'none'; $('[data-pick]', c).style.display = f ? 'none' : 'flex'; if (f) $('img', pv).src = URL.createObjectURL(f); };
      $('[data-cam]', c).onclick = () => pickRaw(got, 'image/*', 'environment'); $('[data-gal]', c).onclick = () => pickRaw(got, 'image/*'); $('[data-x]', c).onclick = () => got(null);
      $('[data-go]', c).onclick = async () => { const b = $('[data-go]', c), title = $('[data-t]', c).value.trim(); if (title.length < 6) return toast('Give it a longer title'); b.disabled = true; b.textContent = file ? 'Uploading…' : 'Posting…'; let path = null;
        try { if (file) path = await putPhoto('posts', file, 1600, 'forum'); const { data, error } = await sb.from('forum_threads').insert({ user_id: me.id, title, body: $('[data-b]', c).value.trim(), category: $('[data-c]', c).value, image_path: path }).select('id').single(); if (error) throw error; closeSheet(); go('Thread', { id: data.id }); }
        catch (e) { if (path) sb.storage.from('posts').remove([path]); b.disabled = false; b.textContent = 'Post discussion'; toast(photoErr(e)); } };
    });
  }
  const forumPhoto = (path, alt) => { const b = document.createElement('button'); b.setAttribute('aria-label', 'Open photo'); b.style.cssText = 'display:block;width:100%;margin-top:10px;border-radius:16px;overflow:hidden;background:#000A16'; const im = document.createElement('img'); im.src = pub('posts', path); im.alt = alt; im.loading = 'lazy'; im.style.cssText = 'display:block;width:100%;max-height:300px;object-fit:cover'; b.appendChild(im); b.onclick = () => viewer(im.src, alt); return b; };
  C.Thread = async (root, q) => {
    if (!(await needAuth())) return; const cl = window.Clean;
    const DOTS = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>';
    root.innerHTML = `<main class="th">${cl.bar('Discussion', `<button aria-label="Discussion options" hidden>${DOTS}</button>`)}<section class="sec" data-ld style="padding-top:8px"></section></main>`; $('[data-back]', root).onclick = cl.goBack('Forum'); const sec = $('section', root);
    const { data: t, error } = await sb.from('thread_stats').select('*').eq('id', q.id || NIL).maybeSingle();
    if (!t) { const bad = error && error.code !== '22P02'; sec.innerHTML = `<h2 style="margin-top:40px">${bad ? 'Could not load the discussion' : 'Discussion not found'}</h2><p class="sub">${bad ? why(error) : 'It may have been deleted by its author.'}</p><a class="lnk" href="#/Forum">Back to the forum</a>`; return; }
    const ppl = await profilesOf([t.user_id]), au = ppl[t.user_id], an = shortName(au && au.full_name);
    sec.innerHTML = `<span class="th-k">${esc(t.category || 'General')}</span><h2 class="th-t">${esc(t.title)}</h2><a class="th-a" href="#/Profile?u=${t.user_id}"><span data-av></span><span>${esc(an)}, ${agoF(t.created_at)}</span></a>${t.body ? `<p class="th-b">${esc(t.body)}</p>` : ''}<h3 class="th-n" data-n></h3><div data-r></div>`;
    avatar($('[data-av]', sec), au); if (t.image_path) $('[data-n]', sec).before(forumPhoto(t.image_path, 'Photo by ' + an));
    const mb = $('[aria-label="Discussion options"]', root); mb.hidden = false; mb.onclick = () => moreMenu({ type: 'thread', id: t.id, owner: t.user_id, name: an, title: t.title, path: t.image_path });
    const box = $('[data-r]', sec), f = document.createElement('form'); f.className = 'th-c'; let rf = null, busy = false;
    f.innerHTML = '<div class="cmp-photo" hidden><img alt="Photo to send"><button type="button" aria-label="Remove the photo"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><button type="button" class="th-p" aria-label="Add a photo to your reply"><span class="ai ai-camera mono"></span></button><input placeholder="Share your thinking…" aria-label="Share your thinking" maxlength="1000" enterkeyhint="send" autocomplete="off"><button aria-label="Send"><span class="ai ai-send"></span></button>'; root.appendChild(f);
    const inp = $('input', f), chip = $('.cmp-photo', f), send = $('[aria-label="Send"]', f), setRf = v => { rf = v; chip.hidden = !v; if (v) $('img', chip).src = URL.createObjectURL(v); }; $('button', chip).onclick = () => setRf(null); $('.th-p', f).onclick = () => pickFile(setRf);
    async function replies() {
      const [{ data: rs, error: re }, blocked] = await Promise.all([sb.from('forum_replies').select('*').eq('thread_id', t.id).order('created_at'), blockedIds()]);
      if (re) { box.innerHTML = `<p class="f-0">${why(re)}</p>`; return; }
      const list = rs.filter(r => !blocked.has(r.user_id)); const [pp, { data: hv }] = await Promise.all([profilesOf(list.map(r => r.user_id)), sb.from('reply_helpful').select('reply_id,user_id').in('reply_id', list.map(r => r.id).concat([NIL]))]);
      $('[data-n]', sec).textContent = list.length ? plural(list.length, 'reply', 'replies') : 'No replies yet'; box.innerHTML = '';
      list.forEach(r => { const w = pp[r.user_id], rn = shortName(w && w.full_name), el = document.createElement('div'); el.className = 'th-r';
        el.innerHTML = `<div class="th-w"><a href="#/Profile?u=${r.user_id}"><span data-av></span><b>${esc(rn)}</b></a><small>${agoF(r.created_at)}</small><button aria-label="More options">${DOTS}</button></div>${r.body ? `<p class="th-b">${esc(r.body)}</p>` : ''}<div class="th-x"><button data-h><img src="assets/i/likes.svg" alt=""><span></span></button><button data-re>Reply</button></div>`;
        avatar($('[data-av]', el), w); if (r.image_path) $('.th-x', el).before(forumPhoto(r.image_path, 'Photo by ' + rn));
        const cnt = (hv || []).filter(h => h.reply_id === r.id), hb = $('[data-h]', el); let n = cnt.length, on = cnt.some(h => h.user_id === me.id), hbusy = false; const paint = () => { $('span', hb).textContent = n ? 'Helpful, ' + n : 'Helpful'; hb.setAttribute('aria-pressed', on); }; paint();
        hb.onclick = async () => { if (hbusy) return; hbusy = true; on = !on; n += on ? 1 : -1; paint(); const { error: e } = on ? await sb.from('reply_helpful').insert({ reply_id: r.id, user_id: me.id }) : await sb.from('reply_helpful').delete().eq('reply_id', r.id).eq('user_id', me.id); if (e && e.code !== '23505') { on = !on; n += on ? 1 : -1; paint(); toast(why(e)); } hbusy = false; };
        $('[data-re]', el).onclick = () => { inp.value = '@' + rn.replace(/\.$/, '') + ' '; inp.focus(); }; $('[aria-label="More options"]', el).onclick = () => moreMenu({ type: 'reply', id: r.id, owner: r.user_id, name: rn, path: r.image_path }); box.appendChild(el); });
    }
    f.onsubmit = async e => { e.preventDefault(); const body = inp.value.trim(); if ((!body && !rf) || busy) return; busy = true; send.style.opacity = '.5'; let path = null, er = null;
      try { if (rf) path = await putPhoto('posts', rf, 1600, 'forum'); ({ error: er } = await sb.from('forum_replies').insert({ thread_id: t.id, user_id: me.id, body, image_path: path })); } catch (x) { er = x; }
      if (er) { if (path) sb.storage.from('posts').remove([path]); toast(photoErr(er)); } else { inp.value = ''; setRf(null); await replies(); box.lastElementChild && box.lastElementChild.scrollIntoView({ block: 'center', behavior: 'smooth' }); } busy = false; send.style.opacity = ''; };
    await replies();
  };

  // ---------- contests, the organiser's page (admin account only) ----------
  C.ContestAdmin = async root => {
    if (!(await needAuth())) return; const p = await profile(), cl = window.Clean; if (!p || !p.is_admin) return go('Contest');
    const { data, error } = await sb.from('contests').select('month,theme,ends_at,active,details,cover_path,winner_post_id').order('month', { ascending: false }).limit(12);
    const off = error && /42703|PGRST204/.test(error.code || '') || (error && /column/.test(error.message || '')), today = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10), D = v => S.fmtDate(v, { day: 'numeric', month: 'short', year: 'numeric' }), day = m => new Date(m + 'T12:00:00+04:00');
    const all = data || [], ended = c => new Date(c.ends_at) < Date.now(), state = c => ended(c) ? 'Ended ' + D(new Date(c.ends_at)) : !c.active ? 'Closed to members, ends ' + D(new Date(c.ends_at)) : c.month > today ? 'Opens ' + D(day(c.month)) : 'Open, ends ' + D(new Date(c.ends_at));
    const n0 = new Date(Date.now() + 4 * 3600e3), nx = Date.UTC(n0.getUTCFullYear(), n0.getUTCMonth() + 1, 1), iso = x => new Date(x).toISOString().slice(0, 10), st = iso(nx), en = iso(Date.UTC(n0.getUTCFullYear(), n0.getUTCMonth() + 2, 0));
    root.innerHTML = `<main>${cl.bar('Contests')}<p class="sub" style="margin:0 20px">Only your account sees this page. Members see a contest from its start date.</p>
      ${off ? '<section class="sec"><h2>Not switched on yet</h2><p class="sub">The contest tools need one database update first. Nothing is open to members.</p></section>' : `<section class="sec" style="padding-top:28px"><h2>Your contests</h2>${error ? `<p class="sub">${why(error)}</p>` : all.length ? all.map((c, i) => `<div class="k-a"><div class="k-t"><div><b>${esc(c.theme)}</b><small>${state(c)}</small></div>${ended(c) ? '' : `<button role="switch" aria-checked="${!!c.active}" aria-label="Open to members" data-sw2="${i}"><i></i></button>`}</div><div><button class="lnk" data-w="${i}">${c.winner_post_id ? 'Change the winner' : 'Pick the winner'}</button><button class="lnk" data-del="${i}">Delete</button></div></div>`).join('') : '<p class="sub">No contest yet. Members read “Coming soon”.</p>'}</section>
      <section class="sec"><h2>New contest</h2><form data-f><label class="k-l">Theme<input name="t" maxlength="60" placeholder="The Milky Way" required minlength="3"></label><div class="k-2"><label class="k-l">Starts<input name="a" type="date" value="${st}" min="${today}" required></label><label class="k-l">Ends<input name="b" type="date" value="${en}" min="${today}" required></label></div><label class="k-l">What to photograph<textarea name="d" maxlength="300" rows="3" placeholder="One photo taken this month, with your phone or camera"></textarea></label><button type="button" class="k-v" data-cv>${'<span class="ai ai-images"></span>'}<span>Add a cover photo</span></button><button class="pill" style="margin-top:24px">Schedule the contest</button><p class="sub">It opens by itself on the start date and closes at the end of the last day.</p></form></section>`}</main><nav aria-label="Sections"></nav>`;
    cl.shell(root, 'ContestAdmin'); $('[data-back]', root).onclick = cl.goBack('Contest'); const again = m => { toast(m); A.route(); };
    $$('[data-sw2]', root).forEach(b => b.onclick = async () => { const c = all[+b.dataset.sw2]; b.disabled = true; const { data: d, error: e } = await sb.from('contests').update({ active: !c.active }).eq('month', c.month).select('month'); if (e || !d.length) { b.disabled = false; return toast(why(e)); } again(c.active ? 'Hidden from members' : 'Open to members'); });
    $$('[data-del]', root).forEach(b => b.onclick = () => { const c = all[+b.dataset.del]; sheet(`<h3>Delete this contest?</h3><p>${esc(c.theme)} will disappear. The photos of the members stay in the feed.</p><button class="sh-btn" data-ok>Delete the contest</button>`, s => { $('[data-ok]', s).onclick = async () => { const { error: e } = await sb.from('contests').delete().eq('month', c.month); closeSheet(); if (e) return toast(why(e)); again('Contest deleted'); }; }); });
    $$('[data-w]', root).forEach(b => b.onclick = async () => { const c = all[+b.dataset.w]; const { data: es } = await sb.from('post_stats').select('*').eq('contest_entry', true).gte('created_at', c.month + 'T00:00:00+04:00').lte('created_at', c.ends_at).order('like_count', { ascending: false }).order('created_at').limit(30); const pp = await profilesOf((es || []).map(x => x.user_id));
      sheet(`<h3>Pick the winner</h3>${es && es.length ? `<div class="k-g">${es.map((x, i) => `<button data-e="${i}" aria-pressed="${x.id === c.winner_post_id}"><img src="${pub('posts', x.image_path)}" alt=""><b>${esc(shortName(pp[x.user_id] && pp[x.user_id].full_name))}</b><small>${plural(x.like_count, 'like')}</small></button>`).join('')}</div>` : '<p>No photo has entered this contest yet.</p>'}`, s => { $$('[data-e]', s).forEach(z => z.onclick = async () => { const { data: d, error: e } = await sb.from('contests').update({ winner_post_id: es[+z.dataset.e].id }).eq('month', c.month).select('month'); closeSheet(); if (e || !d.length) return toast(why(e)); again('Winner saved'); }); }); });
    const fm = $('[data-f]', root); if (!fm) return; let cover = null, busy = false; $('[data-cv]', root).onclick = () => pickFile(x => { cover = x; $('[data-cv]', root).innerHTML = `<img src="${URL.createObjectURL(x)}" alt=""><span>Change the cover photo</span>`; });
    fm.onsubmit = async e => { e.preventDefault(); if (busy) return; const v = new FormData(fm), a = v.get('a'), z = v.get('b'); if (z < a) return toast('The end date must be after the start date'); if (all.some(c => c.month <= z && iso(+new Date(c.ends_at) + 4 * 3600e3) >= a)) return toast('Another contest already uses these dates'); busy = true; let path = null;
      try { if (cover) path = await putPhoto('posts', cover, 1600, 'contest'); const { error: er } = await sb.from('contests').insert({ month: a, theme: v.get('t').trim(), ends_at: z + 'T23:59:59+04:00', active: true, details: v.get('d').trim() || null, cover_path: path }); if (er) throw er; again('Contest scheduled'); } catch (x) { if (path) sb.storage.from('posts').remove([path]); toast(photoErr(x)); } busy = false; };
  };
  C.Report = root => go('Forum');

  // ---------- settings (Me) ----------
  const cleanUser = v => { v = (v || '').trim().replace(/^@/, ''); return !v ? null : /^[^@<>/]{3,30}$/.test(v) ? v : undefined; };
  function connect(n, p) {
    const f = n.toLowerCase() + '_url', cur = p[f], base = n === 'TikTok' ? 'tiktok.com/@' : n.toLowerCase() + '.com/', nameOf = u => decodeURIComponent(u.replace(/^https?:\/\/[^/]+\//, '').replace(/^@/, '').replace(/\/+$/, ''));
    sheet(`<div style="display:flex;align-items:center;gap:12px;margin-bottom:8px"><span class="ai ai-${n.toLowerCase()}" style="width:32px;height:32px;background:#F09D51;flex:none"></span><h3 style="margin:0">${cur ? 'Your ' + n : 'Connect ' + n}</h3></div>
      <p>Type your ${n} name. No link to copy.</p>
      <label class="sh-in" style="display:flex;align-items:center;gap:1px;cursor:text"><span style="color:#8D93A1;font-size:13px;flex:none">${base}</span><input data-v aria-label="${n} name" value="${esc(cur ? nameOf(cur) : '')}" placeholder="yourname" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" style="flex:1;min-width:0;background:none;border:0;outline:none;color:#fff;font:inherit;height:44px"></label>
      <button class="sh-btn ghost" data-see>Check it in ${n}</button><button class="sh-btn" data-ok>${cur ? 'Save' : 'Connect'}</button>${cur ? `<button class="sh-row" data-off style="justify-content:center;border:0;color:#C4C8D2">Disconnect ${n}</button>` : ''}`, c => {
      const val = () => { const u = netUrl(f, $('[data-v]', c).value); if (!u) toast(u === null ? 'Type your ' + n + ' name first' : 'That does not look like a ' + n + ' name'); return u; };
      const save = async (u, msg) => { const { error } = await sb.from('profiles').update({ [f]: u }).eq('id', me.id); if (error) return toast(why(error)); closeSheet(); toast(msg); A.route(); };
      $('[data-see]', c).onclick = () => { const u = val(); if (u) window.open(u, '_blank', 'noopener'); };
      $('[data-ok]', c).onclick = () => { const u = val(); if (u) save(u, n + ' added to your profile'); };
      const off = $('[data-off]', c); off && (off.onclick = () => save(null, n + ' removed from your profile')); });
  }
  function changePassword() {
    const f = (k, ph, ac) => `<input class="sh-in" type="password" data-${k} placeholder="${ph}" aria-label="${ph}" autocomplete="${ac}" maxlength="72">`;
    sheet(`<h3>Change password</h3><p>For ${esc(me.email)}.</p><input type="email" autocomplete="username" value="${esc(me.email)}" hidden>${f('old', 'Current password', 'current-password')}${f('new', 'New password (8+ characters)', 'new-password')}${f('rep', 'New password again', 'new-password')}
      <label class="sh-row" style="border:0"><input type="checkbox" data-show style="accent-color:#F09D51;width:18px;height:18px"> Show passwords</label><button class="sh-btn" data-ok>Save new password</button><button class="sh-row" data-fg style="justify-content:center;border:0;color:#C4C8D2">I forgot my current password</button>`, c => {
      const o = $('[data-old]', c), a = $('[data-new]', c), r = $('[data-rep]', c), ok = $('[data-ok]', c);
      $('[data-show]', c).onchange = e => [o, a, r].forEach(i => i.type = e.target.checked ? 'text' : 'password');
      ok.onclick = async () => {
        if (!o.value) return toast('Type your current password'); if (a.value.length < 8) return toast('New password: 8 characters minimum'); if (a.value !== r.value) return toast('The two new passwords are different'); if (a.value === o.value) return toast('Choose a password different from the current one');
        ok.disabled = true; ok.textContent = 'Saving…'; const back = m => { ok.disabled = false; ok.textContent = 'Save new password'; toast(m); };
        const { error: e1 } = await sb.auth.signInWithPassword({ email: me.email, password: o.value }); if (e1) return back(e1.status === 400 || /credential/i.test(e1.message) ? 'Your current password is not right' : why(e1));
        const { error: e2 } = await sb.auth.updateUser({ password: a.value }); if (e2) return back(/weak|pwned|leaked/i.test((e2.code || '') + e2.message) ? 'That password is too easy to guess. Choose another one.' : why(e2));
        closeSheet(); toast('Password changed');
      };
      $('[data-fg]', c).onclick = async () => { const { error } = await sb.auth.resetPasswordForEmail(me.email, { redirectTo: location.origin + location.pathname }); if (error) return toast(why(error)); closeSheet(); toast('We sent you an email to choose a new password'); };
    });
  }
  C.Settings = async root => {
    if (!(await needAuth())) return;
    const p = await profile(true); if (!p) return missing(root, 'Could not load your account', why());
    root.classList.add('set'); $$('div[style*="letter-spacing:.1em"]', root).forEach(d => { const x = d.textContent.trim(); d.textContent = x[0] + x.slice(1).toLowerCase().replace('astro mauritius', 'Astro Mauritius'); });
    txt(root, 'Sent to inquiry@astromauritius.com', 'Goes to hello@astromauritius.com');
    ['facebook_url', 'instagram_url', 'tiktok_url'].forEach((f, i) => { const el = findText(root, ['Facebook', 'Instagram', 'TikTok'][i]), r = el && el.closest('a,button,div[style*="min-height"]'), v = r && textNodes(r).filter(n => n.nodeValue.trim() && n.nodeValue.trim() !== ['Facebook', 'Instagram', 'TikTok'][i]).pop(); if (!v) return; const u = p[f]; v.nodeValue = u ? '@' + decodeURIComponent(u.replace(/^https?:\/\/[^/]+\//, '').replace(/^@/, '').replace(/[/?].*$/, '')).slice(0, 18) : 'Connect'; v.parentElement.style.color = u ? '#C4C8D2' : '#F09D51'; });
    avatar(findText(root, 'AR'), p); txt(root, 'Anaïs Rivière', p.full_name, 'all'); txt(root, '@anais.sky · Black River', (p.username ? '@' + p.username + ' · ' : '') + region(p));
    txt(root, 'Black River', p.region || 'Add');
    const pwr = findText(root, 'Password'), pwb = pwr && pwr.closest('div[style*="min-height"]'); if (pwb) { pwb.setAttribute('role', 'button'); pwb.tabIndex = 0; pwb.style.cursor = 'pointer'; pwb.onclick = () => changePassword(); }
    const pic = $('[aria-label="Change profile picture"]', root); pic && pic.addEventListener('click', e => { e.preventDefault(); pickFile(async f => { toast('Uploading…'); if (await uploadAvatar(f)) toast('Profile picture updated'); A.route(); }, 'image/*', { title: 'Profile picture', selfie: true }); });
    const edit = (label, field, opts = {}) => { const el = findText(root, label); const row = el && el.closest('a,button,div[style*="min-height"]'); if (!row) return; row.style.cursor = 'pointer';
      row.addEventListener('click', e => { if (e.target.closest('[data-sw]')) return; e.preventDefault();
        sheet(`<h3>${label}</h3>${opts.area ? `<textarea class="sh-in" data-v maxlength="300">${esc(p[field] || '')}</textarea>` : `<input class="sh-in" data-v value="${esc(p[field] || '')}" placeholder="${opts.ph || ''}">`}<button class="sh-btn" data-ok>Save</button>`, c => { $('[data-ok]', c).onclick = async () => { let v = $('[data-v]', c).value.trim(); if (NET[field]) { v = netUrl(field, v); if (v === undefined) return toast('Enter your ' + label + ' name or its link'); } const { error } = await sb.from('profiles').update({ [field]: v || null }).eq('id', me.id); closeSheet(); toast(error ? why(error) : 'Saved'); A.route(); }; }); }); };
    // name and username together
    const fnEl = findText(root, 'Full name'), fnRow = fnEl && fnEl.closest('a,button,div[style*="min-height"]'); if (fnRow) { fnRow.style.cursor = 'pointer'; fnRow.addEventListener('click', e => { e.preventDefault(); sheet(`<h3>Name and username</h3><small style="color:#8D93A1">Full name</small><input class="sh-in" data-v maxlength="80" value="${esc(p.full_name)}"><small style="color:#8D93A1">Username</small><input class="sh-in" data-u maxlength="30" value="${esc(p.username || '')}" placeholder="kevin.sky"><button class="sh-btn" data-ok>Save</button>`, c => { $('[data-ok]', c).onclick = async () => { const v = $('[data-v]', c).value.trim(), u = cleanUser($('[data-u]', c).value); if (!v) return toast('Enter your name'); if (u === undefined) return toast('Username: 3 to 30 characters, no @ or /'); const { error } = await sb.from('profiles').update({ full_name: v, username: u }).eq('id', me.id); if (error) return toast(error.code === '23505' ? 'That username is taken' : why(error)); closeSheet(); toast('Saved'); A.route(); }; }); }); }
    edit('Biography', 'bio', { area: true }); ['Facebook', 'Instagram', 'TikTok'].forEach(n => { const el = findText(root, n), row = el && el.closest('a,button,div[style*="min-height"]'); if (row) { row.style.cursor = 'pointer'; row.setAttribute('role', 'button'); row.addEventListener('click', e => { e.preventDefault(); connect(n, p); }); } });
    const reg = findText(root, 'Region'); const rr = reg && reg.closest('a,button,div[style*="min-height"]'); rr && rr.addEventListener('click', e => { e.preventDefault(); A.choosePlace({ title: 'Region', current: (reg.closest('a,button,div[style*="min-height"]').textContent.match(/Region\s*(.*)$/) || [])[1], onPick: async p => { const { error } = await sb.from('profiles').update({ region: p.n }).eq('id', me.id); closeSheet(); toast(error ? why(error) : 'Saved'); A.route(); } }); });
    // newsletter switch reflects the profile
    const nl = checkbox(root, 'Astro Mauritius Newsletter'); if (nl) { if (nl.on !== !!p.newsletter) paintBox(nl, !!p.newsletter); nl.row.style.cursor = 'pointer'; nl.row.setAttribute('role', 'checkbox'); nl.row.setAttribute('aria-checked', !!p.newsletter); let busy = false;
      nl.row.addEventListener('click', async e => { e.preventDefault(); if (busy) return; busy = true; const on = !nl.on; paintBox(nl, on); const { error } = await sb.from('profiles').update({ newsletter: on }).eq('id', me.id); if (error) { paintBox(nl, !on); toast(why(error)); } else { myProfile = null; nl.row.setAttribute('aria-checked', on); toast(on ? 'Subscribed to the newsletter' : 'Unsubscribed'); } busy = false; }); }
    // notification switches are stored on this phone
    { const cr = findText(root, 'Contest reminders'), r = cr && cr.closest('label,div[style*="min-height"],a'); sb.from('contests').select('month').limit(1).then(({ data }) => { if (r && !(data && data.length)) { r.style.opacity = '.45'; r.style.pointerEvents = 'none'; cr.textContent = 'Contest reminders · coming soon'; } }); }
    ['Celestial events in Mauritius', 'Astro Mauritius events', 'Likes and comments', 'New forum discussions', 'Contest reminders'].forEach(n => { const el = findText(root, n); const row = el && el.closest('label,div[style*="min-height"],a'); const tr = row && $('span[style*="width:46px;height:28px"]', row); if (!tr) return; const k = 'notif.' + n; A.setSwitch(tr, store.get(k, true)); row.addEventListener('sw', async e => { store.set(k, e.detail); if (window.Push) { if (e.detail && Push.state() !== 'on') { const r = await Push.enable(); if (!r.ok) toast(r.why === 'ios' ? 'On iPhone, add the app to your Home Screen first' : 'Allow notifications in your phone settings'); } else Push.sync(); } }); });
    // language and default location
    A.langSwitch(root);
    const dl = findText(root, 'Flic en Flac'); dl && (dl.textContent = A.short(S.getLoc().n));
    // feedback → email
    const fb = findText(root, 'Tell us what you think, or report a problem…'); if (fb) { const ta = document.createElement('textarea'); ta.placeholder = fb.textContent; Object.assign(ta.style, { width: '100%', height: '100%', background: 'transparent', border: 0, outline: 'none', color: '#fff', font: 'inherit', resize: 'none' }); fb.replaceWith(ta);
      const send = findText(root, 'Send'); const sb0 = send && send.closest('a,button'); ta.maxLength = 2000; let fbusy = false; sb0 && sb0.addEventListener('click', async e => { e.preventDefault(); const m = ta.value.trim(); if (!m) return toast('Write your message first'); if (fbusy) return; fbusy = true; sb0.style.opacity = '.6';
        let ver = ''; try { ver = (await caches.keys()).find(k => /^astro-v2/.test(k)) || ''; } catch (er) {} const { error } = await sb.from('feedback').insert({ message: m, device: navigator.userAgent.slice(0, 300), app_version: ver }); fbusy = false; sb0.style.opacity = '';
        if (error) return toast(/too many/.test(error.message) ? 'You have sent a lot today. Please try again tomorrow.' : why(error)); mailFeedback(m, ver); ta.value = ''; sheet('<h3>Thank you</h3><p>Your message was sent to Astro Mauritius. If we need to answer, we will write to your account email.</p><button class="sh-btn" data-close>OK</button>'); }); }
    // delete account and sign out
    const del = findText(root, 'Delete my account'); del && del.closest('a').addEventListener('click', e => { e.preventDefault(); deleteFlow(); });
    const so = findText(root, 'Sign out'); so && so.closest('a,button').addEventListener('click', async e => { e.preventDefault(); await sb.auth.signOut({ scope: 'local' }); me = myProfile = null; toast('Signed out'); go('Tonight'); });
    phoneAccess(root);
  };
  // copy of the feedback by email to hello@astromauritius.com (Netlify form "feedback"); the app keeps its own copy too
  function mailFeedback(m, ver) {
    const b = new URLSearchParams({ 'form-name': 'feedback', subject: 'Astro Sky App feedback', name: (myProfile && myProfile.full_name) || '', email: me.email || '', message: m, version: ver, phone: navigator.userAgent.slice(0, 200) });
    fetch('/feedback-form.html', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: b.toString(), keepalive: true }).catch(() => {});
  }
  // ---------- phone access: what the phone allows right now, tap to allow it or to learn where to change it ----------
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const ask = async name => { try { return (await navigator.permissions.query({ name })).state; } catch (e) { return null; } };
  const PHONE = {
    Location: { why: 'Sets your sky times, weather, light pollution and nearest town.', need: 'Used only when you choose “Use my location”.',
      state: async () => !navigator.geolocation ? 'none' : (await ask('geolocation')) || store.get('perm.loc', 'prompt'),
      allow: () => new Promise(r => navigator.geolocation.getCurrentPosition(() => r('granted'), e => r(e.code === 1 ? 'denied' : 'granted'), { timeout: 12000, maximumAge: 6e5 })), key: 'perm.loc' },
    'Motion sensors': { why: 'Turns the Sky Map as you move your phone.', need: 'Used only in Compass and AR camera mode.',
      state: async () => { const D = window.DeviceOrientationEvent; if (!D || !('ontouchstart' in window)) return 'none'; if (IOS && typeof D.requestPermission === 'function') return store.get('perm.motion', 'prompt'); return (await ask('gyroscope')) || 'granted'; },
      allow: async () => { const D = window.DeviceOrientationEvent; if (typeof D.requestPermission !== 'function') return (await ask('gyroscope')) || 'granted'; try { return await D.requestPermission(); } catch (e) { return 'denied'; } }, key: 'perm.motion' },
    Camera: { why: 'Draws the sky over your camera view.', need: 'Used only in AR camera mode. Pictures are never saved or sent.',
      state: async () => !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ? 'none' : (await ask('camera')) || store.get('perm.cam', 'prompt'),
      allow: async () => { try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); s.getTracks().forEach(t => t.stop()); return 'granted'; } catch (e) { return e.name === 'NotAllowedError' ? 'denied' : e.name === 'NotFoundError' ? 'none' : 'prompt'; } }, key: 'perm.cam' } };
  const PWORD = { granted: ['Allowed', '#3DD68C'], prompt: ['Only when needed', '#F09D51'], denied: ['Not allowed', '#E6504D'], none: ['Not on this device', '#8D93A1'] };
  const howTo = n => IOS ? `On iPhone: Settings › Apps › Safari › ${n === 'Motion sensors' ? 'Motion & Orientation Access' : n}, then choose Allow or Ask. Close the app and open it again.` : `On Android: hold the Astro Sky icon › App info › Permissions › ${n === 'Motion sensors' ? 'Sensors' : n}. In Chrome: tap the icon left of the address › Permissions.`;
  function phoneAccess(root) {
    const rowOf = n => { const el = findText(root, n); return el && el.closest('div[style*="min-height"]'); };
    const live = (r, fn) => { r.setAttribute('role', 'button'); r.tabIndex = 0; r.style.cursor = 'pointer'; r.onclick = e => { e.preventDefault(); fn(); }; r.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } }; };
    Object.entries(PHONE).forEach(([n, P]) => {
      const r = rowOf(n); if (!r) return; const v = r.lastElementChild, tn = [...v.childNodes].find(x => x.nodeType === 3); if (!tn) return; r.dataset.perm = n;
      const paint = async () => { const s = await P.state(); tn.nodeValue = PWORD[s][0]; v.style.color = PWORD[s][1]; v.style.whiteSpace = 'nowrap'; r.dataset.state = s; return s; };
      paint(); try { navigator.permissions.query({ name: n === 'Location' ? 'geolocation' : n === 'Camera' ? 'camera' : 'gyroscope' }).then(q => { q.onchange = paint; }, () => {}); } catch (e) {}
      live(r, async () => { const s = await paint();
        const doAsk = async () => { closeSheet(); const x = await P.allow(); store.set(P.key, x); await paint(); toast(n + ': ' + PWORD[x][0].toLowerCase()); };
        sheet(`<h3>${n}</h3><p>${P.why} ${P.need}</p><div class="sh-row" style="display:flex;justify-content:space-between"><span>Now</span><b style="color:${PWORD[s][1]}">${PWORD[s][0]}</b></div>${s === 'prompt' ? '<button class="sh-btn" data-allow>Allow now</button><p style="font-size:12px;color:#8D93A1;margin:10px 0 0">Or leave it: your phone will ask the first time you need it.</p>' : s === 'none' ? '<p style="font-size:12px;color:#8D93A1">This device or browser does not have it. The rest of the app works without it.</p>' : `<p style="font-size:12px;color:#C4C8D2;margin:12px 0 0">${s === 'granted' ? 'To stop it' : 'To allow it'}, only your phone can change this. ${howTo(n)}</p>`}<button class="sh-btn ghost" data-close>Close</button>`, c => { const b = $('[data-allow]', c); if (b) b.onclick = doAsk; }); });
    });
    const cal = rowOf('Calibrate compass'); if (cal) live(cal, () => (window.openSkyMap || (u => location.href = u))('skymap/?calibrate=1'));
  }
  function deleteFlow() {
    sheet(`<h3>Delete my account</h3><p>This removes your account, profile, photos, posts, comments, likes and forum activity for good. It cannot be undone.</p><input class="sh-in" data-v placeholder="Type DELETE to confirm" autocapitalize="characters"><button class="sh-btn" data-ok style="background:#E6504D">Delete my account</button><button class="sh-btn ghost" data-close>Cancel</button>`, c => {
      $('[data-ok]', c).onclick = async () => { if ($('[data-v]', c).value.trim() !== 'DELETE') return toast('Type DELETE to confirm'); const b = $('[data-ok]', c); b.disabled = true; b.textContent = 'Deleting…';
        const { data, error } = await sb.functions.invoke('delete-account', { body: { confirm: 'DELETE', source: 'app' } });
        if (error || !data || !data.deleted) { b.disabled = false; b.textContent = 'Delete my account'; return toast('Deletion failed. Email hello@astromauritius.com'); }
        await sb.auth.signOut(); me = myProfile = null; closeSheet(); toast('Your account is deleted'); go('Tonight'); };
    });
  }
  async function exportData() { if (!(await needAuth())) return; const { data, error } = await sb.rpc('export_my_data'); if (error) return toast('Could not export'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = 'astro-sky-my-data.json'; a.click(); toast('Your data is downloaded'); }
  const privacyBase = C.Privacy;
  C.Privacy = async root => {
    privacyBase && privacyBase(root);
    const d = findText(root, 'Download my data'); d && d.closest('a').addEventListener('click', e => { e.preventDefault(); exportData(); });
    const x = findText(root, 'Delete my account'); x && x.closest('a').addEventListener('click', async e => { e.preventDefault(); if (await needAuth()) deleteFlow(); });
    if (d) { const bl = d.closest('a').cloneNode(true); $('.ai', bl).className = 'ai ai-blocked-members'; textNodes(bl).pop().nodeValue = 'Blocked members'; bl.addEventListener('click', e => { e.preventDefault(); blockedSheet(); }); d.closest('a').before(bl); }
    const track = n => { const el = findText(root, n), row = el && el.parentElement.parentElement; return row && $('span[style*="width:46px;height:28px"]', row); };
    const cr = track('Crash reports'); if (cr) cr.parentElement.style.display = 'none'; // the app collects none
    await session(); const rg = track('Show my region on my profile'); if (rg) { if (!me) rg.parentElement.style.display = 'none'; else { const p = await profile(); A.setSwitch(rg, !p || p.show_region !== false); rg.addEventListener('sw', async ev => { const { error } = await sb.from('profiles').update({ show_region: ev.detail }).eq('id', me.id); myProfile = null; toast(error ? why(error) : ev.detail ? 'Your region is visible to members' : 'Your region is hidden'); }); } }
    if (me) { const p = await profile(); ['Astro Mauritius newsletter'].forEach(n => { const el = findText(root, n); const row = el && el.closest('div'); const tr = row && row.parentElement && $('span[style*="width:46px;height:28px"]', row.parentElement); if (tr) { A.setSwitch(tr, !!(p && p.newsletter)); row.parentElement.addEventListener('sw', async ev => { await sb.from('profiles').update({ newsletter: ev.detail }).eq('id', me.id); }); } }); }
  };

  // ---------- clear sky reports (status, optional comment and photo; shown on the real island map) ----------
  const ST = { clear: ['Clear', '#F09D51'], partly: ['Partly', '#C4C8D2'], cloudy: ['Cloudy', '#5D6B82'] };
  const ico = (k, sz = 16) => `<img src="assets/i/report-${k}.svg" width="${sz}" height="${sz}" alt="" aria-hidden="true" style="flex:none">`;
  const hhmm = d => S.fmtT(new Date(d));
  const agoR = d => { const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 60e3)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
  async function report(status, withPhoto) {
    if (!(await needAuth())) return; const loc = S.getLoc(); let file = null, st = status || 'clear';
    sheet(`<h3>Your sky report</h3><p style="margin-top:2px">${esc(A.short(loc.n))} · visible to everyone for 2 hours</p>
      <div data-st style="display:flex;gap:8px;margin:10px 0 12px">${Object.keys(ST).map(k => `<button data-k="${k}" style="flex:1;height:44px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;font-weight:600">${ico(k)}${ST[k][0]}</button>`).join('')}</div>
      <textarea class="sh-in" data-note maxlength="280" placeholder="Add a comment (optional): what you can see, haze, Moon…"></textarea>
      <small style="display:block;color:#8D93A1;margin-top:8px">Photo (optional)</small><div style="display:flex;gap:8px;margin:6px 0"><button class="sh-btn ghost" data-cam style="flex:1;margin:0">Take a photo</button><button class="sh-btn ghost" data-gal style="flex:1;margin:0">Upload</button></div><div data-prev style="margin:10px 0;border-radius:16px;overflow:hidden;display:none"><img style="width:100%;display:block"></div>
      <button class="sh-btn" data-go>Send report</button>`, c => {
      const paint = () => $$('[data-k]', c).forEach(b => { const on = b.dataset.k === st; b.style.background = on ? 'rgba(240,157,81,.14)' : 'transparent'; b.style.border = '1px solid ' + (on ? ST[b.dataset.k][1] : 'rgba(196,200,210,.2)'); b.style.color = on ? '#fff' : '#C4C8D2'; });
      $$('[data-k]', c).forEach(b => b.onclick = () => { st = b.dataset.k; paint(); }); paint();
      const got = f => { file = f; const pv = $('[data-prev]', c); pv.style.display = 'block'; $('img', pv).src = URL.createObjectURL(f); };
      $('[data-cam]', c).onclick = () => pickRaw(got, 'image/*', 'environment'); $('[data-gal]', c).onclick = () => pickRaw(got, 'image/*');
      $('[data-go]', c).onclick = async () => {
        const b = $('[data-go]', c); b.disabled = true; b.textContent = file ? 'Uploading…' : 'Sending…';
        try {
          let photo_path = null;
          if (file) { const blob = await shrink(file, 1600), path = `${me.id}/sky-${Date.now()}.jpg`; const up = await sb.storage.from('posts').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error; photo_path = path; }
          const note = $('[data-note]', c).value.trim() || null;
          const { error } = await sb.from('sky_reports').insert({ user_id: me.id, place: loc.n, lat: +loc.lat.toFixed(3), lon: +loc.lon.toFixed(3), status: st, note, photo_path }); if (error) throw error;
          closeSheet(); toast('Thanks! Your sky report is live'); if (/ClearSky/.test(location.hash)) A.route();
        } catch (e) { b.disabled = false; b.textContent = 'Send report'; toast('Could not send, try again'); }
      };
    });
  }
  function reportDetail(r, p) {
    const k = ST[r.status] ? r.status : 'clear', nm = (p && (p.full_name || p.username)) || 'Astro member';
    sheet(`<div style="display:flex;align-items:center;gap:12px;margin-bottom:6px"><span data-av style="width:44px;height:44px;border-radius:50%;flex:none;display:grid;place-items:center;background:linear-gradient(135deg,rgba(240,157,81,.35),rgba(93,93,98,.35));border:1.5px solid rgba(196,200,210,.4);font-family:'League Spartan',Montserrat,sans-serif;font-weight:600"></span>
      <div style="flex:1;min-width:0"><h3 style="margin:0">${esc(nm)}</h3><small style="display:block;color:#8D93A1">${esc(A.short(r.place || ''))}</small></div>
      <span style="height:26px;padding:0 10px;border-radius:999px;border:1px solid ${ST[k][1]};color:${ST[k][1]};font-size:11px;font-weight:600;display:inline-flex;align-items:center;gap:5px">${ico(k, 13)}${ST[k][0]}</span></div>
      <div class="sh-row" style="display:flex;justify-content:space-between"><span>Submitted</span><b>${hhmm(r.created_at)} · ${agoR(r.created_at)} ago</b></div>
      ${r.note ? `<p style="font-size:14px;line-height:1.5;color:#fff;margin:12px 0">“${esc(r.note)}”</p>` : `<p style="font-size:12px;color:#8D93A1;margin:12px 0">No comment added.</p>`}
      ${r.photo_path ? `<div style="border-radius:16px;overflow:hidden;margin-bottom:10px"><img src="${pub('posts', r.photo_path)}" alt="Sky photo by ${esc(nm)}" style="width:100%;display:block"></div>` : ''}
      ${p ? `<button class="sh-btn ghost" data-prof>View profile</button>` : ''}`, c => { avatar($('[data-av]', c), p); const pb = $('[data-prof]', c); pb && (pb.onclick = () => { closeSheet(); go('Profile', { u: r.user_id }); }); });
  }
  const clearBase = C.ClearSky;
  C.ClearSky = async root => {
    clearBase && clearBase(root);
    const since = new Date(Date.now() - 2 * 3600e3).toISOString();
    const { data } = await sb.from('sky_reports').select('*').gte('created_at', since).order('created_at', { ascending: false }).limit(200);
    const list = data || []; const ppl = await profilesOf(list.map(r => r.user_id));
    const n = s => list.filter(d => d.status === s).length; txt(root, '7 clear', n('clear') + ' clear'); txt(root, '2 partly', n('partly') + ' partly'); txt(root, '1 cloudy', n('cloudy') + ' cloudy');
    // list card
    const first = findText(root, 'Anaïs R.'); const card = first && first.closest('div[style*="border-radius"]');
    if (card) {
      const rows = list.slice(0, 20).map((r, i) => { const p = ppl[r.user_id], k = ST[r.status] ? r.status : 'clear', nm = (p && (p.full_name || p.username)) || 'Astro member';
        const short = nm.split(/\s+/).length > 1 ? nm.split(/\s+/)[0] + ' ' + nm.split(/\s+/).slice(-1)[0][0] + '.' : nm;
        return `<div data-r="${i}" style="display:flex;gap:10px;padding:10px 0;cursor:pointer;${i ? 'border-top:1px solid rgba(196,200,210,.14)' : ''}"><span data-av style="width:32px;height:32px;border-radius:50%;flex:none;display:grid;place-items:center;background:linear-gradient(135deg,rgba(240,157,81,.35),rgba(93,93,98,.35));border:1.5px solid rgba(196,200,210,.4);font-family:'League Spartan',Montserrat,sans-serif;font-size:12px;font-weight:600;color:#FFFFFF"></span><div style="flex:1;min-width:0;line-height:1.35"><div style="display:flex;align-items:center;gap:6px;font-size:12px;min-width:0"><b style="font-weight:600;white-space:nowrap">${esc(short)}</b><span style="color:#8D93A1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">· ${esc(A.short(r.place || ''))} · ${agoR(r.created_at)}${r.photo_path ? ' · <span class="ai ai-camera" role="img" aria-label="With a photo" style="width:13px;height:13px;vertical-align:-2px"></span>' : ''}</span></div><div style="font-size:12px;color:#C4C8D2;font-weight:300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.note || 'No comment')}</div></div><span style="height:24px;padding:0 9px;border-radius:999px;border:1px solid ${ST[k][1]};color:${ST[k][1]};font-size:11px;font-weight:600;display:inline-flex;align-items:center;white-space:nowrap;flex:none">${ST[k][0]}</span></div>`; }).join('');
      const inner = first.closest('div[style*="display:flex;gap:10px"]').parentElement;
      inner.innerHTML = rows || `<p style="font-size:12px;color:#C4C8D2;padding:14px 4px;margin:0;line-height:1.5">No reports in the last 2 hours. Step outside and be the first: tap <b style="color:#F09D51">Clear here</b> or <b>Cloudy</b>.</p>`;
      $$('[data-r]', inner).forEach(el => { const r = list[+el.dataset.r]; avatar($('[data-av]', el), ppl[r.user_id]); el.onclick = () => reportDetail(r, ppl[r.user_id]); });
    }
    // real map with a pin per report
    const frame = $$('.fin', root).find(f => /height:275px/.test(f.getAttribute('style') || ''));
    if (frame && window.IslandMap) {
      [...frame.children].forEach(ch => ch.style.display = 'none');
      const im = await IslandMap.create(frame, {}); frame._im = im;
      const sw = document.createElement('button'); sw.type = 'button'; sw.textContent = 'Rodrigues';
      sw.style.cssText = 'position:absolute;left:10px;top:10px;z-index:2;height:36px;padding:0 14px;border-radius:999px;background:rgba(1,17,36,.85);border:1px solid rgba(196,200,210,.2);color:#C4C8D2;font-size:12px;font-weight:600';
      let on = 'mru'; sw.onclick = e => { e.preventDefault(); on = on === 'mru' ? 'rod' : 'mru'; im.island(on); sw.textContent = on === 'mru' ? 'Rodrigues' : 'Mauritius'; }; frame.appendChild(sw);
      list.slice().reverse().forEach(r => { if (!isFinite(r.lat) || !isFinite(r.lon)) return; const k = ST[r.status] ? r.status : 'clear'; const el = document.createElement('button'); el.type = 'button';
        el.setAttribute('aria-label', `${ST[k][0]} sky report, ${agoR(r.created_at)} ago`);
        el.style.cssText = `width:30px;height:30px;border-radius:50%;background:#011124;border:2px solid ${ST[k][1]};display:grid;place-items:center;box-shadow:0 4px 10px rgba(0,0,0,.4);padding:0`;
        el.innerHTML = ico(k); im.marker(r.lat, r.lon, el, () => reportDetail(r, ppl[r.user_id])); });
    }
  };
  // pending region after email confirmation
  // account emails are sent in the language chosen in the app
  setTimeout(async () => { try { const u = await session(); if (u && (((u.user_metadata || {}).lang) || 'en') !== Lang.now) await sb.auth.updateUser({ data: { lang: Lang.now } }); } catch (e) {} }, 6000);
  sb.auth.onAuthStateChange((ev, s) => { me = s ? s.user : null; setTimeout(async () => { // after the callback: a query inside it would wait for itself
    if (ev === 'PASSWORD_RECOVERY') setTimeout(() => sheet(`<h3>Choose a new password</h3><input type="password" data-pw placeholder="New password (8+ characters)" style="width:100%;padding:12px;border-radius:16px;border:1px solid rgba(196,200,210,.2);background:#071830;color:#fff;font:inherit;margin:8px 0"><button class="sh-btn" data-ok>Save password</button>`, c => {
      $('[data-ok]', c).onclick = async () => { const v = $('[data-pw]', c).value; if (v.length < 8) return toast('8 characters minimum'); const { error } = await sb.auth.updateUser({ password: v }); if (error) return toast(error.message); closeSheet(); toast('Password updated. You are signed in.'); go('Community'); }; }), 400); if (me && ev === 'SIGNED_IN') { const r = store.get('pendingRegion', null); if (r) { await sb.from('profiles').update({ region: r }).eq('id', me.id); store.set('pendingRegion', null); myProfile = null; } if (fromMail && fromMail.type === 'signup' && !fromMail.done) { fromMail.done = 1; toast('Email confirmed. Welcome!'); location.replace('#/Profile'); } } }, 0); });
  if (hash && ['email', 'recovery', 'email_change'].includes(hType)) setTimeout(async () => { // link from the Astro Sky App email
    const { error } = await sb.auth.verifyOtp({ token_hash: hash, type: hType }); if (error) { location.replace('#/SignIn'); return toast(/fetch|network/i.test(error.message) ? 'No connection. Open the link again.' : 'This link has expired or was already used. Sign in, or ask for a new one.'); }
    if (hType === 'recovery') return; await session(); toast(hType === 'email' ? 'Your account is active. Welcome!' : 'Email address updated'); location.replace(hType === 'email' ? '#/Profile' : '#/Settings');
  }, 0);
  if (fromMail && (fromMail.error || fromMail.error_code)) setTimeout(() => { location.replace('#/SignIn'); toast('This link has expired or was already used. Sign in, or ask for a new one.'); }, 600);
  async function latest(n = 2) {
    const [{ data: ps }, { count: reports }] = await Promise.all([
      sb.from('post_stats').select('*').order('created_at', { ascending: false }).limit(n),
      sb.from('sky_reports').select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 2 * 3600e3).toISOString())]);
    const ppl = await profilesOf((ps || []).map(p => p.user_id));
    return { guest: !me, reports: reports || 0, posts: (ps || []).map(p => ({ id: p.id, img: pub('posts', p.image_path), caption: p.caption, likes: p.like_count, ago: ago(p.created_at) + ' ago', who: shortName(ppl[p.user_id] && ppl[p.user_id].full_name), first: ((ppl[p.user_id] && ppl[p.user_id].full_name) || 'Member').split(' ')[0], ini: initials(ppl[p.user_id] && ppl[p.user_id].full_name), av: ppl[p.user_id] && ppl[p.user_id].avatar_path ? pub('avatars', ppl[p.user_id].avatar_path) : null, region: ppl[p.user_id] && ppl[p.user_id].region, comments: p.comment_count || 0 })) };
  }
  // one inbox for everything: your reminders, comments and likes on your photos, new community photos
  const Notifs = {
    last: null, at: 0, run: null, keyOf: x => x.kind + '|' + x.title + '|' + (x.kind === 'report' ? '' : +x.t),
    seen: () => store.get('notifSeen', Date.now() - 3 * 864e5),
    isNew(x) { return !(store.get('notifIds', []) || []).includes(this.keyOf(x)) && (x.kind === 'reminder' || x.kind === 'report' || +x.t > this.seen()); },
    items(fresh = true) { if (!fresh && this.last && Date.now() - this.at < 6e4) return Promise.resolve(this.last); return this.run || (this.run = this.load().finally(() => { this.run = null; })); },
    async load() {
      if (!me) await session(); const since = new Date(Date.now() - 7 * 864e5).toISOString(), out = [], q = async f => { try { await f(); } catch (e) {} };
      (store.get('reminders', []) || []).filter(r => r.t > Date.now() - 864e5).forEach(r => out.push({ t: new Date(r.t), kind: 'reminder', title: r.name, sub: S.fmtDate(new Date(r.t), { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + S.fmtT(new Date(r.t)), soon: r.t > Date.now() && r.t < Date.now() + 864e5 }));
      const blkP = blockedIds().catch(() => new Set()), nm = (pp, id) => shortName(pp[id] && pp[id].full_name);
      await Promise.all([
        q(async () => { const [{ data: np }, blk] = await Promise.all([sb.from('posts').select('id,user_id,caption,created_at').gt('created_at', since).order('created_at', { ascending: false }).limit(10), blkP]); const o = (np || []).filter(p => (!me || p.user_id !== me.id) && !blk.has(p.user_id)).slice(0, 5), pp = await profilesOf(o.map(p => p.user_id)); o.forEach(p => out.push({ t: new Date(p.created_at), kind: 'post', title: nm(pp, p.user_id) + ' shared a new photo', sub: p.caption || 'Night sky photo', href: '#/Photo?id=' + p.id })); }),
        me && q(async () => { const [{ data: mine }, blk] = await Promise.all([sb.from('posts').select('id').eq('user_id', me.id).limit(200), blkP]), ids = (mine || []).map(p => p.id); if (!ids.length) return;
          const [{ data: cs }, { data: lk }] = await Promise.all([sb.from('comments').select('post_id,user_id,body,created_at').in('post_id', ids).neq('user_id', me.id).gt('created_at', since).order('created_at', { ascending: false }).limit(20), sb.from('likes').select('post_id,user_id,created_at').in('post_id', ids).neq('user_id', me.id).gt('created_at', since).limit(50)]), pp = await profilesOf((cs || []).map(c => c.user_id));
          (cs || []).filter(c => !blk.has(c.user_id)).forEach(c => out.push({ t: new Date(c.created_at), kind: 'comment', title: nm(pp, c.user_id) + ' commented on your photo', sub: '“' + c.body.slice(0, 80) + '”', href: '#/Photo?id=' + c.post_id }));
          if (lk && lk.length) out.push({ t: new Date(Math.max(...lk.map(l => +new Date(l.created_at)))), kind: 'like', title: `${lk.length} like${lk.length > 1 ? 's' : ''} on your photos this week`, sub: 'Community', href: '#/Profile' }); }),
        me && q(async () => { const [{ data: th }, blk] = await Promise.all([sb.from('forum_threads').select('id').eq('user_id', me.id).limit(100), blkP]), ids = (th || []).map(t => t.id); if (!ids.length) return;
          const { data: rp } = await sb.from('forum_replies').select('thread_id,user_id,body,created_at').in('thread_id', ids).neq('user_id', me.id).gt('created_at', since).order('created_at', { ascending: false }).limit(20), pp = await profilesOf((rp || []).map(r => r.user_id));
          (rp || []).filter(r => !blk.has(r.user_id)).forEach(r => out.push({ t: new Date(r.created_at), kind: 'comment', title: nm(pp, r.user_id) + ' replied to your discussion', sub: '“' + (r.body || 'Photo').slice(0, 80) + '”', href: '#/Thread?id=' + r.thread_id })); }),
        me && q(async () => { const mp = await profile(); if (!mp || !mp.is_admin) return; const [{ count }, { count: fc }] = await Promise.all([sb.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'open'), sb.from('feedback').select('id', { count: 'exact', head: true }).eq('status', 'new')]);
          if (count) out.push({ t: new Date(Date.now() + 1e9), kind: 'report', title: plural(count, 'report') + ' to review', sub: 'Community moderation', fn: moderation }); if (fc) out.push({ t: new Date(Date.now() + 9e8), kind: 'report', title: plural(fc, 'new feedback message'), sub: 'From the app', fn: feedbackInbox }); })]);
      out.forEach(x => { x.new = (x.kind !== 'reminder' || !!x.soon) && this.isNew(x); }); this.at = Date.now(); return this.last = out.sort((a, b) => b.t - a.t);
    },
    async count() { const it = await this.items(false); return it.filter(x => x.new && this.isNew(x)).length; },
    // opened once = seen: the dot goes and stays away until something new arrives
    markSeen(items) { store.set('notifSeen', Date.now()); store.set('notifIds', (items || this.last || []).filter(x => x.kind === 'reminder' || x.kind === 'report').map(this.keyOf)); (this.last || []).forEach(x => { x.new = false; }); $$('.nd,[data-badge]').forEach(d => { d.style.display = 'none'; }); }
  };
  window.Notifs = Notifs;

  // welcome steps for a new member: profile details (photo after sign-up), then a short tour
  async function onboard(force) {
    if (!me) return; const key = 'onb.' + me.id; if (!force && store.get(key, false)) return;
    const p = await profile(true); if (!p) return; if (!force && p.username) { store.set(key, true); return; } let photo = null;
    const step1 = () => sheet(`<h3>Welcome, ${esc((p.full_name || '').split(' ')[0] || 'stargazer')}</h3><p>Set up your profile so the community knows who shares these skies.</p>
      <button data-ph style="display:flex;align-items:center;gap:14px;width:100%;padding:8px 0;background:none;border:0;color:#fff;text-align:left"><span data-av style="width:64px;height:64px;border-radius:50%;flex:none;display:grid;place-items:center;background:linear-gradient(135deg,rgba(240,157,81,.35),rgba(93,93,98,.35));border:1.5px solid #F09D51;font:600 20px 'League Spartan',Montserrat,sans-serif;background-size:cover;background-position:center"></span><span><b style="display:block;font-size:14px">Profile photo</b><small style="color:#8D93A1">Optional</small></span></button>
      <div style="display:flex;gap:8px;margin:4px 0 10px"><button class="sh-btn ghost" data-cam style="flex:1;margin:0">Take a selfie</button><button class="sh-btn ghost" data-gal style="flex:1;margin:0">Choose photo</button></div>
      <input class="sh-in" data-u maxlength="30" placeholder="Username, e.g. kevin.sky" value="${esc(p.username || '')}">
      <select class="sh-in" data-r>${S.DISTRICTS.map(d => `<optgroup label="${d}">${S.PLACES.filter(x => x.d === d).map(x => `<option ${x.n === (p.region || S.getLoc().n) ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</optgroup>`).join('')}</select>
      <textarea class="sh-in" data-b maxlength="160" placeholder="A line about you (optional): what you like to observe or shoot">${esc(p.bio || '')}</textarea>
      <button class="sh-btn" data-ok>Save and continue</button><button class="sh-row" data-skip style="text-align:center;width:100%">Skip for now</button>`, c => {
        const av = $('[data-av]', c); avatar(av, p);
        const show = f => { photo = f; av.textContent = ''; av.style.backgroundImage = `url(${URL.createObjectURL(f)})`; };
        $('[data-cam]', c).onclick = () => pickRaw(show, 'image/*', 'user'); $('[data-gal]', c).onclick = () => pickRaw(show, 'image/*'); $('[data-ph]', c).onclick = () => pickRaw(show, 'image/*');
        $('[data-ok]', c).onclick = async () => {
          const b = $('[data-ok]', c); b.disabled = true; b.textContent = 'Saving…';
          const upd = { region: $('[data-r]', c).value, bio: $('[data-b]', c).value.trim() || null }; const un = cleanUser($('[data-u]', c).value); if (un === undefined) { b.disabled = false; b.textContent = 'Save and continue'; return toast('Username: 3 to 30 characters, no @ or /'); } if (un) upd.username = un;
          let error = null; try { ({ error } = await limit(sb.from('profiles').update(upd).eq('id', me.id), 15000)); } catch (e) { error = { message: 'timeout' }; } if (error) { b.disabled = false; b.textContent = 'Save and continue'; return toast(/duplicate|unique/i.test(error.message) ? 'That username is taken' : 'Could not save, try again'); }
          myProfile = null; closeSheet(); tour(0);
          if (photo) { toast('Uploading your photo…'); uploadAvatar(photo).then(ok => { if (ok) { toast('Profile photo saved'); if (/Profile|Settings/.test(location.hash)) A.route(); } }); }
        };
        $('[data-skip]', c).onclick = () => { closeSheet(); tour(0); };
      });
    const T = [['Tonight', 'Your night score, the best hours and what to look at tonight, from your exact location. Tap the bell for reminders and community news.', 'ai-tonight'],
      ['Sky Map', 'Point your phone at the sky: compass mode follows you, and an arrow leads you to any object you search for.', 'ai-sky-map'],
      ['Weather', 'Green means a good sky. Check the best hours, cloud layers and the next 7 nights before you head out.', 'ai-weather'],
      ['Community', 'Share your night photos, report clear skies around the island, and talk astronomy in the forum.', 'ai-community']];
    const tour = i => sheet(`<div style="text-align:center;padding-top:6px"><span class="ai ${T[i][2]}" style="display:inline-block;width:44px;height:44px;background:#F09D51"></span><h3 style="margin:10px 0 6px">${T[i][0]}</h3><p style="min-height:62px">${T[i][1]}</p>
      <div style="display:flex;justify-content:center;gap:6px;margin:6px 0 14px">${T.map((_, k) => `<i style="width:${k === i ? 18 : 6}px;height:6px;border-radius:3px;background:${k === i ? '#F09D51' : 'rgba(196,200,210,.3)'}"></i>`).join('')}</div></div>
      <button class="sh-btn" data-n>${i < T.length - 1 ? 'Next' : 'Start exploring'}</button>`, c => { $('[data-n]', c).onclick = () => { closeSheet(); if (i < T.length - 1) tour(i + 1); else { store.set(key, true); toast('You are all set. Clear skies!'); } }; });
    step1();
  }
  // bell dot on the community screens: only when there is something new
  async function dot(root) { const b = $('[aria-label="Notifications"]', root), d = b && b.lastElementChild; if (!d || d.classList.contains('ai') || d.hasAttribute('data-badge')) return; d.style.display = 'none'; d.classList.add('nd'); if (await Notifs.count()) d.style.display = ''; }
  ['Community', 'Forum', 'Thread', 'Contest', 'ContestAdmin', 'Photo', 'Profile', 'Settings'].forEach(n => { const f = C[n]; C[n] = async (root, q) => { root.classList.add('ld'); try { await f(root, q || {}); } catch (e) { console.error(n, e); missing(root, 'Something went wrong', why(e)); } finally { root.classList.remove('ld'); } dot(root); }; });
  // tap the tab you are on to refresh; refresh by itself when you come back after 2 minutes
  document.addEventListener('click', e => { const a = e.target.closest('#view a[href^="#/"]'); if (a && a.getAttribute('href') === location.hash && /^#\/(Community|Forum|Contest|Profile)$/.test(location.hash)) { e.preventDefault(); A.route(); } });
  let left = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) left = Date.now(); else if (left && Date.now() - left > 12e4 && /^#\/(Community|Forum|Contest)$/.test(location.hash) && document.getElementById('sheet').hidden) A.route(); });
  window.Community = { sb, report, newPost, reportDetail, latest, onboard };
})();
