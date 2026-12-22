/* Astro Sky App V2 — Astro community, accounts and privacy controls (Supabase project "Astro Sky App") */
(function () {
  const SB_URL = 'https://qvslfxbmoldfvrxurpeo.supabase.co';
  const SB_KEY = 'sb_publishable_rKLwiEaiIYW8KhdMeeea8Q_WrqYM8P9';
  const A = window.App, S = window.Sky, { $, $$, txt, findText, textNodes, toast, sheet, closeSheet, go, store, C } = A;
  const keep = store.get('keep', true);
  const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, storage: keep ? localStorage : sessionStorage, storageKey: 'astro.auth' } });
  const pub = (bucket, path) => path ? `${SB_URL}/storage/v1/object/public/${bucket}/${path}` : null;
  let me = null, myProfile = null;

  async function session() { const { data } = await sb.auth.getSession(); me = data.session ? data.session.user : null; return me; }
  async function profile(force) { if (!me) return null; if (myProfile && !force) return myProfile; const { data } = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle(); myProfile = data; return data; }
  async function needAuth() { if (await session()) return true; go('SignIn', { next: (location.hash.match(/^#\/(\w+)/) || [])[1] || 'Community' }); return false; }
  const initials = n => (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const shortName = n => { const p = (n || 'Member').trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[p.length - 1][0] + '.' : p[0]; };
  const ago = d => { const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 60e3)); return m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d'; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  async function profilesOf(ids) { ids = [...new Set(ids)].filter(Boolean); if (!ids.length) return {}; const { data } = await sb.from('profiles').select('id,full_name,username,region,avatar_path,show_region').in('id', ids); return Object.fromEntries((data || []).map(p => [p.id, p])); }
  async function blockedIds() { if (!me) return new Set(); const { data } = await sb.from('blocks').select('blocked_id').eq('blocker_id', me.id); return new Set((data || []).map(b => b.blocked_id)); }
  function avatar(el, p) { if (!el) return; if (p && p.avatar_path) { el.textContent = ''; el.style.backgroundImage = `url(${pub('avatars', p.avatar_path)})`; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center'; } else el.textContent = initials(p && p.full_name); }
  const region = p => p && p.show_region !== false && p.region ? p.region : 'Mauritius';

  // ---------- images: shrink before upload (max 2048 px JPEG) ----------
  function shrink(file, max = 2048, q = 0.85) {
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => b ? res(b) : rej(new Error('image')), 'image/jpeg', q); URL.revokeObjectURL(im.src); }; im.onerror = rej; im.src = URL.createObjectURL(file); });
  }

  // ---------- sign in / sign up ----------
  function makeInput(root, label, sample, type, name, auto) {
    const el = findText(root, sample); if (!el) return null;
    const i = document.createElement('input'); i.type = type; i.name = name; i.placeholder = sample.startsWith('•') ? 'Your password' : sample; if (auto) i.autocomplete = auto;
    Object.assign(i.style, { background: 'transparent', border: '0', outline: 'none', color: '#fff', font: 'inherit', width: '100%', padding: '0', margin: '0' });
    el.replaceWith(i); return i;
  }
  function checkbox(root, label) { const el = findText(root, label); const row = el && el.closest('label,div,button'); const box = row && row.querySelector('span[style*="width:22px;height:22px"]'); return box ? { box, row, get on() { return /F09D51/.test(box.getAttribute('style')); } } : null; }
  function toggleBox(cb) { if (!cb) return; cb.row.style.cursor = 'pointer'; cb.row.addEventListener('click', e => { if (e.target.closest('a')) return; e.preventDefault(); const on = !cb.on; cb.box.setAttribute('style', on ? 'width:22px;height:22px;border-radius:7px;background:#F09D51;display:grid;place-items:center;flex:none' : 'width:22px;height:22px;border-radius:7px;border:1.5px solid #8D93A1;flex:none;box-sizing:border-box'); cb.box.innerHTML = on ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#011124" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''; }); }

  C.SignIn = async (root, q) => {
    if (await session()) { go(q.next || 'Community'); return; }
    const email = makeInput(root, 'Email', 'anais.r@email.com', 'email', 'email', 'email'), pw = makeInput(root, 'Password', '••••••••••', 'password', 'password', 'current-password');
    const keepCb = checkbox(root, 'Keep me signed in'); toggleBox(keepCb);
    const fp = findText(root, 'Forgot password?');
    fp && fp.closest('a,button').addEventListener('click', async e => { e.preventDefault(); if (!email.value) return toast('Enter your email first'); await sb.auth.resetPasswordForEmail(email.value, { redirectTo: location.origin + location.pathname }); toast('Check your email to reset your password'); });
    const btn = findText(root, 'Sign in'); const b = btn && btn.closest('a,button');
    b && b.addEventListener('click', async e => {
      e.preventDefault(); if (!email.value || !pw.value) return toast('Enter your email and password');
      store.set('keep', keepCb ? keepCb.on : true);
      const { error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pw.value });
      if (error) return toast(/confirm/i.test(error.message) ? 'Please confirm your email first' : 'Wrong email or password');
      await session(); toast('Welcome back'); go(q.next || 'Profile');
    });
  };
  C.SignUp = async root => {
    const f = { name: makeInput(root, 'Full name', 'Anaïs Rivière', 'text', 'name', 'name'), email: makeInput(root, 'Email', 'anais.r@email.com', 'email', 'email', 'email'),
      phone: makeInput(root, 'Phone', '+230 5 123 4567', 'tel', 'phone', 'tel'), pw: makeInput(root, 'Password', 'At least 8 characters', 'password', 'password', 'new-password') };
    let regionName = S.getLoc().n; const rg = findText(root, 'Black River · Mauritius'); if (rg) { rg.textContent = regionName; const r = rg.closest('div[style*="border"],label,button') || rg; r.style.cursor = 'pointer'; r.addEventListener('click', () => sheet(`<h3>Your region</h3>${S.PLACES.map((p, i) => `<button class="sh-row" data-i="${i}">${p.n}</button>`).join('')}`, c => $$('[data-i]', c).forEach(b => b.onclick = () => { regionName = S.PLACES[+b.dataset.i].n; rg.textContent = regionName; closeSheet(); }))); }
    const nl = checkbox(root, 'Send me the celestial events newsletter'), keepCb = checkbox(root, 'Keep me signed in'), terms = checkbox(root, 'I agree to the');
    [nl, keepCb, terms].forEach(toggleBox);
    let avatarFile = null; const pic = findText(root, 'Profile picture'); const pr = pic && pic.closest('div[style*="display:flex"]');
    if (pr) pr.style.display = 'none';
    const btn = findText(root, 'Create account', 1) || findText(root, 'Create account'); const b = btn && btn.closest('a,button');
    b && b.addEventListener('click', async e => {
      e.preventDefault();
      if (!f.name.value.trim() || !f.email.value.trim() || f.pw.value.length < 8) return toast('Name, email and a password of 8+ characters are needed');
      if (!terms || !terms.on) return toast('Please accept the Terms of use and Privacy policy');
      store.set('keep', keepCb ? keepCb.on : true);
      const { data, error } = await sb.auth.signUp({ email: f.email.value.trim(), password: f.pw.value, options: { emailRedirectTo: location.origin + location.pathname + '#/Profile',
        data: { full_name: f.name.value.trim(), phone: f.phone.value.trim(), newsletter: !!(nl && nl.on), terms_accepted: true, age_confirmed: true } } });
      if (error) return toast(error.message);
      if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) { // email already registered: Supabase sends no new email
        return sheet(`<h3>You already have an account</h3><p><b>${esc(f.email.value)}</b> is already registered. Sign in, or reset your password if you forgot it.</p><button class="sh-btn" data-in>Sign in</button><button class="sh-row" data-rs>Send me a password reset link</button>`, c => {
          $('[data-in]', c).onclick = () => { closeSheet(); go('SignIn'); };
          $('[data-rs]', c).onclick = async () => { await sb.auth.resetPasswordForEmail(f.email.value.trim(), { redirectTo: location.origin + location.pathname + '#/SignIn' }); closeSheet(); toast('Reset link sent. Check your inbox and spam folder.'); }; });
      }
      if (data.session) { me = data.user; await sb.from('profiles').update({ region: regionName }).eq('id', me.id); if (avatarFile) await uploadAvatar(avatarFile); toast('Welcome to the Astro community'); go('Community'); }
      else { store.set('pendingRegion', regionName); sheet(`<h3>Check your email</h3><p>We sent a link to <b>${esc(f.email.value)}</b>. Open it on this phone to confirm your account, then sign in.</p><button class="sh-btn" data-close>OK</button>`); }
    });
  };
  function pickRaw(cb, accept, capture) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (capture) i.setAttribute('capture', capture); i.onchange = () => i.files[0] && cb(i.files[0]); i.click(); }
  function pickFile(cb, accept = 'image/*', opts = {}) {
    if (!/image/.test(accept)) return pickRaw(cb, accept);
    const keep = document.querySelector('#sheet.open, .sheet.open') ? null : null;
    sheet(`<h3>${opts.title || 'Add a photo'}</h3><button class="sh-row" data-cam style="display:flex;align-items:center;gap:12px;width:100%"><span class="ai ai-camera" style="width:22px;height:22px;background:#F09D51"></span><span>Take a photo<small>Use the camera now</small></span></button><button class="sh-row" data-gal style="display:flex;align-items:center;gap:12px;width:100%"><span class="ai ai-add-photo" style="width:22px;height:22px;background:#F09D51"></span><span>Choose from gallery<small>Pick a photo already on this phone</small></span></button>`, c => {
      $('[data-cam]', c).onclick = () => { closeSheet(); pickRaw(cb, accept, opts.selfie ? 'user' : 'environment'); };
      $('[data-gal]', c).onclick = () => { closeSheet(); pickRaw(cb, accept); };
    });
  }
  const limit = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  async function uploadAvatar(file) {
    try {
      const blob = await limit(shrink(file, 512, 0.82), 15000), path = `${me.id}/avatar-${Date.now()}.jpg`;
      const { error } = await limit(sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg' }), 30000); if (error) throw error;
      const r = await limit(sb.from('profiles').update({ avatar_path: path }).eq('id', me.id), 15000); if (r.error) throw r.error;
      myProfile = null; return true;
    } catch (e) { toast(e && e.message === 'timeout' ? 'The photo upload is slow. Try again on a better connection.' : 'Photo upload failed. Try again from Settings.'); return false; }
  }

  // ---------- feed ----------
  function guestCard(root, holder) {
    holder.innerHTML = `<div style="border-radius:22px;background:rgba(196,200,210,.05);border:1px solid rgba(196,200,210,.14);padding:22px 18px;text-align:center"><div style="font:600 20px 'League Spartan',sans-serif">Join the <span style="color:#F09D51">Astro</span> <span style="color:#C4C8D2">community</span></div><p style="color:#C4C8D2;font-size:13px;line-height:1.5;margin:8px 0 14px">Share your night-sky photos, enter the monthly contest and talk astronomy with stargazers in Mauritius and Rodrigues.</p><a href="#/SignIn" class="sh-btn" style="text-decoration:none">Sign in</a><a href="#/SignUp" class="sh-btn ghost" style="text-decoration:none">Create an account</a></div>`;
  }
  async function contestBanner(root) {
    const { data } = await sb.from('contests').select('*').lte('month', new Date().toISOString().slice(0, 10)).order('month', { ascending: false }).limit(1);
    const c = data && data[0]; if (!c) return null;
    txt(root, 'The Moon', c.theme, 'all'); A.bind(root, 'days', Math.max(0, Math.ceil((new Date(c.ends_at) - Date.now()) / 864e5)));
    const mname = S.fmtDate(new Date(c.month + 'T12:00:00+04:00'), { month: 'long' }).toUpperCase(); txt(root, 'DECEMBER CONTEST', mname + ' CONTEST'); txt(root, 'DECEMBER CHALLENGE', mname + ' CHALLENGE');
    if (me) { const { count } = await sb.from('posts').select('id', { count: 'exact', head: true }).eq('contest_entry', true).gte('created_at', c.month); txt(root, '· 64 entries', `· ${count || 0} entries`); txt(root, '64 entries · one photo per member', `${count || 0} entries · one photo per member`); }
    return c;
  }
  C.Community = async root => {
    const feed = $('article', root) && $('article', root).parentElement; if (!feed) return;
    const tpl = $('article', root).cloneNode(true); feed.innerHTML = '';
    await session(); await contestBanner(root);
    const fab = $('[aria-label="Post a photo"]', root); fab && fab.addEventListener('click', e => { e.preventDefault(); newPost(); });
    $('[aria-label="Notifications"]', root) && $('[aria-label="Notifications"]', root).addEventListener('click', e => { e.preventDefault(); toast('No new notifications'); });
    if (!me) return guestCard(root, feed);
    feed.innerHTML = '<div class="empty-note">Loading…</div>';
    const [{ data: posts }, blocked] = await Promise.all([sb.from('post_stats').select('*').order('created_at', { ascending: false }).limit(40), blockedIds()]);
    const list = (posts || []).filter(p => !blocked.has(p.user_id));
    const people = await profilesOf(list.map(p => p.user_id));
    const { data: mine } = await sb.from('likes').select('post_id').eq('user_id', me.id).in('post_id', list.map(p => p.id).concat(['00000000-0000-0000-0000-000000000000']));
    const liked = new Set((mine || []).map(l => l.post_id));
    feed.innerHTML = list.length ? '' : '<div class="empty-note">No photos yet. Be the first to share your sky with the + button.</div>';
    // the feed grows with its content
    root.style.height = 'auto'; root.style.minHeight = '100dvh'; feed.style.position = 'relative'; feed.style.top = '0'; feed.style.paddingTop = '226px'; feed.style.paddingBottom = '110px'; feed.style.left = '0'; feed.style.right = '0'; feed.style.margin = '0 20px';
    list.forEach(p => feed.appendChild(postCard(tpl, p, people[p.user_id], liked.has(p.id))));
  };
  function postCard(tpl, p, who, isLiked) {
    const el = tpl.cloneNode(true); const nm = who ? who.full_name : 'Member';
    const av = $('a[aria-label$="profile"]', el); av.href = '#/Profile?u=' + p.user_id; av.setAttribute('aria-label', esc(nm) + ' profile'); avatar($('span', av), who);
    const head = av.nextElementSibling; head.children[0].textContent = shortName(nm); head.children[1].textContent = region(who) + ' · ' + ago(p.created_at);
    const ph = $('a[aria-label="Open photo"]', el); ph.href = '#/Photo?id=' + p.id; const im = $('img', ph); im.src = pub('posts', p.image_path); im.alt = p.caption || 'Night sky photo'; im.loading = 'lazy';
    const btns = $$('div > button', el); const likeB = btns.find(b => $('[data-b="likes"]', b)), comB = btns.find(b => $('.ai-comment', b));
    const lc = $('[data-b="likes"]', likeB); lc.textContent = p.like_count; paintHeart(likeB, isLiked);
    likeB.onclick = async () => { const on = !likeB.dataset.on; paintHeart(likeB, on); lc.textContent = +lc.textContent + (on ? 1 : -1); if (on) await sb.from('likes').insert({ post_id: p.id, user_id: me.id }); else await sb.from('likes').delete().eq('post_id', p.id).eq('user_id', me.id); };
    if (comB) { $$('span', comB).pop().textContent = p.comment_count; comB.onclick = () => go('Photo', { id: p.id }); }
    const shB = $('[aria-label="Share"]', el); shB && (shB.onclick = () => shareTemplate(p, who));
    const svB = $('[aria-label="Save"]', el); svB && (svB.onclick = () => { const s = store.get('saved', []); if (!s.includes(p.id)) { s.push(p.id); store.set('saved', s); toast('Saved'); } });
    $('[aria-label="More"]', el).onclick = () => moreMenu({ type: 'post', id: p.id, owner: p.user_id, name: nm });
    const cap = $('p', el); cap.innerHTML = `<b style="font-weight:600;color:#FFFFFF">${esc(nm.split(' ')[0])}</b> ${esc(p.caption || '')}`;
    return el;
  }
  function paintHeart(b, on) { const s = $('svg', b); if (s) { s.querySelectorAll('path').forEach(pa => { pa.setAttribute('fill', on ? '#F09D51' : 'none'); pa.setAttribute('stroke', on ? '#F09D51' : '#C4C8D2'); }); } b.dataset.on = on ? '1' : ''; }

  function newPost(contest) {
    if (!me) return go('SignIn', { next: 'Community' });
    let file = null;
    sheet(`<h3>${contest ? 'Enter the contest' : 'Share your sky'}</h3><p>A photo you took of the night sky. One contest entry per member each month.</p>
      <div style="display:flex;gap:8px;margin:6px 0"><button class="sh-btn ghost" data-cam style="flex:1;margin:0">Take a photo</button><button class="sh-btn ghost" data-gal style="flex:1;margin:0">Upload</button></div><div data-prev style="margin:10px 0;border-radius:18px;overflow:hidden;display:none"><img style="width:100%;display:block"></div>
      <textarea class="sh-in" data-cap placeholder="Caption: what, where, and your camera settings" maxlength="400"></textarea>
      <label class="sh-row" style="border:0"><input type="checkbox" data-contest ${contest ? 'checked' : ''} style="accent-color:#F09D51;width:18px;height:18px"> Enter this month's contest</label>
      <p style="font-size:11px">By posting you confirm you took this photo and accept the <a href="#/Legal">community rules</a>.</p>
      <button class="sh-btn" data-go>Post</button>`, c => {
      const got = f => { file = f; const pv = $('[data-prev]', c); pv.style.display = 'block'; $('img', pv).src = URL.createObjectURL(f); };
      $('[data-cam]', c).onclick = () => pickRaw(got, 'image/*', 'environment'); $('[data-gal]', c).onclick = () => pickRaw(got, 'image/*');
      $('[data-go]', c).onclick = async () => {
        if (!file) return toast('Choose a photo first');
        const b = $('[data-go]', c); b.disabled = true; b.textContent = 'Uploading…';
        try {
          const blob = await shrink(file), path = `${me.id}/${Date.now()}.jpg`, cap = $('[data-cap]', c).value.trim();
          const up = await sb.storage.from('posts').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
          const tags = (cap.match(/#\w+/g) || []).map(t => t.slice(1));
          const { error } = await sb.from('posts').insert({ user_id: me.id, image_path: path, caption: cap, tags, contest_entry: $('[data-contest]', c).checked }); if (error) throw error;
          closeSheet(); toast('Posted'); A.route();
        } catch (e) { b.disabled = false; b.textContent = 'Post'; toast('Upload failed: ' + (e.message || 'try again')); }
      };
    });
  }

  // ---------- report / block / delete ----------
  const REASONS = ['Spam or advertising', 'Harassment or hate', 'Adult or inappropriate content', 'False or dangerous information', 'Off-topic', 'Not my photo / copyright'];
  function moreMenu(t) {
    const own = me && t.owner === me.id;
    sheet(`<h3>${own ? 'Your ' + t.type : esc(t.name)}</h3>${own ? `<button class="sh-row" data-del>Delete this ${t.type}</button>` : `<button class="sh-row" data-rep>Report this ${t.type}</button><button class="sh-row" data-blk>Block ${esc(t.name)}</button>`}<button class="sh-btn ghost" data-close>Cancel</button>`, c => {
      const d = $('[data-del]', c); d && (d.onclick = async () => { const tbl = { post: 'posts', comment: 'comments', thread: 'forum_threads', reply: 'forum_replies' }[t.type]; await sb.from(tbl).delete().eq('id', t.id); closeSheet(); toast('Deleted'); A.route(); });
      const r = $('[data-rep]', c); r && (r.onclick = () => reportSheet(t));
      const k = $('[data-blk]', c); k && (k.onclick = async () => { await sb.from('blocks').insert({ blocker_id: me.id, blocked_id: t.owner }); closeSheet(); toast(t.name + ' is blocked'); A.route(); });
    });
  }
  function reportSheet(t) {
    sheet(`<h3>Report this ${t.type}</h3><p>Reports are private. Astro Mauritius reviews each one within 24 hours.</p>${REASONS.map((r, i) => `<label class="sh-row"><input type="radio" name="rr" value="${i}" style="accent-color:#F09D51"> ${r}</label>`).join('')}<textarea class="sh-in" data-d placeholder="Add details (optional)"></textarea><button class="sh-btn" data-send>Send report</button>`, c => {
      $('[data-send]', c).onclick = async () => { const v = c.querySelector('input[name=rr]:checked'); if (!v) return toast('Choose a reason'); const { error } = await sb.from('reports').insert({ reporter_id: me.id, target_type: t.type, target_id: t.id, reason: REASONS[+v.value], details: $('[data-d]', c).value.trim() || null }); closeSheet(); toast(error ? 'Could not send, try again' : 'Thanks, we will review it'); };
    });
  }

  // ---------- photo page ----------
  C.Photo = async (root, q) => {
    if (!(await needAuth())) return;
    const { data: p } = await sb.from('post_stats').select('*').eq('id', q.id).maybeSingle(); if (!p) { toast('Photo not found'); return; }
    const who = (await profilesOf([p.user_id]))[p.user_id];
    const hero = $$('img', root).find(i => !i.closest('button')); if (hero) hero.src = pub('posts', p.image_path);
    const bgs = $$('[class^="ph-"],[style*="background-image"]', root); bgs.slice(0, 1).forEach(b => { b.style.backgroundImage = `linear-gradient(180deg,rgba(1,17,36,0) 40%,#011124),url(${pub('posts', p.image_path)})`; b.style.backgroundSize = 'cover'; });
    const ar = findText(root, 'AR'); avatar(ar, who); txt(root, 'Anaïs R.', shortName(who && who.full_name), 0); txt(root, 'Le Morne · Black River', region(who));
    txt(root, 'Both Magellanic Clouds rising over the lagoon.', p.caption || '');
    const tagsEl = findText(root, '#Magellanic'); if (tagsEl) { const box = tagsEl.parentElement; const t0 = tagsEl.cloneNode(true); box.innerHTML = ''; (p.tags || []).forEach(t => { const x = t0.cloneNode(true); x.textContent = '#' + t; box.appendChild(x); }); if (p.contest_entry) { const x = t0.cloneNode(true); x.textContent = 'Contest entry'; box.appendChild(x); } }
    A.bind(root, 'likes', p.like_count); txt(root, '32', p.comment_count); txt(root, '24 mm · f/1.4 · 20 s', '');
    const fol = findText(root, 'Follow'); followBtn(fol && fol.closest('button,a'), p.user_id);
    const rep = $('[aria-label="Report"]', root); rep && rep.addEventListener('click', e => { e.preventDefault(); moreMenu({ type: 'post', id: p.id, owner: p.user_id, name: shortName(who && who.full_name) }); });
    // share row
    ['Instagram', 'Facebook', 'WhatsApp', 'TikTok', 'Copy link'].forEach(n => { const el = findText(root, n); const b = el && el.closest('button,a'); b && b.addEventListener('click', e => { e.preventDefault(); n === 'Copy link' ? copyLink(p) : shareTemplate(p, who, n); }); });
    // comments
    const first = findText(root, 'Insane detail on the LMC! What lens?'); const row = first && first.closest('div[style*="display:flex;gap:10px"]');
    if (row) {
      const box = row.parentElement, tpl = row.cloneNode(true); box.innerHTML = '';
      const { data: cs } = await sb.from('comments').select('*').eq('post_id', p.id).order('created_at'); const ppl = await profilesOf((cs || []).map(c => c.user_id)); const blocked = await blockedIds();
      (cs || []).filter(c => !blocked.has(c.user_id)).forEach(c => { const el = tpl.cloneNode(true); const sp = $('span', el); avatar(sp, ppl[c.user_id]); const b = $('b', el); b.textContent = shortName(ppl[c.user_id] && ppl[c.user_id].full_name); b.nextElementSibling.textContent = region(ppl[c.user_id]) + ' · ' + ago(c.created_at); b.parentElement.nextElementSibling.textContent = c.body; el.addEventListener('contextmenu', e => { e.preventDefault(); moreMenu({ type: 'comment', id: c.id, owner: c.user_id, name: shortName(ppl[c.user_id] && ppl[c.user_id].full_name) }); }); el.querySelector('svg') && el.querySelector('svg').addEventListener('click', () => moreMenu({ type: 'comment', id: c.id, owner: c.user_id, name: shortName(ppl[c.user_id] && ppl[c.user_id].full_name) })); box.appendChild(el); });
      if (!(cs || []).length) box.innerHTML = '<div class="empty-note">No comments yet.</div>';
    }
    composer(root, 'Add a comment…', async body => { await sb.from('comments').insert({ post_id: p.id, user_id: me.id, body }); A.route(); });
    const mineI = findText(root, 'JJ'); const mp = await profile(); avatar(mineI, mp);
  };
  function composer(root, sample, onSend) {
    const el = findText(root, sample); if (!el) return; const i = document.createElement('input'); i.placeholder = sample; i.maxLength = 1000;
    Object.assign(i.style, { flex: '1', background: 'transparent', border: '0', outline: 'none', color: '#fff', font: 'inherit', minWidth: '0' }); el.replaceWith(i);
    const send = $('[aria-label="Send"]', root); const go2 = async () => { const v = i.value.trim(); if (!v) return; i.value = ''; await onSend(v); };
    send && send.addEventListener('click', e => { e.preventDefault(); go2(); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') go2(); });
  }
  async function followBtn(b, uid) {
    if (!b) return; if (!me || uid === me.id) { b.style.display = 'none'; return; }
    const { data } = await sb.from('follows').select('followee_id').eq('follower_id', me.id).eq('followee_id', uid).maybeSingle();
    const tn = textNodes(b).find(n => n.nodeValue.trim()); let on = !!data;
    const paint = () => { if (tn) tn.nodeValue = on ? 'Following' : 'Follow'; b.style.opacity = on ? '.75' : '1'; };
    paint(); b.addEventListener('click', async e => { e.preventDefault(); on = !on; paint(); if (on) await sb.from('follows').insert({ follower_id: me.id, followee_id: uid }); else await sb.from('follows').delete().eq('follower_id', me.id).eq('followee_id', uid); });
  }
  function copyLink(p) { const u = 'https://www.astromauritius.com/photos?id=' + p.id; navigator.clipboard && navigator.clipboard.writeText(u).then(() => toast('Link copied')); }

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
    g.fillStyle = '#C4C8D2'; g.font = '500 26px Montserrat, sans-serif'; g.fillText('Developed by', 60, 1310); g.fillStyle = '#F09D51'; g.font = '700 30px "League Spartan", sans-serif'; g.fillText('Astro Mauritius', 236, 1311);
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
    const uid = q.u || me.id; const { data: p } = await sb.from('profiles').select('*').eq('id', uid).maybeSingle(); if (!p) return toast('Profile not found');
    if (uid === me.id) setTimeout(() => onboard(false), 700);
    avatar(findText(root, 'KL'), p); txt(root, 'Kevin L.', p.full_name); txt(root, '@kevin.sky', p.username ? '@' + p.username : ''); txt(root, 'Rodrigues · Port Mathurin', region(p));
    txt(root, 'Night owl and wide-field shooter. Chasing the darkest skies of Rodrigues.', p.bio || '');
    const [{ data: posts }, { count: fol }] = await Promise.all([sb.from('post_stats').select('*').eq('user_id', uid).order('created_at', { ascending: false }), sb.from('follows').select('follower_id', { count: 'exact', head: true }).eq('followee_id', uid)]);
    const likes = (posts || []).reduce((s, x) => s + x.like_count, 0);
    A.bind(root, 'photos', (posts || []).length); A.bind(root, 'followers', fol || 0); txt(root, '1.2k', likes); txt(root, '3', 0, 0);
    ['Facebook', 'Instagram', 'TikTok'].forEach(n => { const a = $(`[aria-label="${n}"]`, root); const u = p[n.toLowerCase() + '_url']; if (a) { if (u) { a.href = u; a.target = '_blank'; } else a.style.display = 'none'; } });
    followBtn((findText(root, 'Follow') || {}).closest && findText(root, 'Follow').closest('button,a'), uid);
    const grid = $('a[href="#/Photo"]', root) && $('a[href="#/Photo"]', root).parentElement;
    if (grid) { const tpl = $('a', grid).cloneNode(true); $$('span', tpl).forEach(s => s.remove()); grid.innerHTML = ''; (posts || []).forEach(x => { const el = tpl.cloneNode(true); el.href = '#/Photo?id=' + x.id; $('img', el).src = pub('posts', x.image_path); grid.appendChild(el); }); if (!(posts || []).length) grid.outerHTML = '<div class="empty-note" style="position:absolute;left:20px;right:20px;top:' + grid.style.top + '">No photos yet.</div>'; }
    const sh = $('[aria-label="Share profile"]', root); sh && sh.addEventListener('click', e => { e.preventDefault(); A.share(p.full_name + ' on Astro Sky App', 'See my night-sky photos'); });
  };

  // ---------- contest ----------
  C.Contest = async root => {
    await session(); const c = await contestBanner(root);
    const tick = () => { if (!c) return; const ms = Math.max(0, new Date(c.ends_at) - Date.now()); A.bind(root, 'days', Math.floor(ms / 864e5)); A.bind(root, 'hours', String(Math.floor(ms / 3600e3) % 24).padStart(2, '0')); A.bind(root, 'mins', String(Math.floor(ms / 60e3) % 60).padStart(2, '0')); };
    tick(); const iv = setInterval(() => { if (!document.body.contains(root)) return clearInterval(iv); tick(); }, 30e3);
    const enter = findText(root, 'Enter with a photo'); enter && enter.closest('a,button').addEventListener('click', e => { e.preventDefault(); newPost(true); });
    if (!me || !c) return;
    const { data } = await sb.from('post_stats').select('*').eq('contest_entry', true).gte('created_at', c.month).order('like_count', { ascending: false }).limit(3);
    const people = await profilesOf((data || []).map(x => x.user_id));
    // podium order in the board: 2nd (Mélanie), 1st (Anaïs), 3rd (Kevin)
    const slots = [['Mélanie', '196', 1], ['Anaïs', null, 0], ['Kevin', '171', 2]];
    slots.map(sl => [...sl, findText(root, sl[0])]).forEach(([nm, likes, rank, el]) => { const e = data && data[rank]; if (!el) return;
      let card = el; while (card.parentElement && !$('img', card)) card = card.parentElement;
      if (!e) { card.style.opacity = '.18'; const im = $('img', card); if (im) im.style.visibility = 'hidden'; el.textContent = rank === 1 ? '2nd' : '3rd'; if (likes) txt(root, likes, '–'); return; }
      el.textContent = shortName(people[e.user_id] && people[e.user_id].full_name).split(' ')[0]; if (el.previousElementSibling) avatar(el.previousElementSibling, people[e.user_id]); if (likes) txt(root, likes, e.like_count); else A.bind(root, 'top', e.like_count);
      const img = card && $('img', card); if (img) img.src = pub('posts', e.image_path); if (card && card.tagName === 'A') card.href = '#/Photo?id=' + e.id; });
  };

  // ---------- forum ----------
  const CATS = ['Beginners', 'Astrophoto', 'Gear', 'Sightings', 'Events'];
  C.Forum = async root => {
    if (!(await needAuth())) return;
    const first = findText(root, 'Welcome to the Astro Forum: house rules'); const row0 = first && first.closest('a'); const list = row0 && row0.parentElement; if (!list) return;
    const tpl = $$('a[href="#/Thread"]', list)[1].cloneNode(true), pinTpl = row0.cloneNode(true);
    let cat = 'All', query = '';
    const lab = findText(root, 'Search discussions'); if (lab) { const i = document.createElement('input'); i.placeholder = 'Search discussions'; Object.assign(i.style, { flex: '1', background: 'transparent', border: '0', outline: 'none', color: '#fff', font: 'inherit' }); const tn = textNodes(lab).find(n => n.nodeValue.includes('Search')); tn && tn.remove(); lab.appendChild(i); i.addEventListener('input', () => { query = i.value.toLowerCase(); draw(); }); }
    $$('button', root).filter(b => ['All', ...CATS].includes(b.textContent.trim())).forEach(b => b.addEventListener('click', () => { cat = b.textContent.trim(); $$('button', root).filter(x => ['All', ...CATS].includes(x.textContent.trim())).forEach(x => { const on = x === b; x.style.background = on ? '#F09D51' : 'transparent'; x.style.color = on ? '#011124' : '#C4C8D2'; }); draw(); }));
    const nd = $('[aria-label="New discussion"]', root); nd && nd.addEventListener('click', e => { e.preventDefault(); newThread(); });
    const [{ data: th }, blocked] = await Promise.all([sb.from('thread_stats').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(60), blockedIds()]);
    const threads = (th || []).filter(t => !blocked.has(t.user_id)); const people = await profilesOf(threads.map(t => t.user_id));
    function draw() {
      list.innerHTML = ''; const shown = threads.filter(t => (cat === 'All' || t.category === cat) && (!query || (t.title + ' ' + (t.body || '')).toLowerCase().includes(query)));
      shown.forEach(t => { const el = (t.pinned ? pinTpl : tpl).cloneNode(true); el.href = '#/Thread?id=' + t.id; const tn = textNodes(el); const vals = tn.map(n => n.nodeValue.trim());
        const who = people[t.user_id], set = (sample, v) => { const k = vals.indexOf(sample); if (k >= 0) tn[k].nodeValue = v; };
        if (t.pinned) { set('Guide', t.category || 'Guide'); set('2 d', ago(t.created_at)); set('Welcome to the Astro Forum: house rules', t.title); set('AM', initials(who && who.full_name)); set('Astro Mauritius', who ? who.full_name : 'Astro Mauritius'); set('12', t.reply_count); }
        else { set('Sightings', t.category || 'General'); set('15 min', ago(t.created_at)); set('Best dark spots in Rodrigues for the Milky Way?', t.title); set('KL', initials(who && who.full_name)); set('Kevin L.', shortName(who && who.full_name)); set('23', t.reply_count); }
        list.appendChild(el); });
      if (!shown.length) list.innerHTML = '<div class="empty-note">No discussion yet. Start one with the pencil button.</div>';
    }
    root.style.height = 'auto'; root.style.minHeight = '100dvh'; list.style.paddingBottom = '110px'; draw();
  };
  function newThread() {
    sheet(`<h3>New discussion</h3><input class="sh-in" data-t placeholder="Title" maxlength="140"><select class="sh-in" data-c>${CATS.map(c => `<option>${c}</option>`).join('')}</select><textarea class="sh-in" data-b placeholder="Your question or story" maxlength="3000"></textarea><button class="sh-btn" data-go>Post discussion</button>`, c => {
      $('[data-go]', c).onclick = async () => { const title = $('[data-t]', c).value.trim(); if (title.length < 6) return toast('Give it a longer title'); const { data, error } = await sb.from('forum_threads').insert({ user_id: me.id, title, body: $('[data-b]', c).value.trim(), category: $('[data-c]', c).value }).select('id').single(); if (error) return toast('Could not post'); closeSheet(); go('Thread', { id: data.id }); };
    });
  }
  C.Thread = async (root, q) => {
    if (!(await needAuth())) return;
    const { data: t } = await sb.from('thread_stats').select('*').eq('id', q.id).maybeSingle(); if (!t) return toast('Discussion not found');
    const ppl = await profilesOf([t.user_id]); const au = ppl[t.user_id];
    txt(root, 'Sightings · 23 replies', `${t.category || 'General'} · ${t.reply_count} replies`); avatar(findText(root, 'RD'), au); txt(root, 'Ravi D.', shortName(au && au.full_name)); txt(root, '· Quatre Bornes · 2 h', `· ${region(au)} · ${ago(t.created_at)}`);
    txt(root, 'Best dark spots in Rodrigues for the Milky Way?', t.title); txt(root, 'Heading to Rodrigues in April with a tripod. Where would you go for the core, and when?', t.body || '');
    const first = findText(root, 'Graviers and Anse Bouteille are the darkest. Go after the Moon sets; the core is up by 01:00 in April.'); const row = first && first.closest('div[style*="padding:14px 0"]');
    if (row) {
      const box = row.parentElement, tpl = row.cloneNode(true); box.innerHTML = '';
      const [{ data: rs }, blocked] = await Promise.all([sb.from('forum_replies').select('*').eq('thread_id', t.id).order('created_at'), blockedIds()]);
      const list = (rs || []).filter(r => !blocked.has(r.user_id)); const pp = await profilesOf(list.map(r => r.user_id));
      const { data: hv } = await sb.from('reply_helpful').select('reply_id,user_id').in('reply_id', list.map(r => r.id).concat(['00000000-0000-0000-0000-000000000000']));
      list.forEach((r, k) => { const el = tpl.cloneNode(true); if (k) el.style.borderTop = '1px solid rgba(196,200,210,.12)'; const w = pp[r.user_id]; avatar($('span', el), w);
        const nameDiv = $('div[style*="font-weight:600"]', el); nameDiv.firstChild.nodeValue = shortName(w && w.full_name) + ' '; $('span', nameDiv).textContent = `· ${region(w)} · ${ago2(r.created_at)}`;
        const best = $('span[style*="Best"],span[style*="F09D51"]', nameDiv.parentElement); if (best && best !== nameDiv) best.remove();
        $('p', el).textContent = r.body; const cnt = (hv || []).filter(h => h.reply_id === r.id); const mineH = cnt.some(h => me && h.user_id === me.id); const hb = $('b', el); hb.textContent = cnt.length;
        const hs = hb.parentElement; hs.style.cursor = 'pointer'; if (mineH) hs.style.color = '#F09D51'; hs.onclick = async () => { const on = hs.style.color !== 'rgb(240, 157, 81)'; hs.style.color = on ? '#F09D51' : ''; hb.textContent = +hb.textContent + (on ? 1 : -1); if (on) await sb.from('reply_helpful').insert({ reply_id: r.id, user_id: me.id }); else await sb.from('reply_helpful').delete().eq('reply_id', r.id).eq('user_id', me.id); };
        $('[aria-label="More options"]', el).onclick = () => moreMenu({ type: 'reply', id: r.id, owner: r.user_id, name: shortName(w && w.full_name) });
        box.appendChild(el); });
      if (!list.length) box.innerHTML = '<div class="empty-note">No replies yet: share your thinking below.</div>';
    }
    composer(root, 'Share your thinking…', async body => { await sb.from('forum_replies').insert({ thread_id: t.id, user_id: me.id, body }); A.route(); });
    avatar(findText(root, 'JJ'), await profile());
  };
  C.Report = root => go('Forum');

  // ---------- settings (Me) ----------
  C.Settings = async root => {
    if (!(await needAuth())) return;
    const p = await profile(true); if (!p) return;
    avatar(findText(root, 'AR'), p); txt(root, 'Anaïs Rivière', p.full_name, 'all'); txt(root, '@anais.sky · Black River', (p.username ? '@' + p.username + ' · ' : '') + region(p));
    txt(root, 'Black River', p.region || 'Add'); txt(root, '@anais.sky', p.instagram_url ? p.instagram_url.replace(/^https?:\/\/(www\.)?instagram\.com\//, '@').replace(/\/$/, '') : 'Add');
    txt(root, 'anais.r@email.com · ', me.email + ' · ');
    const vp = findText(root, 'View public profile'); vp && vp.closest('a') && (vp.closest('a').href = '#/Profile?u=' + me.id);
    const pic = $('[aria-label="Change profile picture"]', root); pic && pic.addEventListener('click', e => { e.preventDefault(); pickFile(async f => { await uploadAvatar(f); toast('Profile picture updated'); A.route(); }, 'image/*', { title: 'Profile picture', selfie: true }); });
    const edit = (label, field, opts = {}) => { const el = findText(root, label); const row = el && el.closest('a,button,div[style*="min-height"]'); if (!row) return; row.style.cursor = 'pointer';
      row.addEventListener('click', e => { if (e.target.closest('[data-sw]')) return; e.preventDefault();
        sheet(`<h3>${label}</h3>${opts.area ? `<textarea class="sh-in" data-v maxlength="300">${esc(p[field] || '')}</textarea>` : `<input class="sh-in" data-v value="${esc(p[field] || '')}" placeholder="${opts.ph || ''}">`}<button class="sh-btn" data-ok>Save</button>`, c => { $('[data-ok]', c).onclick = async () => { const v = $('[data-v]', c).value.trim(); const { error } = await sb.from('profiles').update({ [field]: v || null }).eq('id', me.id); closeSheet(); toast(error ? 'Could not save' : 'Saved'); A.route(); }; }); }); };
    edit('Full name', 'full_name'); edit('Biography', 'bio', { area: true }); edit('Facebook', 'facebook_url', { ph: 'https://facebook.com/…' }); edit('TikTok', 'tiktok_url', { ph: 'https://tiktok.com/@…' });
    const ig = findText(root, 'Instagram', 0); ig && edit('Instagram', 'instagram_url', { ph: 'https://instagram.com/…' });
    const reg = findText(root, 'Region'); const rr = reg && reg.closest('a,button,div[style*="min-height"]'); rr && rr.addEventListener('click', e => { e.preventDefault(); sheet(`<h3>Region</h3>${S.PLACES.map((x, i) => `<button class="sh-row" data-i="${i}">${x.n}</button>`).join('')}`, c => $$('[data-i]', c).forEach(b => b.onclick = async () => { await sb.from('profiles').update({ region: S.PLACES[+b.dataset.i].n }).eq('id', me.id); closeSheet(); A.route(); })); });
    // newsletter switch reflects the profile
    const nlEl = findText(root, 'Astro Mauritius Newsletter'); const nlRow = nlEl && nlEl.closest('label,div[style*="min-height"],a'); const nlTr = nlRow && $('span[style*="width:46px;height:28px"]', nlRow);
    if (nlTr) { A.setSwitch(nlTr, !!p.newsletter); nlRow.addEventListener('sw', async e => { await sb.from('profiles').update({ newsletter: e.detail }).eq('id', me.id); toast(e.detail ? 'Subscribed to the newsletter' : 'Unsubscribed'); }); }
    // notification switches are stored on this phone
    ['Celestial events in Mauritius', 'Astro Mauritius events', 'Likes and comments', 'New forum discussions', 'Contest reminders'].forEach(n => { const el = findText(root, n); const row = el && el.closest('label,div[style*="min-height"],a'); const tr = row && $('span[style*="width:46px;height:28px"]', row); if (!tr) return; const k = 'notif.' + n; A.setSwitch(tr, store.get(k, true)); row.addEventListener('sw', async e => { store.set(k, e.detail); if (window.Push) { if (e.detail && Push.state() !== 'on') { const r = await Push.enable(); if (!r.ok) toast(r.why === 'ios' ? 'On iPhone, add the app to your Home Screen first' : 'Allow notifications in your phone settings'); } else Push.sync(); } }); });
    // language and default location
    $$('button', root).filter(b => /^(EN|FR)$/.test(b.textContent.trim())).forEach(b => b.addEventListener('click', () => toast(b.textContent.trim() === 'FR' ? 'Version française bientôt' : 'English')));
    const dl = findText(root, 'Flic en Flac'); dl && (dl.textContent = A.short(S.getLoc().n));
    // feedback → email
    const fb = findText(root, 'Tell us what you think, or report a problem…'); if (fb) { const ta = document.createElement('textarea'); ta.placeholder = fb.textContent; Object.assign(ta.style, { width: '100%', height: '100%', background: 'transparent', border: 0, outline: 'none', color: '#fff', font: 'inherit', resize: 'none' }); fb.replaceWith(ta);
      const send = findText(root, 'Send'); send && send.closest('a,button').addEventListener('click', e => { e.preventDefault(); if (!ta.value.trim()) return toast('Write your message first'); location.href = 'mailto:hello@astromauritius.com?subject=' + encodeURIComponent('Astro Sky App feedback') + '&body=' + encodeURIComponent(ta.value); }); }
    // delete account and sign out
    const del = findText(root, 'Delete my account'); del && del.closest('a').addEventListener('click', e => { e.preventDefault(); deleteFlow(); });
    const so = findText(root, 'Sign out'); so && so.closest('a,button').addEventListener('click', async e => { e.preventDefault(); await sb.auth.signOut(); me = myProfile = null; toast('Signed out'); go('Tonight'); });
    const cal = findText(root, 'Calibrate compass'); cal && cal.closest('a,button,div') && cal.closest('a,button,div').addEventListener('click', e => { e.preventDefault(); location.href = 'skymap/'; });
  };
  function deleteFlow() {
    sheet(`<h3>Delete my account</h3><p>This removes your account, profile, photos, posts, comments, likes and forum activity for good. It cannot be undone.</p><input class="sh-in" data-v placeholder="Type DELETE to confirm" autocapitalize="characters"><button class="sh-btn" data-ok style="background:#e5675a">Delete my account</button><button class="sh-btn ghost" data-close>Cancel</button>`, c => {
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
    await session(); if (me) { const p = await profile(); ['Astro Mauritius newsletter'].forEach(n => { const el = findText(root, n); const row = el && el.closest('div'); const tr = row && row.parentElement && $('span[style*="width:46px;height:28px"]', row.parentElement); if (tr) { A.setSwitch(tr, !!(p && p.newsletter)); row.parentElement.addEventListener('sw', async ev => { await sb.from('profiles').update({ newsletter: ev.detail }).eq('id', me.id); }); } }); }
  };

  // ---------- clear sky reports (status, optional comment and photo; shown on the real island map) ----------
  const ST = { clear: ['Clear', '#F09D51', 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z'], partly: ['Partly', '#C4C8D2', 'M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z'], cloudy: ['Cloudy', '#5D6B82', 'M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z'] };
  const ico = (k, sz = 16) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="${ST[k][1]}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ST[k][2]}"/></svg>`;
  const hhmm = d => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Indian/Mauritius' });
  const agoR = d => { const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 60e3)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
  async function report(status, withPhoto) {
    if (!(await needAuth())) return; const loc = S.getLoc(); let file = null, st = status || 'clear';
    sheet(`<h3>Your sky report</h3><p style="margin-top:2px">${esc(A.short(loc.n))} · visible to everyone for 2 hours</p>
      <div data-st style="display:flex;gap:8px;margin:10px 0 12px">${Object.keys(ST).map(k => `<button data-k="${k}" style="flex:1;height:40px;border-radius:20px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;font-weight:600">${ico(k)}${ST[k][0]}</button>`).join('')}</div>
      <textarea class="sh-in" data-note maxlength="280" placeholder="Add a comment (optional): what you can see, haze, Moon…"></textarea>
      <small style="display:block;color:#8D93A1;margin-top:8px">Photo (optional)</small><div style="display:flex;gap:8px;margin:6px 0"><button class="sh-btn ghost" data-cam style="flex:1;margin:0">Take a photo</button><button class="sh-btn ghost" data-gal style="flex:1;margin:0">Upload</button></div><div data-prev style="margin:10px 0;border-radius:18px;overflow:hidden;display:none"><img style="width:100%;display:block"></div>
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
      <span style="height:26px;padding:0 10px;border-radius:13px;border:1px solid ${ST[k][1]};color:${ST[k][1]};font-size:11px;font-weight:600;display:inline-flex;align-items:center;gap:5px">${ico(k, 13)}${ST[k][0]}</span></div>
      <div class="sh-row" style="display:flex;justify-content:space-between"><span>Submitted</span><b>${hhmm(r.created_at)} · ${agoR(r.created_at)} ago</b></div>
      ${r.note ? `<p style="font-size:13.5px;line-height:1.5;color:#fff;margin:12px 0">“${esc(r.note)}”</p>` : `<p style="font-size:12px;color:#8D93A1;margin:12px 0">No comment added.</p>`}
      ${r.photo_path ? `<div style="border-radius:18px;overflow:hidden;margin-bottom:10px"><img src="${pub('posts', r.photo_path)}" alt="Sky photo by ${esc(nm)}" style="width:100%;display:block"></div>` : ''}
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
        return `<div data-r="${i}" style="display:flex;gap:10px;padding:10px 0;cursor:pointer;${i ? 'border-top:1px solid rgba(196,200,210,.14)' : ''}"><span data-av style="width:32px;height:32px;border-radius:50%;flex:none;display:grid;place-items:center;background:linear-gradient(135deg,rgba(240,157,81,.35),rgba(93,93,98,.35));border:1.5px solid rgba(196,200,210,.4);font-family:'League Spartan',Montserrat,sans-serif;font-size:12px;font-weight:600;color:#FFFFFF"></span><div style="flex:1;min-width:0;line-height:1.35"><div style="display:flex;align-items:center;gap:6px;font-size:12px;min-width:0"><b style="font-weight:600;white-space:nowrap">${esc(short)}</b><span style="color:#8D93A1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">· ${esc(A.short(r.place || ''))} · ${agoR(r.created_at)}${r.photo_path ? ' · 📷' : ''}</span></div><div style="font-size:12px;color:#C4C8D2;font-weight:300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.note || 'No comment')}</div></div><span style="height:24px;padding:0 9px;border-radius:12px;border:1px solid ${ST[k][1]};color:${ST[k][1]};font-size:10.5px;font-weight:600;display:inline-flex;align-items:center;white-space:nowrap;flex:none">${ST[k][0]}</span></div>`; }).join('');
      const inner = first.closest('div[style*="display:flex;gap:10px"]').parentElement;
      inner.innerHTML = rows || `<p style="font-size:12.5px;color:#C4C8D2;padding:14px 4px;margin:0;line-height:1.5">No reports in the last 2 hours. Step outside and be the first: tap <b style="color:#F09D51">Clear here</b> or <b>Cloudy</b>.</p>`;
      $$('[data-r]', inner).forEach(el => { const r = list[+el.dataset.r]; avatar($('[data-av]', el), ppl[r.user_id]); el.onclick = () => reportDetail(r, ppl[r.user_id]); });
    }
    // real map with a pin per report
    const frame = $$('.fin', root).find(f => /height:275px/.test(f.getAttribute('style') || ''));
    if (frame && window.IslandMap) {
      [...frame.children].forEach(ch => ch.style.display = 'none');
      const im = await IslandMap.create(frame, {}); frame._im = im;
      const sw = document.createElement('button'); sw.type = 'button'; sw.textContent = 'Rodrigues';
      sw.style.cssText = 'position:absolute;left:10px;top:10px;z-index:2;height:30px;padding:0 12px;border-radius:15px;background:rgba(1,17,36,.85);border:1px solid rgba(196,200,210,.2);color:#C4C8D2;font-size:11.5px;font-weight:600';
      let on = 'mru'; sw.onclick = e => { e.preventDefault(); on = on === 'mru' ? 'rod' : 'mru'; im.island(on); sw.textContent = on === 'mru' ? 'Rodrigues' : 'Mauritius'; }; frame.appendChild(sw);
      list.slice().reverse().forEach(r => { if (!isFinite(r.lat) || !isFinite(r.lon)) return; const k = ST[r.status] ? r.status : 'clear'; const el = document.createElement('button'); el.type = 'button';
        el.setAttribute('aria-label', `${ST[k][0]} sky report, ${agoR(r.created_at)} ago`);
        el.style.cssText = `width:30px;height:30px;border-radius:50%;background:#011124;border:2px solid ${ST[k][1]};display:grid;place-items:center;box-shadow:0 4px 10px rgba(0,0,0,.4);padding:0`;
        el.innerHTML = ico(k); im.marker(r.lat, r.lon, el, () => reportDetail(r, ppl[r.user_id])); });
    }
  };
  // Weather card counts
  const wxBase = C.Weather;
  C.Weather = async root => { await wxBase(root); const { data } = await sb.from('sky_reports').select('status').eq('status', 'clear').gte('created_at', new Date(Date.now() - 2 * 3600e3).toISOString()); if (data) txt(root, '7 clear', data.length + ' clear'); };

  // pending region after email confirmation
  sb.auth.onAuthStateChange(async (ev, s) => { me = s ? s.user : null; if (ev === 'PASSWORD_RECOVERY') setTimeout(() => sheet(`<h3>Choose a new password</h3><input type="password" data-pw placeholder="New password (8+ characters)" style="width:100%;padding:12px;border-radius:12px;border:1px solid rgba(196,200,210,.2);background:#071830;color:#fff;font:inherit;margin:8px 0"><button class="sh-btn" data-ok>Save password</button>`, c => {
      $('[data-ok]', c).onclick = async () => { const v = $('[data-pw]', c).value; if (v.length < 8) return toast('8 characters minimum'); const { error } = await sb.auth.updateUser({ password: v }); if (error) return toast(error.message); closeSheet(); toast('Password updated. You are signed in.'); go('Community'); }; }), 400); if (me && ev === 'SIGNED_IN') { const r = store.get('pendingRegion', null); if (r) { await sb.from('profiles').update({ region: r }).eq('id', me.id); store.set('pendingRegion', null); }  } });
  async function latest(n = 2) {
    const [{ data: ps }, { count: reports }] = await Promise.all([
      sb.from('post_stats').select('*').order('created_at', { ascending: false }).limit(n),
      sb.from('sky_reports').select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 2 * 3600e3).toISOString())]);
    const ppl = await profilesOf((ps || []).map(p => p.user_id));
    return { reports: reports || 0, posts: (ps || []).map(p => ({ id: p.id, img: pub('posts', p.image_path), caption: p.caption, likes: p.like_count, ago: ago(p.created_at) + ' ago', who: shortName(ppl[p.user_id] && ppl[p.user_id].full_name), first: ((ppl[p.user_id] && ppl[p.user_id].full_name) || 'Member').split(' ')[0], ini: initials(ppl[p.user_id] && ppl[p.user_id].full_name), av: ppl[p.user_id] && ppl[p.user_id].avatar_path ? pub('avatars', ppl[p.user_id].avatar_path) : null, region: ppl[p.user_id] && ppl[p.user_id].region, comments: p.comment_count || 0 })) };
  }
  // one inbox for everything: your reminders, comments and likes on your photos, new community photos
  const Notifs = {
    seen: () => store.get('notifSeen', Date.now() - 3 * 864e5),
    async items() {
      const since = new Date(this.seen()).toISOString(), out = [];
      (store.get('reminders', []) || []).filter(r => r.t > Date.now() - 864e5).forEach(r => out.push({ t: new Date(r.t), kind: 'reminder', title: r.name, sub: 'Reminder · ' + S.fmtDate(new Date(r.t), { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + S.fmtT(new Date(r.t)), new: r.t > Date.now() && r.t < Date.now() + 864e5 }));
      try {
        const { data: np } = await sb.from('posts').select('id,user_id,caption,created_at').gt('created_at', since).order('created_at', { ascending: false }).limit(10);
        const others = (np || []).filter(p => !me || p.user_id !== me.id);
        if (me) {
          const { data: mine } = await sb.from('posts').select('id,caption').eq('user_id', me.id).limit(200); const ids = (mine || []).map(p => p.id);
          if (ids.length) {
            const [{ data: cs }, { data: lk }] = await Promise.all([sb.from('comments').select('post_id,user_id,body,created_at').in('post_id', ids).neq('user_id', me.id).gt('created_at', since).order('created_at', { ascending: false }).limit(20),
              sb.from('likes').select('post_id,user_id,created_at').in('post_id', ids).neq('user_id', me.id).gt('created_at', since).limit(50)]);
            const ppl = await profilesOf([...(cs || []).map(c => c.user_id), ...(lk || []).map(l => l.user_id)]);
            (cs || []).forEach(c => out.push({ t: new Date(c.created_at), kind: 'comment', title: shortName(ppl[c.user_id] && ppl[c.user_id].full_name) + ' commented on your photo', sub: '“' + c.body.slice(0, 80) + '”', href: '#/Photo?id=' + c.post_id, new: true }));
            if (lk && lk.length) out.push({ t: new Date(Math.max(...lk.map(l => +new Date(l.created_at)))), kind: 'like', title: `${lk.length} new like${lk.length > 1 ? 's' : ''} on your photos`, sub: 'Community', href: '#/Profile', new: true });
          }
        }
        const ppl2 = await profilesOf(others.map(p => p.user_id));
        others.slice(0, 5).forEach(p => out.push({ t: new Date(p.created_at), kind: 'post', title: shortName(ppl2[p.user_id] && ppl2[p.user_id].full_name) + ' shared a new photo', sub: p.caption || 'Night sky photo', href: '#/Photo?id=' + p.id, new: true }));
      } catch (e) {}
      return out.sort((a, b) => b.t - a.t);
    },
    async count() { const it = await this.items(); return it.filter(x => x.new).length; },
    markSeen() { store.set('notifSeen', Date.now()); }
  };
  window.Notifs = Notifs;

  // welcome steps for a new member: profile details (photo after sign-up), then a short tour
  async function onboard(force) {
    if (!me) return; const key = 'onb.' + me.id; if (!force && store.get(key, false)) return;
    const p = await profile(true); if (!p) return; if (!force && p.username && p.avatar_path) { store.set(key, true); return; } let photo = null;
    const step1 = () => sheet(`<h3>Welcome, ${esc((p.full_name || '').split(' ')[0] || 'stargazer')}</h3><p>Set up your profile so the community knows who shares these skies.</p>
      <button data-ph style="display:flex;align-items:center;gap:14px;width:100%;padding:8px 0;background:none;border:0;color:#fff;text-align:left"><span data-av style="width:64px;height:64px;border-radius:50%;flex:none;display:grid;place-items:center;background:linear-gradient(135deg,rgba(240,157,81,.35),rgba(93,93,98,.35));border:1.5px solid #F09D51;font:600 22px 'League Spartan',Montserrat,sans-serif;background-size:cover;background-position:center"></span><span><b style="display:block;font-size:14px">Profile photo</b><small style="color:#8D93A1">Optional</small></span></button>
      <div style="display:flex;gap:8px;margin:4px 0 10px"><button class="sh-btn ghost" data-cam style="flex:1;margin:0">Take a selfie</button><button class="sh-btn ghost" data-gal style="flex:1;margin:0">Choose photo</button></div>
      <input class="sh-in" data-u maxlength="30" placeholder="Username, e.g. kevin.sky" value="${esc(p.username || '')}">
      <select class="sh-in" data-r>${S.PLACES.map(x => `<option ${x.n === (p.region || S.getLoc().n) ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select>
      <textarea class="sh-in" data-b maxlength="160" placeholder="A line about you (optional): what you like to observe or shoot">${esc(p.bio || '')}</textarea>
      <button class="sh-btn" data-ok>Save and continue</button><button class="sh-row" data-skip style="text-align:center;width:100%">Skip for now</button>`, c => {
        const av = $('[data-av]', c); avatar(av, p);
        const show = f => { photo = f; av.textContent = ''; av.style.backgroundImage = `url(${URL.createObjectURL(f)})`; };
        $('[data-cam]', c).onclick = () => pickRaw(show, 'image/*', 'user'); $('[data-gal]', c).onclick = () => pickRaw(show, 'image/*'); $('[data-ph]', c).onclick = () => pickRaw(show, 'image/*');
        $('[data-ok]', c).onclick = async () => {
          const b = $('[data-ok]', c); b.disabled = true; b.textContent = 'Saving…';
          const upd = { region: $('[data-r]', c).value, bio: $('[data-b]', c).value.trim() || null }; const un = $('[data-u]', c).value.trim().replace(/^@/, ''); if (un) upd.username = un;
          let error = null; try { ({ error } = await limit(sb.from('profiles').update(upd).eq('id', me.id), 15000)); } catch (e) { error = { message: 'timeout' }; } if (error) { b.disabled = false; b.textContent = 'Save and continue'; return toast(/duplicate|unique/i.test(error.message) ? 'That username is taken' : 'Could not save, try again'); }
          myProfile = null; closeSheet(); tour(0);
          if (photo) { toast('Uploading your photo…'); uploadAvatar(photo).then(ok => { if (ok) { toast('Profile photo saved'); if (/Profile|Settings/.test(location.hash)) A.route(); } }); }
        };
        $('[data-skip]', c).onclick = () => { closeSheet(); tour(0); };
      });
    const T = [['Tonight', 'Your night score, the best hours and what to look at tonight, from your exact location. Tap the bell for reminders and community news.', 'ai-tonight'],
      ['Sky Map', 'Point your phone at the sky: compass mode follows you, and an arrow leads you to any object you search for.', 'ai-sky-map'],
      ['Weather', 'Green means a good sky. Check the best hours, cloud layers and the next 7 nights before you head out.', 'ai-weather'],
      ['Community', 'Share your night photos, report clear skies around the island, and join the monthly contest.', 'ai-community']];
    const tour = i => sheet(`<div style="text-align:center;padding-top:6px"><span class="ai ${T[i][2]}" style="display:inline-block;width:44px;height:44px;background:#F09D51"></span><h3 style="margin:10px 0 6px">${T[i][0]}</h3><p style="min-height:62px">${T[i][1]}</p>
      <div style="display:flex;justify-content:center;gap:6px;margin:6px 0 14px">${T.map((_, k) => `<i style="width:${k === i ? 18 : 6}px;height:6px;border-radius:3px;background:${k === i ? '#F09D51' : 'rgba(196,200,210,.3)'}"></i>`).join('')}</div></div>
      <button class="sh-btn" data-n>${i < T.length - 1 ? 'Next' : 'Start exploring'}</button>`, c => { $('[data-n]', c).onclick = () => { closeSheet(); if (i < T.length - 1) tour(i + 1); else { store.set(key, true); toast('You are all set. Clear skies!'); } }; });
    step1();
  }
  window.Community = { sb, report, newPost, reportDetail, latest, onboard };
})();
