(() => {
  'use strict';

  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const rand = (a, b) => a + Math.random() * (b - a);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer  = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* =========================================================
     1) PHILIPPINES MAP (simplified outlines, [longitude, latitude])
     ========================================================= */
  const SCALE = 52, LON0 = 116.5, LAT0 = 19.5, PAD_X = 7, PAD_Y = 5;
  const project = ([lon, lat]) => [(lon - LON0) * SCALE + PAD_X, (LAT0 - lat) * SCALE + PAD_Y];

  const ISLANDS = {
    luzon: [[120.4,18.5],[121.0,18.6],[122.0,18.5],[122.3,17.5],[122.2,16.4],[121.6,15.6],[121.6,14.6],[122.0,14.2],[122.6,14.3],[123.2,13.9],[124.1,12.6],[123.7,12.6],[123.3,13.0],[122.6,13.6],[121.9,13.9],[121.0,13.7],[120.6,14.0],[120.6,14.6],[120.0,14.8],[119.9,15.8],[120.3,16.2],[120.4,17.3]],
    mindoro: [[120.4,13.5],[121.4,13.5],[121.5,12.7],[121.0,12.2],[120.7,12.4],[120.3,13.0]],
    palawan: [[117.2,8.35],[117.6,8.9],[118.5,9.8],[119.4,10.8],[119.9,11.35],[120.2,11.3],[119.7,10.4],[118.9,9.3],[118.0,8.5],[117.5,8.2]],
    panay: [[121.9,11.9],[122.6,11.6],[123.1,11.5],[122.8,10.7],[122.5,10.4],[122.0,10.5],[121.9,11.0]],
    negros: [[122.5,10.8],[123.4,10.9],[123.5,10.0],[123.2,9.3],[123.1,9.0],[122.7,9.8],[122.5,10.4]],
    masbate: [[123.2,12.5],[123.8,12.3],[123.7,11.9],[123.2,11.9]],
    cebu: [[123.95,11.25],[124.05,11.1],[124.0,10.4],[123.6,9.5],[123.35,9.5],[123.7,10.3],[123.75,10.9]],
    bohol: [[123.8,9.7],[124.1,9.9],[124.5,9.95],[124.6,9.7],[124.2,9.6]],
    leyte: [[124.3,11.5],[125.0,11.2],[125.0,10.3],[125.2,10.0],[124.8,10.0],[124.5,10.8],[124.3,11.1]],
    samar: [[124.3,12.6],[125.3,12.5],[125.7,11.5],[125.0,10.8],[125.0,11.3],[124.7,11.8],[124.3,11.9]],
    catanduanes: [[124.0,13.9],[124.4,13.9],[124.3,13.6],[124.0,13.6]],
    basilan: [[121.9,6.7],[122.3,6.7],[122.3,6.4],[121.9,6.4]],
    mindanao: [[122.0,7.0],[122.1,7.9],[122.9,8.2],[123.3,8.6],[123.9,8.5],[124.5,8.6],[125.1,9.2],[125.5,9.8],[126.0,9.3],[126.3,8.5],[126.5,7.6],[126.4,7.0],[125.7,7.0],[125.5,6.6],[125.4,5.9],[124.8,6.1],[124.2,6.5],[123.7,7.3],[122.9,7.0]]
  };
  const LABELS = [
    { text: 'LUZON',    at: [121.0, 16.9] },
    { text: 'VISAYAS',  at: [121.0, 10.9] },
    { text: 'MINDANAO', at: [124.0, 7.6] }
  ];
  const DAVAO = [125.61, 7.07];
  const CEBU  = [123.89, 10.31];

  // Smooth closed curve through points (Catmull-Rom -> Bezier)
  function smooth(points) {
    const p = points.map(project), n = p.length, t = 0.18, f = v => v.toFixed(1);
    let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
      const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
      const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
      d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d + 'Z';
  }

  /* =========================================================
     2) INTRO ANIMATION
     ========================================================= */
  const intro   = $('#intro');
  const status  = $('#introStatus');
  const enter   = $('#introEnter');
  const plane   = $('#plane');
  const route   = $('#routePath');
  const trail   = $('#trailPath');
  const DURATION = 4800;           // flight time in ms (change me)
  let token = 0, pathLen = 0, startPt, endPt;


  function buildMap() {
    const islands = $('#islands'), labels = $('#labels'), pins = $('#pins');

    // surf glow under every island, then the islands themselves
    Object.values(ISLANDS).forEach(pts => {
      svgEl('path', { d: smooth(pts), class: 'surf', style: `animation-delay:${(-rand(0, 3)).toFixed(1)}s` }, islands);
    });
    Object.entries(ISLANDS).forEach(([name, pts]) => {
      svgEl('path', { d: smooth(pts), class: 'island' + (name === 'cebu' ? ' is-cebu' : '') }, islands);
    });
    LABELS.forEach(l => {
      const [x, y] = project(l.at);
      svgEl('text', { x, y, class: 'region-label', 'text-anchor': 'middle' }, labels).textContent = l.text;
    });

    startPt = project(DAVAO);
    endPt = project(CEBU);

    const addPin = ([x, y], text, anchor, dest) => {
      const g = svgEl('g', { class: 'pin' + (dest ? ' pin--dest' : '') }, pins);
      svgEl('circle', { cx: x, cy: y, r: 9, class: 'ring' }, g);
      svgEl('circle', { cx: x, cy: y, r: 9, class: 'ring ring--2' }, g);
      svgEl('circle', { cx: x, cy: y, r: 4.5, class: 'dot' }, g);
      svgEl('text', { x: x + (anchor === 'start' ? 12 : -12), y: y + 4, 'text-anchor': anchor, class: 'pin-label' }, g).textContent = text;
    };
    addPin(startPt, 'DAVAO', 'start', false);
    addPin(endPt, 'CEBU', 'end', true);

    // location marker that drops onto Cebu when the plane lands
    const mk = svgEl('g', { class: 'marker', transform: `translate(${endPt[0].toFixed(1)} ${(endPt[1] - 5).toFixed(1)})` }, pins);
    const mi = svgEl('g', { class: 'marker__in' }, mk);
    svgEl('path', { d: 'M0 0 C-3 -8 -12 -13 -12 -23 A12 12 0 1 1 12 -23 C12 -13 3 -8 0 0 Z', class: 'marker__body' }, mi);
    svgEl('circle', { cx: 0, cy: -23, r: 4.6, fill: '#fff' }, mi);

    // curved flight path
    const [sx, sy] = startPt, [ex, ey] = endPt;
    const mx = (sx + ex) / 2, my = (sy + ey) / 2;
    const dx = ex - sx, dy = ey - sy, len = Math.hypot(dx, dy);
    const cx = mx + (-dy / len) * len * 0.22;
    const cy = my + (dx / len) * len * 0.22;
    const d = `M${sx} ${sy} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex} ${ey}`;
    route.setAttribute('d', d);
    trail.setAttribute('d', d);
    pathLen = trail.getTotalLength();
  }

  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);


  function drawPlane(e) {
    const clamp = v => Math.max(0, Math.min(pathLen, v));
    const p  = trail.getPointAtLength(clamp(pathLen * e));
    const a  = trail.getPointAtLength(clamp(pathLen * e - pathLen * 0.01));
    const b  = trail.getPointAtLength(clamp(pathLen * e + pathLen * 0.01));
    const bank = reduceMotion ? 0 : Math.sin(e * 26) * 4;               // gentle wobble in the air
    const deg = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90 + bank;
    const scale = 1 + 0.45 * Math.sin(Math.PI * e);                    // grows mid-flight = "altitude"
    plane.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${scale.toFixed(2)})`);
    trail.style.strokeDashoffset = pathLen * (1 - e);
  }

  function resetIntro() {
    intro.classList.remove('arrived', 'is-leaving', 'is-hidden');
    trail.style.strokeDasharray = pathLen;
    trail.style.strokeDashoffset = pathLen;
    plane.style.opacity = 1;
    enter.hidden = true;
    status.textContent = 'Preparing for take-off…';
    drawPlane(0);
  }

  function playIntro() {
    const my = ++token;
    document.body.classList.add('is-locked');
    resetIntro();
    if (reduceMotion) { drawPlane(1); arrive(my); return; }

    setTimeout(() => {
      if (my !== token) return;
      status.textContent = 'In the air…';
      const t0 = performance.now();
      const step = now => {
        if (my !== token) return;
        const t = Math.min((now - t0) / DURATION, 1);
        drawPlane(ease(t));
        if (t < 1) requestAnimationFrame(step); else arrive(my);
      };
      requestAnimationFrame(step);
    }, 900);
  }

  function arrive(my) {
    if (my !== token) return;
    intro.classList.add('arrived');
    plane.style.opacity = 0;
    status.textContent = 'Welcome to Cebu! Maayong adlaw!';
    enter.hidden = false;
  }

  function finishIntro() {
    token++;
    intro.classList.add('is-leaving');
    document.body.classList.remove('is-locked');
    window.scrollTo(0, 0);
    setTimeout(() => intro.classList.add('is-hidden'), 1150);
  }

  buildMap();
  playIntro();
  $('#introSkip').addEventListener('click', finishIntro);
  enter.addEventListener('click', finishIntro);
  $('#replay').addEventListener('click', () => { window.scrollTo(0, 0); playIntro(); });

  /* =========================================================
     3) HEADER, PROGRESS BAR + FLYING PLANE, ACTIVE LINK, MENU
     ========================================================= */
  const header = $('#siteHeader'), progress = $('#progress');
  const progressPlane = $('#progressPlane'), toTop = $('#toTop');
  const dayNums = $$('.day__num');

  const onScroll = () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    const ratio = max > 0 ? h.scrollTop / max : 0;
    progress.style.transform = `scaleX(${ratio})`;
    if (progressPlane) progressPlane.style.transform = `translateX(${(ratio * (h.clientWidth - 22)).toFixed(1)}px)`;
    header.classList.toggle('scrolled', h.scrollTop > 10);
    if (toTop) toTop.classList.toggle('show', h.scrollTop > 700 && intro.classList.contains('is-hidden'));

    // big day numbers drift slowly as you scroll
    if (!reduceMotion) {
      const vh = innerHeight;
      dayNums.forEach(n => {
        const r = n.getBoundingClientRect();
        if (r.bottom < -120 || r.top > vh + 120) return;
        n.style.setProperty('--py', (((r.top + r.height / 2 - vh / 2) / vh) * -40).toFixed(1) + 'px');
      });
    }
  };
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { onScroll(); ticking = false; });
  }, { passive: true });
  onScroll();

  if (toTop) toTop.addEventListener('click', () => {
    toTop.classList.add('fly');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => toTop.classList.remove('fly'), 900);
  });

  const links = $$('.nav__links a');
  const sectionObs = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
      }
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  $$('main section[id]').forEach(s => sectionObs.observe(s));

  const toggle = $('#navToggle'), navLinks = $('#navLinks');
  toggle.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
  links.forEach(a => a.addEventListener('click', () => {
    navLinks.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }));

  /* =========================================================
     4) REVEAL ON SCROLL (+ little surprises when things appear)
     ========================================================= */
  const counters = $$('[data-count]');
  counters.forEach(n => {
    const key = n.dataset.count;
    const target = key === 'days' ? $$('.day').length : key === 'stops' ? $$('.stop').length : Number(key) || 0;
    n.dataset.target = target;
    n.textContent = reduceMotion ? target : '0';
  });
  function runCounter(n) {
    const target = Number(n.dataset.target) || 0;
    const t0 = performance.now(), dur = 1100;
    const tick = now => {
      const t = Math.min((now - t0) / dur, 1);
      n.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  const countObs = new IntersectionObserver((entries, obs) => {
    entries.forEach(en => { if (en.isIntersecting) { if (!reduceMotion) runCounter(en.target); obs.unobserve(en.target); } });
  }, { threshold: 0.6 });

  const revealObs = new IntersectionObserver((entries, obs) => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target;
      el.classList.add('in');
      obs.unobserve(el);
    });
  }, { threshold: 0.12 });

  const portfolio = $('main');
  $$('.stops').forEach(group => Array.from(group.children).forEach((el, i) => el.style.setProperty('--motion-delay', `${Math.min(i, 3) * 110}ms`)));
  function startPortfolioMotion() {
    portfolio.classList.add('motion-ready');
    $$('.reveal').forEach(el => revealObs.observe(el));
    $('.journey').classList.add('reveal');
    revealObs.observe($('.journey'));
    counters.forEach(n => countObs.observe(n));
  }
  if (intro.classList.contains('is-hidden')) startPortfolioMotion();
  else {
    const watchIntro = new MutationObserver(() => {
      if (intro.classList.contains('is-hidden')) {
        startPortfolioMotion();
        onScroll();
        watchIntro.disconnect();
      }
    });
    watchIntro.observe(intro, { attributes: true, attributeFilter: ['class'] });
  }

  /* =========================================================
     5) PHOTO PLACEHOLDERS (shown automatically if file missing)
     ========================================================= */
  $$('.media img').forEach(img => {
    const wrap = img.closest('.media');
    const markMissing = () => { wrap.classList.add('missing'); wrap.dataset.hint = img.getAttribute('src'); };
    img.addEventListener('error', markMissing);
    img.addEventListener('load', () => wrap.classList.remove('missing'));
    if (img.complete && img.naturalWidth === 0) markMissing();
  });

  /* =========================================================
     6) GALLERY FILTER (photos pop in one by one)
     ========================================================= */
  $$('.filter').forEach(btn => btn.addEventListener('click', () => {
    $$('.filter').forEach(b => b.classList.toggle('active', b === btn));
    const f = btn.dataset.filter;
    let n = 0;
    $$('.shot').forEach(s => {
      const hide = f !== 'all' && s.dataset.cat !== f;
      s.hidden = hide;
      if (!hide) s.style.setProperty('--i', n++);
    });
  }));


  /* CERTIFICATE VIEWER */
  const certificateViewer = $('#certificateViewer');
  const openCertificate = $('#openCertificate');
  const closeCertificate = $('#closeCertificate');
  const hideCertificate = () => {
    certificateViewer.hidden = true;
    document.body.classList.remove('is-locked');
    openCertificate.focus();
  };
  openCertificate.addEventListener('click', () => {
    certificateViewer.hidden = false;
    document.body.classList.add('is-locked');
    closeCertificate.focus();
  });
  closeCertificate.addEventListener('click', hideCertificate);
  certificateViewer.addEventListener('click', e => {
    if (e.target === certificateViewer) hideCertificate();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !certificateViewer.hidden) hideCertificate();
  });

  /* =========================================================
     7) LIGHTBOX (click, arrow keys, or swipe)
     ========================================================= */
  const lb = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCap');
  let list = [], idx = 0;

  const visibleImgs = () => $$('[data-lightbox] img').filter(i => {
    const w = i.closest('.media');
    return !w.classList.contains('missing') && w.offsetParent !== null;
  });
  const show = () => {
    const img = list[idx];
    lbImg.src = img.currentSrc || img.src;
    lbImg.alt = img.alt;
    lbCap.textContent = img.alt;
  };
  const openLb = () => { show(); lb.hidden = false; document.body.classList.add('is-locked'); };
  const closeLb = () => { lb.hidden = true; document.body.classList.remove('is-locked'); };
  const step = d => { idx = (idx + d + list.length) % list.length; show(); };

  document.addEventListener('click', e => {
    const wrap = e.target.closest('[data-lightbox]');
    if (!wrap || wrap.classList.contains('missing')) return;
    list = visibleImgs();
    idx = list.indexOf($('img', wrap));
    if (idx > -1) openLb();
  });
  $('#lbClose').addEventListener('click', closeLb);
  $('#lbPrev').addEventListener('click', () => step(-1));
  $('#lbNext').addEventListener('click', () => step(1));
  lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
  let touchX = null;
  lb.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
  });
  document.addEventListener('keydown', e => {
    if (!lb.hidden) {
      if (e.key === 'Escape') closeLb();
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    } else if (e.key === 'Escape' && !intro.classList.contains('is-hidden')) {
      finishIntro();
    }
  });


  /* =========================================================
     9) FUN STUFF
     ========================================================= */

  // 9a) Passport stamp on every stop (built from the stop number + day automatically)
  $$('.stop').forEach((stop, i) => {
    const host = $('.stop__body', stop);
    if (!host) return;
    const day = stop.closest('.day');
    const dayEl = day && $('.day__num', day);
    const dayNo = dayEl ? parseInt(dayEl.textContent, 10) : '';
    const noEl = $('.stop__no', stop);
    const no = String(((noEl && noEl.textContent.match(/\d+/)) || [i + 1])[0]).padStart(2, '0');
    const first = !stop.classList.contains('stop--right');
    const rot = first ? -12 : 11;
    const el = document.createElement('div');
    el.className = 'stamp';
    el.type = 'button';
    el.setAttribute('aria-label', `Collect passport stamp for day ${dayNo}, stop ${no}`);
    el.dataset.rot = rot;
    el.style.setProperty('--rot', rot + 'deg');
    el.title = 'Click to collect this passport stamp';
    el.innerHTML =
      `<svg viewBox="0 0 100 100" aria-hidden="true">
         <defs><path id="arc${i}" d="M50,50 m-37,0 a37,37 0 1,1 74,0 a37,37 0 1,1 -74,0"/></defs>
         <circle cx="50" cy="50" r="47" class="s-bg"/>
         <circle cx="50" cy="50" r="46" class="s-ring"/>
         <circle cx="50" cy="50" r="29" class="s-ring s-ring--thin"/>
         <text class="s-arc"><textPath href="#arc${i}" textLength="228" lengthAdjust="spacing">CEBU EDUC TOUR • DAY ${dayNo} •</textPath></text>
         <text x="50" y="54" class="s-num">${no}</text>
         <text x="50" y="66" class="s-sub">STOP</text>
       </svg>`;
    host.appendChild(el);
  });

  // 9b) Click a stamp and it thumps
  document.addEventListener('click', e => {
    const t = e.target.closest('.stamp');
    if (!t) return;
    t.classList.toggle('is-collected');
    t.setAttribute('aria-pressed', String(t.classList.contains('is-collected')));
    const rot = parseFloat(t.dataset.rot) || 0;
    if (t.animate && !reduceMotion) {
      t.animate([
        { transform: `rotate(${rot}deg) scale(1)` },
        { transform: `rotate(${rot - 10}deg) scale(1.2)`, offset: 0.3 },
        { transform: `rotate(${rot + 7}deg) scale(0.95)`, offset: 0.6 },
        { transform: `rotate(${rot}deg) scale(1)` }
      ], { duration: 480, easing: 'ease-out' });
    }
  });

  // 9c) Rotating word in the hero
  const rotor = $('[data-rotor]');
  if (rotor && !reduceMotion) {
    const words = (rotor.dataset.words || '').split(',').map(w => w.trim()).filter(Boolean);
    if (words.length > 1) {
      let wi = 0;
      setInterval(() => {
        if (document.hidden) return;
        rotor.classList.add('is-out');
        setTimeout(() => {
          wi = (wi + 1) % words.length;
          rotor.textContent = words[wi];
          rotor.classList.remove('is-out');
          rotor.classList.add('is-pre');
          void rotor.offsetWidth;
          rotor.classList.remove('is-pre');
        }, 320);
      }, 2300);
    }
  }

  // 9d) Hero stickers follow the mouse a little (parallax)
  const hero = $('.hero');
  if (hero && finePointer && !reduceMotion) {
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      hero.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });
  }

  // 9e) Cards and photos tilt towards the mouse
  if (finePointer && !reduceMotion) {
    $$('.jcard').forEach(el => {
      const isCard = el.classList.contains('jcard');
      el.addEventListener('pointerenter', () => el.classList.add('is-tilting'));
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg)${isCard ? ' translateY(-6px)' : ''}`;
      });
      el.addEventListener('pointerleave', () => {
        el.classList.remove('is-tilting');
        el.style.transform = '';
      });
    });
  }

  // 9f) Closing quote: words fade in one after another
  const quote = $('.closing blockquote');
  if (quote) {
    const words = quote.textContent.trim().split(/\s+/);
    quote.textContent = '';
    words.forEach((w, i) => {
      const s = document.createElement('span');
      s.className = 'w';
      s.style.setProperty('--i', i);
      s.textContent = w;
      quote.appendChild(s);
      if (i < words.length - 1) quote.appendChild(document.createTextNode(' '));
    });
  }



  /* footer year */
  $('#year').textContent = new Date().getFullYear();
})();
