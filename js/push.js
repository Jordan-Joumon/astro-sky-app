/* Astro Sky App V2 — push notifications (Web Push). Works without an account: the phone registers itself;
   topics, reminders and a rounded location are kept in Supabase so alerts arrive even when the app is closed. */
(function () {
  const VAPID = 'BCPHQn_pcM5jjl_y5HFX8LgPi4BW83zxJgwzRUmhZole7HzJDgL3TYInsJrd5kQIs2aFJV_msimC8k-WLhAeQ2I';
  const TOPICS = { celestial: 'Celestial events in Mauritius', events: 'Astro Mauritius events', social: 'Likes and comments', forum: 'New forum discussions', contest: 'Contest reminders' };
  const get = (k, d) => { try { const v = localStorage.getItem('astro.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem('astro.' + k, JSON.stringify(v)); } catch (e) {} };
  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const topics = () => Object.fromEntries(Object.entries(TOPICS).map(([k, label]) => [k, get('notif.' + label, true)]));
  const iosNotInstalled = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);

  async function sub() { const reg = await navigator.serviceWorker.ready; return reg.pushManager.getSubscription(); }
  async function save(s) {
    const sb = window.Community && Community.sb; if (!sb || !s) return false;
    const j = s.toJSON(), loc = window.Sky ? Sky.getLoc() : { lat: -20.27, lon: 57.37 };
    const rem = ((window.Reminders && Reminders.all()) || []).filter(r => r.t > Date.now() - 864e5).slice(-50).map(r => ({ name: r.name, t: r.t }));
    const { error } = await sb.rpc('push_upsert', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_topics: topics(), p_lat: loc.lat, p_lon: loc.lon, p_lang: get('lang', 'en'), p_reminders: rem });
    if (error) { console.error('push save', error); return false; }
    // the Sky Map uses this to add an ISS reminder without leaving the map
    try { set('push.cfg', { url: sb.supabaseUrl + '/rest/v1/rpc/push_upsert', key: sb.supabaseKey, user: !!(await sb.auth.getSession()).data.session, body: { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_topics: topics(), p_lat: loc.lat, p_lon: loc.lon, p_lang: get('lang', 'en'), p_reminders: rem } }); } catch (e) {}
    set('push.on', true); return true;
  }
  // ask permission (must follow a tap), subscribe, register
  async function enable() {
    if (!supported()) return { ok: false, why: iosNotInstalled() ? 'ios' : 'unsupported' };
    let perm = Notification.permission; if (perm === 'default') perm = await Notification.requestPermission();
    if (perm !== 'granted') return { ok: false, why: 'denied' };
    try {
      const reg = await navigator.serviceWorker.ready;
      const s = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) });
      return { ok: await save(s) };
    } catch (e) { console.error('push', e); return { ok: false, why: 'error' }; }
  }
  async function disable() {
    try { const s = await sub(); if (s) { const sb = window.Community && Community.sb; sb && await sb.rpc('push_remove', { p_endpoint: s.endpoint }); await s.unsubscribe(); } } catch (e) {}
    set('push.on', false); try { localStorage.removeItem('astro.push.cfg'); } catch (e) {}
  }
  // keep the server copy current (topics, reminders, location, account), quietly
  let tm; function sync() { clearTimeout(tm); tm = setTimeout(async () => { try { if (!supported() || Notification.permission !== 'granted' || get('push.on', true) === false) return; const s = await sub(); if (s) await save(s); else await enable(); } catch (e) {} }, 800); }
  async function test() {
    const s = supported() && await sub(); if (!s) return false;
    const sb = window.Community && Community.sb; if (!sb) return false;
    const { data, error } = await sb.functions.invoke('push', { body: { mode: 'test', endpoint: s.endpoint } });
    return !error && data && data.sent > 0;
  }
  const state = () => !supported() ? (iosNotInstalled() ? 'ios' : 'unsupported') : Notification.permission === 'denied' ? 'denied' : Notification.permission === 'granted' && get('push.on', true) !== false ? 'on' : 'off';

  window.Push = { enable, disable, sync, test, state, TOPICS };
  addEventListener('load', () => setTimeout(sync, 3000));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
})();
