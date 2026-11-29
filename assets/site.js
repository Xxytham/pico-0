(() => {
  'use strict';

  const doc = document.documentElement;
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const reduce = () => reduceMQ.matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- Load-in ---------- */
  requestAnimationFrame(() => requestAnimationFrame(() => doc.classList.add('is-loaded')));

  /* ---------- Theme toggle (circular reveal) ---------- */
  const themeBtn = $('[data-theme-toggle]');
  const themeMeta = $('meta[name="theme-color"]');
  const syncTheme = () => {
    const light = doc.dataset.theme === 'light';
    if (themeBtn) themeBtn.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
    if (themeMeta) themeMeta.content = light ? '#f2f1ec' : '#0b0b0b';
  };
  syncTheme();

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = doc.dataset.theme === 'light' ? 'dark' : 'light';
      const apply = () => {
        doc.dataset.theme = next;
        try { localStorage.setItem('theme', next); } catch (e) { /* storage blocked */ }
        syncTheme();
        document.dispatchEvent(new CustomEvent('themechange'));
      };
      if (!document.startViewTransition || reduce()) { apply(); return; }
      const r = themeBtn.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      doc.classList.add('theme-vt');
      const t = document.startViewTransition(apply);
      t.ready.then(() => {
        doc.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          { duration: 700, easing: 'cubic-bezier(.7,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(() => {});
      t.finished.finally(() => doc.classList.remove('theme-vt'));
    });
  }

  /* ---------- Header + progress ---------- */
  const header = $('.site-header');
  const bar = $('.progress span');
  let lastY = scrollY;
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const y = scrollY;
    if (header) {
      header.classList.toggle('is-scrolled', y > 8);
      if (!doc.classList.contains('menu-open')) {
        if (y > lastY + 4 && y > 260) header.classList.add('is-hidden');
        else if (y < lastY - 4 || y < 260) header.classList.remove('is-hidden');
      }
    }
    if (bar) {
      const max = doc.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    }
    lastY = y;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();
  if (header) header.addEventListener('focusin', () => header.classList.remove('is-hidden'));

  /* ---------- Menu overlay ---------- */
  const menu = $('#menu');
  const menuBtn = $('.menu-toggle');
  const menuLabel = $('.menu-label');
  const setMenu = (open) => {
    if (!menu || !menuBtn) return;
    doc.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    if (menuLabel) menuLabel.textContent = open ? 'Close' : 'Menu';
    if (open) {
      menu.removeAttribute('inert');
      menu.setAttribute('aria-hidden', 'false');
      if (header) header.classList.remove('is-hidden');
    } else {
      menu.setAttribute('inert', '');
      menu.setAttribute('aria-hidden', 'true');
    }
  };
  if (menuBtn) menuBtn.addEventListener('click', () => setMenu(!doc.classList.contains('menu-open')));
  if (menu) menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && doc.classList.contains('menu-open')) { setMenu(false); menuBtn && menuBtn.focus(); }
  });
  // Coming back via the back button: make sure the menu is closed.
  addEventListener('pageshow', () => setMenu(false));

  /* ---------- Scroll reveals ---------- */
  const reveals = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduce()) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- Count-up numbers ---------- */
  const counters = $$('[data-count]');
  if (counters.length && 'IntersectionObserver' in window && !reduce()) {
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const run = (el) => {
      const target = Number(el.dataset.count);
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / 1200);
        el.textContent = Math.round(target * ease(p)).toString();
        if (p < 1) requestAnimationFrame(step);
      };
      el.textContent = '0';
      requestAnimationFrame(step);
    };
    const cio = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { run(en.target); cio.unobserve(en.target); } });
    }, { threshold: .6 });
    counters.forEach((el) => cio.observe(el));
  }

  /* ---------- Hero: breadboard dots that light up near the cursor ---------- */
  const canvas = $('[data-dots]');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const hero = canvas.parentElement;
    const GAP = 28;
    const RADIUS = 200;
    let w = 0, h = 0;
    let mx = 0, my = 0, tx = 0, ty = 0, power = 0, target = 0;
    let raf = 0;
    let dotColor = '#262624';
    let glow = '228,255,58';
    const interactive = finePointer && !reduce();

    const readColors = () => {
      const cs = getComputedStyle(doc);
      dotColor = cs.getPropertyValue('--dot').trim() || dotColor;
      glow = cs.getPropertyValue('--glow').trim() || glow;
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const cols = Math.ceil(w / GAP) + 1;
      const rows = Math.ceil(h / GAP) + 1;
      const ox = (w - (cols - 1) * GAP) / 2;
      const oy = (h - (rows - 1) * GAP) / 2;
      for (let r = 0; r < rows; r++) {
        const y = oy + r * GAP;
        for (let c = 0; c < cols; c++) {
          const x = ox + c * GAP;
          const d = Math.hypot(x - mx, y - my);
          const k = power * Math.max(0, 1 - d / RADIUS);
          if (k < .03) {
            ctx.fillStyle = dotColor;
            ctx.fillRect(x - 1.25, y - 1.25, 2.5, 2.5);
          } else {
            const s = 2.5 + k * k * 4.5;
            ctx.fillStyle = `rgba(${glow},${(.2 + .8 * k).toFixed(3)})`;
            ctx.fillRect(x - s / 2, y - s / 2, s, s);
          }
        }
      }
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!interactive) { mx = tx = w * .78; my = ty = h * .34; power = target = .9; }
      draw();
    };

    const loop = () => {
      mx += (tx - mx) * .16;
      my += (ty - my) * .16;
      power += (target - power) * .08;
      draw();
      if (Math.abs(tx - mx) > .4 || Math.abs(ty - my) > .4 || Math.abs(target - power) > .005) {
        raf = requestAnimationFrame(loop);
      } else { raf = 0; }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

    readColors();
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else addEventListener('resize', resize);
    document.addEventListener('themechange', () => { readColors(); draw(); });

    if (interactive) {
      hero.addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect();
        tx = e.clientX - r.left;
        ty = e.clientY - r.top;
        if (power < .02) { mx = tx; my = ty; }
        target = 1;
        kick();
      });
      hero.addEventListener('pointerleave', () => { target = 0; kick(); });
    }
  }

  /* ---------- Project list: preview that follows the cursor ---------- */
  const list = $('[data-project-list]');
  const preview = $('.preview');
  if (list && preview && finePointer) {
    const imgs = $$('img', preview);
    const rows = $$('.row', list);
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, shown = false;
    const smooth = reduce() ? 1 : .14;
    const tick = () => {
      const dx = tx - x;
      x += dx * smooth;
      y += (ty - y) * smooth;
      const rot = reduce() ? 0 : Math.max(-9, Math.min(9, dx * .06));
      preview.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${rot.toFixed(2)}deg)`;
      if (Math.abs(dx) > .2 || Math.abs(ty - y) > .2) raf = requestAnimationFrame(tick);
      else raf = 0;
    };
    list.addEventListener('pointermove', (e) => {
      tx = e.clientX; ty = e.clientY;
      if (!shown) { x = tx; y = ty; }
      if (!raf) raf = requestAnimationFrame(tick);
    });
    rows.forEach((row, i) => {
      row.addEventListener('pointerenter', () => {
        imgs.forEach((im, j) => im.classList.toggle('is-active', j === i));
        preview.classList.add('is-visible');
        shown = true;
      });
    });
    list.addEventListener('pointerleave', () => { preview.classList.remove('is-visible'); shown = false; });
    addEventListener('scroll', () => { if (shown && !list.matches(':hover')) { preview.classList.remove('is-visible'); shown = false; } }, { passive: true });
  }

  /* ---------- Table of contents: highlight current section ---------- */
  const tocLinks = $$('[data-toc] a');
  if (tocLinks.length && 'IntersectionObserver' in window) {
    const map = new Map();
    tocLinks.forEach((a) => {
      const id = decodeURIComponent(a.hash.slice(1));
      const s = document.getElementById(id);
      if (s) map.set(s, a);
    });
    const setActive = (a) => tocLinks.forEach((l) => l.classList.toggle('is-active', l === a));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) setActive(map.get(en.target)); });
    }, { rootMargin: '-30% 0px -65% 0px', threshold: 0 });
    map.forEach((_, s) => spy.observe(s));
  }

  /* ---------- Code blocks: copy + expand ---------- */
  $$('.code').forEach((block) => {
    const copy = $('.copy', block);
    const code = $('code', block);
    if (copy && code) {
      copy.addEventListener('click', async () => {
        const text = code.textContent;
        try {
          await navigator.clipboard.writeText(text);
          copy.textContent = 'Copied ✓';
        } catch (e) {
          const range = document.createRange();
          range.selectNodeContents(code);
          const sel = getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
          copy.textContent = 'Selected';
        }
        setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
      });
    }
    const more = $('.code-more', block);
    if (more) {
      more.addEventListener('click', () => {
        const open = block.classList.toggle('is-open');
        more.setAttribute('aria-expanded', String(open));
        more.textContent = open ? 'Show less ↑' : `Show all ${more.dataset.lines} lines ↓`;
        if (!open) block.scrollIntoView({ block: 'nearest', behavior: reduce() ? 'auto' : 'smooth' });
      });
    }
  });

  /* ---------- Lightbox ---------- */
  const zooms = $$('a[data-zoom]');
  if (zooms.length) {
    const arrow = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    const lb = document.createElement('div');
    lb.className = 'lb';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'Photo viewer');
    lb.innerHTML =
      '<div class="lb-top"><span class="lb-count"></span><button class="lb-close" type="button">Close ✕</button></div>' +
      `<div class="lb-stage"><button class="lb-nav lb-prev" type="button" aria-label="Previous photo">${arrow('M15 6l-6 6 6 6')}</button>` +
      '<img alt="">' +
      `<button class="lb-nav lb-next" type="button" aria-label="Next photo">${arrow('M9 6l6 6-6 6')}</button></div>` +
      '<p class="lb-cap"></p>';
    document.body.appendChild(lb);
    const img = $('img', lb);
    const cap = $('.lb-cap', lb);
    const count = $('.lb-count', lb);
    const closeBtn = $('.lb-close', lb);
    let idx = 0;
    let lastFocus = null;
    const pad = (n) => String(n).padStart(2, '0');
    const show = (i) => {
      idx = (i + zooms.length) % zooms.length;
      const a = zooms[idx];
      const thumb = $('img', a);
      img.classList.remove('is-ready');
      img.src = a.getAttribute('href');
      img.alt = thumb ? thumb.alt : '';
      const fc = a.closest('figure') && a.closest('figure').querySelector('figcaption');
      cap.textContent = fc ? fc.textContent : (thumb ? thumb.alt : '');
      count.textContent = `${pad(idx + 1)} / ${pad(zooms.length)}`;
      if (img.complete && img.naturalWidth) img.classList.add('is-ready');
    };
    img.addEventListener('load', () => img.classList.add('is-ready'));
    const open = (i) => {
      lastFocus = document.activeElement;
      show(i);
      lb.classList.add('is-open');
      doc.classList.add('lb-open');
      closeBtn.focus({ preventScroll: true });
    };
    const close = () => {
      lb.classList.remove('is-open');
      doc.classList.remove('lb-open');
      if (lastFocus) lastFocus.focus({ preventScroll: true });
    };
    zooms.forEach((a, i) => a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      open(i);
    }));
    closeBtn.addEventListener('click', close);
    $('.lb-prev', lb).addEventListener('click', () => show(idx - 1));
    $('.lb-next', lb).addEventListener('click', () => show(idx + 1));
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target.classList.contains('lb-stage')) close(); });
    document.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(idx - 1);
      else if (e.key === 'ArrowRight') show(idx + 1);
      else if (e.key === 'Tab') {
        const f = $$('button', lb);
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    let sx = null;
    lb.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
      sx = null;
    });
  }
})();
