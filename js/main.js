/* =========================================================
   Felices 20, Cami — interacciones
   ========================================================= */
(function () {
  'use strict';

  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var root = document.documentElement;
  var body = document.body;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var smooth = reduceMotion ? 'auto' : 'smooth';

  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
  function opt(v, d) { return v === undefined || v === null ? d : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  // Siempre empezar desde la portada, salvo que el navegador (p. ej. Safari en iPhone) recargue la pestaña a medio recorrido
  var RESUME_KEY = 'cami-scroll';
  var resumeY = 0;
  try { resumeY = parseInt(sessionStorage.getItem(RESUME_KEY), 10) || 0; } catch (e) { /* sin sessionStorage */ }
  var canSave = false;
  var saveTimer = 0;
  function saveScroll() {
    try { sessionStorage.setItem(RESUME_KEY, String(Math.round(window.pageYOffset))); } catch (e) { /* sin sessionStorage */ }
  }

  if ('scrollRestoration' in history) { history.scrollRestoration = 'manual'; }
  window.scrollTo(0, 0);

  /* ---------- Preparar textos animados ---------- */

  $$('[data-split]').forEach(function (el) {
    var text = el.textContent.trim();
    el.textContent = '';
    var i = 0;
    Array.from(text).forEach(function (ch) {
      if (ch === ' ') { el.appendChild(document.createTextNode(' ')); return; }
      var s = document.createElement('span');
      s.className = 'ch';
      s.setAttribute('aria-hidden', 'true');
      s.style.setProperty('--i', i++);
      s.textContent = ch;
      el.appendChild(s);
    });
    var sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = text;
    el.appendChild(sr);
  });

  $$('[data-words]').forEach(function (el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [];
    var node;
    while ((node = walker.nextNode())) { nodes.push(node); }
    var i = 0;
    nodes.forEach(function (n) {
      var frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) { return; }
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        var s = document.createElement('span');
        s.className = 'w';
        s.style.setProperty('--i', i++);
        s.textContent = part;
        frag.appendChild(s);
      });
      n.parentNode.replaceChild(frag, n);
    });
    el.style.setProperty('--n', i);
  });

  $$('[data-lines]').forEach(function (el) {
    $$('.ln', el).forEach(function (ln, i) { ln.style.setProperty('--i', i); });
  });

  $$('.draw').forEach(function (path) {
    try { path.style.setProperty('--len', Math.ceil(path.getTotalLength() + 2) + 'px'); } catch (e) { /* sin soporte */ }
  });

  /* ---------- Aparición al entrar en pantalla ---------- */

  var revealEls = $$('.reveal, [data-lines], [data-io]');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- Motor de scroll: escribe --p (0 a 1) en cada sección ---------- */

  var tracked = $$('[data-progress]');
  var hooks = [];
  var hsList = $$('.hs');
  var vh = window.innerHeight;
  var ticking = false;

  function measure() {
    vh = window.innerHeight;
    hsList.forEach(function (hs) {
      var track = $('.hs__track', hs);
      var sticky = $('.hs__sticky', hs);
      hs.style.setProperty('--dist', Math.max(0, track.scrollWidth - sticky.clientWidth));
    });
  }

  function update() {
    ticking = false;
    var max = root.scrollHeight - vh;
    root.style.setProperty('--scroll', max > 0 ? (window.pageYOffset / max).toFixed(4) : 0);
    if (canSave) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveScroll, 250);
    }

    tracked.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -vh * 0.5 || r.top > vh * 1.5) { return; }
      var mode = el.getAttribute('data-progress');
      var p;
      if (mode === 'pin') {
        var total = r.height - vh;
        p = total > 0 ? -r.top / total : 0;
      } else if (mode === 'exit') {
        p = -r.top / r.height;
      } else {
        p = (vh - r.top) / (vh + r.height);
      }
      p = clamp(p, 0, 1);
      if (el._p !== p) {
        el._p = p;
        el.style.setProperty('--p', p.toFixed(4));
        hooks.forEach(function (h) { if (h.el === el) { h.fn(p); } });
      }
    });
  }

  function requestUpdate() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', function () { measure(); requestUpdate(); });
  window.addEventListener('load', function () { measure(); requestUpdate(); });

  var piedra = $('.piedra');
  if (piedra) {
    hooks.push({
      el: piedra,
      fn: function (p) {
        piedra.classList.toggle('is-cracking', p > 0.16 && p < 0.44);
        piedra.classList.toggle('is-open', p > 0.72);
      }
    });
  }

  measure();
  update();

  /* ---------- Cómo empezó todo: cambia la foto según el texto ---------- */

  var story = $('.story');
  if (story && 'IntersectionObserver' in window) {
    var medias = $$('.media', story);
    var steps = $$('.step', story);
    var storyVideo = $('video', story);
    var storyVisible = false;

    function updateStoryVideo() {
      if (!storyVideo) { return; }
      var videoMedia = storyVideo.closest('.media');
      if (storyVisible && !document.hidden && videoMedia.classList.contains('is-active')) {
        var playback = storyVideo.play();
        if (playback && typeof playback.catch === 'function') {
          playback.catch(function (e) {
            if (e.name !== 'AbortError') { console.warn('No se pudo reproducir el video.', e); }
          });
        }
      } else {
        storyVideo.pause();
      }
    }

    if (storyVideo) { storyVideo.pause(); }
    var setStep = function (i) {
      medias.forEach(function (m) { m.classList.toggle('is-active', m.getAttribute('data-media') === i); });
      steps.forEach(function (s) { s.classList.toggle('is-active', s.getAttribute('data-step') === i); });
      updateStoryVideo();
    };
    var so = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { setStep(e.target.parentNode.getAttribute('data-step')); }
      });
    }, { rootMargin: '0px 0px -28% 0px' });
    steps.forEach(function (s) { so.observe($('.step__card', s)); });
    var storyObserver = new IntersectionObserver(function (entries) {
      storyVisible = entries[0].isIntersecting;
      updateStoryVideo();
    });
    storyObserver.observe(story);
    document.addEventListener('visibilitychange', updateStoryVideo);
  }

  if ('IntersectionObserver' in window) {
    var animationObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
      });
    }, { rootMargin: '100px 0px' });
    $$('.hero, .luz, .piedra, .sorpresa').forEach(function (section) {
      animationObserver.observe(section);
    });
  }

  /* ---------- Decoración: corazones flotando y polvo de luz ---------- */

  var heartsBox = $('.hero__hearts');
  if (heartsBox && !reduceMotion) {
    var nHearts = window.innerWidth < 700 ? 12 : 20;
    for (var h = 0; h < nHearts; h++) {
      var fh = document.createElement('span');
      fh.className = 'fheart';
      fh.style.cssText = '--x:' + rand(0, 100).toFixed(1) + '%;--s:' + rand(10, 30).toFixed(0) + 'px;--t:' + rand(12, 26).toFixed(1) +
        's;--delay:' + (-rand(0, 22)).toFixed(1) + 's;--o:' + rand(.25, .7).toFixed(2) + ';--sway:' + rand(-40, 40).toFixed(0) + 'px';
      heartsBox.appendChild(fh);
    }
  }

  var dust = $('.luz__dust');
  if (dust && !reduceMotion) {
    for (var d = 0; d < 26; d++) {
      var dot = document.createElement('i');
      dot.style.cssText = '--x:' + rand(4, 96).toFixed(1) + '%;--y:' + rand(6, 94).toFixed(1) + '%;--s:' + rand(2, 4).toFixed(1) +
        'px;--t:' + rand(3, 7).toFixed(1) + 's;--delay:' + (-rand(0, 7)).toFixed(1) + 's';
      dust.appendChild(dot);
    }
  }

  /* ---------- Efectos: corazones y confeti en canvas ---------- */

  var fx = (function () {
    var canvas = $('#fx');
    var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    var noop = { burst: function () {}, rain: function () {} };
    if (!ctx || typeof Path2D === 'undefined') { return noop; }

    var W = 0, H = 0, dpr = 1, parts = [], raf = 0, rainUntil = 0, lastRain = 0;
    var colors = ['#f4a6b5', '#e57a8f', '#c9a36a', '#f3d9a6', '#ffffff', '#b2475f', '#ffc2cf'];
    var heart = new Path2D('M0 -0.25 C-0.1 -0.5 -0.5 -0.5 -0.5 -0.15 C-0.5 0.1 -0.25 0.28 0 0.48 C0.25 0.28 0.5 0.1 0.5 -0.15 C0.5 -0.5 0.1 -0.5 0 -0.25 Z');

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    resize();
    window.addEventListener('resize', resize);

    function add(x, y, o) {
      var ang = o.angle !== undefined ? o.angle + (Math.random() - 0.5) * opt(o.spread, Math.PI * 2) : Math.random() * Math.PI * 2;
      var sp = opt(o.speed, 6) * rand(0.4, 1.2);
      var shapes = o.shapes || ['heart'];
      parts.push({
        x: x, y: y,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        g: opt(o.gravity, 0.18), drag: opt(o.drag, 0.985),
        size: opt(o.size, 14) * rand(0.6, 1.4),
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3,
        life: 0, max: opt(o.life, 90) * rand(0.7, 1.3),
        color: colors[(Math.random() * colors.length) | 0],
        shape: shapes[(Math.random() * shapes.length) | 0],
        flip: Math.random() * 6.28
      });
      if (!raf) { raf = requestAnimationFrame(tick); }
    }

    function burst(x, y, o) {
      o = o || {};
      var n = opt(o.count, 30);
      for (var i = 0; i < n; i++) { add(x, y, o); }
    }

    function rain(ms) {
      rainUntil = performance.now() + opt(ms, 4000);
      if (!raf) { raf = requestAnimationFrame(tick); }
    }

    function tick(t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (t < rainUntil && t - lastRain > 70) {
        lastRain = t;
        for (var k = 0; k < 3; k++) {
          add(Math.random() * W, -20, { angle: Math.PI / 2, spread: 0.6, speed: 2.5, gravity: 0.05, drag: 0.99, life: 420, shapes: ['heart', 'rect', 'heart'], size: 16 });
        }
      }
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.life++;
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.g;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.flip += 0.12;
        if (p.life > p.max || p.y > H + 40) { parts.splice(i, 1); continue; }
        var fade = 1 - Math.max(0, (p.life - p.max * 0.7) / (p.max * 0.3));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, fade);
        ctx.fillStyle = p.color;
        if (p.shape === 'heart') {
          ctx.scale(p.size, p.size);
          ctx.fill(heart);
        } else if (p.shape === 'rect') {
          ctx.scale(1, Math.cos(p.flip));
          ctx.fillRect(-p.size * 0.3, -p.size * 0.15, p.size * 0.6, p.size * 0.3);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.18, 0, 6.283);
          ctx.fill();
        }
        ctx.restore();
      }
      if (parts.length || t < rainUntil) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
        ctx.clearRect(0, 0, W, H);
      }
    }

    return { burst: burst, rain: rain };
  })();

  // Corazoncitos al tocar la pantalla
  document.addEventListener('click', function (e) {
    if (e.target.closest('button, a, [role="button"], dialog, .lightbox')) { return; }
    fx.burst(e.clientX, e.clientY, { count: 7, speed: 3.2, size: 13, gravity: 0.05, life: 70, shapes: ['heart'] });
  });

  /* ---------- Avisos ---------- */

  var toastEl = $('#toast');
  var toastTimer = 0;
  function toast(msg, ms) {
    if (!toastEl) { return; }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, opt(ms, 3400));
  }

  /* ---------- Música ---------- */

  var audio = $('#audio');
  var musicBtn = $('#music');

  var music = (function () {
    var ok = !!audio;
    var wanted = false;
    var ducked = false;
    var fadeId = 0;
    var MAX_VOL = 0.75;
    var AUDIO_POSITION_KEY = 'cami-audio-position';
    var savedPosition = 0;
    var positionReady = false;
    var positionStorageAvailable = true;

    if (!ok) { return { play: function () {}, pause: function () {}, duck: function () {}, restore: function () {} }; }

    audio.addEventListener('error', function () { ok = false; musicBtn.hidden = true; });

    try {
      savedPosition = Number(sessionStorage.getItem(AUDIO_POSITION_KEY));
      if (!isFinite(savedPosition) || savedPosition < 0) { savedPosition = 0; }
    } catch (e) {
      positionStorageAvailable = false;
      console.warn('No se pudo recuperar la posición de la música.', e);
    }

    function savePosition() {
      if (!positionReady || !positionStorageAvailable || !isFinite(audio.currentTime)) { return; }
      try {
        sessionStorage.setItem(AUDIO_POSITION_KEY, String(audio.currentTime));
      } catch (e) {
        positionStorageAvailable = false;
        console.warn('No se pudo guardar la posición de la música.', e);
      }
    }

    function restorePosition() {
      if (positionReady) { return; }
      if (savedPosition > 0 && isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = Math.min(savedPosition, Math.max(0, audio.duration - 0.1));
      }
      positionReady = true;
    }

    function setUI(on) {
      musicBtn.classList.toggle('is-paused', !on);
      musicBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      musicBtn.setAttribute('aria-label', on ? 'Pausar la música' : 'Reproducir la música');
    }

    if (savedPosition > 0) {
      musicBtn.hidden = false;
      setUI(false);
      toast('Toca el botón de música para continuar la canción.');
    }
    audio.addEventListener('loadedmetadata', restorePosition);
    audio.addEventListener('timeupdate', savePosition);
    audio.addEventListener('pause', savePosition);
    window.addEventListener('pagehide', savePosition);
    if (audio.readyState >= 1) { restorePosition(); }

    // Si la canción salta sola al inicio (el navegador desechó lo descargado al hacer scroll), regresa a donde iba
    var lastTime = 0;
    audio.addEventListener('timeupdate', function () {
      var t = audio.currentTime;
      var dur = audio.duration;
      var nearEnd = isFinite(dur) && dur - lastTime < 3;
      if (wanted && !ducked && lastTime > 3 && t < 1.5 && !nearEnd) {
        try { audio.currentTime = lastTime; } catch (e) { /* sin seek */ }
        return;
      }
      lastTime = t;
    });

    // Descarga la canción completa una sola vez y la reproduce desde memoria
    if (window.fetch && window.URL && URL.createObjectURL) {
      fetch(audio.getAttribute('src'))
        .then(function (r) { return r.ok ? r.blob() : Promise.reject(r.status); })
        .then(function (blob) {
          var url = URL.createObjectURL(blob);
          var playing = !audio.paused;
          var t = audio.currentTime;
          var swap = function () {
            audio.removeEventListener('loadedmetadata', swap);
            if (t > 0) { try { audio.currentTime = t; } catch (e) { /* sin seek */ } }
            lastTime = t;
            if (playing) { audio.play().catch(function () {}); }
          };
          audio.addEventListener('loadedmetadata', swap);
          audio.src = url;
        })
        .catch(function () { /* se queda usando el archivo por red */ });
    }

    function fade(to, ms, done) {
      cancelAnimationFrame(fadeId);
      var from = audio.volume;
      var t0 = performance.now();
      (function step(t) {
        var k = clamp((t - t0) / ms, 0, 1);
        try { audio.volume = from + (to - from) * k; } catch (e) { /* iOS no deja cambiar el volumen */ }
        if (k < 1) { fadeId = requestAnimationFrame(step); } else if (done) { done(); }
      })(t0);
    }

    function start(vol) {
      try { audio.volume = vol; } catch (e) { /* iOS */ }
      return audio.play();
    }

    function play(withToast) {
      if (!ok) { return; }
      wanted = true;
      ducked = false;
      var onPlay = function () {
        musicBtn.hidden = false;
        setUI(true);
        fade(MAX_VOL, 2200);
        if (withToast) { toast('♪ Bendita tu luz · Maná'); }
      };
      var pr = start(0);
      if (pr && typeof pr.then === 'function') {
        pr.then(onPlay).catch(function () {
          if (ok) { wanted = false; musicBtn.hidden = false; setUI(false); }
        });
      } else {
        onPlay();
      }
    }

    function pause() {
      wanted = false;
      setUI(false);
      fade(0, 500, function () { audio.pause(); });
    }

    function duck() {
      if (wanted && !audio.paused) {
        ducked = true;
        fade(0, 600, function () { audio.pause(); });
      }
    }

    function restore() {
      if (!ducked) { return; }
      ducked = false;
      var pr = start(0);
      if (pr && typeof pr.catch === 'function') { pr.catch(function () {}); }
      fade(MAX_VOL, 1500);
    }

    musicBtn.addEventListener('click', function () {
      if (wanted && !audio.paused && !ducked) { pause(); } else { play(false); }
    });

    return { play: play, pause: pause, duck: duck, restore: restore };
  })();

  /* ---------- Portada: intro y botón "Empieza aquí" ---------- */

  var startBtn = $('#start');
  var started = false;

  function startFits() {
    if (!startBtn) { return false; }
    var r = startBtn.getBoundingClientRect();
    return window.innerHeight >= 500 && r.bottom > 0 && r.bottom <= window.innerHeight;
  }

  // Bloquea el scroll hasta tocar "Empieza aquí" (así arranca la música), solo si el botón se ve completo.
  if (startBtn && !resumeY && startFits()) { body.classList.add('is-locked'); }

  function unlockIfNeeded() {
    if (!started && !startFits()) { body.classList.remove('is-locked'); }
  }

  function resumeAfterReload() {
    if (resumeY > 0) {
      started = true;
      body.classList.remove('is-locked');
      window.scrollTo(0, Math.min(resumeY, root.scrollHeight - window.innerHeight));
      // La música no puede arrancar sola tras recargar: se deja el botón listo para tocarlo
      if (audio && musicBtn && audio.paused) {
        musicBtn.hidden = false;
        musicBtn.classList.add('is-paused');
        musicBtn.setAttribute('aria-pressed', 'false');
        musicBtn.setAttribute('aria-label', 'Reproducir la música');
      }
    }
    canSave = true;
  }

  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1800); })]).then(function () {
    requestAnimationFrame(function () {
      body.classList.add('is-ready');
      measure();
      resumeAfterReload();
      update();
      unlockIfNeeded();
    });
  });
  window.addEventListener('resize', unlockIfNeeded);

  if (startBtn) {
    startBtn.addEventListener('click', function () {
      var r = startBtn.getBoundingClientRect();
      fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 26, speed: 7, size: 15, shapes: ['heart'] });
      if (!started) {
        started = true;
        body.classList.remove('is-locked');
        music.play(true);
      }
      setTimeout(function () {
        var carta = $('#carta');
        if (carta) { carta.scrollIntoView({ behavior: smooth }); }
      }, 380);
    });
  }

  /* ---------- Fotos polaroid en grande ---------- */

  var lightbox = $('#lightbox');
  var lbImg = $('img', lightbox);
  var lbCap = $('figcaption', lightbox);
  var lbClose = $('.lightbox__close', lightbox);
  var lastFocus = null;

  function openLightbox(fig) {
    var img = $('img', fig);
    var cap = $('figcaption', fig);
    lastFocus = fig;
    lbImg.src = img.currentSrc || img.src;
    lbImg.alt = img.alt;
    lbCap.textContent = cap ? cap.textContent : '';
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    body.classList.add('has-modal');
    lbClose.focus();
  }

  function closeLightbox() {
    if (!lightbox.classList.contains('open')) { return; }
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    body.classList.remove('has-modal');
    if (lastFocus) { lastFocus.focus({ preventScroll: true }); }
  }

  $$('.polaroid').forEach(function (fig) {
    fig.addEventListener('click', function () { openLightbox(fig); });
    fig.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(fig); }
    });
  });
  lightbox.addEventListener('click', closeLightbox);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeLightbox(); }
  });

  /* ---------- Carta completa ---------- */

  var letter = $('#letter');

  function openLetter() {
    if (!letter) { return; }
    if (typeof letter.showModal === 'function') { letter.showModal(); } else { letter.setAttribute('open', ''); }
    body.classList.add('has-modal');
    $('.letter__scroll', letter).scrollTop = 0;
  }

  function closeLetter() {
    if (!letter) { return; }
    if (typeof letter.close === 'function') { letter.close(); } else { letter.removeAttribute('open'); }
    body.classList.remove('has-modal');
  }

  if (letter) {
    letter.addEventListener('close', function () { body.classList.remove('has-modal'); });
    letter.addEventListener('click', function (e) { if (e.target === letter) { closeLetter(); } });
    $('#letterClose').addEventListener('click', closeLetter);
  }
  $('#openLetter').addEventListener('click', openLetter);
  $('#again').addEventListener('click', function () { window.scrollTo({ top: 0, behavior: smooth }); });

  /* ---------- Sorpresa: regalo, pastel y velas ---------- */

  var gift = $('#gift');
  var giftStage = $('#giftStage');
  var cakeStage = $('#cakeStage');
  var wish = $('#wish');
  var candles = $$('.candle');
  var micBtn = $('#micBtn');
  var micStatus = $('#micStatus');
  var mic = null;
  var celebrated = false;

  function nextFrame(fn) { requestAnimationFrame(function () { requestAnimationFrame(fn); }); }

  gift.addEventListener('click', function () {
    if (gift.classList.contains('open')) { return; }
    gift.classList.add('open');
    var r = gift.getBoundingClientRect();
    fx.burst(r.left + r.width / 2, r.top + r.height * 0.35, { count: 60, shapes: ['rect', 'heart', 'dot'], speed: 11, size: 12, angle: -Math.PI / 2, spread: Math.PI });
    setTimeout(function () {
      giftStage.hidden = true;
      cakeStage.hidden = false;
      nextFrame(function () { cakeStage.classList.add('show'); });
      cakeStage.scrollIntoView({ behavior: smooth, block: 'center' });
    }, 750);
  });

  function blowOut(c) {
    if (c.classList.contains('out')) { return; }
    c.classList.remove('wind');
    c.classList.add('out');
    c.setAttribute('aria-label', 'Vela apagada');
    var r = c.getBoundingClientRect();
    fx.burst(r.left + r.width / 2, r.top + 12, { count: 8, speed: 2.5, size: 9, gravity: -0.03, life: 60, shapes: ['dot'] });
    var allOut = candles.every(function (x) { return x.classList.contains('out'); });
    if (allOut) { setTimeout(celebrate, 650); }
  }

  candles.forEach(function (c) {
    c.addEventListener('click', function () { blowOut(c); });
  });

  function stopMic() {
    if (!mic) { return; }
    cancelAnimationFrame(mic.raf);
    mic.stream.getTracks().forEach(function (t) { t.stop(); });
    if (mic.ac && mic.ac.close) { mic.ac.close(); }
    mic = null;
    micBtn.classList.remove('is-listening');
  }

  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !AudioCtx) {
    micBtn.hidden = true;
  }

  micBtn.addEventListener('click', function () {
    if (mic || celebrated) { return; }
    micStatus.textContent = 'Dale permiso al micrófono y sopla fuerte 🌬️';
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } })
      .then(function (stream) {
        var ac = new AudioCtx();
        if (ac.state === 'suspended' && ac.resume) { ac.resume(); }
        var src = ac.createMediaStreamSource(stream);
        var an = ac.createAnalyser();
        an.fftSize = 1024;
        src.connect(an);
        var buf = new Uint8Array(an.fftSize);
        var loud = 0;
        mic = { stream: stream, ac: ac, raf: 0 };
        music.duck();
        micBtn.classList.add('is-listening');
        micStatus.textContent = 'Te escucho… ¡sopla! 🌬️';

        (function listen() {
          if (!mic) { return; }
          an.getByteTimeDomainData(buf);
          var sum = 0;
          for (var i = 0; i < buf.length; i++) {
            var v = (buf[i] - 128) / 128;
            sum += v * v;
          }
          var rms = Math.sqrt(sum / buf.length);
          var lit = candles.filter(function (c) { return !c.classList.contains('out'); });
          lit.forEach(function (c) { c.classList.toggle('wind', rms > 0.05); });
          loud = rms > 0.13 ? loud + 1 : Math.max(0, loud - 2);
          if (loud > 7 && lit.length) {
            blowOut(lit[0]);
            loud = 2;
          }
          mic.raf = requestAnimationFrame(listen);
        })();
      })
      .catch(function () {
        micStatus.textContent = 'No pude usar el micrófono, pero puedes tocar las velitas 😉';
      });
  });

  function celebrate() {
    if (celebrated) { return; }
    celebrated = true;
    stopMic();
    music.restore();
    cakeStage.classList.add('done');
    micStatus.textContent = '';
    var r = $('#cake').getBoundingClientRect();
    fx.burst(r.left + r.width / 2, r.top + r.height * 0.3, {
      count: reduceMotion ? 40 : 140, shapes: ['rect', 'rect', 'heart', 'dot'],
      speed: 14, gravity: 0.25, size: 14, life: 150, angle: -Math.PI / 2, spread: Math.PI * 1.1
    });
    if (!reduceMotion) { fx.rain(5500); }
    wish.hidden = false;
    nextFrame(function () { wish.classList.add('show'); });
    setTimeout(function () { wish.scrollIntoView({ behavior: smooth, block: 'center' }); }, 900);
  }
})();
