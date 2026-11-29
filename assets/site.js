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
          { duration: 700, easing: EASE, pseudoElement: '::view-transition-new(root)' }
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
    if (e.key === 'Escape' && doc.classList.contains('menu-open')) { setMenu(false); if (menuBtn) menuBtn.focus(); }
  });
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
    const still = reduce();
    const touch = !finePointer;
    const GAP = 28;
    const LIT = 0.45;
    const weights = Array.from({ length: TRAIL }, (_, i) => 1 - (i / TRAIL) * 0.55);
    const norm = Math.sqrt(weights.reduce((sum, k) => sum + k * k, 0));
    const blobs = weights.map((k) => ({ x: 0, y: 0, r: 0, k }));
    const start = performance.now();
    let w = 0, h = 0, restR = 120, placed = false;
    let px = 0, py = 0, pointerIn = false, lastMove = 0;
    let size = still ? 1 : 0, sizeTarget = size, mix = 0;
    let dotColor = '#262624', glow = '228,255,58', tone = [0.8, 0.9, 0.4];
    let liquid = null;
    let raf = 0, timer = 0, last = 0, inView = true;
    const lit = [];

    const readTheme = () => {
      dotColor = cssVar('--dot', dotColor);
      glow = cssVar('--glow', glow);
      tone = doc.dataset.theme === 'light' ? [1.0, 0.95, 0.24] : [0.8, 0.9, 0.4];
    };

    // Where the liquid rests when nobody is steering it.
    const restPoint = (t) => {
      if (touch && !still) {
        return [w * (0.6 + 0.17 * Math.sin(t * 0.21)), h * (0.27 + 0.07 * Math.sin(t * 0.29 + 1.2))];
      }
      return w < 700 ? [w * 0.62, h * 0.26] : [w * 0.74, h * 0.32];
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
      const eHead = 1 - Math.pow(0.82, dt);
      const eTail = 1 - Math.pow(0.62, dt);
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
      const showing = liquid && size > 0.01;
      if (liquid) { if (showing) liquid.draw(blobs, t, tone); else liquid.clear(); }

      if (settling || showing || touch) {
        // Calm frame rate when nobody is steering: phones while not touching, desktops after 2.5s idle.
        const calm = touch ? !pointerIn : !settling && performance.now() - lastMove > 2500;
        schedule(calm);
      }
    };

    // When nothing is moving, the liquid edge keeps rippling at a calmer frame rate.
    function schedule(slow) {
      if (raf || timer) return;
      if (slow) timer = setTimeout(() => { timer = 0; if (!raf) raf = requestAnimationFrame(tick); }, 40);
      else raf = requestAnimationFrame(tick);
    }
    const kick = () => {
      if (still || !inView) return;
      if (timer) { clearTimeout(timer); timer = 0; }
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const resize = () => {
      const r = dotsCanvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      dotsCanvas.width = Math.round(w * dpr);
      dotsCanvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      restR = clamp(Math.min(w, h) * 0.17, 76, 150);
      if (!placed || still) {
        const [rx, ry] = restPoint(now());
        blobs.forEach((b) => { b.x = rx; b.y = ry; });
        placed = true;
      }
      for (const b of blobs) b.r = (size * restR * b.k) / norm;
      if (liquid) liquid.resize(w, h);
      drawDots();
      if (liquid && size > 0.01) liquid.draw(blobs, now(), tone);
      kick();
    };

    const setPointer = (cx, cy) => {
      const r = dotsCanvas.getBoundingClientRect();
      px = cx - r.left;
      py = cy - r.top;
      pointerIn = true;
      lastMove = performance.now();
      kick();
    };

    if (!still) {
      if (finePointer) {
        heroEl.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') setPointer(e.clientX, e.clientY); });
        heroEl.addEventListener('pointerleave', () => { pointerIn = false; lastMove = performance.now(); kick(); });
      } else {
        const onTouch = (e) => { const tp = e.touches[0]; if (tp) setPointer(tp.clientX, tp.clientY); };
        heroEl.addEventListener('touchstart', onTouch, { passive: true });
        heroEl.addEventListener('touchmove', onTouch, { passive: true });
        heroEl.addEventListener('touchend', () => { pointerIn = false; kick(); }, { passive: true });
      }
      setTimeout(() => { sizeTarget = 1; kick(); }, 650);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => {
        inView = en.isIntersecting;
        if (inView) { last = 0; kick(); }
      }, { threshold: 0 }).observe(heroEl);
    }

    document.addEventListener('themechange', () => {
      readTheme();
      drawDots();
      if (liquid && size > 0.01) liquid.draw(blobs, now(), tone);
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

  /* ---------- Project list: preview that follows the cursor ---------- */
  const list = $('[data-project-list]');
  const preview = $('.preview');
  if (list && preview && finePointer) {
    const imgs = $$('img', preview);
    const rows = $$('.row', list);
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, shown = false, current = -1;
    const smooth = reduce() ? 1 : .14;
    const tick = () => {
      const dx = tx - x;
      x += dx * smooth;
      y += (ty - y) * smooth;
      const rot = reduce() ? 0 : Math.max(-8, Math.min(8, dx * .05));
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
        if (current !== i) {
          // The new photo wipes up over the previous one.
          imgs.forEach((im, j) => {
            im.classList.toggle('is-prev', j === current);
            im.classList.toggle('is-active', j === i);
          });
          current = i;
        }
        preview.classList.add('is-visible');
        shown = true;
      });
    });
    list.addEventListener('pointerleave', () => { preview.classList.remove('is-visible'); shown = false; });
    addEventListener('scroll', () => {
      if (shown && !list.matches(':hover')) { preview.classList.remove('is-visible'); shown = false; }
    }, { passive: true });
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
          anim = img.animate(frames, { duration: 700, easing: EASE });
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
        anim = img.animate([frames[1], frames[0]], { duration: 560, easing: EASE, fill: 'forwards' });
        anim.onfinish = () => {
          img.classList.remove('is-ready');
          if (anim) anim.cancel();
          anim = null;
          done();
        };
      } else {
        img.classList.remove('is-ready');
        setTimeout(done, 320);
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
     Footer: the breadboard dots go to hyperspace
     ========================================================================== */
  const warpCanvas = $('[data-warp]');
  if (warpCanvas && warpCanvas.getContext) {
    const ctx = warpCanvas.getContext('2d');
    const footer = warpCanvas.parentElement;
    const still = reduce();
    const COUNT = 200;
    const DEPTH = 1000;
    const stars = Array.from({ length: COUNT }, () => ({ x: 0, y: 0, z: 0, pz: 0, lime: false, size: 1 }));
    let w = 0, h = 0, cx = 0, cy = 0, focal = 400;
    let ox = 0, oy = 0, tox = 0, toy = 0;
    let boost = 0, raf = 0, last = 0, inView = false, atBottom = false;
    let glow = '228,255,58', dim = '138,138,130';

    const readTheme = () => {
      glow = cssVar('--glow', glow);
      dim = hexToRgb(cssVar('--muted', '#8a8a82'), dim);
    };

    const spawn = (s, anywhere) => {
      const a = Math.random() * Math.PI * 2;
      const rad = 40 + Math.random() * 920;
      s.x = Math.cos(a) * rad;
      s.y = Math.sin(a) * rad * 0.62;
      s.z = anywhere ? 60 + Math.random() * (DEPTH - 60) : DEPTH;
      s.pz = s.z;
      s.lime = Math.random() < 0.3;
      s.size = 0.7 + Math.random() * 0.8;
    };
    stars.forEach((s) => spawn(s, true));

    // Streaks are drawn with a fixed "shutter" length so they look the same at any frame rate.
    const SHUTTER = 3.2;
    const render = (speed, dt) => {
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round';
      const vx = cx + ox, vy = cy + oy;
      for (const s of stars) {
        s.z -= speed * dt;
        if (s.z < 6) { spawn(s, false); continue; }
        s.pz = Math.min(DEPTH, s.z + speed * SHUTTER);
        const k = focal / s.z;
        const x = vx + s.x * k;
        const y = vy + s.y * k;
        if (x < -40 || x > w + 40 || y < -40 || y > h + 40) { spawn(s, false); continue; }
        const pk = focal / s.pz;
        const qx = vx + s.x * pk;
        const qy = vy + s.y * pk;
        const near = 1 - s.z / DEPTH;
        const alpha = Math.min(1, near * 1.5) * (s.lime ? 0.9 : 0.55);
        if (alpha < 0.02) continue;
        const lw = s.size * (0.5 + near * 1.6);
        const color = `rgba(${s.lime ? glow : dim},${alpha.toFixed(3)})`;
        if (Math.abs(x - qx) + Math.abs(y - qy) < 1.2) {
          ctx.fillStyle = color;
          ctx.fillRect(x - lw / 2, y - lw / 2, lw, lw);
        } else {
          ctx.strokeStyle = color;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(qx, qy);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      }
    };

    const tick = (stamp) => {
      raf = 0;
      if (!inView) return;
      const dt = last ? Math.min(3, (stamp - last) / 16.667) : 1;
      last = stamp;
      boost *= Math.pow(0.955, dt);
      const e = 1 - Math.pow(0.92, dt);
      ox += (tox - ox) * e;
      oy += (toy - oy) * e;
      render(2.6 + boost, dt);
      raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!still && inView && !raf) { last = 0; raf = requestAnimationFrame(tick); } };

    const resize = () => {
      const r = warpCanvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      warpCanvas.width = Math.round(w * dpr);
      warpCanvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const m = $('.marquee', footer);
      const mr = m && m.getBoundingClientRect();
      cx = w / 2;
      cy = mr && mr.height ? mr.top - r.top + mr.height / 2 : h * 0.35;
      focal = Math.max(w, h) * 0.55;
      if (still) render(0, 0);
    };

    let prevY = scrollY;
    addEventListener('scroll', () => {
      const y = scrollY;
      const dy = y - prevY;
      prevY = y;
      if (!inView || still) return;
      boost = Math.min(64, boost + Math.abs(dy) * 0.2);
      const bottom = y + innerHeight >= doc.scrollHeight - 4;
      if (bottom && !atBottom) boost = Math.max(boost, 58);
      atBottom = bottom;
      kick();
    }, { passive: true });

    if (finePointer && !still) {
      footer.addEventListener('pointermove', (e) => {
        const r = warpCanvas.getBoundingClientRect();
        tox = (e.clientX - r.left - cx) * 0.12;
        toy = (e.clientY - r.top - cy) * 0.12;
      });
      footer.addEventListener('pointerleave', () => { tox = 0; toy = 0; });
    }

    document.addEventListener('themechange', () => { readTheme(); if (still) render(0, 0); });
    readTheme();
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(warpCanvas);
    else addEventListener('resize', resize);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => {
        inView = en.isIntersecting;
        if (inView) kick();
      }, { threshold: 0 }).observe(footer);
    } else { inView = true; kick(); }
  }
})();
