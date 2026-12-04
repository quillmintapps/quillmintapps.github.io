/* Quillmint site: shared behaviour for every page.
   - accent theme switch (Mint / Ink), remembered in this browser
   - mobile menu
   - flowing WebGL "ink" background that follows the pointer
   - reveal on scroll, numbers that count up, rings that fill
   - cards that glow and tilt under the pointer
   - the 3D product deck that turns as you scroll (home page)
   - monthly / yearly price toggles
   Everything degrades: without JS or WebGL the page still reads fine. */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.remove('no-js');
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var listeners = [];
  function onAccent(fn) { listeners.push(fn); }

  /* ------------------------------------------------------------ theme */
  function accent() { return doc.getAttribute('data-accent') === 'ink' ? 'ink' : 'mint'; }
  function setAccent(name) {
    if (name === 'ink') doc.setAttribute('data-accent', 'ink'); else doc.removeAttribute('data-accent');
    try { localStorage.setItem('qm-accent', name); } catch (e) { /* private mode: fine */ }
    showAccent();
    listeners.forEach(function (fn) { fn(name); });
  }
  function showAccent() {
    var btn = document.getElementById('theme-switch');
    if (!btn) return;
    var name = accent();
    btn.querySelector('.theme-name').textContent = name === 'ink' ? 'Ink' : 'Mint';
    btn.setAttribute('aria-label', 'Colour theme: ' + (name === 'ink' ? 'Ink, violet' : 'Mint, green') + '. Switch theme');
  }
  var themeBtn = document.getElementById('theme-switch');
  if (themeBtn) themeBtn.addEventListener('click', function () { setAccent(accent() === 'ink' ? 'mint' : 'ink'); });
  showAccent();

  /* ------------------------------------------------------------ menu */
  var menuBtn = document.getElementById('menu-btn');
  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      var open = document.body.classList.toggle('menu-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    document.querySelectorAll('.nav a').forEach(function (a) {
      a.addEventListener('click', function () { document.body.classList.remove('menu-open'); menuBtn.setAttribute('aria-expanded', 'false'); });
    });
  }

  /* ------------------------------------------------------------ WebGL ink background */
  var TINTS = {
    mint: [[0.02, 0.36, 0.36], [0.25, 0.88, 0.67], [0.016, 0.04, 0.036]],
    ink: [[0.22, 0.08, 0.5], [0.62, 0.48, 1.0], [0.028, 0.02, 0.05]],
  };
  var FRAGMENT = [
    'precision mediump float;',
    'uniform vec2 res; uniform float time; uniform float fade; uniform vec2 focus;',
    'uniform vec3 tintA; uniform vec3 tintB; uniform vec3 sky;',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),u.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),u.x),u.y);}',
    'float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}return v;}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/res; vec2 p=(gl_FragCoord.xy-0.5*res)/res.y;',
    ' vec2 q=vec2(fbm(p*1.4+vec2(time*0.035,-time*0.02)),fbm(p*1.4+vec2(5.2,1.3)-time*0.03));',
    ' float w=fbm(p*2.0+q*2.4+vec2(-time*0.025,time*0.04));',
    ' float f=1.0-smoothstep(0.05,1.25,length(p-focus));',
    ' float band=smoothstep(0.38,0.95,w)*f;',
    ' float vein=smoothstep(0.48,0.5,w)-smoothstep(0.5,0.53,w);',
    ' vec3 col=sky+band*mix(tintA,tintB,q.x)*0.75+pow(band,3.0)*0.35*tintB+vein*f*0.18*tintB;',
    ' col*=1.0-0.6*length(uv-0.5);',
    ' gl_FragColor=vec4(col*fade+sky*(1.0-fade),1.0);}',
  ].join('\n');

  function mountEnergy() {
    var canvas = document.createElement('canvas');
    canvas.className = 'energy';
    canvas.setAttribute('aria-hidden', 'true');
    var gl;
    try { gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false }); } catch (e) { gl = null; }
    if (!gl) return;
    function compile(type, text) { var s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; }
    var prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, 'attribute vec2 pos;void main(){gl_Position=vec4(pos,0.0,1.0);}'));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    document.body.prepend(canvas);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ['res', 'time', 'fade', 'focus', 'tintA', 'tintB', 'sky'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    function tint() { var t = TINTS[accent()]; gl.uniform3f(U.tintA, t[0][0], t[0][1], t[0][2]); gl.uniform3f(U.tintB, t[1][0], t[1][1], t[1][2]); gl.uniform3f(U.sky, t[2][0], t[2][1], t[2][2]); }
    tint();
    var SCALE = 0.5;
    function resize() { canvas.width = Math.max(1, Math.round(innerWidth * SCALE)); canvas.height = Math.max(1, Math.round(innerHeight * SCALE)); gl.viewport(0, 0, canvas.width, canvas.height); }
    resize();
    addEventListener('resize', resize);
    // The glow drifts toward the pointer, slowly.
    var target = [0.35, 0.15], cur = [0.35, 0.15];
    addEventListener('pointermove', function (e) {
      target = [(e.clientX - innerWidth / 2) / innerHeight, -(e.clientY - innerHeight / 2) / innerHeight];
    }, { passive: true });
    var home = document.body.classList.contains('home');
    var started = performance.now(), frame = 0;
    function draw() {
      cur[0] += (target[0] - cur[0]) * 0.03; cur[1] += (target[1] - cur[1]) * 0.03;
      var fade = home ? Math.max(0.3, 1 - scrollY / (innerHeight * 1.3)) : 0.55;
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.time, still ? 14 : (performance.now() - started) / 1000);
      gl.uniform1f(U.fade, fade);
      gl.uniform2f(U.focus, cur[0], cur[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!still && !document.hidden) frame = requestAnimationFrame(draw);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && !still) { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); } });
    if (still) addEventListener('scroll', draw, { passive: true });
    onAccent(function () { tint(); if (still) draw(); });
    draw();
  }
  mountEnergy();

  /* ------------------------------------------------------------ count-up, rings, reveal */
  function countUp(el) {
    var target = Number(el.dataset.count), prefix = el.dataset.prefix || '', suffix = el.dataset.suffix || '';
    var t0 = performance.now();
    function step(now) {
      var t = still ? 1 : Math.min(1, (now - t0) / 1400);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = prefix + Math.round(target * eased).toLocaleString('en') + suffix;
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  window.QM = window.QM || {};
  window.QM.countUp = countUp;
  window.QM.still = still;
  window.QM.onAccent = onAccent;

  var revealed = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      var el = entry.target;
      el.classList.add('in');
      revealed.unobserve(el);
      el.querySelectorAll('[data-count]').forEach(countUp);
      el.querySelectorAll('.ring-fill[data-target]').forEach(function (arc) { arc.style.strokeDashoffset = arc.dataset.target; });
      el.dispatchEvent(new CustomEvent('qm:in'));
    });
  }, { threshold: 0.15 });
  document.querySelectorAll('.reveal').forEach(function (el) { revealed.observe(el); });

  /* ------------------------------------------------------------ glow + tilt cards */
  document.querySelectorAll('.glow-card').forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      var box = card.getBoundingClientRect();
      var x = e.clientX - box.left, y = e.clientY - box.top;
      card.style.setProperty('--mx', x + 'px');
      card.style.setProperty('--my', y + 'px');
      if (!still && e.pointerType === 'mouse') {
        var rx = ((y / box.height) - 0.5) * -6, ry = ((x / box.width) - 0.5) * 8;
        card.style.transform = 'perspective(900px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-2px)';
      }
    });
    card.addEventListener('pointerleave', function () { card.style.transform = ''; });
  });

  /* ------------------------------------------------------------ 3D deck (home) */
  var scrolly = document.querySelector('.scrolly');
  if (scrolly) {
    var deck = scrolly.querySelector('.deck');
    var cards = Array.prototype.slice.call(scrolly.querySelectorAll('.deck-card'));
    var stories = Array.prototype.slice.call(scrolly.querySelectorAll('.story'));
    var dots = Array.prototype.slice.call(scrolly.querySelectorAll('.progress-dots i'));
    // Cards sit on a ring, 66° apart: the neighbours turn away at a steep angle
    // without cutting into the front card (gap between cards = 2r·sin(33°) > width).
    var n = cards.length, step = 66;
    var radius = function () { return deck.offsetWidth * 1.0; };
    function place() { var r = radius(); cards.forEach(function (c, i) { c.style.transform = 'rotateY(' + (i * step) + 'deg) translateZ(' + r + 'px)'; }); }
    place();
    addEventListener('resize', place);
    var shown = -1;
    function onScroll() {
      var box = scrolly.getBoundingClientRect();
      var travel = Math.max(1, box.height - innerHeight);
      var p = Math.min(1, Math.max(0, -box.top / travel));
      // Hold on each card for a moment: ease between whole steps.
      var raw = p * (n - 1) * 1.0;
      var whole = Math.floor(raw), frac = raw - whole;
      var eased = whole + (frac < 0.25 ? 0 : frac > 0.75 ? 1 : (frac - 0.25) * 2);
      var tilt = Math.sin(p * Math.PI) * 6;
      deck.style.transform = 'translateZ(' + (-radius()) + 'px) rotateX(' + (-4 - tilt) + 'deg) rotateY(' + (-eased * step) + 'deg)';
      var active = Math.min(n - 1, Math.round(eased));
      if (active !== shown) {
        shown = active;
        cards.forEach(function (c, i) { c.classList.toggle('active', i === active); });
        stories.forEach(function (s, i) { s.classList.toggle('active', i === active); s.setAttribute('aria-hidden', String(i !== active)); });
        dots.forEach(function (d, i) { d.classList.toggle('on', i === active); });
      }
    }
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    onScroll();
  }

  /* ------------------------------------------------------------ price toggles */
  document.querySelectorAll('[data-billing]').forEach(function (group) {
    var buttons = Array.prototype.slice.call(group.querySelectorAll('button'));
    var pill = group.querySelector('.pill');
    var scope = document.getElementById(group.dataset.billing);
    function choose(btn, instant) {
      buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      if (pill) { pill.style.width = btn.offsetWidth + 'px'; pill.style.transform = 'translateX(' + (btn.offsetLeft - 4) + 'px)'; }
      var period = btn.dataset.period;
      scope.querySelectorAll('[data-' + period + ']').forEach(function (el) {
        var value = el.getAttribute('data-' + period);
        if (el.tagName === 'A') { if (value) el.href = value; return; }
        if (instant || still) { el.textContent = value; return; }
        el.classList.add('flip');
        setTimeout(function () { el.textContent = value; el.classList.remove('flip'); }, 180);
      });
      scope.querySelectorAll('[data-show]').forEach(function (el) { el.hidden = el.dataset.show !== period; });
    }
    buttons.forEach(function (b) { b.addEventListener('click', function () { choose(b); }); });
    choose(buttons[0], true);
    addEventListener('resize', function () { choose(group.querySelector('[aria-pressed="true"]') || buttons[0], true); });
  });

  /* ------------------------------------------------------------ "coming soon" buttons */
  document.querySelectorAll('.is-soon').forEach(function (el) {
    el.addEventListener('click', function (e) { e.preventDefault(); });
  });
})();
