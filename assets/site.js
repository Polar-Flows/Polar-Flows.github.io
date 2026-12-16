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
        say('Your email app should open with the message ready to send. If it doesn’t, write to info@polarflows.com.');
        return;
      }
      if (Date.now() - loadedAt < 3000) { say('Thanks, your message has been sent. One of us will get back to you soon.', 'ok'); form.reset(); return; } // too fast for a person
      button.disabled = true;
      say('Sending…');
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
        say('Thanks, your message has been sent. One of us will get back to you soon.', 'ok');
      } catch (err) {
        say('Sorry, the message could not be sent. Please try again, or', 'err', { href: mailtoHref(data), text: 'send it by email instead' });
      } finally {
        button.disabled = false;
      }
    });
  }
})();
