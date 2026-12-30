/* Keeps the app up to date by itself. Works with the sw.js that
 * tools/make-site.mjs writes.
 *
 * It looks for a new version when the app opens, when someone comes back to
 * it, and every hour. The new version downloads in the background. Then:
 *   - the next launch opens the new version (sw.js does that part);
 *   - an app left open switches when the person leaves it or comes back;
 *   - something would be lost: a small bar lets them choose.
 *
 * "Something would be lost" is text typed in a box, a file being picked, or
 * window.appBusy() returning true. Set appBusy in the app's own code if it
 * holds other unsaved work (an open photo, a drawing, a recording).
 * Any element with data-app-build shows the version that is running.
 *
 * Load it with a plain <script src>, not type="module". */
(() => {
  const mine = document.currentScript && document.currentScript.dataset.build;   // written in by make-site.mjs
  const showBuild = () => document.querySelectorAll('[data-app-build]').forEach(el => { el.textContent = mine; });
  const sw = navigator.serviceWorker;
  if (!mine || !sw || !window.isSecureContext) return;   // local work: the app just runs
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', showBuild); else showBuild();

  let reg = null, newest = mine, leaving = false, looked = Date.now(), retries = 0, bar = null;

  /* What the person has typed or picked and not sent. */
  const touched = new Set();
  const SKIP = /^(checkbox|radio|range|color|button|submit|reset|hidden|search)$/;
  const note = e => {
    const el = e.target;
    if (el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !SKIP.test(el.type)))) touched.add(el);
  };
  addEventListener('input', note, true);
  addEventListener('click', e => { if (e.target && e.target.type === 'file') touched.add(e.target); }, true);
  const busy = () => {
    for (const el of touched) {
      if (el.isConnected && (el.type === 'file' || (el.isContentEditable ? el.textContent : el.value))) return true;
      touched.delete(el);
    }
    try { return !!(window.appBusy && window.appBusy()); } catch (e) { return true; }
  };

  /* One try per version by itself, so a page can never reload in a loop. */
  const KEY = 'app-update-tried:' + location.pathname;
  const tried = () => { try { return sessionStorage.getItem(KEY) === newest; } catch (e) { return false; } };
  function go() {
    if (leaving || !sw.controller) return;
    leaving = true;
    try { sessionStorage.setItem(KEY, newest); } catch (e) {}
    const answer = new MessageChannel();
    answer.port1.onmessage = () => location.reload();
    sw.controller.postMessage({ type: 'use-new' }, [answer.port2]);
    setTimeout(() => { leaving = false; }, 5000);        // no answer: try again another time
  }
  /* now: this is a good moment even though the app is on screen. */
  function settle(now) {
    if (newest === mine || leaving) return;
    if (busy()) offer();
    else if ((now || document.hidden) && !tried()) go();
  }

  function offer() {
    if (bar) return;
    bar = document.createElement('div');
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;z-index:2147483000;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));max-width:480px;margin:auto;display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:16px;background:#1c1d1f;color:#fff;font:15px/1.35 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35)';
    const text = document.createElement('span');
    text.style.flex = '1';
    text.textContent = 'New version ready. Finish what you are doing first: updating clears it.';
    const button = (label, style, tap) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'min-height:44px;padding:0 14px;border:0;border-radius:12px;font:600 15px system-ui,sans-serif;' + style;
      b.addEventListener('click', tap);
      return b;
    };
    bar.append(text,
      button('Later', 'background:transparent;color:#fff', () => { bar.remove(); bar = null; }),
      button('Update', 'background:#fff;color:#111', go));
    document.body.append(bar);
  }

  sw.addEventListener('message', e => {
    if (e.data && e.data.type === 'newest') { newest = e.data.build; settle(false); }
  });
  const ask = () => { if (sw.controller) sw.controller.postMessage({ type: 'newest?' }); };
  sw.addEventListener('controllerchange', ask);

  const look = () => { looked = Date.now(); if (reg) reg.update().catch(() => {}); };
  const follow = worker => worker && worker.addEventListener('statechange', () => {
    if (worker.state === 'activated') retries = 0;
    /* It didn't come in whole (weak signal, or the host is still catching up). */
    if (worker.state === 'redundant' && worker !== reg.active && retries++ < 5) setTimeout(look, 60000);
  });

  const start = () => sw.register('./sw.js', { updateViaCache: 'none' }).then(r => {
    reg = r;
    ask();
    r.addEventListener('updatefound', () => follow(r.installing));
    follow(r.installing);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - looked > 30000) look();
      settle(!document.hidden);
    });
    setInterval(() => { if (!document.hidden) look(); }, 3600000);
  }).catch(() => {});
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();
