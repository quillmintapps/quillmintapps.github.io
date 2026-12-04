/* Quillmint site: the live demos.
   Hero scenes on the home page (they play in turn, like a short film), and the
   hands-on playgrounds on each product page. Pure DOM, no libraries except the
   QR encoder (qrcode-generator, MIT) on the pages that show a QR code. */
(function () {
  'use strict';
  var still = (window.QM && window.QM.still) || false;
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null) e.append(c); });
    return e;
  }
  var timers = [];
  function later(fn, ms) { var t = setTimeout(fn, still ? 0 : ms); timers.push(t); return t; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function animateNumber(node, from, to, ms, fmt) {
    fmt = fmt || function (v) { return Math.round(v).toString(); };
    if (still) { node.textContent = fmt(to); return; }
    var t0 = performance.now();
    (function step(now) {
      var t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3);
      node.textContent = fmt(from + (to - from) * e);
      if (t < 1) requestAnimationFrame(step);
    })(t0);
  }
  var RING = 314.16;
  function setRing(arc, value) { arc.style.strokeDashoffset = String(RING * (1 - value / 100)); }

  /* ------------------------------------------------------------ QR as SVG */
  function qrSvg(text, size) {
    if (!window.qrcode) return null;
    var qr = window.qrcode(0, 'M');
    qr.addData(unescape(encodeURIComponent(text)));
    qr.make();
    var n = qr.getModuleCount(), q = 2, total = n + q * 2;
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + total + ' ' + total);
    svg.setAttribute('width', size); svg.setAttribute('height', size);
    svg.setAttribute('class', 'qr qr-draw');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'QR code');
    var bg = document.createElementNS(ns, 'rect');
    bg.setAttribute('width', total); bg.setAttribute('height', total); bg.setAttribute('fill', '#fff');
    bg.style.opacity = '1';
    svg.appendChild(bg);
    for (var r = 0; r < n; r++) {
      var c = 0;
      while (c < n) {
        if (!qr.isDark(r, c)) { c++; continue; }
        var start = c;
        while (c < n && qr.isDark(r, c)) c++;
        var rect = document.createElementNS(ns, 'rect');
        rect.setAttribute('x', start + q); rect.setAttribute('y', r + q);
        rect.setAttribute('width', c - start); rect.setAttribute('height', 1);
        rect.setAttribute('fill', '#0b1412');
        // modules appear in a sweep from the top-left corner
        rect.style.transitionDelay = Math.round((r + start) * 14) + 'ms';
        svg.appendChild(rect);
      }
    }
    return svg;
  }
  window.QM = window.QM || {};
  window.QM.qrSvg = qrSvg;

  /* ------------------------------------------------------------ hero scenes */
  var PLAY = {
    ghost: function (scene) {
      var jobs = $$('.mini-job', scene), hiddenCount = $('[data-hidden-count]', scene);
      jobs.forEach(function (j) { j.classList.remove('gone'); var b = $('.ghost', j); b.classList.remove('pop'); b.style.visibility = 'hidden'; });
      hiddenCount.textContent = '0';
      jobs.forEach(function (j, i) {
        later(function () { var b = $('.ghost', j); b.style.visibility = ''; b.classList.add('pop'); }, 250 + i * 220);
      });
      var junk = jobs.filter(function (j) { return j.dataset.junk; });
      junk.forEach(function (j, i) {
        later(function () { j.classList.add('gone'); hiddenCount.textContent = String(i + 1); }, 2100 + i * 380);
      });
    },
    scan: function (scene) {
      var arc = $('.ring-fill', scene), txt = $('.ring-text', scene);
      arc.style.transition = 'none'; setRing(arc, 0); arc.getBoundingClientRect(); arc.style.transition = '';
      txt.textContent = '0';
      $$('.issue', scene).forEach(function (i) { i.classList.remove('in'); });
      later(function () { setRing(arc, 61); animateNumber(txt, 0, 61, 1400); }, 200);
      $$('.issue', scene).forEach(function (iss, i) { later(function () { iss.classList.add('in'); }, 700 + i * 260); });
    },
    qr: function (scene) {
      var slot = $('.qr-slot', scene), paid = $('.paid', scene);
      if (!slot.firstChild) {
        var svg = qrSvg('Quillmint PayQR demo: invoice INV-0042, 480.00 EUR. Sample only, not a payment code.', 118);
        if (svg) slot.appendChild(svg);
      }
      var q = $('svg', slot);
      paid.classList.remove('in');
      if (q) { q.classList.remove('in'); q.getBoundingClientRect(); later(function () { q.classList.add('in'); }, 150); }
      later(function () { paid.classList.add('in'); }, 2300);
    },
    ledger: function (scene) {
      var bars = $$('.bars span', scene), num = $('[data-setaside]', scene);
      bars.forEach(function (b) { b.style.transition = 'none'; b.style.height = '0'; });
      scene.getBoundingClientRect();
      bars.forEach(function (b, i) { b.style.transition = ''; later(function () { b.style.height = b.dataset.h + '%'; }, 100 + i * 90); });
      animateNumber(num, 0, Number(num.dataset.setaside), 1800, function (v) { return '$' + Math.round(v).toLocaleString('en'); });
    },
  };

  $$('.scenes').forEach(function (host) {
    var scenes = $$('.scene', host);
    var around = host.closest('section') || document;
    var tabs = $$('.scene-tabs button', around);
    var tabBar = $('.scene-tabs', around);
    var MS = 4800, idx = -1, timer = null, visible = true;
    if (tabBar) tabBar.style.setProperty('--scene-ms', MS + 'ms');
    function show(i) {
      clearTimers();
      idx = i;
      scenes.forEach(function (s, k) { s.classList.toggle('on', k === i); s.setAttribute('aria-hidden', String(k !== i)); });
      tabs.forEach(function (t, k) {
        t.setAttribute('aria-selected', String(k === i));
        // restart the progress line
        t.style.animation = 'none'; t.getBoundingClientRect(); t.style.animation = '';
      });
      var fn = PLAY[scenes[i].dataset.demo];
      if (fn) fn(scenes[i]);
      clearTimeout(timer);
      if (!still) timer = setTimeout(function () { if (visible) show((idx + 1) % scenes.length); else timer = null; }, MS);
    }
    tabs.forEach(function (t, k) { t.addEventListener('click', function () { show(k); }); });
    if (still && tabBar) tabBar.classList.add('paused');
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible && !timer && idx >= 0 && !still) show((idx + 1) % scenes.length);
    }).observe(host);
    show(0);
  });

  /* ------------------------------------------------------------ GhostJob playground */
  var gj = document.getElementById('gj-playground');
  if (gj) (function () {
    var JOBS = [
      { t: 'Frontend Engineer (React)', c: 'Northwind Labs', l: 'Remote · US', col: '#7dd3fc', age: 3, applicants: 41, salary: true },
      { t: 'Senior Software Engineer', c: 'Globex Corp', l: 'Austin, TX', col: '#fca5a5', age: 74, reposted: true, applicants: 600, salary: false },
      { t: 'Product Designer', c: 'Bright Harbor', l: 'London, UK', col: '#fcd34d', age: 9, promoted: true, applicants: 88, salary: true },
      { t: 'Talent Pool: Future Opportunities', c: 'Initech', l: 'Anywhere', col: '#c4b5fd', age: 45, evergreen: true, applicants: 900, salary: false },
      { t: 'Data Analyst', c: 'Kestrel Health', l: 'Sydney, AU', col: '#86efac', age: 12, applicants: 130, salary: true },
      { t: 'Backend Developer (Go)', c: 'Umbrella Systems', l: 'Remote · EU', col: '#f9a8d4', age: 33, reposted: true, promoted: true, applicants: 240, salary: false },
      { t: 'Customer Success Manager', c: 'Pinecrest', l: 'Madrid, ES', col: '#fdba74', age: 6, applicants: 19, salary: false },
      { t: 'DevOps Engineer', c: 'Hooli', l: 'Remote · US', col: '#a5f3fc', age: 63, applicants: 410, salary: false },
    ];
    function score(j) {
      var why = [], s = 0;
      if (j.reposted) { s += 35; why.push(['Reposted listing', 35]); }
      if (j.age >= 60) { s += 35; why.push(['Open ' + j.age + ' days (60+)', 35]); }
      else if (j.age >= 30) { s += 25; why.push(['Open ' + j.age + ' days (30+)', 25]); }
      if (j.evergreen) { s += 25; why.push(['"Talent pool" wording', 25]); }
      if (j.applicants > 100) { s += 15; why.push([j.applicants + ' applicants', 15]); }
      if (j.promoted) { s += 5; why.push(['Promoted', 5]); }
      if (!j.salary) { s += 5; why.push(['No salary shown', 5]); }
      s = Math.min(100, s);
      return { s: s, why: why, level: s >= 60 ? 'high' : s >= 30 ? 'medium' : 'low' };
    }
    var list = $('.gj-list', gj), status = $('[data-gj-status]', gj);
    var rows = JOBS.map(function (j) {
      var sc = score(j);
      j.score = sc;
      var bubble = el('span', { class: 'bubble', role: 'tooltip' }, [
        el('strong', { text: 'Ghost score ' + sc.s + ' · ' + sc.level }),
        el('span', { html: '<br>' + (sc.why.length ? sc.why.map(function (w) { return '+' + w[1] + '  ' + w[0]; }).join('<br>') : 'No warning signs') }),
      ]);
      var badge = el('span', { class: 'ghost ' + sc.level + ' tip', tabindex: '0', 'aria-label': 'Ghost score ' + sc.s + ', ' + sc.level + ' risk' }, ['👻 ' + sc.s, bubble]);
      var row = el('div', { class: 'mini-job' }, [
        el('span', { class: 'logo', style: 'background:' + j.col, text: j.c.charAt(0) }),
        el('div', { class: 'grow' }, [
          el('div', { class: 't', text: j.t }),
          el('div', { class: 's', text: j.c + ' · ' + j.l + ' · ' + (j.promoted ? 'Promoted · ' : '') + (j.reposted ? 'Reposted ' : 'Posted ') + j.age + 'd ago' }),
        ]),
        badge,
      ]);
      row.style.overflow = 'visible';
      list.appendChild(row);
      return row;
    });
    var inputs = $$('input[data-rule]', gj);
    function apply() {
      var on = {};
      inputs.forEach(function (i) { on[i.dataset.rule] = i.checked; });
      var hidden = 0;
      JOBS.forEach(function (j, k) {
        var hide = (on.promoted && j.promoted) || (on.reposted && j.reposted) || (on.old && j.age >= 30) || (on.ghost && j.score.s >= 60);
        rows[k].classList.toggle('gone', !!hide);
        rows[k].style.overflow = hide ? 'hidden' : 'visible';
        if (hide) hidden++;
      });
      status.textContent = (JOBS.length - hidden) + ' of ' + JOBS.length + ' jobs shown · ' + hidden + ' hidden';
    }
    inputs.forEach(function (i) { i.addEventListener('change', apply); });
    var reset = $('[data-gj-reset]', gj);
    if (reset) reset.addEventListener('click', function () { inputs.forEach(function (i) { i.checked = false; }); apply(); });
    apply();
  })();

  /* ------------------------------------------------------------ AccessLens playground */
  var al = document.getElementById('al-playground');
  if (al) (function () {
    var ISSUES = [
      { key: 'img', sev: 'critical', text: 'Image has no alternative text', fix: 'Add alt="Team photo"', w: 14 },
      { key: 'btn', sev: 'critical', text: 'Button has no accessible name', fix: 'Add aria-label="Subscribe"', w: 12 },
      { key: 'contrast', sev: 'serious', text: 'Text contrast 1.9:1 (needs 4.5:1)', fix: 'Darken the text to #4b4b55', w: 9 },
      { key: 'input', sev: 'serious', text: 'Form field has no label', fix: 'Add a <label> for the email field', w: 8 },
      { key: 'link', sev: 'minor', text: 'Link text "click here" says nothing', fix: 'Use "Read our pricing"', w: 3 },
    ];
    var page = $('.mock-page', al), list = $('.al-issues', al), meter = $('.meter span', al);
    var arc = $('.ring-fill', al), txt = $('.ring-text', al), scanBtn = $('[data-al-scan]', al), fixBtn = $('[data-al-fix]', al), resetBtn = $('[data-al-reset]', al);
    var summary = $('[data-al-summary]', al);
    var score = 100 - ISSUES.reduce(function (a, i) { return a + i.w; }, 0);
    function reset() {
      clearTimers();
      page.classList.remove('scanned', 'scanning', 'fixed');
      $$('[data-issue]', page).forEach(function (x) { x.classList.remove('bad', 'focus'); });
      list.innerHTML = '<p class="muted" style="margin:0">Press <strong>Scan this page</strong> to check the sample site.</p>';
      meter.style.width = '0';
      arc.style.strokeDashoffset = String(RING); txt.textContent = '–';
      fixBtn.disabled = true; scanBtn.disabled = false;
      summary.textContent = 'Not scanned yet';
      $('[data-al-alt]', page).textContent = '';
      $('[data-al-label]', page).textContent = '✉';
      $('[data-al-linktext]', page).textContent = 'click here';
    }
    function scan() {
      reset();
      scanBtn.disabled = true;
      page.classList.add('scanning');
      var t0 = performance.now(), MS = still ? 0 : 1600;
      (function step(now) {
        var t = MS ? Math.min(1, (now - t0) / MS) : 1;
        meter.style.width = (t * 100) + '%';
        if (t < 1) return requestAnimationFrame(step);
        page.classList.remove('scanning');
        page.classList.add('scanned');
        list.innerHTML = '';
        ISSUES.forEach(function (iss, k) {
          var target = $('[data-issue="' + iss.key + '"]', page);
          target.classList.add('bad');
          var b = el('button', { class: 'issue issue-btn', type: 'button', onclick: function () {
            $$('[data-issue]', page).forEach(function (x) { x.classList.remove('focus'); });
            target.classList.add('focus');
            setTimeout(function () { target.classList.remove('focus'); }, 2100);
          } }, [el('span', { class: 'sev ' + iss.sev }), el('span', { style: 'flex:1', html: '<strong>' + iss.text + '</strong><br><span class="muted">Fix: ' + iss.fix.replace(/</g, '&lt;') + '</span>' })]);
          list.appendChild(b);
          later(function () { b.classList.add('in'); }, 120 * k);
        });
        setRing(arc, score); animateNumber(txt, 0, score, 1300);
        summary.textContent = ISSUES.length + ' issues · 2 critical · click one to see it on the page';
        fixBtn.disabled = false; scanBtn.disabled = false;
      })(t0);
    }
    function fix() {
      page.classList.add('fixed');
      $$('[data-issue]', page).forEach(function (x) { x.classList.remove('bad'); });
      $('[data-al-alt]', page).textContent = 'alt ✓';
      $('[data-al-label]', page).textContent = 'Subscribe';
      $('[data-al-linktext]', page).textContent = 'Read our pricing';
      $$('.issue', list).forEach(function (i) { i.style.opacity = '0.45'; i.style.textDecoration = 'line-through'; });
      setRing(arc, 100); animateNumber(txt, score, 100, 1000);
      summary.textContent = 'All 5 fixed · this is what the white-label report would show your client';
      fixBtn.disabled = true;
    }
    scanBtn.addEventListener('click', scan);
    fixBtn.addEventListener('click', fix);
    resetBtn.addEventListener('click', reset);
    reset();
  })();

  /* ------------------------------------------------------------ PayQR playground */
  var pq = document.getElementById('pq-playground');
  if (pq) (function () {
    var form = $('form', pq), out = $('.invoice', pq), slot = $('.qr-slot', pq), paid = $('.paid', pq);
    var SYMBOL = { EUR: '€', BRL: 'R$', USD: '$', GBP: '£' };
    var t = null;
    function render() {
      var d = {};
      $$('input,select', form).forEach(function (i) { d[i.name] = i.value.trim(); });
      var amount = Math.max(0, Number(String(d.amount).replace(',', '.')) || 0);
      var money = (SYMBOL[d.currency] || '') + ' ' + amount.toLocaleString(d.currency === 'BRL' ? 'pt-BR' : d.currency === 'EUR' ? 'de-DE' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      $('[data-pq="from"]', out).textContent = d.from || 'Your name';
      $('[data-pq="client"]', out).textContent = d.client || 'Client';
      $('[data-pq="desc"]', out).textContent = d.desc || 'Work done';
      $('[data-pq="total"]', out).textContent = money.trim();
      paid.classList.remove('in');
      clearTimeout(t);
      t = setTimeout(function () {
        slot.innerHTML = '';
        var svg = qrSvg('PayQR demo: ' + (d.from || 'Your name') + ' to ' + (d.client || 'Client') + ', ' + money.trim() + ' for ' + (d.desc || 'work done') + '. Sample only, not a payment code.', 132);
        if (svg) { slot.appendChild(svg); svg.getBoundingClientRect(); svg.classList.add('in'); }
      }, 160);
    }
    form.addEventListener('input', render);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    $('[data-pq-paid]', pq).addEventListener('click', function () { paid.classList.add('in'); });
    render();
  })();

  /* ------------------------------------------------------------ SoloLedger playground */
  var sl = document.getElementById('sl-playground');
  if (sl) (function () {
    var range = $('input[type="range"]', sl), money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    var outProfit = $('[data-sl="profit"]', sl), outTax = $('[data-sl="tax"]', sl), outPer = $('[data-sl="per"]', sl), outQ = $('[data-sl="quarter"]', sl);
    var barTax = $('[data-sl="bar"]', sl);
    var WAGE_BASE = 184500;   // 2026 Social Security wage base (SSA)
    function update() {
      var profit = Number(range.value);
      var base = profit * 0.9235;
      var tax = base < 400 ? 0 : 0.124 * Math.min(base, WAGE_BASE) + 0.029 * base;
      outProfit.textContent = money.format(profit);
      outTax.textContent = money.format(tax);
      outPer.textContent = profit ? money.format(tax / profit * 1000) : '$0';
      outQ.textContent = money.format(tax / 4);
      barTax.style.width = (profit ? Math.min(100, tax / profit * 100 / 0.2) : 0) + '%';
      range.setAttribute('aria-valuetext', money.format(profit) + ' profit');
    }
    range.addEventListener('input', update);
    update();
  })();
})();
