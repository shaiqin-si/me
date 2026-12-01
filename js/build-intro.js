/*
 * build-intro.js
 *
 * A team of cursor "agents" builds the page in front of the visitor, then leaves.
 * It runs by itself and takes about SECONDS, but the visitor can take over at any time:
 * scrolling (wheel, touch, keys or scrollbar) stops the auto-scroll, the agents build wherever the
 * visitor goes and wait there, and after RESUME_MS without scrolling the page goes on by itself.
 * "Pause" in the bar holds it until "Continue".
 *
 * Sequence
 *   1. The page dims to black and the agents gather and swirl around the site name.
 *   2. The page scrolls by itself from top to bottom while the agents drag out every box,
 *      type each line of text, copy repeated items and drop in images.
 *   3. At the bottom they draw the envelope piece by piece and seal it.
 *   4. The page travels back up to the top and the live page fades in.
 *
 * Controls: Esc or the X skips to the live page. Sound can be switched off in the bar.
 * Browsers only allow sound after a click or key press, so until then the bar says "Click for sound".
 * URL flags: ?build=off (never), ?build=on (always, even with reduced motion).
 * data-build-board      lay a section out as a grey artboard first.
 * data-build-envelope   on the envelope: value = selector of its body, which gives the size.
 */
(function () {
  'use strict';

  // ------------------------------------------------------------------ options
  var ONCE_PER_SESSION = true; // true: play only on a visitor's first page load per tab
  var SECONDS = 30; // EDIT: about how long the intro takes, including the trip back to the top
  var RESUME_MS = 3500; // EDIT: after the visitor stops scrolling, the page goes on by itself after this long
  var SOUND = true; // EDIT: soft building sounds on by default
  var SESSION_KEY = 'build-intro:done';

  var flag = null;
  try { flag = new URLSearchParams(location.search).get('build'); } catch (_) {}
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var seen = false;
  try { seen = ONCE_PER_SESSION && sessionStorage.getItem(SESSION_KEY) === '1'; } catch (_) {}
  if (flag !== 'on' && (flag === 'off' || reduce || seen || location.hash.length > 1)) return;

  window.__buildIntroActive = true;

  // ------------------------------------------------------------------ constants
  var root = document.documentElement;
  var COLORS = ['#fb923c', '#2dd4bf', '#a78bfa', '#f472b6', '#facc15', '#4ade80', '#60a5fa', '#f87171',
    '#c084fc', '#22d3ee', '#fbbf24', '#34d399', '#e879f9', '#fda4af', '#93c5fd', '#bef264'];
  var NAMES = ['Nova', 'Byte', 'Pixel', 'Kai', 'Juno', 'Vega', 'Echo', 'Iris', 'Orion', 'Lumen', 'Sage', 'Rio',
    'Pax', 'Wren', 'Zed', 'Mira', 'Taro', 'Quill', 'Indy', 'Faye', 'Ash', 'Bea', 'Cleo', 'Dax'];
  // Selection boxes stay design-tool blue; guides, copies and the control bar use the site's gold.
  var BLUE = '#3b82f6';
  var GOLD = '#FACC15';
  var GOLD_SOFT = 'rgba(250, 204, 21, 0.55)';
  var INK = '#0B0A08';
  var BOARD = '#34322D';
  var PLACEHOLDER = 'rgba(87, 83, 78, 0.92)';
  var BG = '#0B0A08'; // replaced at boot with the page's own background colour
  var SMALL = window.innerWidth < 700;
  var START_AGENTS = SMALL ? 12 : 24;
  var MAX_AGENTS = SMALL ? 24 : 44;
  var JOIN = SMALL ? 3 : 7;
  var MEDIA = { IMG: 1, svg: 1, SVG: 1, CANVAS: 1, VIDEO: 1, PICTURE: 1 };
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, LINK: 1, META: 1 };

  var CSS = [
    '#build-intro{position:fixed;inset:0;z-index:9999;pointer-events:none}',
    '#build-intro canvas{position:absolute;inset:0;width:100%;height:100%;display:block}',
    '#build-intro .bi-hud{position:absolute;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translate(-50%,8px);',
    'display:flex;align-items:center;gap:10px;padding:6px 6px 6px 12px;max-width:calc(100vw - 24px);',
    'background:rgba(18,17,14,.95);border:1px solid rgba(250,250,249,.12);border-radius:999px;',
    'font:500 12px/1 "JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace;color:#A8A29E;white-space:nowrap;',
    'box-shadow:0 12px 32px rgba(0,0,0,.55);pointer-events:auto;opacity:0;transition:opacity .4s ease,transform .4s ease}',
    '#build-intro .bi-hud.on{opacity:1;transform:translate(-50%,0)}',
    '#build-intro .bi-hud b{color:#FAFAF9;font-weight:700}',
    '#build-intro .bi-dots{display:flex}',
    '#build-intro .bi-dot{width:16px;height:16px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;',
    'font:700 8px/1 system-ui,sans-serif;color:#0B0A08;border:1.5px solid #12110E;margin-left:-5px}',
    '#build-intro .bi-dot:first-child{margin-left:0}',
    '#build-intro .bi-sep{width:1px;height:14px;background:rgba(255,255,255,.14)}',
    '#build-intro .bi-status{color:#d4d4d8}',
    '#build-intro .bi-bar{width:72px;height:3px;border-radius:2px;background:rgba(255,255,255,.12);overflow:hidden}',
    '#build-intro .bi-bar i{display:block;height:100%;width:0;background:var(--accent,#FACC15);transition:width .2s}',
    '#build-intro button{font:inherit;cursor:pointer;border:0;border-radius:999px;padding:7px 11px;background:rgba(255,255,255,.08);',
    'color:#e4e4e7;transition:background .15s,color .15s}',
    '#build-intro button:hover{background:rgba(255,255,255,.16)}',
    '#build-intro button.is-on{background:rgba(var(--gold-rgb,250,204,21),.14);color:var(--accent-hover,#FDE047)}',
    '#build-intro button.primary{background:var(--accent,#FACC15);color:var(--on-accent,#0B0A08);font-weight:700}',
    '#build-intro button.primary:hover{background:var(--accent-hover,#FDE047)}',
    '#build-intro button:focus-visible{outline:2px solid var(--accent,#FACC15);outline-offset:2px}',
    '#build-intro .bi-x{width:26px;height:26px;padding:0;display:inline-flex;align-items:center;justify-content:center}',
    '@media (max-width:640px){#build-intro .bi-dots,#build-intro .bi-bar,#build-intro .bi-status,#build-intro .bi-sep,',
    '#build-intro .bi-agents,#build-intro .bi-long{display:none}',
    '#build-intro .bi-hud{gap:6px;font-size:11px;padding:5px 5px 5px 10px}#build-intro button{padding:6px 9px}}'
  ].join('');

  // ------------------------------------------------------------------ state
  var overlay, pageCanvas, pctx, swarmCanvas, sctx, hud;
  var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var S = null;
  var agents = [];
  var ripples = [];
  var alive = true, rafId = 0, last = 0, hudAt = 0;
  var siteName = [];

  // ------------------------------------------------------------------ helpers
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function sy() { return window.scrollY || window.pageYOffset || 0; }
  function docH() { return Math.max(root.scrollHeight, document.body ? document.body.scrollHeight : 0); }
  function building() { return S && (S.phase === 'opening' || S.phase === 'build' || S.phase === 'return'); }

  // ------------------------------------------------------------------ sound: soft clicks, paper and a small chime
  var audio = { ctx: null, on: SOUND, out: null, noise: null, lastTick: 0, lastClick: 0 };

  function initSound() {
    if (audio.ctx || !audio.on) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { audio.on = false; return; }
    try {
      var c = audio.ctx = new AC();
      var soft = c.createBiquadFilter(), comp = c.createDynamicsCompressor();
      audio.out = c.createGain();
      audio.out.gain.value = 0.55;
      soft.type = 'lowpass'; soft.frequency.value = 4200;
      audio.out.connect(soft); soft.connect(comp); comp.connect(c.destination);
      var len = Math.floor(c.sampleRate * 0.4), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      audio.noise = buf;
      c.onstatechange = syncHud;
    } catch (_) { audio.ctx = null; audio.on = false; }
  }

  function soundReady() { return audio.on && audio.ctx && audio.ctx.state === 'running'; }

  // Any click or key press lets the browser play sound.
  function unlockSound() {
    if (audio.on && audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  }

  function toggleSound() {
    if (audio.on && audio.ctx && audio.ctx.state !== 'running') { unlockSound(); return; }
    audio.on = !audio.on;
    initSound();
    if (audio.ctx) { if (audio.on) audio.ctx.resume(); else audio.ctx.suspend(); }
    syncHud();
  }

  function tone(freq, to, len, vol) {
    var c = audio.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(audio.out);
    o.start(t); o.stop(t + len + 0.02);
  }

  function rustle(from, to, len, vol, q) {
    var c = audio.ctx, t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = audio.noise;
    f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, len * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(f); f.connect(g); g.connect(audio.out);
    n.start(t, Math.random() * 0.1); n.stop(t + len + 0.02);
  }

  // Typing: a very light key tap
  function tick(now) {
    if (!soundReady() || now - audio.lastTick < 85) return;
    audio.lastTick = now;
    rustle(rand(1900, 2500), 1700, 0.022, 0.05, 1.4);
  }

  // A part clicks into place
  function click(now) {
    if (!soundReady() || now - audio.lastClick < 75) return;
    audio.lastClick = now;
    rustle(rand(1500, 2100), 1200, 0.03, 0.11, 1.1);
    tone(rand(300, 420), 210, 0.06, 0.07);
  }

  function paper() { if (soundReady()) rustle(900, 2300, 0.26, 0.1, 0.8); }
  function stamp() { if (soundReady()) { tone(150, 72, 0.2, 0.34); rustle(700, 400, 0.06, 0.14, 0.9); } }
  function chime() {
    if (!soundReady()) return;
    tone(659, 657, 0.9, 0.07);
    setTimeout(function () { if (soundReady()) tone(988, 985, 1.1, 0.05); }, 140);
  }

  // ------------------------------------------------------------------ DOM
  function makeCanvas() {
    var c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    return c;
  }

  function buildDom() {
    overlay = document.createElement('div');
    overlay.id = 'build-intro';
    var style = document.createElement('style');
    style.textContent = CSS;
    pageCanvas = makeCanvas();
    pageCanvas.style.transition = 'opacity .7s ease';
    swarmCanvas = makeCanvas();
    hud = document.createElement('div');
    hud.className = 'bi-hud';
    hud.setAttribute('role', 'toolbar');
    hud.setAttribute('aria-label', 'Page build animation');
    hud.addEventListener('click', onHudClick);
    overlay.appendChild(style);
    overlay.appendChild(pageCanvas);
    overlay.appendChild(swarmCanvas);
    overlay.appendChild(hud);
    document.body.appendChild(overlay);
    pctx = pageCanvas.getContext('2d');
    sctx = swarmCanvas.getContext('2d');
    size();
  }

  function size() {
    W = window.innerWidth;
    H = window.innerHeight;
    [pageCanvas, swarmCanvas].forEach(function (c) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    });
  }

  // ------------------------------------------------------------------ HUD
  function q(name) { return hud.querySelector('[data-r="' + name + '"]'); }
  function btn(name) { return hud.querySelector('[data-a="' + name + '"]'); }

  function hudBuild() {
    hud.innerHTML =
      '<span class="bi-dots" data-r="dots"></span>' +
      '<span class="bi-agents"><b data-r="agents">0</b> agents</span><span class="bi-sep"></span>' +
      '<span><b data-r="built">0</b>&nbsp;/&nbsp;<span data-r="total">0</span><span class="bi-long"> layers</span></span>' +
      '<span class="bi-status" data-r="status"></span>' +
      '<span class="bi-bar"><i data-r="bar"></i></span>' +
      '<button type="button" data-a="pause">Pause</button>' +
      '<button type="button" data-a="sound">Sound on</button>' +
      '<button type="button" class="bi-x" data-a="skip" title="Skip to the live page (Esc)" aria-label="Skip to the live page">✕</button>';
    syncHud();
  }

  function syncHud() {
    if (!hud) return;
    var dots = q('dots');
    var n = Math.min(5, agents.length);
    if (dots && dots.childElementCount !== n) {
      dots.innerHTML = '';
      for (var i = 0; i < n; i++) {
        var d = document.createElement('span');
        d.className = 'bi-dot';
        d.style.background = agents[i].color;
        d.textContent = agents[i].name[0];
        dots.appendChild(d);
      }
    }
    var b;
    if ((b = btn('pause'))) {
      var held = !!(S && (S.paused || S.held));
      b.textContent = held ? 'Continue' : 'Pause';
      b.classList.toggle('is-on', held);
      b.style.display = S && S.phase === 'return' ? 'none' : '';
    }
    if ((b = btn('sound'))) {
      var locked = audio.on && audio.ctx && audio.ctx.state !== 'running';
      b.textContent = !audio.on ? 'Sound off' : locked ? 'Click for sound' : 'Sound on';
      b.classList.toggle('is-on', audio.on);
      b.setAttribute('aria-pressed', String(audio.on && !locked));
    }
    if (building() && q('agents')) {
      q('agents').textContent = agents.length;
      q('built').textContent = S.built;
      q('total').textContent = S.total;
      q('bar').style.width = (S.total ? (S.built / S.total) * 100 : 0) + '%';
      q('status').textContent = S.phase === 'return' ? 'done' : S.paused ? 'paused' : S.held ? 'you are in control' : 'building';
    }
  }

  function onHudClick(e) {
    var b = e.target.closest('button');
    if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'sound') toggleSound();
    else if (a === 'pause' && S && S.phase === 'build') {
      if (S.paused || S.held) goOn();
      else { S.paused = true; S.held = true; }
    }
    else if (a === 'skip') goLive(true);
    syncHud();
  }

  // ------------------------------------------------------------------ capture: measure the page into layers
  function parseRgb(s) {
    var m = /rgba?\(([^)]+)\)/.exec(s || '');
    if (!m) return null;
    var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function rgba(c, a) { return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + (a == null ? c.a : a) + ')'; }

  function fillOf(cs) {
    var bg = parseRgb(cs.backgroundColor);
    if (bg && bg.a > 0.02) return { color: rgba(bg) };
    var img = cs.backgroundImage;
    if (img && img !== 'none') {
      var all = img.match(/rgba?\([^)]+\)/g) || [];
      for (var i = 0; i < all.length; i++) {
        var c = parseRgb(all[i]);
        if (c && c.a > 0.02) {
          return img.indexOf('radial-gradient') === 0
            ? { radial: true, color: rgba(c), clear: rgba(c, 0) }
            : { color: rgba(c) };
        }
      }
    }
    return null;
  }

  function sidesOf(cs) {
    var out = [], any = false;
    ['Top', 'Right', 'Bottom', 'Left'].forEach(function (s) {
      var w = parseFloat(cs['border' + s + 'Width']) || 0;
      var c = parseRgb(cs['border' + s + 'Color']);
      var style = cs['border' + s + 'Style'];
      var ok = w > 0 && c && c.a > 0.02 && style !== 'none' && style !== 'hidden';
      out.push(ok ? { w: w, c: rgba(c) } : null);
      if (ok) any = true;
    });
    return any ? out : null;
  }

  function textLines(node, cs, fixed, ox, oy) {
    var color = parseRgb(cs.color);
    if (!color || color.a < 0.05) return [];
    var font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    var spacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    var upper = cs.textTransform === 'uppercase';
    var out = [], re = /\S+/g, m, range = document.createRange(), line = null, text = node.nodeValue;
    while ((m = re.exec(text))) {
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      var rects = range.getClientRects();
      if (!rects.length) continue;
      var r = rects[0];
      if (r.width === 0 && r.height === 0) continue;
      var word = upper ? m[0].toUpperCase() : m[0];
      if (line && Math.abs(r.top - line.top) < 3) {
        line.text += ' ' + word;
        line.right = r.right;
      } else {
        if (line) out.push(line);
        line = { type: 'text', x: r.left + ox, left: r.left, top: r.top, y: r.top + oy, h: r.height, right: r.right,
          text: word, font: font, color: rgba(color), spacing: spacing, fixed: fixed };
      }
    }
    if (line) out.push(line);
    out.forEach(function (l) { l.w = Math.max(4, l.right - l.left); });
    return out;
  }

  function capture() {
    var L = [], top = sy(), left = window.scrollX || 0, groups = new Map();

    function add(l) {
      l.i = L.length; l.state = 'pending'; l.p = 0; l.kind = null;
      L.push(l);
      return l.i;
    }

    function walk(el, owner, board, fixed) {
      if (SKIP[el.tagName] || el.id === 'build-intro' || el.id === 'toast' || el.id === 'ambient-canvas') return;
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return;
      var isFixed = fixed || cs.position === 'fixed';
      var r = el.getBoundingClientRect();
      var ox = isFixed ? 0 : left, oy = isFixed ? 0 : top;
      var has = r.width >= 1 && r.height >= 1;

      if (el.hasAttribute('data-build-envelope')) {
        var part = el.querySelector(el.getAttribute('data-build-envelope'));
        if (has && part) captureEnvelope(el, r, part.getBoundingClientRect(), ox, oy, owner);
        return;
      }

      // Sideways text is shown as it is on the live page instead of being typed flat
      if (MEDIA[el.tagName] || /^vertical/.test(cs.writingMode)) {
        if (has) add({ type: 'media', x: r.left + ox, y: r.top + oy, w: r.width, h: r.height, fixed: isFixed, owner: owner, board: board });
        return;
      }

      var me = owner;
      if (has && el !== document.body) {
        var isBoard = el.hasAttribute('data-build-board');
        var fill = fillOf(cs), sides = sidesOf(cs);
        if (isBoard || fill || sides) {
          var l = { type: isBoard ? 'board' : 'box', x: r.left + ox, y: r.top + oy, w: r.width, h: r.height,
            fixed: isFixed, owner: owner, board: board, fill: fill, sides: sides,
            radius: parseFloat(cs.borderTopLeftRadius) || 0, dupOf: -1, desc: null };
          if (!isBoard && el.parentElement) {
            // Repeated siblings (tabs, tags, cards) are copied from the first one.
            var key = el.tagName + '.' + (el.classList[0] || '');
            var g = groups.get(el.parentElement);
            if (!g) { g = {}; groups.set(el.parentElement, g); }
            if (g[key] !== undefined) l.dupOf = g[key]; else g[key] = L.length;
          }
          me = add(l);
          if (isBoard) { l.kids = []; board = me; }
        }
      }

      for (var n = el.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) {
          if (n.nodeValue.trim()) {
            textLines(n, cs, isFixed, ox, oy).forEach(function (t) { t.owner = me; t.board = board; add(t); });
          }
        } else if (n.nodeType === 1) {
          walk(n, me, board, isFixed);
        }
      }
    }

    // The envelope is drawn piece by piece; the last layer then lets the real one show through.
    function captureEnvelope(el, box, b, ox, oy, owner) {
      var w = b.width, h = b.height, v = 0.68, flap = 0.73, cx = w / 2;
      var seal = [], r = Math.max(28, Math.min(40, w * 0.055)), cy = h * flap - 18 - r * 0.45;
      var sealEl = el.querySelector('.mail-seal');
      if (sealEl) {
        var sb = sealEl.getBoundingClientRect();
        r = sb.width / 2; cy = sb.top - b.top + r;
      }
      for (var i = 0; i < 36; i++) seal.push([cx + Math.cos(i / 18 * Math.PI) * r, cy + Math.sin(i / 18 * Math.PI) * r]);
      var prev = {};
      [
        { name: 'back', fill: '#8A5E06', pts: [[0, 0], [w, 0], [w, h], [0, h]], ms: 420 },
        { name: 'left', fill: '#E5A906', pts: [[0, 0], [cx, h * v], [0, h]], ms: 380, after: ['back'] },
        { name: 'right', fill: '#E5A906', pts: [[w, 0], [cx, h * v], [w, h]], ms: 380, after: ['back'] },
        { name: 'bottom', fill: '#FACC15', pts: [[0, h], [cx, h * 0.665], [w, h]], ms: 380, after: ['left', 'right'] },
        { name: 'flap', fill: '#FDE047', pts: [[0, 0], [cx, h * flap], [w, 0]], ms: 420, after: ['bottom'] },
        { name: 'seal', fill: '#0B0A08', pts: seal, ms: 340, after: ['flap'], label: { x: cx, y: cy, r: r } }
      ].forEach(function (p) {
        var xs = p.pts.map(function (q) { return q[0]; }), ys = p.pts.map(function (q) { return q[1]; });
        var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
        var len = 0, seg = p.pts.map(function (q, k) {
          var n = p.pts[(k + 1) % p.pts.length], d = Math.hypot(n[0] - q[0], n[1] - q[1]);
          len += d;
          return d;
        });
        var l = { type: 'piece', x: b.left + ox + x0, y: b.top + oy + y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0,
          fixed: false, owner: owner, board: -1, fill: p.fill, ms: p.ms, name: p.name, label: p.label && { x: p.label.x - x0, y: p.label.y - y0, r: p.label.r },
          pts: p.pts.map(function (q) { return [q[0] - x0, q[1] - y0]; }), seg: seg, len: len,
          bottomY: b.top + oy + h, after: (p.after || []).map(function (n) { return prev[n]; }) };
        prev[p.name] = add(l);
      });
      add({ type: 'reveal', x: b.left + ox, y: b.top + oy, w: w, h: h, fixed: false, owner: owner, board: -1, after: [prev.seal],
        hole: { dx: box.left - b.left, dy: box.top - b.top, w: box.width, h: box.height } });
    }

    walk(document.body, -1, -1, false);

    L.forEach(function (l) {
      if (l.board >= 0) L[l.board].kids.push(l.i);
      // Every box keeps a list of what is drawn inside it, so a copy can carry its contents.
      var o = l.owner;
      while (o >= 0 && L[o].type === 'box') {
        (L[o].desc || (L[o].desc = [])).push(l.i);
        o = L[o].owner;
      }
    });
    return L;
  }

  // ------------------------------------------------------------------ jobs
  function docY(l) { return l.fixed ? l.y + sy() : l.y; }
  // The envelope is built only once the page has reached it, so the visitor sees it being made.
  function eligible(l) {
    if (l.type === 'piece') return l.bottomY < sy() + H + 60;
    return l.fixed || l.y < S.frontier;
  }

  function ownerOk(l) {
    if (l.owner < 0) return true;
    var o = S.layers[l.owner];
    if (o.type === 'board') return o.state === 'framed' || o.state === 'paintClaimed' || o.state === 'painting' || o.state === 'done';
    return o.state === 'done';
  }

  function boardKidsDone(b) {
    for (var i = 0; i < b.kids.length; i++) {
      var k = S.layers[b.kids[i]];
      if (k.state === 'done' || (k.type === 'media' && k.state === 'framed')) continue;
      return false;
    }
    return true;
  }

  // Which job (if any) this layer offers right now: 'make', 'dup' or 'paint'.
  function ready(l) {
    if (!eligible(l)) return null;
    if (l.type === 'board') {
      if (l.state === 'pending') return 'make';
      if (l.state === 'framed' && boardKidsDone(l)) return 'paint';
      return null;
    }
    if (l.type === 'reveal') return null; // finished by settle()
    if (l.state !== 'pending' || !ownerOk(l)) return null;
    if (l.after && !l.after.every(function (i) { return S.layers[i].state === 'done'; })) return null;
    if (l.type === 'box' && l.dupOf >= 0) return S.layers[l.dupOf].state === 'done' ? 'dup' : null;
    return 'make';
  }

  // Point on the outline of a piece: p goes 0 to 1 around it
  function along(l, p) {
    var d = p * l.len;
    for (var i = 0; i < l.pts.length; i++) {
      if (d <= l.seg[i] || i === l.pts.length - 1) {
        var a = l.pts[i], b = l.pts[(i + 1) % l.pts.length], t = l.seg[i] ? Math.min(1, d / l.seg[i]) : 0;
        return { x: l.x + a[0] + (b[0] - a[0]) * t, y: l.y + a[1] + (b[1] - a[1]) * t };
      }
      d -= l.seg[i];
    }
  }

  function startPoint(l, kind) {
    if (l.type === 'piece') return along(l, 0);
    if (kind === 'dup') {
      var s = S.layers[l.dupOf];
      return { x: s.x + s.w * 0.5, y: docY(s) + s.h * 0.5 };
    }
    if (kind === 'paint') return { x: l.x + 48, y: Math.max(docY(l), sy() + 90) + 40 };
    if (l.type === 'text') return { x: l.x, y: docY(l) + l.h * 0.55 };
    return { x: l.x, y: docY(l) };
  }

  function workPoint(l, kind, p) {
    if (l.type === 'piece') return along(l, ease(p));
    var y0 = docY(l);
    if (kind === 'dup') {
      var s = S.layers[l.dupOf], e = ease(p), sy0 = docY(s);
      return { x: s.x + s.w * 0.5 + (l.x - s.x) * e, y: sy0 + s.h * 0.5 + (y0 - sy0) * e };
    }
    if (kind === 'paint') return startPoint(l, 'paint');
    if (l.type === 'text') return { x: l.x + l.w * p, y: y0 + l.h * 0.55 };
    var e2 = ease(p), bottom = y0 + l.h * e2;
    if (l.type === 'board') bottom = Math.min(bottom, sy() + H - 40);
    return { x: l.x + l.w * e2, y: bottom };
  }

  function workDur(l, kind) {
    if (l.type === 'piece') return l.ms * Math.max(1, Math.min(1.6, SECONDS / 18)) * S.pace; // the same time however fast the agents are working
    if (kind === 'paint') return 550;
    if (kind === 'dup') {
      var s = S.layers[l.dupOf];
      return Math.min(700, 260 + Math.hypot(l.x - s.x, l.y - s.y) * 0.45);
    }
    if (l.type === 'board') return 650;
    if (l.type === 'text') return Math.min(720, 90 + l.text.length * 9.5);
    if (l.type === 'media') return 360;
    var size = Math.sqrt(l.w * l.h);
    return size < 30 ? 140 : Math.min(520, 200 + size * 0.4);
  }

  function assign(a) {
    var L = S.layers, top = sy(), vTop = top - 80, vBot = top + H + 80;
    var best = null, bestKind = null, bestScore = Infinity;
    for (var k = 0; k < S.open.length; k++) {
      var l = L[S.open[k]], kind = ready(l);
      if (!kind) continue;
      var y = docY(l), visible = y + l.h > vTop && y < vBot;
      var score = y + Math.abs(l.x - a.x) * 0.35 + Math.abs(y - a.y) * 0.1 + Math.random() * 30;
      if (!visible) score += 1e5;
      if (l.type === 'board' && kind === 'make') score -= 5e4;
      if (score < bestScore) { bestScore = score; best = l; bestKind = kind; }
    }
    if (!best) return false;
    best.state = bestKind === 'paint' ? 'paintClaimed' : 'claimed';
    best.kind = bestKind;
    a.job = best; a.kind = bestKind; a.mode = 'move'; a.t = 0; a.fx = a.x; a.fy = a.y;
    var end = startPoint(best, bestKind);
    a.dur = best.type === 'piece' ? 190 * S.pace : Math.min(560, 140 + Math.hypot(end.x - a.x, end.y - a.y) * 0.34);
    a.bend = rand(-0.22, 0.22);
    return true;
  }

  function findGuides(l) {
    var L = S.layers, ly = docY(l);
    l.guideX = l.guideY = null;
    for (var i = 0; i < L.length; i++) {
      var o = L[i];
      if (o === l || o.state !== 'done' || o.type === 'text' || o.w < 12) continue;
      var oy = docY(o);
      if (l.guideX == null && Math.abs(o.x - l.x) < 0.75 && Math.abs(oy - ly) > 4) l.guideX = l.x;
      if (l.guideY == null && Math.abs(oy - ly) < 0.75 && Math.abs(o.x - l.x) > 4) l.guideY = ly;
      if (l.guideX != null && l.guideY != null) break;
    }
  }

  function beginWork(a, now) {
    var l = a.job;
    a.mode = 'work'; a.t = 0; a.dur = workDur(l, a.kind);
    l.p = 0;
    l.state = a.kind === 'paint' ? 'painting' : 'active';
    if (a.kind === 'make' && l.type !== 'text' && l.type !== 'piece') findGuides(l);
    if (l.type === 'piece') paper();
    if (a.kind === 'paint') ripples.push({ x: a.x, y: a.y, t0: now, color: a.color });
  }

  function completeWork(a, now) {
    var l = a.job;
    l.p = 1;
    if (l.type === 'board' && a.kind !== 'paint' || l.type === 'media') {
      l.state = 'framed'; l.framedAt = now;
    } else {
      l.state = 'done'; l.doneAt = now; S.built++;
    }
    if (l.name === 'seal') {
      stamp();
      ripples.push({ x: l.x + l.w / 2, y: l.y + l.h / 2, t0: now, color: '#0B0A08' });
    } else {
      click(now);
    }
    a.job = null; a.kind = null; a.mode = 'idle'; a.scan = 0;
  }

  // Media appears from the live page once its section is finished (or right away outside an artboard).
  function settle(now) {
    var L = S.layers;
    if (now - S.pruneAt > 200) {
      S.pruneAt = now;
      S.open = S.open.filter(function (i) { return L[i].state !== 'done'; });
    }
    for (var k = 0; k < S.open.length; k++) {
      var l = L[S.open[k]];
      if (l.type === 'reveal') {
        if (l.state !== 'done' && S.layers[l.after[0]].state === 'done' && now - S.layers[l.after[0]].doneAt > 180) { l.state = 'done'; l.doneAt = now; S.built++; }
        continue;
      }
      if (l.type !== 'media' || l.state !== 'framed') continue;
      if (l.board < 0 ? now - l.framedAt > 220 : L[l.board].state === 'done') {
        l.state = 'done'; l.doneAt = now; S.built++;
      }
    }
  }

  // Anything scrolled past, or still open when time is up, is finished at once so nothing is left behind.
  function finishLate(now, all) {
    var top = sy() - 30, hit = false;
    for (var k = 0; k < S.open.length; k++) {
      var l = S.layers[S.open[k]];
      if (l.state === 'done' || (!all && (l.fixed || l.type === 'piece' || l.type === 'reveal' || l.type === 'board' || docY(l) + l.h > top))) continue;
      l.state = 'done'; l.doneAt = now; l.p = 1; S.built++;
      l.late = hit = true;
    }
    if (hit) agents.forEach(function (a) { if (a.job && a.job.late) { a.job = null; a.kind = null; a.mode = 'idle'; a.scan = 0; } });
  }

  // ------------------------------------------------------------------ agents
  function makeAgent(i) {
    var edge = Math.floor(Math.random() * 4);
    var x = edge === 1 ? W + 30 : edge === 3 ? -30 : rand(0, W);
    var y = edge === 0 ? -30 : edge === 2 ? H + 30 : rand(0, H);
    return {
      name: NAMES[i % NAMES.length], color: COLORS[i % COLORS.length],
      x: x, y: y + sy(), space: 'doc', vx: 0, vy: 0, heading: Math.atan2(H / 2 - y, W / 2 - x),
      mode: 'idle', job: null, kind: null, t: 0, dur: 0, fx: 0, fy: 0, bend: 0, wait: 0, scan: 0,
      dx: x, dy: y, driftT: 0, homing: false,
      orb: { r: rand(38, 125), a: rand(0, Math.PI * 2), w: rand(1.6, 2.8) * (Math.random() < 0.85 ? 1 : -1) },
      fl: { max: rand(7, 14), force: rand(0.35, 0.9), r: rand(4, 36), a: rand(0, Math.PI * 2), spin: rand(-2.2, 2.2) }
    };
  }

  function turn(a, dx, dy) {
    if (dx * dx + dy * dy < 0.2) return;
    var d = Math.atan2(dy, dx) - a.heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    a.heading += d * 0.3;
  }

  function swirl(a, dt) {
    if (a.wait > 0) { a.wait -= dt; return; }
    var k = Math.min(3, dt / 16.67), cx = W / 2, cy = H / 2 + sy(), ox = a.x, oy = a.y;
    a.orb.a += a.orb.w * dt / 1000;
    var tx = cx + Math.cos(a.orb.a) * a.orb.r, ty = cy + Math.sin(a.orb.a) * a.orb.r * 0.8;
    a.vx += (tx - a.x) * 0.012 * k;
    a.vy += (ty - a.y) * 0.012 * k;
    var damp = Math.pow(0.88, k);
    a.vx *= damp; a.vy *= damp;
    a.x += a.vx * k; a.y += a.vy * k;
    turn(a, a.x - ox, a.y - oy);
  }

  function drift(a, dt) {
    var top = sy();
    var off = a.y < top - 20 || a.y > top + H + 20 || a.x < -20 || a.x > W + 20;
    a.driftT -= dt;
    if (a.driftT <= 0 || (off && !a.homing)) {
      a.driftT = rand(900, 2000);
      a.homing = off;
      a.dx = Math.min(W - 20, Math.max(20, a.x + rand(-90, 90)));
      a.dy = off ? top + rand(H * 0.2, H * 0.8) : Math.min(top + H - 30, Math.max(top + 30, a.y + rand(-70, 70)));
    }
    if (!off) a.homing = false;
    var k = Math.min(1, (dt / 16.67) * (off ? 0.06 : 0.025));
    a.x += (a.dx - a.x) * k;
    a.y += (a.dy - a.y) * k;
  }

  function stepAgent(a, dt, now) {
    if (a.wait > 0) { a.wait -= dt; return; }
    var ox = a.x, oy = a.y;
    if (a.mode === 'idle' || a.mode === 'swirl') {
      a.mode = 'idle';
      a.scan -= dt;
      if (!(a.scan <= 0 && assign(a))) {
        if (a.scan <= 0) a.scan = S.clock > PLAN.bottom ? rand(30, 80) : rand(140, 260);
        drift(a, dt);
      }
    }
    if (a.mode === 'move') {
      a.t += dt;
      var p = clamp01(a.t / a.dur), e = ease(p), end = startPoint(a.job, a.kind);
      var mx = (a.fx + end.x) / 2, my = (a.fy + end.y) / 2, ddx = end.x - a.fx, ddy = end.y - a.fy;
      var cx = mx - ddy * a.bend, cy = my + ddx * a.bend, u = 1 - e;
      a.x = u * u * a.fx + 2 * u * e * cx + e * e * end.x;
      a.y = u * u * a.fy + 2 * u * e * cy + e * e * end.y;
      if (p >= 1) beginWork(a, now);
    } else if (a.mode === 'work') {
      a.t += dt;
      var w = clamp01(a.t / a.dur);
      a.job.p = w;
      var pt = workPoint(a.job, a.kind, w);
      a.x = pt.x; a.y = pt.y;
      if (a.job.type === 'text' && a.kind === 'make') tick(now);
      if (w >= 1) completeWork(a, now);
    }
    turn(a, a.x - ox, a.y - oy);
  }

  function spawn(count) {
    for (var j = 0; j < count && agents.length < MAX_AGENTS; j++) {
      var a = makeAgent(agents.length);
      a.wait = j * 140;
      a.scan = 0;
      agents.push(a);
    }
  }

  // ------------------------------------------------------------------ run lifecycle
  function beginRun() {
    var layers;
    try { layers = capture(); } catch (err) { console.error('[build-intro]', err); abort(); return; }
    if (!layers.length) { abort(); return; }
    var order = [], fixed = [];
    layers.forEach(function (l) { (l.fixed ? fixed : order).push(l.i); });
    var sections = Array.prototype.map.call(document.querySelectorAll('main > *'), function (el) {
      return el.getBoundingClientRect().top + sy();
    }).sort(function (a, b) { return a - b; });
    var now = performance.now();
    S = {
      layers: layers, order: order.concat(fixed), open: layers.map(function (l) { return l.i; }),
      phase: 'opening', t0: now, startedAt: now, bgAlpha: 0, logoAlpha: 0,
      frontier: sy() + H * 1.1, sections: sections, nextSection: 0,
      built: 0, total: layers.length, pageHidden: false, pruneAt: 0, pace: 1, clock: 0, held: false, paused: false, idle: 0, autoY: -1
    };
    while (S.nextSection < sections.length && sections[S.nextSection] < S.frontier) S.nextSection++;
    for (var i = 0; i < START_AGENTS; i++) {
      var a = makeAgent(i);
      a.wait = i * 28;
      agents.push(a);
    }
    agents.forEach(function (a) { a.mode = 'swirl'; a.job = null; a.kind = null; });
    hudBuild();
  }

  // Time plan in ms: gather, scroll down while building, draw the envelope, travel back up.
  var PLAN = (function () {
    var t = SECONDS * 1000, open = Math.max(1000, t * 0.08), back = Math.max(1100, Math.min(1800, t * 0.1));
    return { open: open, hold: open + t * 0.05, bottom: t - back - Math.max(3300, Math.min(5200, t * 0.22)), up: t - back - 250, back: back };
  })();

  // How far down the page is (0 to 1) at a moment of the plan, and the reverse
  function progress(p) { return p * p * (3 - 2 * p) * 0.35 + p * 0.65; }
  function clockAt(y, max) {
    var lo = 0, hi = 1, want = max ? clamp01(y / max) : 1;
    for (var i = 0; i < 24; i++) { var mid = (lo + hi) / 2; if (progress(mid) < want) lo = mid; else hi = mid; }
    return PLAN.hold + lo * (PLAN.bottom - PLAN.hold);
  }

  // The visitor scrolls: stop the auto-scroll and let them lead.
  function takeOver() {
    if (!S || S.phase !== 'build') return;
    S.idle = 0;
    if (!S.held) { S.held = true; syncHud(); }
  }

  // Carry on from wherever the visitor left the page.
  function goOn() {
    var max = Math.max(0, docH() - H);
    S.clock = sy() >= max - 4 ? Math.max(S.clock, PLAN.bottom) : clockAt(sy(), max);
    S.held = S.paused = false;
    S.autoY = -1;
    syncHud();
  }

  function updateBuild(now, raw, real) {
    if (!S.held) S.clock += real;

    if (S.phase === 'opening') {
      S.bgAlpha = clamp01(S.clock / 450);
      S.logoAlpha = clamp01((S.clock - 150) / 350);
      for (var i = 0; i < agents.length; i++) swirl(agents[i], raw);
      if (S.clock > PLAN.open) {
        S.phase = 'build';
        hud.classList.add('on');
        agents.forEach(function (a) { a.mode = 'idle'; a.scan = rand(0, 200); a.wait = 0; });
      }
      return;
    }

    // The page scrolls by itself, on the clock, unless the visitor has taken over.
    var max = Math.max(0, docH() - H), p = clamp01((S.clock - PLAN.hold) / (PLAN.bottom - PLAN.hold));
    if (!S.held && S.autoY >= 0 && Math.abs(sy() - S.autoY) > 6) takeOver(); // scrollbar or a moving touch screen
    if (S.held) {
      S.idle += real;
      if (!S.paused && S.idle > RESUME_MS && S.built < S.total) goOn();
    } else {
      window.scrollTo(0, max * progress(p));
      S.autoY = sy();
    }
    S.frontier = Math.max(S.frontier, sy() + H * 1.25);

    // Agents work faster when the part on screen is not ready yet.
    var late = 0, limit = sy() + H * 0.82;
    for (var k = 0; k < S.open.length; k++) {
      var l = S.layers[S.open[k]];
      if (l.type !== 'piece' && l.type !== 'reveal' && l.state !== 'done' && !l.fixed && docY(l) < limit) late++;
    }
    S.pace += (Math.max(1, Math.min(7, 1.1 + late * 0.2)) - S.pace) * 0.12;
    var dt = raw * S.pace;

    S.logoAlpha = Math.max(0, S.logoAlpha - raw / 300);
    while (S.nextSection < S.sections.length && S.sections[S.nextSection] < S.frontier) {
      S.nextSection++;
      spawn(JOIN);
    }
    for (var j = 0; j < agents.length; j++) stepAgent(agents[j], dt, now);
    settle(now);
    finishLate(now, false);
    if (S.clock > PLAN.up + 1200) finishLate(now, true);
    if (now - hudAt > 120) { hudAt = now; syncHud(); }
    if (S.built >= S.total && (p >= 1 || S.held) && (S.clock > PLAN.up - 320 || (S.held && !S.paused && S.idle > 1200))) startReturn(now);
  }

  // Everything is built: the agents fly away and the page travels back to the top.
  function startReturn(now) {
    S.phase = 'return';
    S.backFrom = sy();
    S.backT = -320; // a short pause on the finished envelope
    var top = sy();
    agents.forEach(function (a) {
      if (a.space === 'doc') { a.y -= top; a.space = 'view'; }
      var ang = Math.atan2(a.y - H / 2, a.x - W / 2) + rand(-0.5, 0.5);
      a.mode = 'leave'; a.job = null; a.kind = null; a.wait = 0;
      a.vx = Math.cos(ang) * rand(1, 4); a.vy = Math.sin(ang) * rand(1, 4);
    });
    chime();
    syncHud();
  }

  function updateReturn(now, raw, real) {
    var k = Math.min(3, raw / 16.67);
    agents.forEach(function (a) {
      var ox = a.x, oy = a.y, g = Math.pow(1.055, k);
      a.vx *= g; a.vy *= g;
      a.x += a.vx * k; a.y += a.vy * k;
      turn(a, a.x - ox, a.y - oy);
    });
    S.backT += real;
    window.scrollTo(0, S.backFrom * (1 - ease(clamp01(S.backT / PLAN.back))));
    if (S.backT >= PLAN.back) goLive(false);
  }

  function goLive(skipped) {
    if (!S || S.phase === 'live') return;
    var now = performance.now();
    S.layers.forEach(function (l) {
      if (l.state !== 'done') { l.state = 'done'; l.doneAt = now - 1000; }
    });
    S.built = S.total;
    S.phase = 'live';
    S.logoAlpha = 0;
    agents = [];
    ripples = [];
    window.scrollTo(0, 0);
    pageCanvas.style.transition = 'opacity ' + (skipped ? '.35s' : '.7s') + ' ease';
    pageCanvas.style.opacity = '0';
    clearTimeout(S.fadeTimer);
    S.fadeTimer = setTimeout(function () {
      if (S && S.phase === 'live') { S.pageHidden = true; pageCanvas.style.visibility = 'hidden'; }
    }, skipped ? 400 : 750);
    root.classList.remove('build-active');
    root.style.scrollBehavior = '';
    document.removeEventListener('click', blockClick, true);
    hud.classList.remove('on');
    setTimeout(dismiss, skipped ? 400 : 800);
    window.__buildIntroActive = false;
    try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (_) {}
    window.dispatchEvent(new Event('build-intro:done'));
  }

  function teardown() {
    alive = false;
    cancelAnimationFrame(rafId);
    window.removeEventListener('pointerdown', unlockSound, true);
    window.removeEventListener('wheel', holdScroll, { passive: false });
    window.removeEventListener('touchmove', holdScroll, { passive: false });
    if (audio.ctx) setTimeout(function () { audio.ctx.close(); }, 1500);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('click', blockClick, true);
    if (overlay) overlay.remove();
    root.classList.remove('build-active');
    root.style.scrollBehavior = '';
    window.__buildIntroActive = false;
  }

  function dismiss() {
    if (!alive) return;
    overlay.style.transition = 'opacity .45s ease';
    overlay.style.opacity = '0';
    setTimeout(teardown, 480);
  }

  function abort() {
    teardown();
    window.dispatchEvent(new Event('build-intro:done'));
  }

  // ------------------------------------------------------------------ input
  // While building, scrolling hands control to the visitor. It is held only at the start and on the way back up.
  function holdScroll(e) {
    if (!building()) return;
    if (S.phase === 'build') takeOver();
    else e.preventDefault();
  }

  function onKey(e) {
    unlockSound();
    if (!building()) return;
    if (e.key === 'Escape') { e.preventDefault(); goLive(true); return; }
    if (/^(ArrowDown|ArrowUp|PageDown|PageUp|Home|End| )$/.test(e.key) && !(e.target.closest && e.target.closest('#build-intro'))) holdScroll(e);
  }

  function onResize() {
    // Mobile browsers resize the height while their address bar slides; only a width change re-lays the page.
    var widthChanged = Math.abs(window.innerWidth - W) > 1;
    size();
    if (widthChanged && building()) goLive(true);
  }

  // While the page is being built, links underneath are not clickable.
  function blockClick(e) {
    if (e.target && e.target.closest && e.target.closest('#build-intro')) return;
    e.preventDefault();
    e.stopPropagation();
  }

  // ------------------------------------------------------------------ drawing: page canvas
  function rrect(c, x, y, w, h, r) {
    c.beginPath();
    if (r > 0.5 && c.roundRect) c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
    else c.rect(x, y, w, h);
  }

  function drawBox(c, l, x, y, alpha) {
    if (alpha <= 0) return;
    c.globalAlpha = alpha;
    var f = l.fill;
    if (f) {
      if (f.radial) {
        var cx = x + l.w / 2, cy = y + l.h / 2, g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(l.w, l.h) / 2);
        g.addColorStop(0, f.color);
        g.addColorStop(0.7, f.clear);
        c.fillStyle = g;
        c.fillRect(x, y, l.w, l.h);
      } else {
        c.fillStyle = f.color;
        rrect(c, x, y, l.w, l.h, l.radius);
        c.fill();
      }
    }
    var s = l.sides;
    if (s) {
      if (s[0] && s[1] && s[2] && s[3] && s[0].w === s[1].w && s[1].w === s[2].w && s[2].w === s[3].w && s[0].c === s[2].c) {
        var hw = s[0].w / 2;
        c.strokeStyle = s[0].c;
        c.lineWidth = s[0].w;
        rrect(c, x + hw, y + hw, l.w - s[0].w, l.h - s[0].w, Math.max(0, l.radius - hw));
        c.stroke();
      } else {
        if (s[0]) { c.fillStyle = s[0].c; c.fillRect(x, y, l.w, s[0].w); }
        if (s[1]) { c.fillStyle = s[1].c; c.fillRect(x + l.w - s[1].w, y, s[1].w, l.h); }
        if (s[2]) { c.fillStyle = s[2].c; c.fillRect(x, y + l.h - s[2].w, l.w, s[2].w); }
        if (s[3]) { c.fillStyle = s[3].c; c.fillRect(x, y, s[3].w, l.h); }
      }
    }
    c.globalAlpha = 1;
  }

  function drawText(c, l, x, y, n) {
    if (n <= 0) return;
    c.font = l.font;
    if ('letterSpacing' in c) c.letterSpacing = l.spacing;
    c.fillStyle = l.color;
    c.textBaseline = 'middle';
    c.fillText(n >= l.text.length ? l.text : l.text.slice(0, n), x, y + l.h / 2 + 1);
    if ('letterSpacing' in c) c.letterSpacing = '0px';
  }

  function drawPlaceholder(c, x, y, w, h) {
    c.fillStyle = PLACEHOLDER;
    c.fillRect(x, y, w, h);
    if (w > 36 && h > 28) {
      var cx = x + w / 2, cy = y + h / 2;
      c.strokeStyle = 'rgba(255,255,255,.45)';
      c.lineWidth = 1.5;
      c.strokeRect(cx - 9, cy - 7, 18, 14);
      c.beginPath();
      c.moveTo(cx - 7, cy + 5); c.lineTo(cx - 2, cy); c.lineTo(cx + 2, cy + 3); c.lineTo(cx + 7, cy - 2);
      c.stroke();
    }
  }

  function selection(c, x, y, w, h) {
    c.strokeStyle = BLUE;
    c.lineWidth = 1;
    c.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
    c.fillStyle = '#fff';
    [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(function (p) {
      c.fillRect(p[0] - 3, p[1] - 3, 6, 6);
      c.strokeRect(p[0] - 2.5, p[1] - 2.5, 6, 6);
    });
  }

  function pill(c, label, cx, y, bg, fg) {
    c.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    var tw = c.measureText(label).width + 10, tx = cx - tw / 2;
    c.fillStyle = bg;
    rrect(c, tx, y, tw, 18, 3);
    c.fill();
    c.fillStyle = fg || '#fff';
    c.textBaseline = 'middle';
    c.fillText(label, tx + 5, y + 9.5);
  }

  function sizeTag(c, x, y, w, h) {
    var ty = Math.max(8, Math.min(y + h + 8, H - 52));
    pill(c, Math.round(w) + ' × ' + Math.round(h), x + w / 2, ty, BLUE);
  }

  function drawLayer(c, l, x, y, now) {
    var st = l.state;
    if (l.type === 'board') {
      if (st === 'active') {
        var e = ease(l.p);
        c.fillStyle = BOARD;
        c.fillRect(x, y, l.w * e, l.h * e);
      } else if (st === 'framed' || st === 'paintClaimed') {
        c.fillStyle = BOARD;
        c.fillRect(x, y, l.w, l.h);
      } else if (st === 'painting') {
        var qv = easeOut(l.p);
        c.globalAlpha = 1 - qv;
        c.fillStyle = BOARD;
        c.fillRect(x, y, l.w, l.h);
        c.globalAlpha = 1;
        drawBox(c, l, x, y, qv);
      } else if (st === 'done') {
        drawBox(c, l, x, y, 1);
      }
      return;
    }
    if (l.type === 'box') {
      if (st === 'done') {
        drawBox(c, l, x, y, 1);
      } else if (st === 'active' && l.kind === 'make') {
        var e2 = ease(l.p);
        c.save();
        c.beginPath();
        c.rect(x, y, Math.max(1, l.w * e2), Math.max(1, l.h * e2));
        c.clip();
        drawBox(c, l, x, y, 0.4 + 0.6 * l.p);
        c.restore();
      }
      return;
    }
    if (l.type === 'text') {
      if (st === 'done') drawText(c, l, x, y, l.text.length);
      else if (st === 'active') drawText(c, l, x, y, Math.ceil(l.text.length * l.p));
      return;
    }
    if (l.type === 'piece') { drawPiece(c, l, x, y); return; }
    // media
    if (st === 'active') {
      var e3 = ease(l.p);
      drawPlaceholder(c, x, y, Math.max(1, l.w * e3), Math.max(1, l.h * e3));
    } else if (st === 'framed') {
      drawPlaceholder(c, x, y, l.w, l.h);
    } else if (st === 'done') {
      var a = clamp01((now - l.doneAt) / 500);
      if (a < 1 && l.type !== 'reveal') drawPlaceholder(c, x, y, l.w, l.h);
      // Punch through to the live page underneath so the real image shows.
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = a;
      c.fillStyle = '#000';
      if (l.hole) c.fillRect(x + l.hole.dx, y + l.hole.dy, l.hole.w, l.hole.h);
      else c.fillRect(x, y, l.w, l.h);
      c.restore();
    }
  }

  function drawPiece(c, l, x, y) {
    var active = l.state !== 'done', p = active ? ease(l.p) : 1, i;
    c.save();
    c.translate(x, y);
    c.lineJoin = 'round';
    c.beginPath();
    l.pts.forEach(function (q, k) { if (k) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
    c.closePath();
    c.globalAlpha = active ? p * p * 0.75 : 1;
    c.fillStyle = l.fill;
    c.fill();
    c.globalAlpha = 1;
    if (!active) {
      c.strokeStyle = 'rgba(11,10,8,.22)'; c.lineWidth = 1; c.stroke();
      if (l.label) {
        c.font = '700 ' + Math.round(l.label.r * 0.95) + 'px "JetBrains Mono", ui-monospace, monospace';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#FAFAF9'; c.fillText('s', l.label.x - l.label.r * 0.28, l.label.y);
        c.fillStyle = GOLD; c.fillText('.', l.label.x + l.label.r * 0.28, l.label.y);
        c.textAlign = 'start';
      }
    } else {
      // the outline follows the agent, with corner handles
      var d = p * l.len, a = l.pts[0];
      c.beginPath();
      c.moveTo(a[0], a[1]);
      for (i = 0; i < l.pts.length && d > 0; i++) {
        var b = l.pts[(i + 1) % l.pts.length], t = l.seg[i] ? Math.min(1, d / l.seg[i]) : 1;
        c.lineTo(l.pts[i][0] + (b[0] - l.pts[i][0]) * t, l.pts[i][1] + (b[1] - l.pts[i][1]) * t);
        d -= l.seg[i];
      }
      c.strokeStyle = BLUE; c.lineWidth = 2; c.stroke();
      if (l.pts.length < 8) l.pts.forEach(function (q) {
        c.fillStyle = '#fff';
        c.fillRect(q[0] - 3.5, q[1] - 3.5, 7, 7);
        c.strokeStyle = BLUE; c.lineWidth = 1.5; c.strokeRect(q[0] - 3.5, q[1] - 3.5, 7, 7);
      });
    }
    c.restore();
  }

  function drawDup(c, l, top) {
    var s = S.layers[l.dupOf], e = ease(l.p);
    var sx0 = s.x, sy0 = s.fixed ? s.y : s.y - top;
    var tx = l.x, ty = l.fixed ? l.y : l.y - top;
    var gx = sx0 + (tx - sx0) * e, gy = sy0 + (ty - sy0) * e;
    var ox = gx - sx0, oy = gy - sy0;

    c.setLineDash([4, 3]);
    c.strokeStyle = GOLD_SOFT;
    c.lineWidth = 1;
    c.strokeRect(Math.round(tx) + 0.5, Math.round(ty) + 0.5, Math.round(l.w) - 1, Math.round(l.h) - 1);
    c.setLineDash([]);

    // The copy carries everything already built inside the original.
    drawBox(c, s, gx, gy, 0.92);
    (s.desc || []).forEach(function (i) {
      var d = S.layers[i];
      if (d.state !== 'done') return;
      var dx = d.x + ox, dy = (d.fixed ? d.y : d.y - top) + oy;
      if (d.type === 'text') drawText(c, d, dx, dy, d.text.length);
      else if (d.type === 'box') drawBox(c, d, dx, dy, 0.92);
      else if (d.type === 'media') drawPlaceholder(c, dx, dy, d.w, d.h);
    });
    c.strokeStyle = GOLD;
    c.lineWidth = 1;
    c.strokeRect(Math.round(gx) + 0.5, Math.round(gy) + 0.5, Math.round(s.w) - 1, Math.round(s.h) - 1);

    var ax = sx0 + s.w / 2, ay = sy0 + s.h / 2, bx = gx + s.w / 2, by = gy + s.h / 2;
    var dist = Math.round(Math.hypot(bx - ax, by - ay));
    if (dist > 8) {
      c.strokeStyle = GOLD;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
      pill(c, String(dist), (ax + bx) / 2, (ay + by) / 2 - 9, GOLD, INK);
    }
  }

  function drawOverlay(c, l, x, y, top) {
    if (l.kind === 'dup') { drawDup(c, l, top); return; }
    if (l.kind === 'paint' || l.type === 'piece') return;
    if (l.type === 'text') {
      c.strokeStyle = BLUE;
      c.lineWidth = 1;
      c.strokeRect(Math.round(x) - 2.5, Math.round(y) - 1.5, Math.round(l.w) + 5, Math.round(l.h) + 3);
      return;
    }
    var e = ease(l.p), w = Math.max(1, l.w * e), h = Math.max(1, l.h * e);
    c.strokeStyle = GOLD;
    c.lineWidth = 1;
    if (l.guideX != null) {
      c.beginPath(); c.moveTo(Math.round(x) + 0.5, 0); c.lineTo(Math.round(x) + 0.5, H); c.stroke();
    }
    if (l.guideY != null) {
      var gy = Math.round(l.fixed ? l.guideY - top : l.guideY - top) + 0.5;
      c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
    }
    var vh = Math.min(h, H - y + 4);
    if (vh <= 0) return;
    selection(c, x, y, w, vh);
    if (w > 34) sizeTag(c, x, y, w, l.type === 'board' ? h : vh);
  }

  function renderPage(now) {
    var c = pctx, top = sy(), L = S.layers, active = [];
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, W, H);
    c.globalAlpha = S.bgAlpha;
    c.fillStyle = BG;
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 1;
    for (var k = 0; k < S.order.length; k++) {
      var l = L[S.order[k]], st = l.state;
      if (st === 'pending' || st === 'claimed') continue;
      var x = l.x, y = l.fixed ? l.y : l.y - top;
      var isActive = st === 'active' || st === 'painting';
      if (isActive) active.push(l);
      if (y > H + 2 || y + l.h < -2 || x > W || x + l.w < 0) continue;
      drawLayer(c, l, x, y, now);
    }
    for (var j = 0; j < active.length; j++) {
      var a = active[j];
      drawOverlay(c, a, a.x, a.fixed ? a.y : a.y - top, top);
    }
  }

  // ------------------------------------------------------------------ drawing: swarm canvas
  function plus(c, r) {
    c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
  }
  function ibeam(c) {
    c.beginPath();
    c.moveTo(-4, -9); c.lineTo(4, -9); c.moveTo(0, -9); c.lineTo(0, 9); c.moveTo(-4, 9); c.lineTo(4, 9);
    c.stroke();
  }

  function drawAgent(c, a, x, y, tool) {
    c.save();
    c.translate(x, y);
    c.lineCap = 'round';
    if (tool === 'cross') {
      c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 3.5; plus(c, 7);
      c.strokeStyle = a.color; c.lineWidth = 1.6; plus(c, 7);
    } else if (tool === 'ibeam') {
      c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 3.5; ibeam(c);
      c.strokeStyle = a.color; c.lineWidth = 1.6; ibeam(c);
    } else {
      c.rotate(a.heading);
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(-14, -6.5); c.lineTo(-10.5, 0); c.lineTo(-14, 6.5);
      c.closePath();
      c.fillStyle = a.color;
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(0,0,0,.55)';
      c.stroke();
      if (tool === 'copy') {
        c.rotate(-a.heading);
        c.beginPath(); c.arc(9, 9, 5.5, 0, Math.PI * 2);
        c.fillStyle = a.color; c.fill();
        c.strokeStyle = '#111'; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(6.5, 9); c.lineTo(11.5, 9); c.moveTo(9, 6.5); c.lineTo(9, 11.5); c.stroke();
      }
    }
    c.restore();
  }

  function drawLogo(c, alpha) {
    if (!siteName.length) return;
    c.globalAlpha = alpha;
    c.font = '700 26px "JetBrains Mono", ui-monospace, monospace';
    c.textAlign = 'start';
    c.textBaseline = 'middle';
    var x = W / 2 - c.measureText(siteName.join('.')).width / 2;
    siteName.forEach(function (part, i) {
      if (i) { c.fillStyle = GOLD; c.fillText('.', x, H / 2); x += c.measureText('.').width; }
      c.fillStyle = '#FAFAF9';
      c.fillText(part, x, H / 2);
      x += c.measureText(part).width;
    });
    c.globalAlpha = 1;
  }

  function renderSwarm(now) {
    var c = sctx, top = sy();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    if (S && S.logoAlpha > 0) drawLogo(c, S.logoAlpha);
    ripples = ripples.filter(function (r) { return now - r.t0 < 650; });
    ripples.forEach(function (r) {
      var p = (now - r.t0) / 650;
      c.globalAlpha = 1 - p;
      c.strokeStyle = r.color;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(r.x, r.y - top, 6 + 38 * easeOut(p), 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
    });
    for (var i = 0; i < agents.length; i++) {
      var a = agents[i];
      if (a.wait > 0) continue;
      var x = a.x, y = a.space === 'doc' ? a.y - top : a.y;
      if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
      var tool = 'arrow';
      if (a.mode === 'work' && a.job) {
        if (a.kind === 'make') tool = a.job.type === 'text' ? 'ibeam' : 'cross';
        else if (a.kind === 'dup') tool = 'copy';
      }
      drawAgent(c, a, x, y, tool);
    }
  }

  // ------------------------------------------------------------------ loop
  function frame(now) {
    if (!alive) return;
    var real = Math.min(400, now - (last || now)), raw = Math.min(50, real); // slow computers keep to the same clock
    last = now;
    if (S) {
      if (S.phase === 'return') updateReturn(now, raw, real);
      else if (building()) updateBuild(now, raw, real);
      if (!S.pageHidden && S.phase !== 'resetting') renderPage(now);
    }
    renderSwarm(now);
    rafId = requestAnimationFrame(frame);
  }

  function boot() {
    if (!document.body) return;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    // Pick up the theme from style.css so the intro always matches the site.
    var pageBg = getComputedStyle(document.body).backgroundColor;
    if (pageBg && pageBg !== 'rgba(0, 0, 0, 0)' && pageBg !== 'transparent') BG = pageBg;
    var rs = getComputedStyle(root);
    var accent = rs.getPropertyValue('--accent').trim();
    var onAccent = rs.getPropertyValue('--on-accent').trim();
    var goldRgb = rs.getPropertyValue('--gold-rgb').trim();
    if (accent) GOLD = accent;
    if (onAccent) INK = onAccent;
    if (goldRgb) GOLD_SOFT = 'rgba(' + goldRgb + ', 0.55)';
    var brand = document.querySelector('.brand-label');
    siteName = ((brand && brand.textContent.trim()) || '').split('.'); // "shaiqin.si" → name, ending
    root.classList.add('build-active');
    initSound();
    buildDom();
    beginRun();
    if (!alive) return;
    window.addEventListener('pointerdown', unlockSound, true);
    window.addEventListener('wheel', holdScroll, { passive: false });
    window.addEventListener('touchmove', holdScroll, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    document.addEventListener('click', blockClick, true);
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.race([fonts, new Promise(function (r) { setTimeout(r, 1500); })]).then(function () {
      setTimeout(boot, 250);
    });
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
})();
