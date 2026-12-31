/* Opens the Sky Map over the app, always in full screen. It runs in a frame, so the full screen given on the tap stays on.
   The Back button and the back arrow close it and the app is still where it was. */
(function () {
  const base = /\/explore\//.test(location.pathname) ? '../' : '', iOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const phone = matchMedia('(pointer:coarse)').matches; let box = null, before = '';
  const inFull = () => document.fullscreenElement || document.webkitFullscreenElement, place = () => { try { return localStorage.getItem('astro.loc') + localStorage.getItem('astro.night') + localStorage.getItem('astro.reminders'); } catch (e) { return ''; } };
  function full() { if (iOS || !phone || inFull()) return; const el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen; if (f) try { const p = f.call(el, { navigationUI: 'hide' }); p && p.catch && p.catch(() => {}); } catch (e) {} }
  // the camera hole at the top of the screen: the page in the frame cannot measure it, so it is told
  function notch() { if (!box) return; const p = document.createElement('div'); p.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top)'; document.body.appendChild(p); const v = getComputedStyle(p).paddingTop; p.remove(); try { box.firstChild.contentDocument.documentElement.style.setProperty('--sat', v); } catch (e) {} }
  function show(href) {
    if (box) return; before = place(); lang0 = lang(); box = document.createElement('div'); box.id = 'skybox'; box.style.cssText = 'position:fixed;inset:0;z-index:9000;background:#011124';
    const f = document.createElement('iframe'); f.title = window.Lang ? Lang.t('Sky Map') : 'Sky Map'; f.allow = 'camera *; accelerometer *; gyroscope *; magnetometer *; geolocation *; fullscreen *; screen-wake-lock *; clipboard-write *; web-share *'; f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#011124';
    f.onload = () => { notch(); try { f.contentWindow.focus(); } catch (e) {} }; f.src = href; box.appendChild(f); document.body.appendChild(box); document.documentElement.style.overflow = 'hidden'; history.pushState({ sky: 1 }, '', location.href);
  }
  const lang = () => { try { return localStorage.getItem('astro.lang'); } catch (e) { return null; } }; let lang0 = null;
  function hide() { if (!box) return; box.remove(); box = null; document.documentElement.style.overflow = ''; if (inFull()) try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {}
    if (lang() !== lang0) { location.reload(); return; } // language changed inside the Sky Map
    if (window.App && place() !== before) { try { document.body.classList.toggle('night', !!App.store.get('night', false)); } catch (e) {} App.route(); } }
  addEventListener('popstate', hide); addEventListener('resize', () => setTimeout(notch, 80)); document.addEventListener('fullscreenchange', () => setTimeout(notch, 120));
  window.SkyFull = { close() { if (box) history.back(); }, get open() { return !!box; } };
  window.openSkyMap = href => {
    href = base + 'skymap/' + (href || '').replace(/^.*skymap\//, ''); full();
    const D = window.DeviceOrientationEvent; let done = false; const now = () => { if (!done) { done = true; show(href); } };
    if (!D || typeof D.requestPermission !== 'function') return now(); try { D.requestPermission().then(now, now); } catch (e) { now(); } setTimeout(now, iOS ? 8000 : 900); // iPhone: motion access is only given on a tap, leave time to answer
  };
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href*="skymap/"],a[href$="#/SkyMap"],a[href$="#/SkyFind"],[data-skymap]'); if (!a || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); const h = a.getAttribute('href') || ''; window.openSkyMap(/skymap\//.test(h) ? h : ''); }, true);
})();
