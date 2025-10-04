// remove_reels.js — Adaptation 2025-10 (WebView-friendly)
// Stratégie : 1) ajouter CSS ciblé (masquage), 2) JS conservateur pour cacher les conteneurs résiduels,
// 3) exposer window.__instaNoReelsSweep() pour ré-appel périodique depuis Flutter.

(function(){
  if (window.__instaNoReelsInjected) return;
  window.__instaNoReelsInjected = true;
  console.log('[InstaNoReels] v2025-10 injected');

  // ----- 1) CSS d'abord (préférer display:none plutôt que suppression DOM) -----
  try {
    const css = `
      /* liens directs vers reels */
      a[href*="/reels/"], a[href*="/reel/"] { display: none !important; }
      /* icônes / labels */
      [aria-label="Reels"], svg[aria-label="Reels"] { display: none !important; }
      /* tuiles / posts contenant des liens reels (selector :has() usage conservateur) */
      article:has(a[href*="/reels/"]), section:has(a[href*="/reels/"]), li:has(a[href*="/reels/"]) { display: none !important; }
      /* classes suggestives (soft) */
      [class*="reel" i], [id*="reel" i] { display: none !important; }
    `;
    const style = document.createElement('style');
    style.id = 'insta-no-reels-style';
    style.appendChild(document.createTextNode(css));
    document.documentElement.appendChild(style);
  } catch (e) {
    console.warn('[InstaNoReels] CSS injection failed', e);
  }

  // ----- 2) JS conservateur : masquer conteneurs résiduels (sans remove() lourd) -----
  const MAX_HIDE_PER_RUN = 80;
  function safeClosest(el) {
    if (!el || el.nodeType !== 1) return null;
    return el.closest('article, section, li, nav, a') || el;
  }

  function sweep() {
    let count = 0;
    try {
      // 2a) anchors -> hide their nearest container
      document.querySelectorAll('a[href*="/reels/"], a[href*="/reel/"]').forEach(a => {
        if (count >= MAX_HIDE_PER_RUN) return;
        const c = safeClosest(a);
        if (!c || c === document.body || c === document.documentElement) return;
        c.style.setProperty('display', 'none', 'important');
        count++;
      });

      // 2b) aria-label or svg labels
      document.querySelectorAll('[aria-label="Reels"], svg[aria-label="Reels"]').forEach(el => {
        if (count >= MAX_HIDE_PER_RUN) return;
        const c = safeClosest(el);
        if (!c || c === document.body || c === document.documentElement) return;
        c.style.setProperty('display', 'none', 'important');
        count++;
      });

      // 2c) videos contenant /reel dans src/poster
      document.querySelectorAll('video').forEach(v => {
        if (count >= MAX_HIDE_PER_RUN) return;
        try {
          const s = (v.currentSrc || v.src || '').toLowerCase();
          const p = (v.getAttribute('poster') || '').toLowerCase();
          if (s.includes('/reel') || p.includes('/reel')) {
            const c = safeClosest(v);
            if (!c || c === document.body || c === document.documentElement) return;
            c.style.setProperty('display', 'none', 'important');
            count++;
          }
        } catch(_) {}
      });
    } catch (e) {
      // swallow errors; log to Flutter if possible
      try { window.InstaNoReelsLog && window.InstaNoReelsLog.postMessage('sweep error: '+ (e.message||e)); } catch(_) {}
    }
    return count;
  }

  // exposé pour Flutter -> appeler périodiquement
  window.__instaNoReelsSweep = sweep;

  // ----- 3) MutationObserver léger (déclenche sweep, pas de suppresion directe) -----
  try {
    const obs = new MutationObserver((mutations) => {
      // si beaucoup de mutations, throttle via requestIdleCallback or setTimeout
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(() => { try { sweep(); } catch(_) {} });
      } else {
        setTimeout(() => { try { sweep(); } catch(_) {} }, 300);
      }
    });
    obs.observe(document.documentElement || document.body, { childList: true, subtree: true });
  } catch (e) {}

  // démarrage différé pour laisser Instagram stabiliser son DOM
  if (document.readyState === 'complete') {
    setTimeout(() => { try { sweep(); } catch(_) {} }, 1000);
  } else {
    window.addEventListener('load', () => setTimeout(() => { try { sweep(); } catch(_) {} }, 1000), { once: true });
  }

  // error logging to Flutter
  window.addEventListener('error', function(ev) {
    try { window.InstaNoReelsLog && window.InstaNoReelsLog.postMessage('js error: ' + (ev.message || 'unknown')); } catch(_) {}
  });
})();
