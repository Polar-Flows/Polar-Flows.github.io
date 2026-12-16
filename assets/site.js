// Progressive enhancement for the page: tabs for the "How we build" blueprints, and the contact form.
// Without JS: all blueprints are shown stacked, and the form's mailto action still works.
(() => {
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
  // Until the Logic App endpoint is hardened (see sites/polarflows/contact-form.md), the form hands the
  // message to the visitor's email app, pre-filled. Swap send() for a fetch() to the Logic App in the build.
  const form = document.getElementById('contact-form');
  if (form) {
    const status = form.querySelector('.status');
    form.elements.t.value = String(Date.now());
    const send = (data) => {
      const subject = `Website enquiry${data.topic ? `: ${data.topic}` : ''}`;
      const body = [
        data.message, '', '--',
        `Name: ${data.name}`, `Email: ${data.email}`,
        data.company && `Company: ${data.company}`,
      ].filter((x) => x !== '' && x !== undefined && x !== null && x !== false).join('\n');
      window.location.href = `mailto:info@polarflows.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const data = Object.fromEntries(new FormData(form));
      if (data.website) return; // honeypot: silently ignore bots
      send(data);
      status.textContent = 'Your email app should open with the message ready to send. If it doesn’t, write to info@polarflows.com.';
    });
  }
})();
