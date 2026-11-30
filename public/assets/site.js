(function () {
  'use strict';
  var root = document.documentElement;
  function $(s, el) { return (el || document).querySelector(s); }
  function $all(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }

  /* Mode sombre */
  var themeBtn = $('[data-theme-toggle]');
  function syncTheme() {
    var dark = root.getAttribute('data-theme') === 'dark';
    if (!themeBtn) return;
    themeBtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    themeBtn.setAttribute('aria-label', dark ? themeBtn.dataset.light : themeBtn.dataset.dark);
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var dark = root.getAttribute('data-theme') === 'dark';
      if (dark) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', 'dark');
      try { localStorage.setItem('rsv-theme', dark ? 'light' : 'dark'); } catch (e) {}
      syncTheme();
    });
    syncTheme();
  }

  /* Volet du hamburger */
  var burger = $('[data-burger]'), drawer = $('[data-drawer]'), veil = $('[data-veil]');
  function setDrawer(open) {
    if (!drawer) return;
    drawer.hidden = !open; veil.hidden = !open;
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (burger) {
    burger.addEventListener('click', function () { setDrawer(drawer.hidden); });
    veil.addEventListener('click', function () { setDrawer(false); });
  }

  /* Choix de la langue */
  var lang = $('[data-lang]');
  if (lang) {
    var langBtn = $('button', lang);
    langBtn.addEventListener('click', function () {
      var open = lang.classList.toggle('is-open');
      langBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function (e) {
      if (!lang.contains(e.target)) { lang.classList.remove('is-open'); langBtn.setAttribute('aria-expanded', 'false'); }
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    setDrawer(false);
    if (lang) lang.classList.remove('is-open');
  });

  /* Résidences : une adresse à la fois */
  var picks = $all('[data-pick]');
  picks.forEach(function (b) {
    b.addEventListener('click', function () {
      picks.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      $all('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== b.dataset.pick; });
    });
  });

  /* Séjour : « Laissez-nous proposer » exclut les autres choix, et inversement */
  var incl = $all('input[name="inclus"]');
  incl.forEach(function (i) {
    i.addEventListener('change', function () {
      if (!i.checked) return;
      incl.forEach(function (o) {
        if (o !== i && (i.value === 'libre' || o.value === 'libre')) o.checked = false;
      });
    });
  });

  /* Envoi des formulaires vers le serveur */
  function send(url, data) {
    return fetch(url, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, body: j }; });
    });
  }
  function values(form) {
    var o = {};
    $all('input,textarea,select', form).forEach(function (el) {
      if (!el.name) return;
      if (el.type === 'checkbox') { if (el.checked) (o[el.name] = o[el.name] || []).push(el.value); }
      else o[el.name] = el.value.trim ? el.value.trim() : el.value;
    });
    return o;
  }
  function wire(form, onOk) {
    var msg = $('[data-msg]', form), btn = $('button[type="submit"]', form);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      msg.hidden = true; btn.disabled = true;
      var data = values(form);
      data.langue = root.lang;
      send(form.dataset.api, data).then(function (res) {
        btn.disabled = false;
        if (res.ok) return onOk(res.body, form);
        var key = 'e' + res.status;
        msg.textContent = form.dataset[key] || form.dataset.e0;
        msg.hidden = false;
      }).catch(function () {
        btn.disabled = false;
        msg.textContent = form.dataset.e0; msg.hidden = false;
      });
    });
  }

  /* Demande de réservation */
  var ask = $('[data-form="demande"]');
  if (ask) {
    var done = $('[data-done]');
    wire(ask, function () { ask.hidden = true; done.hidden = false; done.focus(); window.scrollTo(0, 0); });
    $('[data-again]').addEventListener('click', function () { done.hidden = true; ask.hidden = false; });
  }

  /* Accueil : vidéo en boucle, sauf économie de données ou mouvement réduit (l'image fixe reste alors) */
  var hero = $('[data-hero]');
  if (hero) {
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var conn = navigator.connection || {};
    if (!calm && !conn.saveData) {
      var small = window.matchMedia && window.matchMedia('(max-width:720px)').matches;
      hero.muted = true;
      hero.addEventListener('playing', function () { hero.classList.add('is-on'); });
      hero.src = small ? hero.dataset.port : hero.dataset.land;
      var go = function () { var p = hero.play(); if (p && p.catch) p.catch(function () {}); };
      go();
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) go(); else hero.pause(); });
        }).observe(hero);
      }
    }
  }

  /* Résidences : choix de la vignette */
  $all('[data-gal-shots]').forEach(function (g) {
    var main = $('[data-shot-main] img', g), thumbs = $all('[data-thumb]', g);
    thumbs.forEach(function (b) {
      b.addEventListener('click', function () {
        thumbs.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        main.src = b.dataset.src; main.srcset = b.dataset.srcset;
        main.width = b.dataset.w; main.height = b.dataset.h; main.alt = b.dataset.alt;
        var at = thumbs.indexOf(b); $all('.shots__dots i', g).forEach(function (d, k) { d.className = k === at ? 'is-on' : ''; });
      });
    });
  });

  /* Galeries : filtres et « Voir plus » */
  $all('.gal[data-gallery]').forEach(function (g) {
    var chips = $all('[data-filter]', g), items = $all('[data-gi]', g), more = $('[data-more]', g), foot = $('.gal__foot', g);
    var filter = chips.length ? chips[0].dataset.filter : 'all', limit = 0;
    var step = function () { return window.matchMedia('(max-width:719px)').matches ? 6 : 12; };
    function apply() {
      var shown = 0, total = 0;
      items.forEach(function (it) {
        var ok = filter === 'all' || it.dataset.g === filter;
        if (!ok) { it.hidden = true; return; }
        total++;
        if (shown < limit) { it.hidden = false; shown++; } else it.hidden = true;
      });
      if (more) { more.hidden = shown >= total; more.textContent = more.dataset.label + ' (' + (total - shown) + ')'; }
      if (foot) foot.hidden = shown >= total;
    }
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        filter = c.dataset.filter; limit = step();
        chips.forEach(function (o) { o.setAttribute('aria-pressed', o === c ? 'true' : 'false'); });
        apply();
      });
    });
    if (more) more.addEventListener('click', function () { limit += step(); apply(); });
    limit = step(); apply();
  });

  /* Photo en grand : flèches, clavier, balayage au doigt */
  var lb = $('[data-lb-root]');
  if (lb) {
    var lbImg = $('img', lb), lbCount = $('[data-lb-count]', lb), list = [], cur = 0, opener = null, x0 = null;
    var lbShow = function (i) {
      cur = (i + list.length) % list.length;
      lbImg.src = list[cur].full; lbImg.alt = list[cur].alt;
      lbCount.textContent = (cur + 1) + ' / ' + list.length;
      lb.classList.toggle('is-one', list.length < 2);
      $('[data-lb-prev]', lb).hidden = $('[data-lb-next]', lb).hidden = list.length < 2;
    };
    var lbOpen = function (l, i, from) {
      list = l; opener = from; lb.hidden = false; root.classList.add('is-lb');
      lbShow(i); $('[data-lb-close]', lb).focus();
    };
    var lbClose = function () {
      if (lb.hidden) return;
      lb.hidden = true; root.classList.remove('is-lb'); lbImg.removeAttribute('src');
      if (opener) opener.focus();
    };
    $all('[data-gallery]').forEach(function (g) {
      g.addEventListener('click', function (e) {
        var it = e.target.closest ? e.target.closest('[data-gi]') : null;
        if (!it || !g.contains(it)) return;
        var f = g.querySelector('[data-filter][aria-pressed="true"]');
        var key = f ? f.dataset.filter : 'all';
        var pool = $all('[data-gi]', g).filter(function (o) { return key === 'all' || o.dataset.g === key; });
        lbOpen(pool.map(function (o) { return { full: o.dataset.full, alt: (o.getAttribute('aria-label') || '').split(' : ').pop() }; }), pool.indexOf(it), it);
      });
    });
    $all('[data-gal-shots]').forEach(function (g) {
      $('[data-shot-main]', g).addEventListener('click', function () {
        var th = $all('[data-thumb]', g), at = 0;
        th.forEach(function (b, k) { if (b.getAttribute('aria-pressed') === 'true') at = k; });
        lbOpen(th.length ? th.map(function (b) { return { full: b.dataset.full, alt: b.dataset.alt }; }) : [{ full: $('[data-shot-main] img', g).src, alt: $('[data-shot-main] img', g).alt }], at, $('[data-shot-main]', g));
      });
    });
    $('[data-lb-close]', lb).addEventListener('click', lbClose);
    $('[data-lb-prev]', lb).addEventListener('click', function () { lbShow(cur - 1); });
    $('[data-lb-next]', lb).addEventListener('click', function () { lbShow(cur + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.tagName === 'FIGURE') lbClose(); });
    lb.addEventListener('touchstart', function (e) { x0 = e.changedTouches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (x0 === null || list.length < 2) return;
      var d = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(d) > 50) lbShow(cur + (d < 0 ? 1 : -1));
    }, { passive: true });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') lbClose();
      else if (e.key === 'ArrowLeft') lbShow(cur - 1);
      else if (e.key === 'ArrowRight') lbShow(cur + 1);
      else if (e.key === 'Tab') {
        var f = $all('button', lb).filter(function (b) { return !b.hidden; });
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* Espace membre */
  var member = $('[data-member]');
  if (member) {
    var guest = $('[data-guest]'), account = $('[data-account]');
    var show = function (m) {
      guest.hidden = !!m; account.hidden = !m;
      if (!m) return;
      $('[data-m-nom]').textContent = m.nom;
      $('[data-m-email]').textContent = m.email;
      $('[data-m-formule]').textContent = account.dataset['f' + m.formule] || m.formule;
      $('[data-m-statut]').textContent = account.dataset['s' + m.statut.replace('_', '')] || m.statut;
    };
    fetch('/api/moi', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : { membre: null }; })
      .then(function (j) { show(j.membre); })
      .catch(function () { show(null); });
    wire($('[data-form="connexion"]'), function (j) { show(j.membre); });
    wire($('[data-form="inscription"]'), function (j) { show(j.membre); });
    $('[data-logout]').addEventListener('click', function () {
      send('/api/deconnexion', {}).then(function () { show(null); });
    });
  }
})();
