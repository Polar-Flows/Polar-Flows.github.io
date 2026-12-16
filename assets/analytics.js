// Google Analytics 4 with Consent Mode v2 and a minimal consent banner.
// - Loads only on the production host, so local previews and test runs don't pollute the GA property.
// - Analytics cookies are off until the visitor accepts ("advanced" consent mode: GA receives
//   cookieless pings before consent and models the rest). Ads signals are always denied.
// - The choice is stored in localStorage; any element with [data-cookie-settings] reopens the banner.
(() => {
  const GA_ID = 'G-T4QYEHRGM4';
  const PROD_HOSTS = ['www.polarflows.com', 'polarflows.com'];
  const KEY = 'pf-analytics-consent';
  const live = PROD_HOSTS.includes(location.hostname);

  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch { /* private mode */ }

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    analytics_storage: stored === 'granted' ? 'granted' : 'denied',
    wait_for_update: 500,
  });

  if (live) {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    document.head.appendChild(s);
    gtag('js', new Date());
    gtag('config', GA_ID);
  }

  let banner;
  const hide = () => { if (banner) banner.hidden = true; };
  const choose = (value) => {
    try { localStorage.setItem(KEY, value); } catch { /* ignore */ }
    gtag('consent', 'update', { analytics_storage: value });
    hide();
  };
  const show = () => {
    if (!banner) {
      banner = document.createElement('div');
      banner.className = 'consent';
      banner.setAttribute('role', 'region');
      banner.setAttribute('aria-label', 'Cookie consent');
      const privacy = document.querySelector('a[data-privacy]')?.getAttribute('href') || '/privacy-policy/';
      banner.innerHTML = `
        <p>We use Google Analytics cookies to understand how the site is used. Nothing is used for advertising. <a href="${privacy}">Privacy policy</a></p>
        <div class="consent-actions">
          <button type="button" class="btn btn-ghost-dark" data-choice="denied">Decline</button>
          <button type="button" class="btn btn-primary" data-choice="granted">Accept</button>
        </div>`;
      banner.addEventListener('click', (e) => {
        const b = e.target.closest('[data-choice]');
        if (b) choose(b.dataset.choice);
      });
      document.body.appendChild(banner);
    }
    banner.hidden = false;
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-cookie-settings]')) { e.preventDefault(); show(); }
  });
  const init = () => { if (!stored) show(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
