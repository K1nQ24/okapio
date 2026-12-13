/* ==========================================================================
   okapio – main.js (Besitzer: Agent MOTION)
   Vanilla JS, keine Abhängigkeiten, kein innerHTML, kein eval.
   Alle Animationen greifen nur über data-Attribute und die SVG-IDs aus /docs/svg-manifest.md.
   Ohne JS bleibt die Seite vollständig lesbar (Basis: init.js setzt nur die Klasse "js").
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(reduceQuery && reduceQuery.matches);
  var hasIO = 'IntersectionObserver' in window;
  var fineQuery = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
  var finePointer = !!(fineQuery && fineQuery.matches);

  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /* ---------- Menü (mobil) ----------
     Zweck: Navigation auf kleinen Bildschirmen ein- und ausklappen. Tastatur: Esc schließt und gibt den Fokus zurück. */
  function initNav() {
    var toggle = document.querySelector('[data-nav-toggle]');
    var nav = document.querySelector('[data-nav]');
    if (!toggle || !nav) { return; }

    function setOpen(open, returnFocus) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      /* Beschriftung bleibt „Menü"; der Zustand steckt in aria-expanded und im Icon (☰ → ×). */
      if (!open && returnFocus) { toggle.focus(); }
    }
    toggle.addEventListener('click', function () { setOpen(!nav.classList.contains('is-open')); });
    nav.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('a')) { setOpen(false); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false, true); }
    });
    if (window.matchMedia) {
      var mq = window.matchMedia('(min-width: 64em)');
      var onChange = function () { if (mq.matches) { setOpen(false); } };
      if (mq.addEventListener) { mq.addEventListener('change', onChange); }
    }
  }

  /* ---------- Nav-Gruppen (Dropdown) ----------
     Zweck: Menü kürzen. Ab 64em öffnet die Gruppe als Popover (Hover mit kurzer Schließ-Verzögerung, Klick, Tastatur),
     mobil als Aufklapp-Liste im Menü. Esc und Klick außerhalb schließen. Ohne JS bleiben alle Links sichtbar. */
  function initNavGroups() {
    var groups = $all('[data-nav-group]');
    if (!groups.length) { return; }
    var canHover = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 64em)') : null;

    function setOpen(group, open) {
      group.classList.toggle('is-open', open);
      var btn = group.querySelector('[data-nav-group-btn]');
      if (btn) { btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    }
    function closeAll(except) { groups.forEach(function (g) { if (g !== except) { setOpen(g, false); } }); }

    groups.forEach(function (group) {
      var btn = group.querySelector('[data-nav-group-btn]');
      var timer = null;
      if (!btn) { return; }
      btn.addEventListener('click', function () {
        var willOpen = !group.classList.contains('is-open');
        closeAll(group);
        setOpen(group, willOpen);
      });
      /* Hover nur mit echtem Zeiger. Kurze Verzögerung beim Schließen, damit die Maus die Lücke zum Popover überbrücken kann. */
      group.addEventListener('mouseenter', function () {
        if (!canHover || !canHover.matches) { return; }
        clearTimeout(timer); closeAll(group); setOpen(group, true);
      });
      group.addEventListener('mouseleave', function () {
        if (!canHover || !canHover.matches) { return; }
        clearTimeout(timer);
        timer = setTimeout(function () { setOpen(group, false); }, 320);
      });
      group.addEventListener('focusout', function (e) {
        if (!group.contains(e.relatedTarget)) { setOpen(group, false); }
      });
      group.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('.nav-group__list a')) { setOpen(group, false); }
      });
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('[data-nav-group]')) { closeAll(null); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') { return; }
      var open = groups.filter(function (g) { return g.classList.contains('is-open'); })[0];
      if (open) { setOpen(open, false); var b = open.querySelector('[data-nav-group-btn]'); if (b) { b.focus(); } }
    });
  }

  /* ---------- Darstellung hell/dunkel ----------
     Zweck: Schalter für den Dunkelmodus. Die Wahl wird nur auf Wunsch der Nutzerin oder des Nutzers im Browser gespeichert. */
  function initModeToggle() {
    var btn = document.querySelector('[data-mode-toggle]');
    if (!btn) { return; }
    function isDark() { return root.getAttribute('data-mode') === 'dark'; }
    function sync() {
      btn.setAttribute('aria-pressed', isDark() ? 'true' : 'false');
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) { meta.setAttribute('content', isDark() ? '#0a101b' : '#0a101b'); }
    }
    function apply() {
      if (isDark()) { root.removeAttribute('data-mode'); } else { root.setAttribute('data-mode', 'dark'); }
      try { localStorage.setItem('okapio-mode', isDark() ? 'dark' : 'light'); } catch (e) { /* Speicher gesperrt */ }
      sync();
    }
    btn.addEventListener('click', function () {
      /* View Transition: der neue Modus breitet sich als Kreis vom Schalter aus. Ohne Unterstützung oder bei
         reduzierter Bewegung wechselt die Darstellung sofort. */
      if (reduce || !document.startViewTransition || !root.animate) { apply(); return; }
      var r = btn.getBoundingClientRect();
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      var radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      var transition = document.startViewTransition(apply);
      transition.ready.then(function () {
        root.animate(
          { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
          { duration: 700, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(function () { /* Übergang abgebrochen: Modus ist trotzdem gesetzt */ });
    });
    sync();
  }

  /* ---------- Formular ----------
     Zweck: verständliche Fehlermeldungen direkt am Feld. Ohne JS greift die native Validierung und die
     serverseitige Prüfung in kontakt.php. Mit JS wird per fetch gesendet: Die Rückmeldung erscheint direkt unter dem
     Senden-Knopf, die Seite lädt nicht neu und springt nicht. Ohne JS (oder wenn fetch scheitert) greift der normale
     Versand mit Weiterleitung auf #kontakt-gesendet / -fehler / -eingabe. */
  function initForm() {
    var form = document.querySelector('[data-form]');
    if (!form) { return; }
    var summary = form.querySelector('[data-error-summary]');

    function fieldOf(input) { return input.closest('.field'); }
    function errorOf(input) { return document.getElementById(input.id + '-err'); }
    function setError(input, on) {
      var field = fieldOf(input), err = errorOf(input);
      if (field) { field.classList.toggle('field--error', on); }
      if (err) { err.hidden = !on; }
      input.setAttribute('aria-invalid', on ? 'true' : 'false');
    }
    function isValid(input) {
      if (input.type === 'checkbox') { return input.checked; }
      var v = input.value.trim();
      if (input.required && v === '') { return false; }
      if (input.type === 'email') { return input.validity ? !input.validity.typeMismatch && v !== '' : v.indexOf('@') > 0; }
      return true;
    }

    /* Rechenaufgabe gegen Bots (Gegenstück: kontakt.php, pow_issue/pow_valid). Wird erst geholt, wenn jemand das Formular
       ansteuert, und im Hintergrund gelöst: sha256(salt + n) = challenge. Ohne Cookies, ohne Fremddienst. */
    var powField = form.querySelector('[data-pow]'), powPromise = null, powStarted = 0, POW_MIN_MS = 3600;
    function solvePow() {
      if (powPromise) { return powPromise; }
      if (!powField || !window.fetch || !window.TextEncoder || !window.crypto || !window.crypto.subtle) { powPromise = Promise.resolve(); return powPromise; }
      powStarted = Date.now();
      powPromise = window.fetch(form.action + (form.action.indexOf('?') > -1 ? '&' : '?') + 'challenge=1', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function (c) {
          var enc = new window.TextEncoder(), target = [], i, n = 0, STEP = 400;
          for (i = 0; i < 32; i += 1) { target.push(parseInt(c.challenge.substr(i * 2, 2), 16)); }
          function hit(buf) {
            var a = new Uint8Array(buf), j;
            for (j = 0; j < 32; j += 1) { if (a[j] !== target[j]) { return false; } }
            return true;
          }
          return new Promise(function (resolve, reject) {
            (function run() {
              var batch = [], k;
              for (k = 0; k < STEP && n <= c.maxnumber; k += 1, n += 1) {
                batch.push((function (num) {
                  return window.crypto.subtle.digest('SHA-256', enc.encode(c.salt + num)).then(function (buf) { return hit(buf) ? num : -1; });
                }(n)));
              }
              if (!batch.length) { reject(new Error('keine Lösung')); return; }
              Promise.all(batch).then(function (res) {
                var found = res.filter(function (x) { return x >= 0; });
                if (found.length) {
                  powField.value = window.btoa(JSON.stringify({ salt: c.salt, challenge: c.challenge, signature: c.signature, number: found[0] }));
                  resolve();
                } else { window.setTimeout(run, 0); }
              }, reject);
            }());
          });
        })
        .then(null, function () { powPromise = null; });
      return powPromise;
    }
    form.addEventListener('focusin', solvePow);
    form.addEventListener('pointerdown', solvePow);
    if (window.IntersectionObserver) {
      var powWatch = new window.IntersectionObserver(function (entries) {
        if (entries[0] && entries[0].isIntersecting) { solvePow(); powWatch.disconnect(); }
      }, { rootMargin: '200px' });
      powWatch.observe(form);
    }
    function whenReady() {
      return solvePow().then(function () {
        var wait = POW_MIN_MS - (Date.now() - powStarted);
        return wait > 0 ? new Promise(function (r) { window.setTimeout(r, wait); }) : null;
      });
    }

    var inputs = $all('input[required], textarea[required]', form);
    inputs.forEach(function (input) {
      input.addEventListener('input', function () { if (isValid(input)) { setError(input, false); } });
      input.addEventListener('change', function () { if (isValid(input)) { setError(input, false); } });
    });

    form.addEventListener('submit', function (e) {
      var firstInvalid = null;
      inputs.forEach(function (input) {
        var ok = isValid(input);
        setError(input, !ok);
        if (!ok && !firstInvalid) { firstInvalid = input; }
      });
      if (firstInvalid) {
        e.preventDefault();
        if (summary) { summary.hidden = false; summary.focus(); }
      } else if (summary) {
        summary.hidden = true;
      }
      if (firstInvalid || !window.fetch || !window.FormData) { return; }

      e.preventDefault();
      var button = form.querySelector('[type="submit"]');
      var live = form.querySelector('[data-form-live]');
      function show(kind) {
        var source = document.getElementById({ ok: 'kontakt-gesendet', invalid: 'kontakt-eingabe', error: 'kontakt-fehler' }[kind]);
        if (!live || !source) { return; }
        live.textContent = source.textContent;
        live.className = 'form-live form-live--' + (kind === 'ok' ? 'ok' : 'error');
        live.hidden = false;
        // Nur wenn die Meldung unter dem Bildschirmrand läge, minimal nachrücken (kein Sprung zum Formularanfang)
        var rect = live.getBoundingClientRect();
        if (rect.bottom > window.innerHeight) { live.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      }
      if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
      if (live) { live.hidden = true; }
      whenReady().then(function () { return fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }, credentials: 'same-origin' }); })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          var kind = data && (data.status === 'ok' || data.status === 'invalid') ? data.status : 'error';
          show(kind);
          if (kind === 'ok') {
            form.reset();
            inputs.forEach(function (input) { setError(input, false); });
          }
        })
        .catch(function () { show('error'); })
        .then(function () {
          if (button) { button.disabled = false; button.removeAttribute('aria-busy'); }
        });
    });

    /* Statusmeldung nach dem Redirect von kontakt.php (#kontakt-gesendet / -fehler / -eingabe):
       Fokus setzen, damit Screenreader die Meldung vorlesen. */
    var hash = window.location.hash.replace('#', '');
    if (/^kontakt-(gesendet|fehler|eingabe)$/.test(hash)) {
      var status = document.getElementById(hash);
      if (status) { status.setAttribute('tabindex', '-1'); status.focus(); }
    }
  }

  /* Alles Weitere sind Animationen. Bei reduzierter Bewegung oder ohne IntersectionObserver zeigen wir
     Endzustände sofort und starten nichts. */
  function showEverything() {
    $all('[data-reveal]').forEach(function (el) { el.classList.add('is-in'); });
    $all('[data-illustration]').forEach(function (el) { el.classList.add('is-playing'); });
  }

  /* ---------- Darstellungsschalter bündig zum Cookiebot-Symbol ----------
     Zweck: Der Cookiebot-Widget-Knopf erscheint (nach der ersten Entscheidung) unten links. Der Darstellungsschalter
     sitzt direkt darüber, mittig zum Symbol, ohne es zu überdecken. Wir lesen die feste Position (CSS-Abstände) des
     Widgets und setzen --fab-mode-x / --fab-mode-y. Bewusst keine Messung relativ zur Fensterhöhe: Auf dem iPhone ändert
     sich diese beim Scrollen (Adressleiste), der Schalter würde sonst hin und her springen.
     Ohne Cookiebot oder wenn es rechts sitzt, gelten die Standardwerte aus dem CSS. */
  function initCookiebotAlign() {
    var root = document.documentElement, queued = false, GAP = 12, started = Date.now();
    var bucket = window.innerWidth <= 480 ? 'm' : 'd';
    function reset() { root.style.removeProperty('--fab-mode-x'); root.style.removeProperty('--fab-mode-y'); }
    function remember(x, y) { try { window.localStorage.setItem('okapio-fab-' + bucket, x + '|' + y); } catch (err) { /* ignorieren */ } }
    function forget() { try { window.localStorage.removeItem('okapio-fab-' + bucket); } catch (err) { /* ignorieren */ } }
    function fixedAncestor(el) {
      for (var n = el; n && n !== document.documentElement; n = n.parentElement) {
        if (window.getComputedStyle(n).position === 'fixed') { return n; }
      }
      return null;
    }
    function align() {
      queued = false;
      try {
        var fab = document.querySelector('.fab--mode'), widget = document.getElementById('CookiebotWidget');
        // Widget (noch) nicht da: gemerkte oder Standardposition behalten, nichts verschieben
        if (!fab || !widget) { return; }
        var logo = widget.querySelector('.CookiebotWidget-logo, [class*="Widget-logo"], [class*="widget-logo"]') || widget;
        var anchor = fixedAncestor(logo) || fixedAncestor(widget);
        var base = anchor ? anchor.getBoundingClientRect() : null;
        var all = [widget].concat([].slice.call(widget.querySelectorAll('*'))), top = Infinity, icon = null, i, r;
        for (i = 0; i < all.length; i += 1) {
          r = all[i].getBoundingClientRect();
          if (r.width < 1 || r.height < 1) { continue; }
          top = Math.min(top, r.top);
          if (!icon && r.width >= 24 && r.width <= 120 && r.height >= 24 && r.height <= 120) { icon = r; }
        }
        if (!base || !icon || top === Infinity) { return; }
        var cs = window.getComputedStyle(anchor), b = parseFloat(cs.bottom), l = parseFloat(cs.left);
        if (!isFinite(b) || !isFinite(l)) { return; }
        var iconLeft = l + (icon.left - base.left);            // Abstand des Symbols vom linken Rand (CSS-Pixel)
        if (iconLeft + icon.width / 2 > window.innerWidth / 2) { reset(); forget(); return; }
        var above = base.bottom - top;                          // Höhe des Widgets über seiner Unterkante
        var x = Math.round(iconLeft + icon.width / 2 - fab.offsetWidth / 2), y = Math.round(b + above + GAP);
        root.style.setProperty('--fab-mode-x', x + 'px');
        root.style.setProperty('--fab-mode-y', y + 'px');
        remember(x, y);
      } catch (err) { /* Standardposition bleibt */ }
    }
    function schedule() { if (!queued) { queued = true; window.requestAnimationFrame(align); } }
    window.addEventListener('resize', schedule);
    ['CookiebotOnLoad', 'CookiebotOnDialogInit', 'CookiebotOnDialogDisplay', 'CookiebotOnAccept', 'CookiebotOnDecline', 'CookiebotOnConsentReady']
      .forEach(function (name) { window.addEventListener(name, function () { schedule(); window.setTimeout(schedule, 400); }); });
    if (window.MutationObserver) {
      new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    }
    // Zusätzlich in den ersten 20 Sekunden regelmäßig prüfen (Cookiebot erscheint je nach Netz verzögert)
    var timer = window.setInterval(function () {
      schedule();
      if (Date.now() - started > 20000) { window.clearInterval(timer); }
    }, 400);
    schedule();
  }

  /* ---------- Staffel-Indizes ----------
     Zweck: CSS bekommt --i je Kind von [data-stagger], um Verzögerungen zu staffeln. */
  function initStagger() {
    $all('[data-stagger]').forEach(function (group) {
      Array.prototype.forEach.call(group.children, function (child, i) { child.style.setProperty('--i', String(i)); });
    });
  }

  /* ---------- Reveal & Illustrationen starten ----------
     Zweck: Reveal beim Eintreten in den Viewport; Illustrationen spielen genau einmal, wenn sie sichtbar werden. */
  function initObservers() {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) { return; }
        var el = entry.target;
        el.classList.add('is-in');
        revealIO.unobserve(el);
        /* Nach dem Einblenden die Staffel-Verzögerung entfernen, damit Hover-Übergänge sofort reagieren. */
        el.addEventListener('transitionend', function done(ev) {
          if (ev.target === el && ev.propertyName === 'opacity') { el.classList.add('is-done'); el.removeEventListener('transitionend', done); }
        });
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    $all('[data-reveal]').forEach(function (el) { revealIO.observe(el); });

    /* Dauerschleife: Jede Illustration spielt ihren Ablauf erneut ab, solange sie sichtbar ist.
       Vor dem Neustart blendet sie kurz aus (CSS: .is-resetting), damit der Wechsel nicht springt.
       Zykluslänge je Illustration in ms (Ablauf + ruhige Haltezeit). „stripes" bleibt einmalig. */
    var CYCLE = { hero: 13000, riskcheck: 8000, roadmap: 8000, topology: 9000, cloud: 9000, audit: 8500, awareness: 11000, ki: 9000, region: 10000, tool: 8000 };
    var FADE = 450;
    function restart(el) {
      el.classList.add('is-resetting');
      setTimeout(function () {
        el.classList.remove('is-playing');
        void el.offsetWidth;                          /* Reflow: Animationen starten von vorn */
        el.classList.add('is-playing');
        el.classList.remove('is-resetting');
      }, FADE);
    }
    /* SMIL-Dauerbewegung (Pakete, Impulse) nur laufen lassen, solange die Grafik sichtbar ist. */
    function smil(el, run) {
      var svg = el.querySelector('svg');
      if (svg && svg.pauseAnimations) { if (run) { svg.unpauseAnimations(); } else { svg.pauseAnimations(); } }
    }
    function startLoop(el) {
      smil(el, true);
      var cycle = CYCLE[el.getAttribute('data-illustration')];
      if (!cycle || el._loop) { return; }
      el._loop = setInterval(function () { if (!document.hidden) { restart(el); } }, cycle);
    }
    function stopLoop(el) { clearInterval(el._loop); el._loop = null; smil(el, false); }
    var illuIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var el = entry.target;
        if (entry.isIntersecting) {
          if (!el.classList.contains('is-playing')) { el.classList.add('is-playing'); }
          startLoop(el);
        } else {
          stopLoop(el);                               /* außerhalb des Bildes: Endzustand bleibt stehen */
        }
      });
    }, { threshold: 0.3 });
    $all('[data-illustration]').forEach(function (el) { illuIO.observe(el); });
  }

  /* ---------- Zähler ----------
     Zweck: strukturelle Zahlen (7 · 6 · 1) laufen einmal hoch. Nur bei echten Zahlen (data-count). */
  function initCounters() {
    var els = $all('[data-count]');
    if (!els.length) { return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) { return; }
        io.unobserve(entry.target);
        var el = entry.target;
        var target = parseInt(el.getAttribute('data-count'), 10);
        if (!isFinite(target)) { return; }
        var start = null, dur = 900;
        function tick(ts) {
          if (start === null) { start = ts; }
          var t = clamp((ts - start) / dur, 0, 1);
          var eased = 1 - Math.pow(1 - t, 3);
          el.textContent = String(Math.round(target * eased));
          if (t < 1) { requestAnimationFrame(tick); } else { el.textContent = String(target); }
        }
        el.textContent = '0';
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.6 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Zeiger-Effekte (nur echte Zeiger, nie bei reduzierter Bewegung) ----------
     - Lichtkegel: Karten mit [data-spot] bekommen die Zeigerposition als --mx/--my (CSS zeichnet den Verlauf).
     - Neigung: Der Hero-Graph ([data-tilt]) folgt dem Zeiger um wenige Pixel. Zweck: Tiefe, ohne abzulenken. */
  function onPointerFrame(el, handler) {
    var frame = 0, last = null;
    el.addEventListener('pointermove', function (e) {
      last = e;
      if (!frame) { frame = requestAnimationFrame(function () { frame = 0; handler(last); }); }
    }, { passive: true });
  }
  function initPointer() {
    if (!finePointer || reduce) { return; }
    $all('[data-spot]').forEach(function (card) {
      onPointerFrame(card, function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
      });
    });
    var tilt = document.querySelector('[data-tilt]');
    var host = tilt ? tilt.closest('section') : null;
    if (!tilt || !host) { return; }
    onPointerFrame(host, function (e) {
      var r = host.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.setProperty('--tx', (px * -16).toFixed(1) + 'px');
      tilt.style.setProperty('--ty', (py * -12).toFixed(1) + 'px');
    });
    host.addEventListener('pointerleave', function () { tilt.style.setProperty('--tx', '0px'); tilt.style.setProperty('--ty', '0px'); });
  }

  /* ---------- Scroll-gekoppelte Effekte (ein rAF-getakteter passiver Listener) ----------
     - Header: schrumpft und bekommt Blur-Hintergrund, sobald gescrollt wird; Lesefortschritt als Linie.
     - Scrollspy: Der Navigationspunkt der aktuellen Sektion wird markiert (aria-current).
     - Parallax: Streifenmuster bewegt sich langsamer als der Inhalt (Tiefe).
     - Timeline: Linie füllt sich, Schritte werden aktiv, die Schrittanzeige zählt mit. */
  function initScroll() {
    var header = document.querySelector('[data-header]');
    var progressBar = document.querySelector('[data-progress]');
    var stepNow = document.querySelector('[data-step-now]');
    var stepFill = document.querySelector('[data-step-fill]');
    var currentStep = -1, stepTimer = null;
    /* Scrollspy: Sektion → Link der Hauptnavigation (direkt oder über die Gruppe, die den Link enthält) */
    var spy = $all('main section[id]').map(function (section) {
      var link = document.querySelector('.site-nav > ul > li > a[href="#' + section.id + '"]');
      var inGroup = document.querySelector('.nav-group__list a[href="#' + section.id + '"]');
      return { el: section, link: link, group: inGroup ? inGroup.closest('[data-nav-group]') : null };
    }).filter(function (s) { return s.link || s.group; });
    var activeSpy = null;
    var parallax = $all('[data-parallax]').map(function (el) {
      return { el: el, factor: parseFloat(el.getAttribute('data-parallax')) || 0.1, host: el.closest('section') || el.parentElement };
    });
    var timeline = document.querySelector('[data-timeline]');
    var steps = timeline ? $all('.timeline__step', timeline) : [];
    var ticking = false;

    function update() {
      ticking = false;
      var y = window.pageYOffset || root.scrollTop || 0;
      var vh = window.innerHeight || root.clientHeight;

      if (header) { header.classList.toggle('is-scrolled', y > 24); }

      /* Lesefortschritt (auch bei reduzierter Bewegung: er folgt nur dem Scrollen, animiert nichts) */
      if (progressBar) {
        var max = Math.max(1, (root.scrollHeight || document.body.scrollHeight) - vh);
        progressBar.style.setProperty('--progress', clamp(y / max, 0, 1).toFixed(4));
      }

      /* Scrollspy: letzte Sektion, deren Oberkante die gedachte Leselinie überschritten hat */
      if (spy.length) {
        var probe = vh * 0.35, found = null;
        spy.forEach(function (s) { if (s.el.getBoundingClientRect().top <= probe) { found = s; } });
        if (found && found.el.getBoundingClientRect().bottom < probe) { found = null; }
        if (found !== activeSpy) {
          if (activeSpy) {
            if (activeSpy.link) { activeSpy.link.removeAttribute('aria-current'); }
            if (activeSpy.group) { activeSpy.group.classList.remove('is-current'); }
          }
          if (found) {
            if (found.link) { found.link.setAttribute('aria-current', 'true'); }
            if (found.group) { found.group.classList.add('is-current'); }
          }
          activeSpy = found;
        }
      }

      if (!reduce) {
        parallax.forEach(function (p) {
          var r = p.host.getBoundingClientRect();
          if (r.bottom < 0 || r.top > vh) { return; }
          p.el.style.setProperty('--py', (-r.top * p.factor).toFixed(1) + 'px');
        });
      }

      if (timeline) {
        var tr = timeline.getBoundingClientRect();
        var line = vh * 0.6;                         /* gedachte Leselinie */
        if (!reduce) { timeline.style.setProperty('--progress', clamp((line - tr.top) / tr.height, 0, 1).toFixed(3)); }
        var idx = 0;
        steps.forEach(function (step, i) {
          var active = step.getBoundingClientRect().top < line;
          step.classList.toggle('is-active', active);
          if (active) { idx = i; }
        });
        steps.forEach(function (step, i) { step.classList.toggle('is-current', i === idx && step.classList.contains('is-active')); });
        /* Schrittanzeige links: zählt mit (Zustand, keine Bewegung); mit Bewegung kurz ausgeblendet beim Wechsel. */
        if (stepNow && idx !== currentStep) {
          currentStep = idx;
          var write = function () {
            stepNow.textContent = (currentStep + 1 < 10 ? '0' : '') + (currentStep + 1);
            stepNow.classList.remove('is-changing');
          };
          clearTimeout(stepTimer);
          if (reduce) { write(); } else { stepNow.classList.add('is-changing'); stepTimer = setTimeout(write, 150); }
          if (stepFill) { stepFill.style.setProperty('--step-progress', ((idx + 1) / steps.length).toFixed(3)); }
        }
      }
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }

  function init() {
    initNav();
    initNavGroups();
    initModeToggle();
    initForm();
    initCookiebotAlign();
    if (reduce || !hasIO) {
      showEverything();
      initScroll();            /* nur Header-Zustand; Parallax/Timeline sind bei reduce deaktiviert */
      return;
    }
    initStagger();
    initObservers();
    initCounters();
    initPointer();
    initScroll();
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
})();
