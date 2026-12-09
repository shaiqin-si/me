/**
 * Shaiqin portfolio: interactions
 *  - Ambient canvas (drifting gold orbs + expanding op-art rings, mouse parallax)
 *  - Project posters, envelope contact form
 *  - Mobile menu
 *  - Hero build-in and scroll reveals, stat count-up
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------ ambient canvas */
  function initAmbientCanvas() {
    const canvas = document.getElementById('ambient-canvas');
    const hero = document.getElementById('hero');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, raf = 0, running = false, frame = 0;
    let heroVisible = true, pageVisible = !document.hidden;
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

    // Glow colours come from the theme tokens in style.css (--gold-rgb, --gold-deep-rgb).
    const rootStyle = getComputedStyle(document.documentElement);
    const rgbVar = (name, fallback) => {
      const parts = rootStyle.getPropertyValue(name).split(',').map((v) => parseFloat(v));
      return parts.length === 3 && parts.every((v) => !Number.isNaN(v)) ? parts : fallback;
    };
    const gold = rgbVar('--gold-rgb', [250, 204, 21]);
    const goldDeep = rgbVar('--gold-deep-rgb', [202, 138, 4]);

    const orbs = [
      { x: 0.35, y: 0.40, r: 0.50, vx: 0.0003, vy: 0.0002, c: [...gold, 0.09] },
      { x: 0.70, y: 0.45, r: 0.42, vx: -0.0002, vy: 0.0003, c: [...goldDeep, 0.08] },
      { x: 0.50, y: 0.80, r: 0.48, vx: 0.0002, vy: -0.0002, c: [250, 250, 249, 0.025] }
    ];

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!running) draw();
    }

    function draw() {
      frame++;
      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'screen';

      for (const o of orbs) {
        if (!reducedMotion) {
          o.x += o.vx; o.y += o.vy;
          if (o.x < 0.1 || o.x > 0.9) o.vx *= -1;
          if (o.y < 0.1 || o.y > 0.9) o.vy *= -1;
        }
        const px = (o.x + (mouse.x - 0.5) * 0.06) * w;
        const py = (o.y + (mouse.y - 0.5) * 0.06) * h;
        const r = o.r * Math.min(w, h);
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, `rgba(${o.c[0]},${o.c[1]},${o.c[2]},${o.c[3]})`);
        g.addColorStop(1, `rgba(${o.c[0]},${o.c[1]},${o.c[2]},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }

      ctx.globalCompositeOperation = 'source-over';
      const cx = w * 0.5 + (mouse.x - 0.5) * 20;
      const cy = h * 0.45 + (mouse.y - 0.5) * 20;
      const base = reducedMotion ? 60 : (frame * 0.4) % 140;
      const maxR = Math.max(w, h) * 0.7;
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        const rr = base + i * 140;
        const a = 0.04 * (1 - rr / maxR);
        if (a <= 0.004) continue;
        ctx.strokeStyle = `rgba(250,250,249,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    function loop() {
      if (!running) return;
      draw();
      raf = requestAnimationFrame(loop);
    }
    function sync() {
      const should = heroVisible && pageVisible && !reducedMotion;
      if (should && !running) { running = true; loop(); }
      else if (!should && running) { running = false; cancelAnimationFrame(raf); }
    }

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', (e) => { mouse.tx = e.clientX / w; mouse.ty = e.clientY / h; }, { passive: true });
    document.addEventListener('visibilitychange', () => { pageVisible = !document.hidden; sync(); });
    if (hero && 'IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; sync(); }, { threshold: 0.02 }).observe(hero);
    }
    resize();
    draw();
    sync();
  }

  /* ------------------------------------------------------------------ project posters */
  function initPosters() {
    const posters = Array.from(document.querySelectorAll('.poster'));
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    let timer = 0;
    const open = (poster) => {
      posters.forEach((p) => {
        p.classList.toggle('is-open', p === poster);
        p.querySelector('.poster-tab').setAttribute('aria-expanded', String(p === poster));
        p.querySelector('.poster-tab').tabIndex = p === poster ? -1 : 0;
      });
    };
    posters.forEach((p) => {
      p.querySelector('.poster-tab').addEventListener('click', (e) => {
        open(p);
        // Opened from the keyboard: carry on to this poster's links
        if (e.detail === 0) setTimeout(() => p.querySelector('.poster-btn').focus({ preventScroll: true }), 60);
      });
      if (canHover) {
        p.addEventListener('mouseenter', () => { clearTimeout(timer); timer = setTimeout(() => open(p), 140); });
        p.addEventListener('mouseleave', () => clearTimeout(timer));
      }
    });

    // Drawings only move while they are on screen
    const cases = document.querySelectorAll('.case, .posters');
    if (!('IntersectionObserver' in window)) { cases.forEach((c) => c.classList.add('in-view')); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('in-view', e.isIntersecting)));
    cases.forEach((c) => io.observe(c));
  }

  /* ------------------------------------------------------------------ education panels */
  function initEducation() {
    const panels = Array.from(document.querySelectorAll('.edu-panel'));
    if (!panels.length) return;
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const wide = window.matchMedia('(min-width: 901px)');
    let timer = 0;
    const open = (panel) => {
      panels.forEach((p) => {
        const on = p === panel;
        p.classList.toggle('is-open', on);
        p.querySelector('.edu-head').setAttribute('aria-expanded', String(on));
      });
    };
    panels.forEach((p) => {
      p.addEventListener('click', () => { clearTimeout(timer); open(p); });
      if (canHover) {
        p.addEventListener('mouseenter', () => { if (wide.matches) { clearTimeout(timer); timer = setTimeout(() => open(p), 140); } });
        p.addEventListener('mouseleave', () => clearTimeout(timer));
      }
    });
  }

  /* ------------------------------------------------------------------ envelope */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // The page starts with the letter open, so the form still works without JS or motion.
  function initMail() {
    const mail = document.getElementById('mail');
    if (!mail) return null;
    const set = (state) => { mail.dataset.state = state; };
    const jump = (state) => {
      mail.classList.add('no-anim');
      set(state);
      void mail.offsetWidth;
      mail.classList.remove('no-anim');
    };
    // The message grows a line at a time (2 lines on phones, 3 on desktop, up to 6), then scrolls
    const MAX_MESSAGE = 240; // same as max-height in style.css
    function grow() {
      const el = document.getElementById('cf-message');
      const y = window.scrollY;
      el.style.height = '0';
      const need = el.value ? el.scrollHeight : 0;
      el.style.height = `${Math.min(need, MAX_MESSAGE)}px`;
      el.style.overflowY = need > MAX_MESSAGE ? 'auto' : 'hidden';
      if (window.scrollY !== y) window.scrollTo({ top: y, behavior: 'instant' });
    }
    document.getElementById('cf-message').addEventListener('input', grow);
    grow();

    const again = document.getElementById('mail-again');
    const title = document.getElementById('mail-done-title');
    const word = document.getElementById('mail-word');
    const reopen = () => {
      document.getElementById('form-status').textContent = '';
      grow();
      if (reducedMotion) { set('open'); return; }
      jump('closed');
      setTimeout(() => set('open'), 250);
    };
    again.addEventListener('click', () => {
      reopen();
      setTimeout(() => document.getElementById('cf-name').focus({ preventScroll: true }), reducedMotion ? 0 : 1400);
    });

    if (!reducedMotion) {
      jump('closed');
      const openNow = () => { if (mail.dataset.state === 'closed') set('open'); clearInterval(check); };
      let lastY = -1, still = 0;
      const check = setInterval(() => {
        if (window.__buildIntroActive) return; // the intro agents build the sealed envelope first
        const r = mail.getBoundingClientRect();
        const back = mail.querySelector('.mail-back').getBoundingClientRect();
        if (window.scrollY !== lastY) { lastY = window.scrollY; still = 0; } else still += 150;
        // Opens once the envelope is in view, or when the visitor stops where the letter will appear
        const ready = back.top < window.innerHeight - 120 || (still >= 900 && r.top < window.innerHeight - 40);
        if (r.bottom > 0 && ready) openNow();
      }, 150);
      mail.addEventListener('click', openNow);
      document.getElementById('mail-seal').addEventListener('click', () => {
        setTimeout(() => document.getElementById('cf-name').focus({ preventScroll: true }), 1400);
      });
    }

    // Letter details: today's date, and a signature that follows the name field
    const message = document.getElementById('cf-message');
    const phone = window.matchMedia('(max-width: 640px)');
    const hint = message.placeholder;
    const fitText = () => {
      document.getElementById('letter-date').textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: phone.matches ? 'short' : 'long', year: 'numeric' });
      message.placeholder = phone.matches ? 'a role or a project' : hint;
    };
    phone.addEventListener('change', () => { fitText(); grow(); });
    fitText();
    const nameField = document.getElementById('cf-name');
    const sign = () => { document.getElementById('letter-sign').textContent = nameField.value.trim().split(' ')[0]; };
    nameField.addEventListener('input', sign);
    nameField.form.addEventListener('reset', () => setTimeout(sign));
    sign();

    return {
      async close() {
        if (reducedMotion) return;
        word.textContent = 'Sending…';
        set('sending');
        mail.querySelector('.mail-back').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        await wait(1400);
      },
      reopen() { set('open'); },
      async sent() {
        if (!reducedMotion) { word.textContent = 'Off it goes!'; set('sealed'); await wait(900); }
        set('sent');
        await wait(reducedMotion ? 80 : 800);
        title.focus({ preventScroll: true });
        title.parentElement.querySelector('.done-again').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };
  }

  /* ------------------------------------------------------------------ contact form */
  // Sends the message through Web3Forms (access key is in index.html), which emails it to Shaiqin.
  function initContactForm(mail) {
    const CONTACT_EMAIL = 'shaiqin.si@gmail.com'; // EDIT: address shown if sending fails
    const TIMEOUT_MS = 20000;
    const form = document.getElementById('contact-form');
    const status = document.getElementById('form-status');
    if (!form || !status) return;
    const button = form.querySelector('.form-submit');
    const label = button.querySelector('span');
    const labelText = label.textContent;
    let sending = false;

    const show = (text, state) => {
      status.textContent = text;
      status.classList.toggle('is-ok', state === 'ok');
      status.classList.toggle('is-error', state === 'error');
    };

    // Our own checks instead of the browser's pop-up bubbles
    form.noValidate = true;
    const checks = [
      ['cf-name', (el) => (el.value.trim() ? '' : 'Please add your name.')],
      ['cf-email', (el) => (el.value.trim() && el.validity.valid ? '' : 'Please add a valid email, so I can reply.')],
      ['cf-message', (el) => (el.value.trim() ? '' : 'Please write a short message.')]
    ];
    const validate = () => {
      let first = null;
      checks.forEach(([id, check]) => {
        const el = document.getElementById(id);
        const problem = check(el);
        el.toggleAttribute('aria-invalid', false);
        if (problem) { el.setAttribute('aria-invalid', 'true'); first = first || [el, problem]; }
      });
      if (first) { show(first[1], 'error'); first[0].focus(); }
      return !first;
    };
    form.addEventListener('input', (e) => {
      if (e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); show('', ''); }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (sending || !validate()) return;

      const data = Object.fromEntries(new FormData(form));
      if (data.botcheck) return;
      for (const key of ['name', 'email', 'message']) data[key] = data[key].trim();
      data.subject = `Portfolio message from ${data.name}`;

      sending = true;
      button.disabled = true;
      label.textContent = 'Sending…';
      show('', '');
      const closing = mail ? mail.close() : null;
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
      try {
        const res = await fetch(form.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data),
          signal: abort.signal,
        });
        const out = await res.json();
        if (!res.ok || !out.success) throw new Error('not sent');
        await closing;
        form.reset();
        show('Message sent.', 'ok');
        if (mail) await mail.sent();
      } catch {
        // The visitor's text stays in the letter so nothing is lost
        await closing;
        if (mail) mail.reopen();
        show(`Message not sent. Please try again, or email ${CONTACT_EMAIL}.`, 'error');
      } finally {
        clearTimeout(timer);
        sending = false;
        button.disabled = false;
        label.textContent = labelText;
      }
    });
  }

  /* ------------------------------------------------------------------ nav */
  function initNav() {
    const toggle = document.querySelector('.menu-toggle');
    const links = document.getElementById('nav-links');

    if (toggle && links) {
      const close = () => { links.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); };
      toggle.addEventListener('click', () => {
        const open = !links.classList.contains('open');
        links.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', String(open));
      });
      links.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
      document.addEventListener('click', (e) => { if (!e.target.closest('.nav-dock')) close(); });
    }
  }

  /* ------------------------------------------------------------------ motion */
  function countUp(el) {
    const end = +el.dataset.count;
    const suffix = el.dataset.suffix || '';
    const start = performance.now();
    const dur = 1400;
    (function tick(now) {
      const p = Math.min(1, (now - start) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    })(start);
  }

  function initMotion() {
    // The build intro is the page's entrance; skip these effects when it runs.
    if (reducedMotion || !('IntersectionObserver' in window) || window.__buildIntroActive) return;

    const heroParts = document.querySelectorAll('.hero-flank, .hero-center-col');
    const playHero = () => {
      heroParts.forEach((p) => p.classList.add('hero-build'));
      heroParts.forEach((p) => { void p.offsetWidth; p.classList.add('is-built'); });
      document.querySelectorAll('[data-count]').forEach(countUp);
    };
    playHero();

    const targets = document.querySelectorAll('.section-header, .posters, .project-more, .case, .about-grid, .contact-copy, .timeline-item, .skill-row, .award-row, .cert-list, .awards-photo');
    const pending = new Set(targets);
    const reveal = (el) => {
      el.classList.add('is-visible');
      pending.delete(el);
      io.unobserve(el);
      if (!pending.size) clearInterval(safety);
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) reveal(entry.target); });
    }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });
    // Safety net: never leave content hidden if the observer is late or a fast scroll skips past it.
    const safety = setInterval(() => {
      pending.forEach((el) => { if (el.getBoundingClientRect().top < window.innerHeight * 0.85) reveal(el); });
    }, 150);
    targets.forEach((t, i) => {
      t.classList.add('reveal-item');
      io.observe(t);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
    initMotion();
    initAmbientCanvas();
    initContactForm(initMail());
    initPosters();
    initEducation();
    initNav();
  });
})();
