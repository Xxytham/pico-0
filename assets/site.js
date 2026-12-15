(() => {
  'use strict';

  const doc = document.documentElement;
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const reduce = () => reduceMQ.matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const cssVar = (name, fallback) => getComputedStyle(doc).getPropertyValue(name).trim() || fallback;
  const hexToRgb = (hex, fallback) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return fallback;
    const n = parseInt(m[1], 16);
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  };
  const EASE = 'cubic-bezier(.7,0,.2,1)';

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
          { duration: 450, easing: EASE, pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(() => {});
      t.finished.finally(() => doc.classList.remove('theme-vt'));
    });
  }

  /* ---------- Header + progress ---------- */
  const header = $('.site-header');
  const bar = $('.progress span');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const y = scrollY;
    if (header) header.classList.toggle('is-scrolled', y > 8);
    if (bar) {
      const max = doc.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();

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
    } else {
      menu.setAttribute('inert', '');
      menu.setAttribute('aria-hidden', 'true');
    }
  };
  if (menuBtn) menuBtn.addEventListener('click', () => setMenu(!doc.classList.contains('menu-open')));
  if (menu) menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && doc.classList.contains('menu-open')) { setMenu(false); if (menuBtn) menuBtn.focus(); }
  });
  addEventListener('pageshow', () => setMenu(false));

  /* ==========================================================================
     Hero: breadboard dots + a liquid window onto the real breadboard
     ========================================================================== */
  const TRAIL = 10;

  function createLiquid(canvas, image) {
    let gl = null;
    try {
      gl = canvas.getContext('webgl', {
        alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power',
      });
    } catch (e) { gl = null; }
    if (!gl) return null;

    const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_img;
uniform vec2 u_res;
uniform float u_dpr;
uniform vec2 u_size;
uniform vec2 u_scale;
uniform vec2 u_offset;
uniform vec3 u_b[${TRAIL}];
uniform float u_time;
uniform vec3 u_tone;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,u_res.y-gl_FragCoord.y)/u_dpr;
  float f=0.;vec2 g=vec2(0.);
  for(int i=0;i<${TRAIL};i++){
    vec3 b=u_b[i];vec2 d=p-b.xy;float q=dot(d,d)+1.;float k=b.z*b.z/q;
    f+=k;g-=2.*k/q*d;
  }
  if(f<.45){gl_FragColor=vec4(0.);return;}
  float n=noise(p*.011+vec2(u_time*.16,-u_time*.11))+.5*noise(p*.027-vec2(u_time*.21,u_time*.08));
  float v=f+(n-.75)*.26*min(f,1.5);
  float fw=max(length(g),1e-4);
  float a=smoothstep(-fw*1.2,fw*1.2,v-1.);
  if(a<=0.){gl_FragColor=vec4(0.);return;}
  vec2 dir=g/fw;
  float rim=1.-smoothstep(1.,2.2,v);
  vec2 uv=(p+dir*rim*18.)/u_size*u_scale+u_offset;
  vec2 ca=dir*rim*2.2/u_size*u_scale;
  vec3 c=vec3(texture2D(u_img,uv+ca).r,texture2D(u_img,uv).g,texture2D(u_img,uv-ca).b);
  float l=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(l),c,u_tone.y)*u_tone.x;
  c*=1.-rim*rim*u_tone.z;
  gl_FragColor=vec4(c*a,a);
}`;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VS);
    const fs = compile(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const U = (n) => gl.getUniformLocation(prog, n);
    const u = {
      res: U('u_res'), dpr: U('u_dpr'), size: U('u_size'), scale: U('u_scale'), offset: U('u_offset'),
      b: U('u_b'), time: U('u_time'), tone: U('u_tone'), img: U('u_img'),
    };
    gl.uniform1i(u.img, 0);
    const data = new Float32Array(TRAIL * 3);
    let lost = false;

    const api = {
      onlost: null,
      resize(w, h) {
        if (lost || !w || !h) return;
        const dpr = Math.min(finePointer ? 1.5 : 1, window.devicePixelRatio || 1);
        canvas.width = Math.max(1, Math.round(w * dpr));
        canvas.height = Math.max(1, Math.round(h * dpr));
        gl.viewport(0, 0, canvas.width, canvas.height);
        // Cover the hero, zoomed in a little and anchored to the bottom of the photo,
        // where the breadboard is sharp.
        const iw = image.naturalWidth, ih = image.naturalHeight;
        const s = Math.max(w / iw, h / ih) * 1.3;
        const dw = iw * s, dh = ih * s;
        gl.uniform2f(u.res, canvas.width, canvas.height);
        gl.uniform1f(u.dpr, canvas.width / w);
        gl.uniform2f(u.size, w, h);
        gl.uniform2f(u.scale, w / dw, h / dh);
        gl.uniform2f(u.offset, ((dw - w) * 0.5) / dw, (dh - h) / dh);
      },
      draw(blobs, t, tone) {
        if (lost) return;
        for (let i = 0; i < TRAIL; i++) {
          data[i * 3] = blobs[i].x; data[i * 3 + 1] = blobs[i].y; data[i * 3 + 2] = blobs[i].r;
        }
        gl.uniform3fv(u.b, data);
        gl.uniform1f(u.time, t % 1000);
        gl.uniform3f(u.tone, tone[0], tone[1], tone[2]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      clear() {
        if (lost) return;
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      },
    };
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      lost = true;
      if (api.onlost) api.onlost();
    });
    return api;
  }

  const heroEl = $('.hero');
  const dotsCanvas = heroEl && $('[data-dots]', heroEl);
  if (dotsCanvas && dotsCanvas.getContext) {
    const ctx = dotsCanvas.getContext('2d');
    const liquidCanvas = $('[data-liquid]', heroEl);
    // With reduced motion the liquid never moves on its own, but it still follows a finger or cursor.
    const still = reduce();
    const GAP = 28;
    const LIT = 0.45;
    const weights = Array.from({ length: TRAIL }, (_, i) => 1 - (i / TRAIL) * 0.55);
    const norm = Math.sqrt(weights.reduce((sum, k) => sum + k * k, 0));
    const blobs = weights.map((k) => ({ x: 0, y: 0, r: 0, k }));
    const start = performance.now();
    let w = 0, h = 0, restR = 160, placed = false;
    let px = 0, py = 0, pointerIn = false;
    let size = still ? 1 : 0, sizeTarget = size, mix = 0;
    let dotColor = '#262624', glow = '228,255,58', tone = [0.8, 0.9, 0.4];
    let liquid = null;
    let raf = 0, last = 0, inView = true;
    const lit = [];

    const readTheme = () => {
      dotColor = cssVar('--dot', dotColor);
      glow = cssVar('--glow', glow);
      tone = doc.dataset.theme === 'light' ? [1.0, 0.95, 0.24] : [0.8, 0.9, 0.4];
    };

    // Where the liquid goes when nobody is steering it: a slow loop over the open part of the hero.
    const restPoint = (t) => {
      const narrow = w < 700;
      if (still) return narrow ? [w * 0.62, h * 0.27] : [w * 0.72, h * 0.34];
      return narrow
        ? [w * (0.5 + 0.27 * Math.sin(t * 0.52)), h * (0.29 + 0.12 * Math.sin(t * 0.81 + 1))]
        : [w * (0.66 + 0.17 * Math.sin(t * 0.5)), h * (0.36 + 0.15 * Math.sin(t * 0.77 + 1.1))];
    };

    const field = (x, y) => {
      let f = 0;
      for (let i = 0; i < TRAIL; i++) {
        const b = blobs[i];
        if (b.r < 0.5) continue;
        const dx = x - b.x, dy = y - b.y;
        f += (b.r * b.r) / (dx * dx + dy * dy + 1);
      }
      return f;
    };

    const drawDots = () => {
      ctx.clearRect(0, 0, w, h);
      const cols = Math.ceil(w / GAP) + 1;
      const rows = Math.ceil(h / GAP) + 1;
      const ox = (w - (cols - 1) * GAP) / 2;
      const oy = (h - (rows - 1) * GAP) / 2;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const reach = restR * size * 1.8 + 4;
      for (const b of blobs) {
        if (b.r < 0.5) continue;
        x0 = Math.min(x0, b.x - reach); x1 = Math.max(x1, b.x + reach);
        y0 = Math.min(y0, b.y - reach); y1 = Math.max(y1, b.y + reach);
      }
      lit.length = 0;
      ctx.fillStyle = dotColor;
      for (let r = 0; r < rows; r++) {
        const y = oy + r * GAP;
        const rowIn = y >= y0 && y <= y1;
        for (let c = 0; c < cols; c++) {
          const x = ox + c * GAP;
          const f = rowIn && x >= x0 && x <= x1 ? field(x, y) : 0;
          if (f < LIT) ctx.fillRect(x - 1.25, y - 1.25, 2.5, 2.5);
          else lit.push(x, y, f);
        }
      }
      // Dots on the rim of the liquid light up like LEDs; dots inside melt away.
      for (let i = 0; i < lit.length; i += 3) {
        const f = lit[i + 2];
        const rim = smoothstep(LIT, 1.0, f);
        const hide = mix * smoothstep(0.95, 1.3, f);
        const a = (0.22 + 0.78 * rim) * (1 - hide);
        if (a < 0.02) continue;
        const s = 2.5 + rim * rim * 2.6 * (1 - hide * 0.6);
        ctx.fillStyle = `rgba(${glow},${a.toFixed(3)})`;
        ctx.fillRect(lit[i] - s / 2, lit[i + 1] - s / 2, s, s);
      }
    };

    const now = () => (performance.now() - start) / 1000;

    const tick = (stamp) => {
      raf = 0;
      if (!inView) return;
      const dt = last ? Math.min(3, (stamp - last) / 16.667) : 1;
      last = stamp;
      const t = now();
      const target = pointerIn ? [px, py] : restPoint(t);
      // A lazy head and a lazier tail give the trail its thick, syrupy smear.
      const eHead = 1 - Math.pow(0.84, dt);
      const eTail = 1 - Math.pow(0.72, dt);
      const eSize = 1 - Math.pow(0.94, dt);
      let motion = 0;
      let lx = target[0], ly = target[1];
      for (let i = 0; i < TRAIL; i++) {
        const b = blobs[i];
        const e = i ? eTail : eHead;
        const dx = lx - b.x, dy = ly - b.y;
        motion += Math.abs(dx) + Math.abs(dy);
        b.x += dx * e; b.y += dy * e;
        lx = b.x; ly = b.y;
      }
      size += (sizeTarget - size) * eSize;
      const goal = liquid ? 1 : 0;
      mix += (goal - mix) * eSize;
      for (const b of blobs) b.r = (size * restR * b.k) / norm;

      const settling = motion > 0.4 || Math.abs(sizeTarget - size) > 0.003 || Math.abs(goal - mix) > 0.003;
      if (settling) drawDots();
      if (liquid) { if (size > 0.01) liquid.draw(blobs, still ? 0 : t, tone); else liquid.clear(); }
      if (!still || settling) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (inView && !raf) { last = 0; raf = requestAnimationFrame(tick); } };

    const resize = () => {
      const r = dotsCanvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      dotsCanvas.width = Math.round(w * dpr);
      dotsCanvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      restR = clamp(Math.min(w, h) * 0.25, 100, 240);
      if (!placed || (still && !pointerIn)) {
        const [rx, ry] = restPoint(now());
        blobs.forEach((b) => { b.x = rx; b.y = ry; });
        placed = true;
      }
      for (const b of blobs) b.r = (size * restR * b.k) / norm;
      if (liquid) liquid.resize(w, h);
      drawDots();
      if (liquid && size > 0.01) liquid.draw(blobs, still ? 0 : now(), tone);
      kick();
    };

    const setPointer = (cx, cy) => {
      const r = dotsCanvas.getBoundingClientRect();
      px = cx - r.left;
      py = cy - r.top;
      pointerIn = true;
      kick();
    };
    // Let go and it drifts off again; with reduced motion it stays where you left it.
    const release = () => { if (!still) pointerIn = false; kick(); };

    if (finePointer) {
      heroEl.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') setPointer(e.clientX, e.clientY); });
      heroEl.addEventListener('pointerleave', release);
    } else {
      const onTouch = (e) => { const tp = e.touches[0]; if (tp) setPointer(tp.clientX, tp.clientY); };
      heroEl.addEventListener('touchstart', onTouch, { passive: true });
      heroEl.addEventListener('touchmove', onTouch, { passive: true });
      heroEl.addEventListener('touchend', release, { passive: true });
      heroEl.addEventListener('touchcancel', release, { passive: true });
    }
    if (!still) setTimeout(() => { sizeTarget = 1; kick(); }, 650);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => {
        inView = en.isIntersecting;
        if (inView) kick();
      }, { threshold: 0 }).observe(heroEl);
    }

    document.addEventListener('themechange', () => {
      readTheme();
      drawDots();
      if (liquid && size > 0.01) liquid.draw(blobs, still ? 0 : now(), tone);
      kick();
    });

    readTheme();
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(dotsCanvas);
    else addEventListener('resize', resize);

    const src = liquidCanvas && liquidCanvas.dataset.src;
    if (src) {
      const load = () => {
        const image = new Image();
        image.decoding = 'async';
        image.onload = () => {
          liquid = createLiquid(liquidCanvas, image);
          if (!liquid) return;
          liquid.onlost = () => { liquid = null; liquidCanvas.classList.remove('is-ready'); kick(); };
          liquid.resize(w, h);
          if (still) { mix = 1; drawDots(); liquid.draw(blobs, 0, tone); } else liquid.clear();
          requestAnimationFrame(() => liquidCanvas.classList.add('is-ready'));
          kick();
        };
        image.src = src;
      };
      if (document.readyState === 'complete') setTimeout(load, 120);
      else addEventListener('load', () => setTimeout(load, 120), { once: true });
    }
  }

  /* ---------- Table of contents: highlight current section ---------- */
  const tocLinks = $$('[data-toc] a');
  if (tocLinks.length && 'IntersectionObserver' in window) {
    const map = new Map();
    tocLinks.forEach((a) => {
      const s = document.getElementById(decodeURIComponent(a.hash.slice(1)));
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
        try {
          await navigator.clipboard.writeText(code.textContent);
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
  });

  /* ---------- Lightbox: photos fly out of the page and back ---------- */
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
    let anim = null;
    let opening = false;
    let closing = false;
    const pad = (n) => String(n).padStart(2, '0');

    const setContent = (i) => {
      idx = (i + zooms.length) % zooms.length;
      const a = zooms[idx];
      const thumb = $('img', a);
      img.src = a.getAttribute('href');
      img.alt = thumb ? thumb.alt : '';
      const fc = a.closest('figure') && a.closest('figure').querySelector('figcaption');
      cap.textContent = fc ? fc.textContent : (thumb ? thumb.alt : '');
      count.textContent = `${pad(idx + 1)} / ${pad(zooms.length)}`;
    };

    // Keyframes that take the full-size photo from exactly where its thumbnail sits
    // (including the thumbnail's crop) to its place in the viewer.
    const flight = (link) => {
      const thumb = $('img', link);
      if (!thumb || reduce()) return null;
      const to = img.getBoundingClientRect();
      const from = link.getBoundingClientRect();
      if (!to.width || !to.height || !from.width || from.bottom < 0 || from.top > innerHeight) return null;
      const cs = getComputedStyle(thumb);
      const cover = cs.objectFit === 'cover';
      const pos = cs.objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
      const s = cover ? Math.max(from.width / to.width, from.height / to.height) : from.width / to.width;
      const vw = Math.min(to.width, from.width / s);
      const vh = Math.min(to.height, from.height / s);
      const ox = (to.width - vw) * (pos[0] ?? 0.5);
      const oy = (to.height - vh) * (pos[1] ?? 0.5);
      const tx = from.left - to.left - s * ox;
      const ty = from.top - to.top - s * oy;
      return [
        {
          transformOrigin: '0 0',
          transform: `translate(${tx}px, ${ty}px) scale(${s})`,
          clipPath: `inset(${oy}px ${to.width - vw - ox}px ${to.height - vh - oy}px ${ox}px)`,
        },
        { transformOrigin: '0 0', transform: 'translate(0px, 0px) scale(1)', clipPath: 'inset(0px 0px 0px 0px)' },
      ];
    };

    img.addEventListener('load', () => { if (!opening && !closing) img.classList.add('is-ready'); });

    const open = (i) => {
      if (anim) { anim.cancel(); anim = null; }
      lastFocus = document.activeElement;
      opening = true;
      closing = false;
      img.style.transition = 'none';
      img.classList.remove('is-ready');
      setContent(i);
      lb.classList.remove('is-closing');
      lb.classList.add('is-open');
      doc.classList.add('lb-open');
      closeBtn.focus({ preventScroll: true });
      const go = () => {
        if (!opening) return;
        opening = false;
        img.classList.add('is-ready');
        const frames = flight(zooms[idx]);
        if (frames) {
          anim = img.animate(frames, { duration: 420, easing: EASE });
          anim.onfinish = () => { anim = null; };
        }
        requestAnimationFrame(() => { img.style.transition = ''; });
      };
      (img.decode ? img.decode() : Promise.resolve()).then(go, go);
    };

    const close = () => {
      if (!lb.classList.contains('is-open') || closing) return;
      closing = true;
      opening = false;
      if (anim) { anim.cancel(); anim = null; }
      const frames = flight(zooms[idx]);
      lb.classList.add('is-closing');
      const done = () => {
        closing = false;
        lb.classList.remove('is-open', 'is-closing');
        doc.classList.remove('lb-open');
        img.style.transition = '';
        if (lastFocus) lastFocus.focus({ preventScroll: true });
      };
      if (frames) {
        img.style.transition = 'none';
        anim = img.animate([frames[1], frames[0]], { duration: 340, easing: EASE, fill: 'forwards' });
        anim.onfinish = () => {
          img.classList.remove('is-ready');
          if (anim) anim.cancel();
          anim = null;
          done();
        };
      } else {
        img.classList.remove('is-ready');
        setTimeout(done, 250);
      }
    };

    const step = (d) => {
      if (closing) return;
      if (anim) { anim.cancel(); anim = null; }
      img.style.transition = '';
      img.classList.remove('is-ready');
      setContent(idx + d);
      if (img.complete && img.naturalWidth) requestAnimationFrame(() => img.classList.add('is-ready'));
    };

    zooms.forEach((a, i) => a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      open(i);
    }));
    closeBtn.addEventListener('click', close);
    $('.lb-prev', lb).addEventListener('click', () => step(-1));
    $('.lb-next', lb).addEventListener('click', () => step(1));
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target.classList.contains('lb-stage')) close(); });
    document.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'Tab') {
        const f = $$('button', lb);
        const first = f[0], lastBtn = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastBtn.focus(); }
        else if (!e.shiftKey && document.activeElement === lastBtn) { e.preventDefault(); first.focus(); }
      }
    });
    let sx = null;
    lb.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
      sx = null;
    });
  }

  /* ==========================================================================
     Home: a small window between the words grows until the photo fills the screen
     ========================================================================== */
  const expand = $('[data-expand]');
  if (expand) {
    const sticky = $('.expand-sticky', expand);
    const media = $('.expand-media', expand);
    const photo = $('img', media);
    const slot = $('.expand-slot', expand);
    const left = $('.ew-l', expand);
    const right = $('.ew-r', expand);
    const cap = $('.expand-cap', expand);
    const stacked = matchMedia('(max-width: 700px)');
    const still = reduce();
    const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    let inset = [0, 0, 0, 0];
    let raf = 0, lastP = -1;
    photo.loading = 'eager';

    const measure = () => {
      const box = sticky.getBoundingClientRect();
      const r = slot.getBoundingClientRect();
      inset = [r.top - box.top, box.right - r.right, box.bottom - r.bottom, r.left - box.left];
      lastP = -1;
    };

    const update = () => {
      raf = 0;
      const r = expand.getBoundingClientRect();
      const span = r.height - innerHeight;
      const p = clamp(-r.top / (span || 1), 0, 1);
      if (Math.abs(p - lastP) < 0.0004) return;
      lastP = p;
      const e = easeInOut(clamp(p / 0.6, 0, 1));
      const k = 1 - e;
      media.style.clipPath = `inset(${(inset[0] * k).toFixed(1)}px ${(inset[1] * k).toFixed(1)}px ` +
        `${(inset[2] * k).toFixed(1)}px ${(inset[3] * k).toFixed(1)}px round ${(18 * k).toFixed(1)}px)`;
      photo.style.transform = still ? 'none' : `scale(${(1.18 - 0.18 * e).toFixed(4)})`;
      const fade = clamp(1 - e * 1.7, 0, 1).toFixed(3);
      const push = e * (stacked.matches ? innerHeight * 0.5 : innerWidth * 0.55);
      left.style.transform = stacked.matches ? `translateY(${-push}px)` : `translateX(${-push}px)`;
      right.style.transform = stacked.matches ? `translateY(${push}px)` : `translateX(${push}px)`;
      left.style.opacity = right.style.opacity = fade;
      const c = smoothstep(0.6, 0.78, p);
      cap.style.opacity = c.toFixed(3);
      cap.style.transform = `translateY(${((1 - c) * 12).toFixed(1)}px)`;
      cap.classList.toggle('is-on', c > 0.5);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(update); };

    measure();
    update();
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', () => { measure(); kick(); }, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); kick(); }).observe(sticky);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); kick(); });
  }

  /* ==========================================================================
     Footer: a tunnel lined with photos from the projects, flying forward
     ========================================================================== */
  const tunnel = $('[data-tunnel]');
  if (tunnel) {
    const canvas = $('.tunnel-canvas', tunnel);
    const ctx = canvas.getContext('2d');
    const still = reduce();
    const COLS = Number(tunnel.dataset.cols) || 6;
    const ROWS = Number(tunnel.dataset.rows) || 4;
    const PHOTOS = COLS * ROWS;
    const RINGS = 16, PER = 9, SPACING = 0.5, NEAR = 0.3, DEPTH = RINGS * SPACING, TILE_D = 0.4;
    const ARC = (Math.PI * 2) / PER;
    const rings = Array.from({ length: RINGS }, (_, r) => ({
      r, z: 0, offset: (r % 2) * 0.5 + (r % 3) * 0.13,
      photos: Array.from({ length: PER }, (_, k) => (r * 5 + k * 7) % PHOTOS),
    }));
    let atlas = null, tw = 0, th = 0;
    let w = 0, h = 0, focal = 400, travel = 0, spin = 0, boost = 0;
    let raf = 0, last = 0, inView = false, wanted = false, atBottom = false;
    let bg = '#0b0b0b';

    const readTheme = () => { bg = cssVar('--bg', bg); };

    const draw = (dt) => {
      ctx.clearRect(0, 0, w, h);
      if (!atlas) return;
      const cx = w / 2, cy = h / 2;
      const warp = 1 + boost * 0.05;
      for (const ring of rings) ring.z = NEAR + ((((ring.r * SPACING - travel) % DEPTH) + DEPTH) % DEPTH);
      const order = rings.slice().sort((a, b) => b.z - a.z);
      for (const ring of order) {
        const z = ring.z;
        const fog = smoothstep(NEAR + DEPTH, (NEAR + DEPTH) * 0.45, z) * smoothstep(NEAR, NEAR + 0.35, z);
        if (fog < 0.01) continue;
        const near = focal / z;
        const far = focal / (z + TILE_D * warp);
        const length = near - far;
        const mid = (near + far) / 2;
        const width = (focal * ARC * 0.86) / (z + TILE_D / 2);
        ctx.globalAlpha = fog * 0.9;
        for (let k = 0; k < PER; k++) {
          const a = (k + ring.offset) * ARC + spin;
          const ux = Math.cos(a), uy = Math.sin(a);
          // Tiles sit on the tunnel wall: their width runs around it, their length runs toward the centre.
          ctx.setTransform(-uy, ux, ux, uy, cx + ux * mid, cy + uy * mid);
          const n = ring.photos[k];
          ctx.drawImage(atlas, (n % COLS) * tw, Math.floor(n / COLS) * th, tw, th, -width / 2, -length / 2, width, length);
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      // Darken the middle so the title stays easy to read.
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(w, h) * 0.62);
      g.addColorStop(0, bg);
      g.addColorStop(0.38, bg);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.86;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    };

    const tick = (stamp) => {
      raf = 0;
      if (!inView || !atlas) return;
      const dt = last ? Math.min(3, (stamp - last) / 16.667) : 1;
      last = stamp;
      boost *= Math.pow(0.95, dt);
      travel += (0.006 + boost * 0.0026) * dt;
      spin += 0.0011 * dt;
      draw(dt);
      raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      if (still) { draw(0); return; }
      if (inView && atlas && !raf) { last = 0; raf = requestAnimationFrame(tick); }
    };

    // Everything in the tunnel is drawn in device pixels.
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.width = Math.round(r.width * dpr);
      h = canvas.height = Math.round(r.height * dpr);
      focal = Math.min(w, h) * 0.52;
      if (still || !raf) draw(0);
    };

    const load = () => {
      if (wanted) return;
      wanted = true;
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => {
        atlas = image;
        tw = image.naturalWidth / COLS;
        th = image.naturalHeight / ROWS;
        draw(0);
        canvas.classList.add('is-ready');
        kick();
      };
      image.src = tunnel.dataset.atlas;
    };

    let prevY = scrollY;
    addEventListener('scroll', () => {
      const y = scrollY;
      const dy = y - prevY;
      prevY = y;
      if (!inView || still) return;
      boost = Math.min(70, boost + Math.abs(dy) * 0.14);
      const bottom = y + innerHeight >= doc.scrollHeight - 4;
      if (bottom && !atBottom) boost = Math.max(boost, 55);
      atBottom = bottom;
      kick();
    }, { passive: true });

    document.addEventListener('themechange', () => { readTheme(); if (still || !raf) draw(0); });
    readTheme();
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else addEventListener('resize', resize);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => { if (en.isIntersecting) load(); }, { rootMargin: '150% 0px' }).observe(tunnel);
      new IntersectionObserver(([en]) => { inView = en.isIntersecting; if (inView) kick(); }, { threshold: 0 }).observe(tunnel);
    } else { inView = true; load(); }
  }

  /* ==========================================================================
     Footer: "Thank you" made of breadboard dots that scatter and come back
     ========================================================================== */
  const thanks = tunnel && $('.tunnel-title', tunnel);
  if (thanks && !reduce() && document.createElement('canvas').getContext) {
    const cvs = document.createElement('canvas');
    cvs.className = 'tunnel-dots';
    cvs.setAttribute('aria-hidden', 'true');
    thanks.insertAdjacentElement('afterend', cvs);
    const ctx = cvs.getContext('2d');
    // Loose dots light up in LED colours; the first one is the site's accent.
    const LEDS = ['', '255,72,72', '255,168,40', '64,226,120', '72,156,255', '198,92,255'];
    const NC = LEDS.length, NB = 1 + NC * 2;   // bucket 0 = resting ink, then a near and a far shade per colour
    const MAX_DOTS = 16000;
    let hx, hy, x, y, vx, vy, seed, hue, bucket, order;
    const counts = new Int32Array(NB), starts = new Int32Array(NB);
    let count = 0, step = 3, dot = 2, reach = 100;
    let dpr = 1, raf = 0, last = 0, inView = false, built = false, intro = true;
    let px = -1e5, py = -1e5, pointing = false, pvx = 0, pvy = 0, lastMove = 0;
    let ink = '243,243,238';
    const styles = new Array(NB);

    const readTheme = () => {
      ink = hexToRgb(cssVar('--fg', '#f3f3ee'), ink);
      LEDS[0] = cssVar('--glow', LEDS[0] || '228,255,58');
      styles[0] = `rgb(${ink})`;
      for (let c = 0; c < NC; c++) {
        styles[1 + c * 2] = `rgba(${LEDS[c]},0.78)`;
        styles[2 + c * 2] = `rgb(${LEDS[c]})`;
      }
    };

    const build = () => {
      const box = tunnel.getBoundingClientRect();
      const title = thanks.getBoundingClientRect();
      if (!box.width || !title.width) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cvs.width = Math.round(box.width * dpr);
      cvs.height = Math.round(box.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Draw the title off-screen at 2x in the same font, then sample it on a grid.
      // Sampling at 2x lets the grid step be a fraction of a CSS pixel apart, so we get more, finer dots.
      const S = 2;
      const cs = getComputedStyle(thanks);
      const size = parseFloat(cs.fontSize);
      const w = Math.ceil(title.width), h = Math.ceil(title.height);
      const off = document.createElement('canvas');
      off.width = w * S; off.height = h * S;
      const o = off.getContext('2d', { willReadFrequently: true });
      o.font = `${cs.fontWeight} ${size * S}px ${cs.fontFamily}`;
      if ('fontStretch' in o) o.fontStretch = 'expanded';
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      const text = thanks.textContent.trim();
      const pad = (parseFloat(cs.paddingLeft) || 0) * S;
      const want = w * S - pad * 2;
      const got = o.measureText(text).width || want;
      o.setTransform(want / got, 0, 0, 1, (w * S) / 2, (h * S) / 2 + size * S * 0.04);
      o.fillStyle = '#000';
      o.fillText(text, 0, 0);
      const data = o.getImageData(0, 0, w * S, h * S).data;
      const sample = (k) => {
        const pts = [];
        for (let yy = k >> 1; yy < h * S; yy += k) {
          for (let xx = k >> 1; xx < w * S; xx += k) {
            if (data[(yy * w * S + xx) * 4 + 3] > 120) pts.push(xx / S, yy / S);
          }
        }
        return pts;
      };
      let k = Math.max(4, Math.round((size / 56) * S));
      let pts = sample(k);
      while (pts.length / 2 > MAX_DOTS) pts = sample(++k);
      step = k / S;
      dot = Math.max(1.3, step * 0.7);
      reach = clamp(size * 0.66, 60, 140);

      count = pts.length / 2;
      hx = new Float32Array(count); hy = new Float32Array(count);
      x = new Float32Array(count); y = new Float32Array(count);
      vx = new Float32Array(count); vy = new Float32Array(count);
      seed = new Float32Array(count);
      hue = new Uint8Array(count);
      bucket = new Uint8Array(count);
      order = new Int32Array(count);
      const ox = title.left - box.left, oy = title.top - box.top;
      for (let i = 0; i < count; i++) {
        hx[i] = ox + pts[i * 2];
        hy[i] = oy + pts[i * 2 + 1];
        seed[i] = Math.random();
        // Colour drifts along the word, with some noise, so a swipe leaves a rainbow trail.
        hue[i] = ((pts[i * 2] / w) * NC * 1.6 + Math.random() * 1.4) % NC | 0;
        if (intro) {
          // Start scattered so the words assemble the first time you reach them.
          const a = Math.random() * Math.PI * 2, r = 80 + Math.random() * 460;
          x[i] = hx[i] + Math.cos(a) * r;
          y[i] = hy[i] + Math.sin(a) * r * 0.7;
        } else {
          x[i] = hx[i]; y[i] = hy[i];
        }
        vx[i] = 0; vy[i] = 0;
      }
      cvs.dataset.dots = count;
      tunnel.classList.add('has-dots');
      built = true;
      return true;
    };

    // One pass sorts the dots into colour buckets, then each bucket is a single path and a single fill.
    const draw = () => {
      ctx.clearRect(0, 0, cvs.width / dpr, cvs.height / dpr);
      counts.fill(0);
      for (let i = 0; i < count; i++) {
        const d = Math.abs(x[i] - hx[i]) + Math.abs(y[i] - hy[i]);
        const b = d < 5 ? 0 : 1 + hue[i] * 2 + (d > 60 ? 1 : 0);
        bucket[i] = b;
        counts[b]++;
      }
      for (let b = 0, at = 0; b < NB; b++) { starts[b] = at; at += counts[b]; }
      for (let i = 0; i < count; i++) order[starts[bucket[i]]++] = i;
      const half = dot / 2;
      for (let b = 0, at = 0; b < NB; b++) {
        const n = counts[b];
        if (n) {
          ctx.fillStyle = styles[b];
          ctx.beginPath();
          for (let j = at; j < at + n; j++) { const i = order[j]; ctx.rect(x[i] - half, y[i] - half, dot, dot); }
          ctx.fill();
        }
        at += n;
      }
    };

    const tick = (stamp) => {
      raf = 0;
      if (!inView || !built) return;
      const dt = last ? Math.min(2.5, (stamp - last) / 16.667) : 1;
      last = stamp;
      const r2 = reach * reach;
      const base = (intro ? 0.02 : 0.028) * dt;
      const damp = Math.pow(0.885, dt);
      // The pointer's speed fades out quickly once it stops moving.
      const fade = Math.pow(0.8, dt);
      pvx *= fade; pvy *= fade;
      let energy = 0;
      for (let i = 0; i < count; i++) {
        // Each dot has its own spring strength, so the letters re-form in a ripple instead of all at once.
        const spring = base * (0.7 + seed[i] * 0.6);
        let ax = (hx[i] - x[i]) * spring;
        let ay = (hy[i] - y[i]) * spring;
        if (pointing) {
          const dx = x[i] - px, dy = y[i] - py;
          const d2 = dx * dx + dy * dy;
          if (d2 < r2) {
            // Push away from the pointer with a little swirl, and get dragged along in the direction it moves.
            const d = Math.sqrt(d2) || 1;
            const fall = 1 - d2 / r2;
            const f = fall * (1.7 + seed[i] * 2.3) * dt;
            ax += (dx / d) * f - (dy / d) * f * 0.5 + pvx * fall * 0.32 * dt;
            ay += (dy / d) * f + (dx / d) * f * 0.5 + pvy * fall * 0.32 * dt;
          }
        }
        vx[i] = (vx[i] + ax) * damp;
        vy[i] = (vy[i] + ay) * damp;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;
        energy += Math.abs(vx[i]) + Math.abs(vy[i]) + (Math.abs(hx[i] - x[i]) + Math.abs(hy[i] - y[i])) * 0.02;
      }
      draw();
      if (energy / Math.max(1, count) > 0.01 || pointing) raf = requestAnimationFrame(tick);
      else {
        intro = false;
        for (let i = 0; i < count; i++) { x[i] = hx[i]; y[i] = hy[i]; vx[i] = 0; vy[i] = 0; }
        draw();
        last = 0;
      }
    };
    const kick = () => { if (inView && built && !raf) { last = 0; raf = requestAnimationFrame(tick); } };

    const local = (cx, cy) => { const r = tunnel.getBoundingClientRect(); return [cx - r.left, cy - r.top]; };
    const setPoint = (cx, cy) => {
      const [nx, ny] = local(cx, cy);
      const now = performance.now();
      if (pointing && now - lastMove < 120) {
        const frames = Math.max(0.5, (now - lastMove) / 16.667);
        pvx = pvx * 0.4 + clamp((nx - px) / frames, -60, 60) * 0.6;
        pvy = pvy * 0.4 + clamp((ny - py) / frames, -60, 60) * 0.6;
      }
      lastMove = now;
      px = nx; py = ny;
      pointing = true;
      kick();
    };
    // A click or tap knocks a ring of dots outward.
    const burst = (cx, cy) => {
      if (!built) return;
      const [bx, by] = local(cx, cy);
      const R = reach * 2.4, R2 = R * R;
      for (let i = 0; i < count; i++) {
        const dx = x[i] - bx, dy = y[i] - by;
        const d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / R) * (9 + seed[i] * 13);
          vx[i] += (dx / d) * f;
          vy[i] += (dy / d) * f;
        }
      }
      kick();
    };
    const clear = () => { pointing = false; px = py = -1e5; pvx = pvy = 0; kick(); };
    if (finePointer) {
      tunnel.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') setPoint(e.clientX, e.clientY); });
      tunnel.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch' && e.button === 0 && !e.target.closest('a')) burst(e.clientX, e.clientY); });
      tunnel.addEventListener('pointerleave', clear);
    } else {
      tunnel.addEventListener('touchstart', (e) => { const t = e.touches[0]; if (t) { burst(t.clientX, t.clientY); setPoint(t.clientX, t.clientY); } }, { passive: true });
      tunnel.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) setPoint(t.clientX, t.clientY); }, { passive: true });
      tunnel.addEventListener('touchend', clear, { passive: true });
      tunnel.addEventListener('touchcancel', clear, { passive: true });
    }

    const rebuild = () => {
      if (!build()) return;
      if (!intro) draw();
      kick();
    };
    document.addEventListener('themechange', () => { readTheme(); if (built) draw(); });
    readTheme();
    const start = () => {
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([en]) => {
          inView = en.isIntersecting;
          if (inView && !built) rebuild();
          else if (inView) kick();
        }, { threshold: 0.25 }).observe(tunnel);
      } else { inView = true; rebuild(); }
      let rt = 0;
      addEventListener('resize', () => {
        clearTimeout(rt);
        rt = setTimeout(() => { if (built) { intro = false; rebuild(); } }, 150);
      }, { passive: true });
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
    else start();
  }

  /* ==========================================================================
     About: a 3D Raspberry Pi Pico you can turn like a real one
     ========================================================================== */
  const pico = $('[data-pico]');
  if (pico) {
    const view = $('.pico-view', pico);
    const scene = $('.pico-scene', pico);
    const board = $('.pico', pico);
    const shadow = $('.pico-shadow', pico);
    const sideButtons = $$('[data-pico-side]', pico);
    const still = reduce();
    const D2R = Math.PI / 180;
    const LIGHT = (() => { const v = [-0.35, -0.8, 0.5]; const l = Math.hypot(...v); return v.map((c) => c / l); })();
    const NORMALS = { front: [0, 0, 1], back: [0, 0, -1], n: [0, -1, 0], s: [0, 1, 0], w: [-1, 0, 0], e: [1, 0, 0] };

    // Orientation is kept as a quaternion [x, y, z, w] on the same axes as CSS:
    // x to the right, y down, z toward the viewer.
    const qAxis = (x, y, z, deg) => {
      const h = (deg * D2R) / 2, s = Math.sin(h), l = Math.hypot(x, y, z) || 1;
      return [(x / l) * s, (y / l) * s, (z / l) * s, Math.cos(h)];
    };
    const qMul = (a, b) => [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
    ];
    const qNorm = (v) => { const l = Math.hypot(v[0], v[1], v[2], v[3]) || 1; return v.map((c) => c / l); };
    const qSlerp = (a, b, t) => {
      let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
      let to = b;
      if (d < 0) { d = -d; to = b.map((c) => -c); }
      if (d > 0.9995) return qNorm(a.map((c, i) => c + (to[i] - c) * t));
      const th = Math.acos(d), s = Math.sin(th);
      const wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
      return a.map((c, i) => c * wa + to[i] * wb);
    };
    const qMat = (v) => {
      const [x, y, z, w] = v;
      return [
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
      ];
    };
    const turn = (m, v) => [
      m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
      m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
      m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
    ];

    // The two resting poses: chips up at a three-quarter angle, and flipped over to read the pin labels.
    const FRONT = qMul(qAxis(1, 0, 0, 54), qAxis(0, 0, 1, -32));
    const BACK = qMul(qMul(qAxis(1, 0, 0, 24), qAxis(0, 0, 1, -6)), qAxis(1, 0, 0, 180));

    let q = still ? FRONT.slice() : qMul(qAxis(0, 1, 0, -150), FRONT);
    let omega = [0, 0];          // leftover spin after a flick: axis (x, y) scaled by degrees per frame
    let tween = null;            // { from, to, t0, dur }
    let dragging = false, lastX = 0, lastY = 0, samples = [];
    let raf = 0, last = 0, mm = 9, introduced = still;

    const written = new Map();
    const set = (el, name, val, step) => {
      const prev = written.get(name);
      if (prev !== undefined && Math.abs(prev - val) < step) return;
      written.set(name, val);
      el.style.setProperty(name, val.toFixed(3));
    };
    const classes = new Map();
    const toggle = (name, on) => {
      if (classes.get(name) === on) return;
      classes.set(name, on);
      board.classList.toggle(name, on);
    };

    const render = () => {
      const m = qMat(q);
      board.style.transform =
        `matrix3d(${m[0][0]},${m[1][0]},${m[2][0]},0,${m[0][1]},${m[1][1]},${m[2][1]},0,${m[0][2]},${m[1][2]},${m[2][2]},0,0,0,0,1)`;

      // Light from the upper left, and skip drawing anything that faces away from you.
      const facing = {};
      const light = {};
      for (const k in NORMALS) {
        const v = turn(m, NORMALS[k]);
        facing[k] = v[2];
        light[k] = Math.max(0, v[0] * LIGHT[0] + v[1] * LIGHT[1] + v[2] * LIGHT[2]);
      }
      set(board, '--shade-front', 0.5 * (1 - light.front), 0.01);
      set(board, '--shade-back', 0.5 * (1 - light.back), 0.01);
      for (const k of ['n', 's', 'w', 'e']) set(board, `--s-${k}`, 0.12 + 0.6 * (1 - light[k]), 0.01);
      set(board, '--sx', 18 - turn(m, NORMALS.front)[0] * 40, 0.5);
      set(board, '--sxb', 18 - turn(m, NORMALS.back)[0] * 40, 0.5);
      set(board, '--so', 0.04 + 0.13 * light.front, 0.005);
      set(board, '--sob', 0.04 + 0.13 * light.back, 0.005);
      toggle('hide-front', facing.front < -0.08);
      toggle('hide-back', facing.back < -0.08);
      toggle('hide-parts', facing.front < -0.55);
      for (const k of ['n', 's', 'w', 'e']) toggle(`cull-${k}`, facing[k] < -0.03);

      // A soft shadow underneath, as wide as the board looks from here.
      const across = Math.abs(m[0][0]) * 51 + Math.abs(m[0][1]) * 21;
      shadow.style.transform = `translateY(${(17 * mm).toFixed(1)}px) scale(${(across / 51).toFixed(3)}, 0.3)`;
    };

    const tick = (now) => {
      raf = 0;
      const dt = last ? Math.min(3, (now - last) / 16.667) : 1;
      last = now;
      let moving = false;
      if (tween) {
        const p = clamp((now - tween.t0) / tween.dur, 0, 1);
        q = qSlerp(tween.from, tween.to, 1 - Math.pow(1 - p, 3));
        if (p < 1) moving = true; else tween = null;
      } else if (!dragging) {
        const speed = Math.hypot(omega[0], omega[1]);
        if (speed > 0.03) {
          q = qNorm(qMul(qAxis(omega[0], omega[1], 0, speed * dt), q));
          const f = Math.pow(0.94, dt);
          omega = [omega[0] * f, omega[1] * f];
          moving = true;
        } else {
          omega = [0, 0];
        }
      }
      render();
      if (moving || dragging) raf = requestAnimationFrame(tick);
      else last = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

    const markSide = (side) => sideButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.picoSide === side)));
    const goTo = (target, dur) => {
      omega = [0, 0];
      if (still) { tween = null; q = target.slice(); render(); return; }
      tween = { from: q.slice(), to: target, t0: performance.now(), dur };
      kick();
    };
    sideButtons.forEach((b) => b.addEventListener('click', () => {
      introduced = true;
      goTo(b.dataset.picoSide === 'back' ? BACK : FRONT, 800);
      markSide(b.dataset.picoSide);
    }));

    // Dragging turns the board the way your hand moves, from whatever angle it is at.
    const degPerPx = () => 200 / (view.clientWidth || 400);
    view.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true;
      introduced = true;
      tween = null;
      omega = [0, 0];
      lastX = e.clientX;
      lastY = e.clientY;
      samples = [];
      try { view.setPointerCapture(e.pointerId); } catch (err) { /* not capturable */ }
      view.classList.add('is-dragging');
      markSide(null);
      kick();
    });
    view.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const ang = Math.hypot(dx, dy) * degPerPx();
      if (!ang) return;
      q = qNorm(qMul(qAxis(-dy, dx, 0, ang), q));
      const now = performance.now();
      samples.push({ t: now, x: -dy, y: dx, ang });
      while (samples.length && now - samples[0].t > 100) samples.shift();
      render();
    });
    const release = () => {
      if (!dragging) return;
      dragging = false;
      view.classList.remove('is-dragging');
      // A flick keeps it spinning at the speed your hand was moving, then it slows down.
      const now = performance.now();
      const recent = samples.filter((sm) => now - sm.t < 100);
      if (!still && recent.length) {
        const span = Math.max(16, now - recent[0].t);
        let vx = 0, vy = 0;
        for (const sm of recent) {
          const l = Math.hypot(sm.x, sm.y) || 1;
          vx += (sm.x / l) * sm.ang;
          vy += (sm.y / l) * sm.ang;
        }
        vx = (vx / span) * 16.667;
        vy = (vy / span) * 16.667;
        const sp = Math.hypot(vx, vy);
        const cap = 24;
        omega = sp > cap ? [(vx / sp) * cap, (vy / sp) * cap] : [vx, vy];
      }
      samples = [];
      kick();
    };
    view.addEventListener('pointerup', release);
    view.addEventListener('pointercancel', release);
    view.addEventListener('lostpointercapture', release);

    // Arrow keys turn it the same way dragging does.
    view.addEventListener('keydown', (e) => {
      const dir = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key];
      if (!dir) return;
      e.preventDefault();
      introduced = true;
      markSide(null);
      goTo(qNorm(qMul(qAxis(dir[0], dir[1], 0, 20), tween ? tween.to : q)), 260);
    });

    const measure = () => { mm = scene.offsetWidth / 51 || mm; render(); };
    measure();
    addEventListener('resize', measure, { passive: true });

    // The first time it comes into view, it swings round once so you can tell it moves.
    if (!introduced && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(([en]) => {
        if (!en.isIntersecting) return;
        io.disconnect();
        if (introduced) return;
        introduced = true;
        goTo(FRONT, 1500);
      }, { threshold: 0.45 });
      io.observe(view);
    } else if (!introduced) {
      q = FRONT.slice();
      render();
    }
  }
})();
