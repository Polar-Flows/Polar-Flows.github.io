// Progressive enhancement for the page: tabs for the "How we build" blueprints, the contact form and the
// language switch. Without JS: all blueprints are shown stacked, and the form's mailto action still works.
// Texts come from the page (<script id="pf-i18n">, rendered from i18n/<lang>.json), never from this file.
(() => {
  let T = {};
  try { T = JSON.parse(document.getElementById('pf-i18n')?.textContent || '{}'); } catch { /* keep defaults */ }
  const tr = (key) => T[key] || key;

  // ---------- Blueprint tabs (WAI-ARIA tabs pattern) ----------
  const tablist = document.querySelector('.tabs[role="tablist"]');
  if (tablist) {
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
    const select = (tab, focus = false) => {
      tabs.forEach((t, i) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        // visibility:hidden (CSS .is-off) keeps every panel in the layout, so the tallest one sets the height;
        // it also removes inactive panels from the accessibility tree and tab order, like hidden would.
        panels[i].classList.toggle('is-off', !on);
        panels[i].setAttribute('aria-hidden', String(!on));
      });
      if (focus) tab.focus();
    };
    tablist.hidden = false;
    tablist.closest('section').classList.add('has-tabs');
    panels.forEach((p) => p.setAttribute('tabindex', '0'));
    // Same box sizes on every tab: box N of each diagram (and the note under it) gets the height of the
    // tallest box N across all tabs. On wide screens CSS subgrid already does this; on phones, where the
    // diagram is a vertical list, this keeps the boxes from changing size when the tab changes.
    const evenBoxes = () => {
      const groups = [];
      panels.forEach((p) => [...p.querySelectorAll('.flow > .node, .flow > .guard')].forEach((el, i) => { (groups[i] ||= []).push(el); }));
      groups.forEach((g) => g.forEach((el) => { el.style.minHeight = ''; }));
      groups.forEach((g) => { const h = Math.max(...g.map((el) => el.getBoundingClientRect().height)); g.forEach((el) => { el.style.minHeight = `${h}px`; }); });
    };
    let evenTimer;
    const evenSoon = () => { clearTimeout(evenTimer); evenTimer = setTimeout(evenBoxes, 100); };
    evenBoxes();
    window.addEventListener('resize', evenSoon);
    window.addEventListener('load', evenBoxes);
    if (document.fonts) document.fonts.ready.then(evenBoxes);
    select(tabs[0]);
    tablist.addEventListener('click', (e) => { const t = e.target.closest('[role="tab"]'); if (t) select(t); });
    tablist.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      select(tabs[(next + tabs.length) % tabs.length], true);
    });
    // Links like <a href="#approach" data-tab="migration"> open the matching blueprint.
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-tab]');
      if (!a) return;
      const tab = document.getElementById(`tab-${a.dataset.tab}`);
      if (tab) select(tab);
    });
    // Deep links: #bp-migration
    const fromHash = () => { const t = tabs.find((x) => `#${x.getAttribute('aria-controls')}` === location.hash); if (t) select(t); };
    fromHash();
    window.addEventListener('hashchange', fromHash);
  }

  // ---------- Contact form ----------
  // Production: release.py puts the Logic App URL in data-endpoint and the form posts JSON to it
  // (same payload as the old site, so the Logic App needs no change). The Logic App is rate-limited.
  // Mockups (no data-endpoint) and any failed request fall back to the visitor's email app.
  // Without JS the form's mailto action still works.
  const form = document.getElementById('contact-form');
  if (form) {
    const status = form.querySelector('.status');
    const button = form.querySelector('button[type="submit"]');
    const endpoint = form.dataset.endpoint;
    const loadedAt = Date.now();
    form.elements.t.value = String(loadedAt);
    const mailtoHref = (data) => {
      const subject = `Website enquiry${data.topic ? `: ${data.topic}` : ''}`;
      const body = [data.message, '', '--', `Name: ${data.name}`, `Email: ${data.email}`, data.company && `Company: ${data.company}`]
        .filter((x) => x !== '' && x !== undefined && x !== null && x !== false).join('\n');
      return `mailto:info@polarflows.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };
    const say = (text, cls, link) => {
      status.className = 'status' + (cls ? ' ' + cls : '');
      status.textContent = text;
      if (link) { const a = document.createElement('a'); a.href = link.href; a.textContent = link.text; status.append(' ', a, '.'); }
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const data = Object.fromEntries(new FormData(form));
      if (data.website) return; // honeypot: silently ignore bots
      if (!endpoint) {
        window.location.href = mailtoHref(data);
        say(tr('mailto_opened'));
        return;
      }
      if (Date.now() - loadedAt < 3000) { say(tr('sent'), 'ok'); form.reset(); return; } // too fast for a person
      button.disabled = true;
      say(tr('sending'));
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: data.name.trim(), email: data.email.trim(), company: (data.company || '').trim(),
            phone: '', service: data.topic || '', message: data.message.trim(),
            form_secret: 'polarflows123', // legacy field the Logic App may still check; public, not a secret
          }),
        });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        form.elements.t.value = String(loadedAt);
        say(tr('sent'), 'ok');
      } catch (err) {
        say(tr('failed'), 'err', { href: mailtoHref(data), text: tr('failed_link') });
      } finally {
        button.disabled = false;
      }
    });
  }

  // ---------- Language ----------
  // The switch links to the same page in another language. Both languages come from the same templates, so
  // their pages have the same structure: the reader's spot is saved as "block N of the page, this far into it"
  // and restored on the other page, so the switch doesn't jump to the top. Without JS the link still works.
  const POS_KEY = 'pf-lang-pos';
  const blocks = () => [...document.querySelectorAll('main :is(h1,h2,h3,h4,p,li,dt,dd,figure,img,label,summary,.node,.guard)')];
  const navBottom = () => document.querySelector('.nav')?.getBoundingClientRect().bottom || 0;
  const remember = (value) => { try { localStorage.setItem('pf-lang', value); } catch { /* private mode */ } };
  const savePosition = (link) => {
    if (window.scrollY < 1) return; // at the top: the new page opens at the top anyway
    const line = navBottom();
    const all = blocks();
    let best = -1;
    let bestHeight = Infinity;
    all.forEach((el, i) => {
      if (el.closest('.is-off')) return; // inactive tab panel
      const r = el.getBoundingClientRect();
      if (!r.height) return;
      if (r.top <= line && r.bottom > line && r.height < bestHeight) { best = i; bestHeight = r.height; } // innermost block at the line
    });
    if (best < 0) best = all.findIndex((el) => !el.closest('.is-off') && el.getBoundingClientRect().top > line);
    if (best < 0) return;
    const r = all[best].getBoundingClientRect();
    const tab = document.querySelector('[role="tab"][aria-selected="true"]');
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    try {
      sessionStorage.setItem(POS_KEY, JSON.stringify({
        to: new URL(link.href, location.href).pathname, i: best, off: line - r.top, h: r.height,
        tab: tab ? tabs.indexOf(tab) : -1, at: Date.now(),
      }));
    } catch { /* private mode */ }
  };
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-lang-switch]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; // new tab: nothing to restore
    remember(link.hreflang);
    savePosition(link);
  });

  // Arriving from the switch: open the same tab and scroll to the same spot.
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(POS_KEY) || 'null'); sessionStorage.removeItem(POS_KEY); } catch { /* ignore */ }
  if (saved && saved.to === location.pathname && Date.now() - saved.at < 15000 && !location.hash) {
    if (saved.tab >= 0) document.querySelectorAll('[role="tab"]')[saved.tab]?.click();
    let userMoved = false;
    const stop = () => { userMoved = true; };
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((ev) => window.addEventListener(ev, stop, { once: true, passive: true }));
    const restore = () => {
      if (userMoved) return;
      const el = blocks()[saved.i];
      if (!el) return;
      const r = el.getBoundingClientRect();
      // Inside the block: same fraction of it (the other language's text can be longer). Above it: same gap.
      const off = saved.off >= 0 && saved.off < saved.h ? (saved.off / saved.h) * r.height : saved.off;
      window.scrollTo({ top: window.scrollY + r.top + off - navBottom(), behavior: 'instant' });
    };
    restore();
    if (document.fonts) document.fonts.ready.then(restore); // web fonts can change line breaks
    window.addEventListener('load', restore, { once: true });
  }

  // A visitor whose browser prefers another of our languages (and who hasn't chosen a language here yet) gets
  // a small, dismissible pointer to it. Never an automatic redirect: people and search engines can always
  // open every version.
  let chosen = null;
  try { chosen = localStorage.getItem('pf-lang'); } catch { /* private mode */ }
  const first = ((navigator.languages || [navigator.language || ''])[0] || '').toLowerCase();
  const alt = (T.alts || []).find((x) => first.startsWith(x.lang));
  const target = alt && document.querySelector(`a[data-lang-switch][hreflang="${alt.lang}"]`);
  if (target && !chosen) {
    const box = document.createElement('div');
    box.className = 'lang-hint';
    box.lang = alt.lang;
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', alt.text);
    const p = document.createElement('p');
    const a = document.createElement('a');
    a.href = target.href; a.hreflang = alt.lang; a.textContent = alt.link;
    a.setAttribute('data-lang-switch', '');
    p.append(alt.text, ' ', a);
    const close = document.createElement('button');
    close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', alt.close);
    close.addEventListener('click', () => { remember(document.documentElement.lang); box.remove(); });
    box.append(p, close);
    document.body.append(box);
  }
})();
