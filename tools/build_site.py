#!/usr/bin/env python3
"""Builds every page of the site from the content below.

Run from anywhere:  python3 tools/build_site.py
Pages share one stylesheet (assets/site.css) and one script (assets/site.js).
"""
import hashlib
import html
import json
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'tools' / 'data'
E = html.escape

COURSE = 'GE1501 Cornerstone of Engineering 1'
TERM = 'Fall 2026'
NAME = 'Ethan Rapoport'

PROJECTS = [
    dict(slug='pico-0', num='01', code='Pico-0-1', name='Getting Started with Raspberry Pi Pico',
         date='Oct 2026', tags=['LEDs', 'Light sensor', 'PWM'], led='rgb',
         thumb='images/pico-01/hero.jpg', thumb_alt='RGB LED glowing blue on the breadboard'),
    dict(slug='pico-2', num='02', code='Pico-2', name='Tilt Switch, Light Sensors and Servo',
         date='Nov 2026', tags=['Tilt switch', 'LDRs', 'Servo'], led='red',
         thumb='images/pico-2/hw-open.jpg', thumb_alt='Box of ping-pong balls with the lid opened by a servo'),
    dict(slug='pico-3', num='03', code='Pico-3', name='Distance and Speed Meter',
         date='Nov 2026', tags=['Ultrasonic sensor', 'LCD'], led='yellow',
         thumb='images/pico-3/cover.jpg', thumb_alt='Breadboard circuit with an LCD screen and an ultrasonic sensor'),
    dict(slug='final', num='04', code='Final Project', name='Light Theremin',
         date='Dec 2026', tags=['LDRs', 'Passive buzzers', 'Ultrasonic sensor', 'LED strip'], led='',
         thumb='images/final/overview.jpg', thumb_alt='The finished laser-cut enclosure with the electronics inside'),
]


TUNNEL_ATLAS = 'images/tunnel-atlas.jpg'
TUNNEL_COLS, TUNNEL_ROWS = 6, 4
TUNNEL_PHOTOS = [
    'images/final/front-lit.jpg', 'images/pico-01/rainbow.jpg', 'images/pico-2/hw-open.jpg', 'images/pico-3/cover.jpg',
    'images/pico-01/hero.jpg', 'images/final/below-leds.jpg', 'images/pico-2/step2-whole.jpg', 'images/pico-01/siren.jpg',
    'images/hero-breadboard.jpg', 'images/final/inside-leds.jpg', 'images/pico-01/gallery-rainbow.jpg', 'images/pico-2/step1-whole.jpg',
    'images/pico-01/blinker.jpg', 'images/final/overview.jpg', 'images/pico-2/hw-close.jpg', 'images/pico-01/dimmer.jpg',
    'images/pico-2/step3-whole.jpg', 'images/final/side-2.jpg', 'images/pico-01/gallery-siren.jpg', 'images/pico-2/step1-parts.jpg',
    'images/final/side.jpg', 'images/pico-2/step3-pins.jpg', 'images/pico-2/hw-whole.jpg', 'images/pico-2/step1-a.jpg',
]
EXPAND_PHOTO = 'images/expand-lid.jpg'


def cover_crop(im, w, h):
    s = max(w / im.width, h / im.height)
    im = im.resize((max(w, round(im.width * s)), max(h, round(im.height * s))), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def build_generated_images():
    tw, th = 400, 250
    sheet = Image.new('RGB', (tw * TUNNEL_COLS, th * TUNNEL_ROWS), (11, 11, 11))
    for i, src in enumerate(TUNNEL_PHOTOS):
        with Image.open(ROOT / src) as im:
            tile = cover_crop(im.convert('RGB'), tw, th)
        sheet.paste(tile, ((i % TUNNEL_COLS) * tw, (i // TUNNEL_COLS) * th))
    sheet.save(ROOT / TUNNEL_ATLAS, quality=78, optimize=True, progressive=True)
    if not (ROOT / EXPAND_PHOTO).exists():
        with Image.open(ROOT / 'images/pico-2/hw-open.jpg') as im:
            im.convert('RGB').save(ROOT / EXPAND_PHOTO, quality=82, optimize=True, progressive=True)


def version(path):
    return hashlib.sha1((ROOT / path).read_bytes()).hexdigest()[:8]


_dims = {}


def dims(src):
    if src not in _dims:
        with Image.open(ROOT / src) as im:
            _dims[src] = im.size
    return _dims[src]


def img(src, alt, cls='', loading='lazy', style=''):
    w, h = dims(src)
    c = f' class="{cls}"' if cls else ''
    s = f' style="{style}"' if style else ''
    return (f'<img src="{src}" alt="{E(alt)}" width="{w}" height="{h}" '
            f'loading="{loading}" decoding="async"{c}{s}>')


ARROW_RIGHT = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" '
               'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>')
ARROW_LEFT = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" '
              'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>')
ARROW_DOWN = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" '
              'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>')
SUN = ('<svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" '
       'stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4'
       'M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>')
MOON = ('<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" '
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 '
        '8 8 0 1 0 20 14.5Z"/></svg>')
FAVICON = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E"
           "%3Crect width='32' height='32' rx='7' fill='%230b0b0b'/%3E%3Ccircle cx='16' cy='16' r='7' fill='%23e4ff3a'/%3E%3C/svg%3E")


# ---------------------------------------------------------------- layout

def layout(*, title, description, body, current, is_home=False, progress=False):
    css_v, js_v = version('assets/site.css'), version('assets/site.js')
    home = '#top' if is_home else './'
    about_href = '#about' if is_home else './#about'

    def cur(slug):
        return ' aria-current="page"' if slug == current else ''

    menu_items = '\n'.join(
        f'<li><a href="{p["slug"]}.html" style="--i:{i}"{cur(p["slug"])}><span class="menu-num">{p["num"]}</span>'
        f'<span class="menu-title">{E(p["code"])}</span><span class="menu-sub">{E(p["name"])}</span></a></li>'
        for i, p in enumerate(PROJECTS))
    footer_links = ''.join(f'<a href="{p["slug"]}.html">{E(p["code"])}</a>' for p in PROJECTS)
    header_links = ''.join(f'<a href="{p["slug"]}.html"{cur(p["slug"])}>{E(p["code"])}</a>' for p in PROJECTS)

    return f'''<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{E(title)}</title>
<meta name="description" content="{E(description)}">
<meta name="theme-color" content="#0b0b0b">
<meta property="og:title" content="{E(title)}">
<meta property="og:description" content="{E(description)}">
<link rel="icon" href="{FAVICON}">
<script>(function(){{var d=document.documentElement;d.classList.add('js');try{{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')d.dataset.theme=t;}}catch(e){{}}}})();</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="assets/site.css?v={css_v}">
</head>
<body id="top">
<a class="skip" href="#main">Skip to content</a>
{'<div class="progress" aria-hidden="true"><span></span></div>' if progress else ''}
<header class="site-header">
  <div class="wrap header-inner">
    <a class="wordmark" href="{home}">{NAME}</a>
    <nav class="header-nav" aria-label="Main">
      {header_links}
      <a href="{about_href}">About</a>
    </nav>
    <div class="header-actions">
      <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch to light theme">{SUN}{MOON}</button>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="menu"><span class="menu-label">Menu</span><span class="menu-icon" aria-hidden="true"><i></i><i></i></span></button>
    </div>
  </div>
</header>

<div class="menu" id="menu" aria-hidden="true" inert>
  <div class="menu-bg"></div>
  <div class="wrap menu-inner">
    <p class="eyebrow">Projects</p>
    <ol class="menu-list">
{menu_items}
    </ol>
    <div class="menu-foot">
      <a href="{home}">Home</a>
      <a href="{about_href}">About</a>
      <span class="muted">{COURSE} · {TERM}</span>
    </div>
  </div>
</div>

<main id="main">
{body}
</main>

<footer class="site-footer">
  <div class="tunnel" data-tunnel data-atlas="{TUNNEL_ATLAS}?v={version(TUNNEL_ATLAS)}" data-cols="{TUNNEL_COLS}" data-rows="{TUNNEL_ROWS}">
    <canvas class="tunnel-canvas" aria-hidden="true"></canvas>
    <h2 class="display tunnel-title">Thank you</h2>
    <div class="footer-bar"><div class="wrap"><div class="footer-grid">
      <div>
        <p class="footer-name">{NAME}</p>
        <p class="muted">{COURSE} · {TERM}</p>
      </div>
      <nav class="footer-links" aria-label="Projects">{footer_links}</nav>
      <a class="to-top" href="#top">Back to top ↑</a>
    </div></div></div>
  </div>
</footer>
<script src="assets/site.js?v={js_v}" defer></script>
</body>
</html>
'''


# ---------------------------------------------------------------- pieces

def fig(src, alt, caption='', pos=None, reveal=True, delay=0):
    style = f'object-position:{pos}' if pos else ''
    cap = f'<figcaption>{E(caption)}</figcaption>' if caption else ''
    rv = ''
    return (f'<figure class="m"{rv}><a class="zoom" href="{src}" data-zoom aria-label="View larger: {E(alt)}">'
            f'{img(src, alt, style=style)}</a>{cap}</figure>')


def video(src, poster, label, caption='', portrait=False):
    w, h = dims(poster)
    cap = f'<figcaption>{E(caption)}</figcaption>' if caption else ''
    cls = 'm portrait-video' if portrait else 'm'
    return (f'<figure class="{cls}"><video src="{src}" poster="{poster}" width="{w}" height="{h}" controls playsinline '
            f'preload="metadata" aria-label="{E(label)}"></video>{cap}</figure>')


def sub(title):
    return f'<div class="sub"><h3>{E(title)}</h3></div>'


PY_KW = set('False None True and as break class continue def elif else except finally for from global if '
            'import in is lambda not or pass raise return try while with yield'.split())
PY_BI = set('print range min max int abs len round float str'.split())
TOKEN = re.compile(r'(?P<c>#[^\n]*)|(?P<s>"[^"\n]*"|\'[^\'\n]*\')|(?P<n>\b\d+(?:\.\d+)?\b)|(?P<w>[A-Za-z_][A-Za-z_0-9]*)')


def highlight(code):
    out, i, after_def = [], 0, False
    for m in TOKEN.finditer(code):
        out.append(E(code[i:m.start()]))
        t = m.group(0)
        cls = None
        if m.group('c'):
            cls = 't-c'
        elif m.group('s'):
            cls = 't-s'
        elif m.group('n'):
            cls = 't-n'
        else:
            if after_def:
                cls = 't-f'
            elif t in PY_KW:
                cls = 't-k'
            elif t in PY_BI:
                cls = 't-b'
            elif t.isupper() and len(t) > 1:
                cls = 't-u'
            after_def = t in ('def', 'class')
        out.append(f'<span class="{cls}">{E(t)}</span>' if cls else E(t))
        i = m.end()
    out.append(E(code[i:]))
    lines = ''.join(out).split('\n')
    return '\n'.join(f'<span class="ln" data-n="{n}">{line}</span>' for n, line in enumerate(lines, 1))


def code_block(src, filename):
    src = src.strip('\n')
    return (f'<div class="code">'
            f'<div class="code-bar"><span>{E(filename)}</span>'
            f'<button class="copy" type="button">Copy</button></div>'
            f'<pre><code>{highlight(src)}</code></pre></div>')


def callout(label, text):
    return f'<p class="callout"><b>{E(label)}</b>{E(text)}</p>'


def section_head(num_label, title, led=None):
    num = f'<p class="s-num">{E(num_label)}</p>' if num_label else ''
    return f'<div class="s-head">{num}<h2 class="s-title">{E(title)}</h2></div>'


def project_page(p, *, sections, meta, intro='', toc=(), cover=None, cover_caption=''):
    idx = PROJECTS.index(p) if p in PROJECTS else len(PROJECTS)
    prev_p = PROJECTS[idx - 1] if idx > 0 else None
    next_p = PROJECTS[idx + 1] if idx < len(PROJECTS) - 1 else None

    meta_html = ''.join(f'<div><dt>{E(k)}</dt><dd>{E(v)}</dd></div>' for k, v in meta)
    toc_html = ''
    if toc:
        items = ''.join(f'<li><a href="#{sid}"><span class="n">{i:02d}</span>{E(label)}</a></li>'
                        for i, (sid, label) in enumerate(toc, 1))
        toc_html = (f'<nav class="toc" data-toc aria-label="On this page">'
                    f'<p class="eyebrow">On this page</p><ol>{items}</ol></nav>')
    intro_html = f'<p class="p-intro">{E(intro)}</p>' if intro else ''
    cover_html = ''
    if isinstance(cover, list):
        cap = f'<figcaption class="wrap">{E(cover_caption)}</figcaption>' if cover_caption else ''
        strip = ''.join(img(src, alt, loading='eager') for src, alt in cover)
        cover_html = f'<figure class="p-cover"><div class="wrap"><div class="frame strip">{strip}</div></div>{cap}</figure>'
    elif cover:
        cap = f'<figcaption class="wrap">{E(cover_caption)}</figcaption>' if cover_caption else ''
        cover_html = (f'<figure class="p-cover"><div class="wrap"><div class="frame">'
                      f'{img(cover[0], cover[1], loading="eager", style=cover[2] if len(cover) > 2 else "")}</div></div>{cap}</figure>')

    def pn(q, label, side):
        if not q:
            return (f'<a href="./#projects"><span class="lbl">{"← " if side == "prev" else ""}Back to{" →" if side == "next" else ""}</span>'
                    f'<span class="t">All projects</span></a>')
        return (f'<a href="{q["slug"]}.html"><span class="lbl">{"← " if side == "prev" else ""}{label}{" →" if side == "next" else ""}</span>'
                f'<span class="t">{E(q["code"])}</span><span class="s">{E(q["name"])}</span></a>')

    body = f'''<article class="project">
  <header class="wrap p-hero">
    <a class="back" href="./#projects">{ARROW_LEFT}All projects</a>
    <h1 class="display p-title">{E(p["code"])}</h1>
    <p class="p-name">{E(p["name"])}</p>
    <dl class="p-meta">{meta_html}</dl>
  </header>
  {cover_html}
  <div class="wrap p-body{"" if toc else " no-toc"}">
    {toc_html}
    <div class="p-content">
      {intro_html}
{sections}
    </div>
  </div>
  <nav class="pn" aria-label="More projects">{pn(prev_p, "Previous", "prev")}{pn(next_p, "Next project", "next")}</nav>
</article>'''
    return body



# ---------------------------------------------------------------- 3D Pico (About section)

# Pin names in board order: pins 1-20 run along one long edge, 21-40 come back along the other.
PIN_NAMES = ['GP0', 'GP1', 'GND', 'GP2', 'GP3', 'GP4', 'GP5', 'GND', 'GP6', 'GP7', 'GP8', 'GP9', 'GND',
             'GP10', 'GP11', 'GP12', 'GP13', 'GND', 'GP14', 'GP15',
             'GP16', 'GP17', 'GND', 'GP18', 'GP19', 'GP20', 'GP21', 'GND', 'GP22', 'RUN', 'GP26', 'GP27',
             'GND', 'GP28', 'ADC_VREF', '3V3(OUT)', '3V3_EN', 'GND', 'VSYS', 'VBUS']
USED_PINS = {19, 20, 21, 22, 31, 32, 36, 38, 40}   # everything wired in Pico-2
PAD_X = [round(1.37 + i * 2.54, 2) for i in range(20)]
MOUNT = [(2, 4.8), (2, 16.2), (49, 4.8), (49, 16.2)]
MONO = "JetBrains Mono, ui-monospace, monospace"


def _poly(points):
    return 'M' + ' L'.join(f'{x:g} {y:g}' for x, y in points)


def _board_defs(prefix):
    notches = ''.join(f'<circle cx="{x}" cy="0" r=".56"/><circle cx="{x}" cy="21" r=".56"/>' for x in PAD_X)
    holes = ''.join(f'<circle cx="{x}" cy="{y}" r="1.05"/>' for x, y in MOUNT)
    return (f'<defs>'
            f'<linearGradient id="{prefix}Pcb" x1="0" y1="0" x2="1" y2="1">'
            f'<stop offset="0" stop-color="#2b7a47"/><stop offset="1" stop-color="#1c5a35"/></linearGradient>'
            f'<linearGradient id="{prefix}Gold" x1="0" y1="0" x2="0" y2="1">'
            f'<stop offset="0" stop-color="#f0d07a"/><stop offset="1" stop-color="#b58d36"/></linearGradient>'
            f'<linearGradient id="{prefix}Sheen" x1="0" y1="0" x2="1" y2="0">'
            f'<stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/>'
            f'<stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
            f'<mask id="{prefix}Cut" maskUnits="userSpaceOnUse" x="-1" y="-1" width="53" height="23">'
            f'<rect width="51" height="21" rx=".45" fill="#fff"/><g fill="#000">{notches}{holes}</g></mask>'
            f'</defs>')


def _pads(prefix, used=lambda top, i: False):
    out = []
    for i, x in enumerate(PAD_X):
        for top in (True, False):
            y, hy = (0, 1.35) if top else (18.5, 19.65)
            lit = used(top, i)
            if lit:
                out.append(f'<rect x="{x - 1.15:.2f}" y="{y - .3 if top else y - .35}" width="2.3" height="3.15" rx=".5" '
                           f'fill="#e4ff3a" opacity=".28"/>')
            out.append(f'<rect x="{x - .8:.2f}" y="{y}" width="1.6" height="2.5" rx=".25" '
                       f'fill="{"#e4ff3a" if lit else f"url(#{prefix}Gold)"}"/>')
            out.append(f'<circle cx="{x}" cy="{hy}" r=".47" fill="#0e1a12"/>')
    rings = ''.join(f'<circle cx="{x}" cy="{y}" r="1.6" fill="url(#{prefix}Gold)"/>' for x, y in MOUNT)
    return ''.join(out) + rings


def _finish(prefix, sheen_var, shade_var):
    return (f'<g style="transform: translateX(calc(var({sheen_var[0]}, 10) * 1px)) skewX(-24deg)">'
            f'<rect x="0" y="-4" width="7" height="29" fill="url(#{prefix}Sheen)" style="opacity: var({sheen_var[1]}, .08)"/></g>'
            f'<rect width="51" height="21" fill="#000" style="opacity: var({shade_var}, .2)"/>')


def pico_front_svg():
    traces = [
        [(23.0, 7.0), (23.0, 5.6), (21.69, 4.3), (21.69, 2.6)],
        [(24.3, 7.0), (24.3, 2.6)],
        [(25.6, 7.0), (25.6, 5.6), (26.77, 4.4), (26.77, 2.6)],
        [(26.9, 7.0), (26.9, 6.0), (29.31, 3.6), (29.31, 2.6)],
        [(28.2, 7.0), (28.2, 6.5), (31.85, 2.85), (31.85, 2.6)],
        [(23.0, 14.0), (23.0, 15.4), (21.69, 16.7), (21.69, 18.4)],
        [(24.3, 14.0), (24.3, 18.4)],
        [(25.6, 14.0), (25.6, 15.6), (26.77, 16.8), (26.77, 18.4)],
        [(26.9, 14.0), (26.9, 15.0), (29.31, 17.4), (29.31, 18.4)],
        [(22.0, 8.0), (19.4, 8.0), (18.4, 7.0), (17.6, 7.0)],
        [(22.0, 9.2), (19.0, 9.2), (17.4, 10.8), (13.2, 10.8), (11.53, 12.5), (11.53, 18.4)],
        [(22.0, 10.4), (20.2, 10.4), (19.15, 11.45), (19.15, 18.4)],
        [(22.0, 11.6), (20.9, 11.6), (16.61, 15.9), (16.61, 18.4)],
        [(22.0, 12.8), (21.4, 12.8), (14.07, 18.0), (14.07, 18.4)],
        [(29.0, 8.2), (33.4, 8.2), (34.39, 7.2), (34.39, 2.6)],
        [(29.0, 9.4), (35.2, 9.4), (36.93, 7.7), (36.93, 2.6)],
        [(29.0, 13.2), (31.4, 13.2)],
        [(29.0, 10.8), (33.8, 10.8), (36.4, 13.4), (36.93, 13.9), (36.93, 18.4)],
        [(29.0, 12.0), (30.4, 12.0), (31.0, 11.4), (37.6, 11.4), (39.47, 13.3), (39.47, 18.4)],
        [(3.9, 8.0), (5.4, 8.0), (6.6, 6.8), (6.6, 5.7)],
        [(3.9, 13.0), (5.5, 13.0), (6.6, 14.1)],
        [(17.6, 4.2), (19.2, 4.2), (19.15, 2.6)],
    ]
    trace_svg = ''.join(f'<path d="{_poly(t)}"/>' for t in traces)
    qfn = []
    for k in range(13):
        o = 22.45 + k * 0.5
        qfn.append(f'<rect x="{o:.2f}" y="6.45" width=".22" height=".5"/><rect x="{o:.2f}" y="14.05" width=".22" height=".5"/>')
        o = 7.45 + k * 0.5
        qfn.append(f'<rect x="21.45" y="{o:.2f}" width=".5" height=".22"/><rect x="29.05" y="{o:.2f}" width=".5" height=".22"/>')
    passives = [(4.6, 8.9, 'c'), (4.6, 10.1, 'c'), (4.6, 11.3, 'r'), (11.3, 8.2, 'cv'), (19.5, 12.8, 'c'),
                (19.5, 14.0, 'r'), (30.3, 6.6, 'c'), (30.3, 15.4, 'c'), (33.4, 15.6, 'r'), (35.6, 12.6, 'cv'),
                (12.8, 13.4, 'r'), (14.4, 13.4, 'c'), (20.6, 5.2, 'c'), (29.7, 4.6, 'cv'), (11.2, 5.2, 'r')]
    pas = []
    for x, y, kind in passives:
        w, h = (.5, .95) if kind == 'cv' else (.95, .5)
        body = '#1d1d1d' if kind == 'r' else '#c6b089'
        pas.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{body}"/>')
        if w > h:
            pas.append(f'<rect x="{x}" y="{y}" width=".2" height="{h}" fill="#dcdcd4"/>'
                       f'<rect x="{x + w - .2:.2f}" y="{y}" width=".2" height="{h}" fill="#dcdcd4"/>')
        else:
            pas.append(f'<rect x="{x}" y="{y}" width="{w}" height=".2" fill="#dcdcd4"/>'
                       f'<rect x="{x}" y="{y + h - .2:.2f}" width="{w}" height=".2" fill="#dcdcd4"/>')
    berry = ''.join(f'<circle cx="{42.6 + dx}" cy="{10.4 + dy}" r=".86"/>' for dx, dy in
                    [(-1.35, 0), (0, 0), (1.35, 0), (-.68, 1.2), (.68, 1.2), (0, 2.35)])
    leaves = ('<path d="M42.45 9.1 C41.6 7.6 40.4 7.3 39.6 7.9 C40.4 8.9 41.4 9.3 42.45 9.1Z"/>'
              '<path d="M42.75 9.1 C43.6 7.6 44.8 7.3 45.6 7.9 C44.8 8.9 43.8 9.3 42.75 9.1Z"/>')
    debug = ''.join(f'<rect x="48.2" y="{y}" width="1.3" height="1.3" rx=".2" fill="url(#pfGold)"/>' for y in (8.1, 10.05, 12.0))
    return (f'<svg viewBox="0 0 51 21" aria-hidden="true" focusable="false">{_board_defs("pf")}'
            f'<g mask="url(#pfCut)">'
            f'<rect width="51" height="21" fill="url(#pfPcb)"/>'
            f'<g fill="none" stroke="#45a265" stroke-width=".2" stroke-linecap="round" stroke-linejoin="round" opacity=".55">{trace_svg}</g>'
            f'{_pads("pf")}'
            f'<g fill="#c9c9c0">{"".join(qfn)}</g>'
            f'{"".join(pas)}'
            f'<rect x="4.3" y="15.3" width=".95" height=".55" fill="#e7f3d6"/>'
            f'{debug}'
            f'<g fill="none" stroke="#f1f1ea" stroke-width=".18" opacity=".92">{berry}{leaves}</g>'
            f'<g fill="#f1f1ea" font-family="{MONO}" font-weight="500" opacity=".92">'
            f'<text x="38.7" y="10.5" font-size=".9" text-anchor="middle" letter-spacing=".04" transform="rotate(-90 38.7 10.5)">Raspberry Pi Pico ©2020</text>'
            f'<text x="8.5" y="16.3" font-size=".7" text-anchor="middle" letter-spacing=".05">BOOTSEL</text>'
            f'<text x="4.0" y="17.25" font-size=".55">LED</text>'
            f'<text x="46.9" y="10.6" font-size=".66" text-anchor="middle" letter-spacing=".05" transform="rotate(-90 46.9 10.6)">DEBUG</text>'
            f'</g>'
            f'{_finish("pf", ("--sx", "--so"), "--shade-front")}'
            f'</g></svg>')


def pico_back_svg():
    def used(top, i):
        pin = i + 1 if top else 40 - i
        return pin in USED_PINS
    labels = []
    for i, x in enumerate(PAD_X):
        for top in (True, False):
            pin = i + 1 if top else 40 - i
            name = E(PIN_NAMES[pin - 1])
            near_hole = i in (0, 1, 18, 19)
            lit = pin in USED_PINS
            attrs = 'fill="#e4ff3a" font-weight="700"' if lit else 'fill="#f1f1ea"'
            tx = x + .45
            if top:
                ty = 6.75 if near_hole else 3.05
                labels.append(f'<text x="{tx:.2f}" y="{ty}" text-anchor="end" {attrs} transform="rotate(-90 {tx:.2f} {ty})">{name}</text>')
            else:
                ty = 14.25 if near_hole else 17.95
                labels.append(f'<text x="{tx:.2f}" y="{ty}" text-anchor="start" {attrs} transform="rotate(-90 {tx:.2f} {ty})">{name}</text>')
    tps = ''.join(f'<circle cx="{x}" cy="{y}" r=".5" fill="url(#pbGold)"/>' for x, y in [(6.3, 10.5), (44.2, 10.5)])
    return (f'<svg viewBox="0 0 51 21" aria-hidden="true" focusable="false">{_board_defs("pb")}'
            f'<g mask="url(#pbCut)">'
            f'<rect width="51" height="21" fill="url(#pbPcb)"/>'
            f'<g fill="none" stroke="#45a265" stroke-width=".2" opacity=".35">'
            f'<path d="M8 10.5 H43"/><path d="M8 9.7 H12 L13 8.7 H18"/><path d="M43 11.3 H38 L37 12.3 H33"/></g>'
            f'{_pads("pb", used)}{tps}'
            f'<g font-family="{MONO}" font-size="1.22" font-weight="500" letter-spacing=".02">{"".join(labels)}</g>'
            f'{_finish("pb", ("--sxb", "--sob"), "--shade-back")}'
            f'</g></svg>')


def _bx(cls, x, y, w, d, h, top=''):
    return (f'<div class="bx {cls}" style="left:calc({x} * var(--mm));top:calc({y} * var(--mm));'
            f'width:calc({w} * var(--mm));height:calc({d} * var(--mm));--h:calc({h} * var(--mm))">'
            f'<i class="t">{top}</i><i class="n"></i><i class="s"></i><i class="w"></i><i class="e"></i></div>')


def pico_model():
    boxes = ''.join([
        _bx('metal usb', -1.3, 6.6, 5.2, 7.8, 2.6),
        _bx('ind', 5.2, 2.7, 2.8, 2.8, 1.3),
        _bx('chip', 8.9, 3.4, 1.8, 1.7, .7),
        _bx('chip', 12.6, 3.0, 5.0, 4.0, 1.1),
        _bx('btn', 6.6, 10.8, 3.8, 3.8, 1.7),
        _bx('chip rp', 22.0, 7.0, 7.0, 7.0, .9, '<span>RP2040</span>'),
        _bx('metal xtal', 31.4, 12.4, 3.2, 2.5, .8),
    ])
    label = ('3D model of a Raspberry Pi Pico. Drag it, or use the arrow keys, to turn it. '
             'The Back button shows the pin labels; the pins I used in Pico-2 are lit: '
             'GP14, GP15, GP16, GP17, GP26, GP27, 3V3(OUT), GND and VBUS.')
    return f'''<figure class="pico-stage" data-pico>
      <div class="pico-view" role="img" tabindex="0" aria-label="{E(label)}">
        <div class="pico-shadow"></div>
        <div class="pico-scene">
          <div class="pico">
            <div class="pico-face pico-front">{pico_front_svg()}{boxes}</div>
            <div class="pico-face pico-back">{pico_back_svg()}</div>
            <i class="pico-edge e-n"></i><i class="pico-edge e-s"></i><i class="pico-edge e-w"></i><i class="pico-edge e-e"></i>
          </div>
        </div>
      </div>
      <figcaption class="pico-controls">
        <span class="pico-buttons" role="group" aria-label="Turn the board">
          <button type="button" data-pico-side="front" aria-pressed="true">Front</button>
          <button type="button" data-pico-side="back" aria-pressed="false">Back</button>
        </span>
        <span class="pico-hint">Drag to turn it</span>
        <span class="pico-legend"><i class="pin-dot" aria-hidden="true"></i>Pins used in Pico-2</span>
      </figcaption>
    </figure>'''


# ---------------------------------------------------------------- home

def build_home():
    rows = []
    for i, p in enumerate(PROJECTS):
        rows.append(f'''      <li><a class="row" href="{p["slug"]}.html">
        <span class="wrap row-inner">
          <span class="row-num">{p["num"]}</span>
          <span class="row-main"><span class="row-title">{E(p["code"])}</span><span class="row-sub">{E(p["name"])}</span></span>
          <span class="row-date">{E(p["date"])}</span>
          <span class="row-arrow">{ARROW_RIGHT}</span>
          {img(p["thumb"], "", cls="row-thumb")}
        </span>
      </a></li>''')

    body = f'''<section class="hero" aria-label="Intro">
  <canvas class="liquid" data-liquid data-src="images/hero-breadboard.jpg" aria-hidden="true"></canvas>
  <canvas class="dots" data-dots aria-hidden="true"></canvas>
  <div class="wrap hero-inner">
    <p class="eyebrow fade-load" style="--d:.15s">{COURSE} · {TERM}</p>
    <h1 class="display hero-title"><span class="line"><span>Ethan</span></span><span class="line"><span>Rapoport</span></span></h1>
    <div class="hero-foot fade-load" style="--d:.5s">
      <p class="hero-lede">Projects I built with a Raspberry Pi Pico, a breadboard and MicroPython.</p>
      <a class="cue" href="#projects"><span>See the projects</span><span class="ring">{ARROW_DOWN}</span></a>
    </div>
  </div>
</section>

<section class="projects" id="projects" aria-labelledby="projects-title">
  <div class="wrap section-head">
    <h2 class="display section-title" id="projects-title">Projects</h2>
  </div>
  <ol class="project-list" data-project-list>
{chr(10).join(rows)}
  </ol>
</section>

<section class="expand" data-expand aria-label="Built by hand">
  <div class="expand-sticky">
    <div class="expand-media">{img(EXPAND_PHOTO, "Box of orange ping-pong balls with its lid opened by a servo, next to the breadboard circuit", loading="lazy")}</div>
    <p class="display expand-words"><span class="ew ew-l">Built</span><span class="expand-slot" aria-hidden="true"></span><span class="ew ew-r">by hand</span></p>
    <a class="expand-cap" href="pico-2.html#homework">Pico-2 · Automatic lid opener {ARROW_RIGHT}</a>
  </div>
</section>

<section class="about" id="about" aria-labelledby="about-title">
  <div class="wrap about-grid">
    <div class="about-copy">
      <h2 class="display section-title" id="about-title">About</h2>
      <p class="about-lede">Hi, I'm Ethan! These are the projects I built for Cornerstone of Engineering 1.</p>
      <p>Each one runs on a Raspberry Pi Pico, wired up on a breadboard and coded in MicroPython.</p>
    </div>
    {pico_model()}
  </div>
</section>'''
    return layout(title=f'{NAME} · Projects', description=f'{NAME}\'s Raspberry Pi Pico projects for {COURSE}, {TERM}.',
                  body=body, current='home', is_home=True)


# ---------------------------------------------------------------- Pico-0-1

def build_pico01():
    p = PROJECTS[0]
    I = 'images/pico-01/'
    challenges = [
        dict(id='siren', n=1, title='Police siren', led='siren', img='siren', alt='Two-LED siren circuit with the red LED lit',
             made="I did all the wiring, learned which resistor corresponds to the LED, and wrote part of the code to control the two LEDs independently. I also had to struggle to get my Pico into the board, because four of its legs are severely bent!",
             works="This was manually coded by telling the LEDs individually to loop a pattern: LED 1 turns on, waits, turns off, then LED 2 turns on, waits, turns off, and it loops, with different wait (time) lengths making it all look like a police flasher, though I couldn’t find a blue LED.",
             wide_alt='Red and yellow LEDs taking turns blinking', wide_cap='The red and yellow LEDs taking turns.'),
        dict(id='blinker', n=2, title='LDR blinker', led='red', img='blinker', alt='Top-down view of the LDR and LED wiring',
             made="I learned to wire an LDR and figure out which resistor goes where, and I also built the code to make the LED flash when it got too dark.",
             works="I first had to measure the LDR’s output for dark by having it print its value constantly. Then I made it so that when the reading drops below a certain value, roughly 14,000, the LED alternates on and off.",
             wide_alt='ldr_on_off.py code in Thonny next to the LED off in light and on with the LDR covered',
             wide_cap='My ldr_on_off.py code, the LED off in room light, and the LED on with the LDR covered.'),
        dict(id='dimmer', n=3, title='Reversed dimmer', led='yellow', img='dimmer', alt='Top-down view of the dimmer circuit with the yellow LED lit',
             made="I first built the red LED dimmer, then switched the code around and changed the LED to a different color so it would dim as it got darker.",
             works="I simply made it so that above a certain value, the LED would turn on, and I had the LDR’s value translate as a ratio into the LED’s brightness, updating as often as possible.",
             wide_alt='ldr_dimmer.py code in Thonny next to the yellow LED going from off to dim to bright',
             wide_cap='My ldr_dimmer.py code, then the LED going from off to dim to bright as I uncover the LDR.'),
        dict(id='rainbow', n=4, title='RGB rainbow', led='rgb', img='rainbow', alt='Top-down view of the RGB LED circuit lit up',
             made="At first it was hard to wire the RGB LED, but I figured it out with my classmate’s help: he pointed out I had a resistor in the wrong spot on one of the LED’s pins. After fixing the wiring, I ran the code to cycle colors and generated a program to cycle them smoothly. Then my professor challenged me to create a program that does the smooth cycling based on an LDR sensor, where full dark = red.",
             works="The code treats the RGB LED as three PWM channels (red, green and blue), and set_color sets each one from 0 to 255. I listed the rainbow colors as RGB values and looped through them, holding each for half a second, then using a fade function that takes 100 small steps to the next color so they blend instead of jumping. In the bonus version, the LDR reading picks the spot on the spectrum, with full dark landing on red.",
             wide_alt='rgb_led.py code in Thonny next to the RGB LED showing red, orange, green and blue',
             wide_cap='My rgb_led.py code and the LED moving through red, orange, green and blue.'),
    ]
    goals = [
        ('siren', 'Challenge 1:', 'Flash two LEDs independently in a police-siren pattern'),
        ('red', 'Challenge 2:', 'Make an LED blink like a warning light when the room gets dark, and turn off when it’s bright'),
        ('yellow', 'Challenge 3:', 'Reverse the dimmer so the LED gets brighter as the room gets brighter'),
        ('rgb', 'Challenge 4:', 'Cycle an RGB LED through the rainbow, then make it respond to an LDR by smoothly shifting color and ending on red in the dark'),
    ]
    goals_html = ''.join(f'<li><b>{E(a)}</b> {E(b)}</li>'
                         for c, a, b in goals)

    parts = []
    parts.append(f'''      <section class="p-section first" id="overview" aria-labelledby="h-overview">
        {section_head("", "What is this project?").replace('class="s-title"', 'class="s-title" id="h-overview"')}
        <div class="split media-right">
          {fig(I + "overview.jpg", "My workstation with the laptop, Pico kit, breadboard and Task 2 worksheet")}
          <div class="s-text"><p>For Pico-0-1, I set up a Raspberry Pi Pico with MicroPython and built four breadboard circuits, each controlled by my own mapping in Thonny. I started with two LEDs blinking like a police siren flasher, then added a light sensor (LDR) to make an LED flash in the dark, used PWM to make an LED’s brightness follow the room’s brightness, and finished with an RGB LED that fades through the rainbow, plus a bonus version that translates light level into color on the visible rainbow spectrum.</p></div>
        </div>
      </section>''')
    parts.append(f'''      <section class="p-section" id="goals" aria-labelledby="h-goals">
        {section_head("", "Goals").replace('class="s-title"', 'class="s-title" id="h-goals"')}
        <div class="split media-right">
          {fig(I + "goals.jpg", "RGB LED and light sensor wired together on the breadboard")}
          <ul class="goals">{goals_html}</ul>
        </div>
      </section>''')
    for c in challenges:
        parts.append(f'''      <section class="p-section" id="{c["id"]}" aria-labelledby="h-{c["id"]}">
        {section_head(f"Challenge {c['n']}", c["title"], c["led"]).replace('class="s-title"', f'class="s-title" id="h-{c["id"]}"')}
        <div class="split">
          {fig(I + c["img"] + ".jpg", c["alt"])}
          <div class="s-text">
            <h3>How it’s made</h3><p>{E(c["made"])}</p>
            <h3>How it works</h3><p>{E(c["works"])}</p>
          </div>
        </div>
        <div class="grid one" style="margin-top:32px">{fig(I + c["img"] + "-wide.jpg", c["wide_alt"], c["wide_cap"])}</div>
      </section>''')
    parts.append(f'''      <section class="p-section" id="bonus" aria-labelledby="h-bonus">
        {section_head("Bonus", "Light-controlled color", "rgb").replace('class="s-title"', 'class="s-title" id="h-bonus"')}
        <div class="split center">
          {video("videos/pico-01-bonus.mp4", I + "bonus-poster.jpg", "Video: covering the LDR changes the RGB LED’s color", "Covering the LDR changes the RGB LED’s color.", portrait=True)}
          <div class="s-text"><p>With an LDR added, the RGB LED shows the room’s light level as a color instead of a brightness, shifting smoothly across the visible spectrum and landing on red at the darkest calibrated reading.</p></div>
        </div>
      </section>''')
    gallery = [
        ('gallery-siren', 'Police siren circuit with my name card', 'Two LEDs, red and yellow, blinking like a police flasher'),
        ('gallery-blinker', 'LDR blinker circuit with my name card', 'A red LED that flashes when it gets too dark'),
        ('gallery-dimmer', 'Reversed dimmer circuit with my name card', 'A yellow LED whose brightness follows the room’s brightness'),
        ('gallery-rainbow', 'RGB rainbow circuit with my name card', 'An RGB LED that cycles through the rainbow'),
    ]
    gal = ''.join(fig(I + f + '.jpg', a, c, delay=i * .06) for i, (f, a, c) in enumerate(gallery))
    parts.append(f'''      <section class="p-section" id="gallery" aria-labelledby="h-gallery">
        {section_head("", "Gallery").replace('class="s-title"', 'class="s-title" id="h-gallery"')}
        <div class="grid two gallery">{gal}</div>
      </section>''')

    body = project_page(
        p,
        toc=[('overview', 'Overview'), ('goals', 'Goals'), ('siren', 'Police siren'), ('blinker', 'LDR blinker'),
             ('dimmer', 'Reversed dimmer'), ('rainbow', 'RGB rainbow'), ('bonus', 'Bonus: light to color'), ('gallery', 'Gallery')],
        sections='\n'.join(parts),
        meta=[('Date', 'October 2026'), ('Built with', 'Raspberry Pi Pico, MicroPython'),
              ('Parts', 'LEDs, RGB LED, LDR, resistors')],
    )
    return layout(title=f'{p["code"]}: {p["name"]} · {NAME}', description='Setting up a Raspberry Pi Pico and building four LED circuits.',
                  body=body, current=p['slug'], progress=True)


# ---------------------------------------------------------------- Pico-2

def build_pico2():
    p = PROJECTS[1]
    T = json.loads((DATA / 'pico2-text.json').read_text())
    M = json.loads((DATA / 'pico2-media.json').read_text())
    R = json.loads((DATA / 'pico2-readings.json').read_text())

    def media(key, cols=''):
        items = M.get(key, [])
        out = []
        for i, it in enumerate(items):
            if it['src'].endswith('.mp4'):
                out.append(video(it['src'], it['poster'], it['alt'], it.get('caption', '')))
            else:
                pos = '50% 42%' if dims(it['src'])[1] > dims(it['src'])[0] else None
                out.append(fig(it['src'], it['alt'], it.get('caption', ''), pos=pos, delay=i * .06))
        cls = f'grid {cols}'.strip()
        return f'<div class="{cls}">{"".join(out)}</div>'

    steps = [('step1', 'Step 1', 'Tilt switch, no code', 'yellow'),
             ('step2', 'Step 2', 'Tilt switch with code', 'red'),
             ('step3', 'Step 3', 'Sun tracker', 'green'),
             ('homework', 'Homework project', 'Automatic lid opener', 'blue')]
    parts = []
    for i, (sid, num, title, led) in enumerate(steps):
        t = T[sid]
        x = [f'      <section class="p-section{" first" if i == 0 else ""}" id="{sid}" aria-labelledby="h-{sid}">',
             '        ' + section_head(num, title, led).replace('class="s-title"', f'class="s-title" id="h-{sid}"'),
             '        <div class="s-text">' + ''.join(f'<p>{E(q)}</p>' for q in t['explain']) + '</div>']
        if t.get('wiring'):
            x.append('        ' + callout('Wiring', t['wiring']))
        if sid == 'step1':
            x.append(sub('Circuit diagram'))
            x.append(media('step1_drawing', 'one narrow'))
        x.append(sub('The circuit'))
        circuit = []
        for k in ('whole', 'pins', 'parts'):
            circuit += M.get(f'{sid}_{k}', [])
        M[f'{sid}_circuit'] = circuit
        x.append(media(f'{sid}_circuit'))
        x.append(sub('It works'))
        x.append(media(f'{sid}_works', 'two'))
        if sid in ('step3', 'homework'):
            x.append(sub('Video'))
            x.append(media(f'{sid}_video', 'one narrow'))
        if sid == 'step3':
            rows = ''
            for label, l, r in R:
                cells = ''
                for v in (l, r):
                    pct = int(v) / 65535
                    cells += (f'<td><div class="reading"><span class="v">{int(v)}</span>'
                              f'<span class="bar"><i style="--p:{pct:.3f}"></i></span></div></td>')
                rows += f'<tr><th scope="row">{E(label)}</th>{cells}</tr>'
            x.append(sub('3a: Sensor readings'))
            x.append('<p class="s-text" style="color:var(--fg-2);max-width:64ch">These are the numbers the Pico printed for each sensor. They go from 0 to 65535, and a bigger number means more light.</p>')
            x.append(f'<div class="table-wrap" style="margin-top:18px"><table class="readings"><thead><tr><th scope="col">Situation</th>'
                     f'<th scope="col">Left LDR (GP26)</th><th scope="col">Right LDR (GP27)</th></tr></thead><tbody>{rows}</tbody></table></div>')
            x.append(sub('Code'))
            x.append(code_block(t['code_a'], 'read_ldrs.py · 3a'))
            x.append(code_block(t['code_b'], 'sun_tracker.py · 3b'))
        elif t.get('code'):
            x.append(sub('Code'))
            x.append(code_block(t['code'], t['code_name']))
        x.append('      </section>')
        parts.append('\n'.join(x))

    body = project_page(
        p,
        intro=T['intro'],
        toc=[('step1', 'Tilt switch, no code'), ('step2', 'Tilt switch with code'), ('step3', 'Sun tracker'), ('homework', 'Lid opener')],
        sections='\n'.join(parts),
        meta=[('Date', 'November 2026'), ('Built with', 'Raspberry Pi Pico, MicroPython'),
              ('Parts', 'Tilt switch, 2 LDRs, servo, obstacle sensor, potentiometer')],
    )
    return layout(title=f'{p["code"]}: {p["name"]} · {NAME}',
                  description='A tilt switch LED, a servo that follows light, and a box lid that opens when a hand comes near.',
                  body=body, current=p['slug'], progress=True)


# ---------------------------------------------------------------- Pico-3

def build_pico3():
    p = PROJECTS[2]
    section = '''      <div class="embed">
        <iframe src="https://www.youtube-nocookie.com/embed/i5qnnIA4JPU?rel=0" title="Pico-3: distance and speed meter" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
      </div>
      <div class="embed-links"><a href="https://youtu.be/i5qnnIA4JPU">Watch on YouTube ↗</a></div>'''
    body = project_page(
        p,
        intro='An ultrasonic sensor measures how far away a hand is (that\'s Kyle\'s hand in the video). The LCD screen shows the distance in cm, how fast the hand is moving in cm/s, and a bar graph.',
        sections=section,
        meta=[('Date', 'November 2026'), ('Built with', 'Raspberry Pi Pico, MicroPython'),
              ('Parts', 'Ultrasonic sensor, LCD screen')],
    )
    return layout(title=f'{p["code"]}: {p["name"]} · {NAME}',
                  description='An ultrasonic sensor and an LCD screen that show distance and speed.',
                  body=body, current=p['slug'], progress=True)


# ---------------------------------------------------------------- Final project

FINAL = PROJECTS[3]
FINAL_CODE = (DATA / 'light_theremin.py').read_text()


def todo(text):
    """A clearly marked spot for content that hasn't been sent yet."""
    return f'<div class="todo"><b>Still needed</b>{E(text)}</div>'


def table(head, rows, cls='log', row_head=True):
    """A plain text table. The first cell of each row is a row header unless row_head is False."""
    th = ''.join(f'<th scope="col">{E(h)}</th>' for h in head) if head else ''
    body = ''
    for r in rows:
        cells = ''.join((f'<th scope="row">{E(c)}</th>' if (i == 0 and row_head) else f'<td>{E(c)}</td>')
                        for i, c in enumerate(r))
        body += f'<tr>{cells}</tr>'
    thead = f'<thead><tr>{th}</tr></thead>' if head else ''
    return f'<div class="table-wrap"><table class="{cls}">{thead}<tbody>{body}</tbody></table></div>'


def text(*paras):
    return '<div class="s-text">' + ''.join(f'<p>{E(q)}</p>' for q in paras) + '</div>'


def build_final():
    p = FINAL
    F = 'images/final/'

    team = table(None, [
        ('Project', 'Light Theremin'),
        ('Group name', 'Musical Maniacs'),
        ('Team', 'Ethan Rapoport, Jim Kuang, Kyle Li'),
    ], cls='log facts')
    need = table(None, [
        ('Purpose', 'Play a recognizable song, produce consistent sounds, sound good, emit light, be relatively simple to learn'),
        ('Target user', 'New players and experienced musicians or curious observers'),
        ('Functionality', 'Make sounds based on the position of a hand as measured by an ultrasonic sensor and LDRs as well as emit light'),
        ('Features', 'Transposition'),
    ], cls='log facts')

    parts_tbl = table(('Component', 'Quantity', 'Purpose'), [
        ('LDR', '3', 'Detects light level'),
        ('LED strip', '1', 'Provides light for the LDRs'),
        ('Passive buzzer', '3', 'Produces sound'),
        ('Ultrasonic sensor', '1', 'Measures how far away the hand is (sets the volume)'),
    ])

    weeks = table(('Week', 'Ethan Rapoport', 'Jim Kuang', 'Kyle Li'), [
        ('Week 1 (11/16 to 11/22)',
         'Worked on the buzzer layout and suggested a second breadboard to spread out the parts. Mocked up an enclosure. (3 h)',
         'Set up the design notebook and finished Steps 1 to 3. Drew a sketch and a code flowchart for a possible design. (4 h)',
         'Prototyped the circuit using parts from earlier assignments. (2.5 h)'),
        ('Week 2 (11/23 to 11/29)',
         'Kept working on the enclosure design: added cutouts for the LDRs, the ultrasonic sensor and the wiring, and finished the measurements. Measured the kerf and the material thickness. (2 h)',
         'Started writing the code. (2 h)',
         'Finished the circuit on a breadboard and started the AutoCAD file. (2 h)'),
        ('Week 3 (11/30 to 12/6)',
         'Helped test at every step. Finished the enclosure model and fixed its scale. Fixed the buzzers not playing and voltage errors in the earlier wiring. (3 h)',
         'Made sure the code worked with the full circuit. Updated the notebook up to Step 5c. Made a new flowchart for the updated code. (3 h)',
         'Finished the AutoCAD drawing and rebuilt the circuit on the breadboard to make it neater. (4 h)'),
        ('Week 4 (12/7 to 12/8)',
         'Finished and exported the laser-cut files. Worked with Jim and Kyle to get the laser cutting checked off, and worked around a plywood shortage. Put the enclosure together with Kyle, then worked into the night troubleshooting and finishing the project. (4 h)',
         'Laser-cut the enclosure. Updated the design notebook. (4 h)',
         'Helped Jim laser-cut the cardboard enclosure, put the enclosure together and installed the electronics. (4 h)'),
    ], cls='log weeks')

    owners = table(('Who', 'What they worked on'), [
        ('Ethan', 'Passive buzzer, breadboard, S8050 transistor'),
        ('Jim', 'Passive buzzer, S8050 transistor'),
        ('Kyle', 'Pico kit, breadboard'),
    ])

    tests = table(('Date', 'What was tested', 'Condition', 'Expected result', 'Actual result', 'Fix or next step'), [
        ('12/3/2026', 'LDRs detect light level', 'Well-lit room', 'LDR readings change when covered', 'LDR readings change', 'Link each LDR to a buzzer'),
        ('12/3/2026', 'Buzzers make noise', 'Well-lit room', 'Buzzers make noise at a steady volume, with the pitch changing with their LDR reading',
         'Buzzers make sound and change pitch when their LDR is covered', 'Test if the ultrasonic sensor can control volume'),
        ('12/3/2026', 'Ultrasonic sensor measures distance', 'Hand about 1 ft away', 'Sensor measures the distance to the hand', 'No echo', 'Check the code and the sensor wiring'),
        ('12/3/2026', 'Everything together: ultrasonic sensor, LDRs, buzzers, LED strip', 'LED held above, hand placed some distance from the ultrasonic sensor',
         'LED strip turns on, LDRs measure light, ultrasonic sensor measures distance, buzzers change with light and distance', 'Same as expected', 'Finish the housing'),
    ], cls='log tests')

    showcase = [
        ('overview.jpg', 'The finished enclosure on a table, with the breadboard and battery pack underneath', 'All done: the laser-cut box with everything installed.'),
        ('front-lit.jpg', 'Front view with the LED strip lit along the top edge', 'The LED strip lit up along the top.'),
        ('inside-leds.jpg', 'Looking into the enclosure at the LED strip and the ultrasonic sensor', 'Looking inside: the LED strip on the ceiling and the ultrasonic sensor on the side wall.'),
        ('below-leds.jpg', 'Low angle view of the lit LED strip inside the enclosure', 'The LED strip from underneath.'),
        ('inside-sensor.jpg', 'The ultrasonic sensor mounted on the inside wall', 'The ultrasonic sensor, mounted on the inside wall.'),
        ('floor-ldrs.jpg', 'Three light sensors set into the enclosure floor', 'The three LDRs, set into the floor.'),
        ('side.jpg', 'Side view showing the wiring under the floor and the battery pack', 'All the wiring hides under the floor, powered by a battery pack.'),
        ('side-2.jpg', 'Side view of the enclosure with the lid edge and finger joints', 'The finger joints that hold the panels together.'),
    ]
    gal = ''.join(fig(F + f, a, c) for f, a, c in showcase)

    def head(sid, hid, num, title, first=False):
        return (f'      <section class="p-section{" first" if first else ""}" id="{sid}" aria-labelledby="{hid}">\n'
                f'        <div class="s-head"><p class="s-num">{E(num)}</p><h2 class="s-title" id="{hid}">{E(title)}</h2></div>')

    sections = f"""{head('checkpoint-0', 'h-c0', 'Checkpoint 0', 'Team and project', first=True)}
        {team}
        {sub("The problem")}
        {text("We felt like there weren't many unusual instruments out there. There are tons of wind and string instruments, but hardly any that run on light or electricity. The theremin already does electricity, so we wanted to try one that plays with light.")}
        {sub("What we wanted it to do")}
        {need}
      </section>
{head('checkpoint-1', 'h-c1', 'Checkpoint 1', 'Project plan')}
        {text("We each sketched our own idea first, then picked one design together: 3 light sensors (LDRs), 3 passive buzzers and an ultrasonic sensor, all inside an open box. Three LDRs plus the distance sensor gave us a lot of ways to control the sound.",
              "The LED strip shines down on the LDRs, and each LDR gets its own buzzer. Put your hand over one and it sees less light, so its buzzer starts playing.")}
        {sub("Parts list")}
        {parts_tbl}
        {sub("Rough enclosure sketch")}
        <div class="grid two fit">
          {fig(F + "sketch-final.jpg", "Hand-drawn sketch of the final design: side, top and isometric views showing the LED strip, ultrasonic sensor, LDRs, passive buzzers and Pico", "The design we went with, drawn from the side, the top and at an angle. It shows the LED strip, the ultrasonic sensor, the LDRs, the buzzers and the Pico, and where they all go.")}
          {fig(F + "sketch-jim.jpg", "Hand-drawn sketch of an earlier design idea: front, top and isometric views of a wooden enclosure with an LED strip, LDRs and passive buzzers", "Jim's first idea: a wooden box with the LED strip up top and the LDRs and buzzers along the bottom, drawn from the front, the top and at an angle.")}
        </div>
        {sub("Flowchart")}
        <div class="grid one narrow fit">{fig(F + "flowchart-hand.jpg", "Hand-drawn flowchart: start, turn on the LED strip, get readings from LDRs 1, 2 and 3, average them to get the room brightness, then check each LDR in turn and have its buzzer play a frequency based on darkness if it sees less light than average, looping back to LDR 1", "Our hand-drawn flowchart. The Pico turns on the LED strip, reads all three LDRs and averages them to get the room's brightness. Then it checks each LDR in turn. If one sees less light than that average, its buzzer plays a note based on how dark it is, and then it loops back around.")}
          {fig(F + "flowchart.png", "Flowchart: start, turn on the LED strip, read and average the LDRs, find the max distance with the ultrasonic sensor, then loop: read the LDRs, set each buzzer's pitch, set the volume from the distance, and play each buzzer whose LDR sees less light than average", "The digital version we made later for the updated code. It adds the ultrasonic sensor, which feeds into the volume.")}</div>
        {sub("Weekly log")}
        {weeks}
      </section>
{head('checkpoint-2', 'h-c2', 'Checkpoint 2', 'Electronics and code')}
        {sub("My component")}
        {text("Each of us took charge of different parts. I worked on a passive buzzer, the breadboard and an S8050 transistor, which switches the buzzer on and off. Jim had a buzzer and a transistor too, and Kyle handled the Pico kit and a breadboard. In week 3 I tracked down why the buzzers weren't playing and fixed some voltage problems in our earlier wiring.")}
        {owners}
        {sub("Wiring")}
        {callout("Which pin goes where", "LDRs: GP28 (left), GP27 (middle), GP26 (right). LED strip: GP16. Buzzers: GP2 (left), GP5 (middle), GP7 (right), each switched by an S8050 transistor. Ultrasonic sensor: trig GP0, echo GP1.")}
        <div class="grid one fit">{fig(F + "wiring.png", "Wiring diagram: three LDRs with resistors, an 8-LED strip, three passive buzzers each with a transistor and resistor, and the ultrasonic sensor, all wired to the Pico", "Our wiring diagram: the three LDRs, the LED strip, the buzzers with their transistors, and the ultrasonic sensor, all hooked up to the Pico.")}</div>
        <div class="grid one narrow">{fig(F + "assembly.jpg", "The cardboard enclosure with the breadboard, Pico and battery pack under its floor", "Everything lives under the floor of the box: the breadboard, the Pico and a battery pack.")}</div>
        {sub("Testing log")}
        {text("We tested on 12/3, one piece at a time and then everything together. The ultrasonic sensor gave us no echo at first, so we went back and checked the code and the wiring before the full test.")}
        {tests}
        {sub("Code")}
        {text("Jim wrote the final code. Here it is in full.")}
        {code_block(FINAL_CODE, "Kuang_picoproject.py · final code, 12/14/2026")}
      </section>
{head('showcase', 'h-fs', 'Final showcase', 'Finished project')}
        {text("Here's how you play it. When you switch it on, the Pico checks how bright the room is by averaging the three LDRs, then lights up the LED strip. Cover an LDR with your hand and its buzzer kicks in. The darker you make it, the lower the note, The ultrasonic sensor handles the volume: the closer your hand, the quieter it plays, up to full volume at about 25 cm away.")}
        {sub("AutoCAD enclosure design")}
        <div class="grid one fit">{fig(F + "cad.png", "CAD drawing of the flat enclosure panels with finger-joint edges, including two round holes for the ultrasonic sensor and a row of small square holes", "The box laid out flat for the laser cutter, with finger joints along the edges. I drew it on 12/4, and we turned in the cut file (UltraBox.svg) on 12/7.")}</div>
        {sub("It works")}
        <div class="grid one narrow">{video("videos/final-demo.mp4", F + "demo-poster.jpg", "Video: a hand placed inside the enclosure while it lights up", "The finished project in action.")}</div>
        {sub("The laser-cut box, with everything installed")}
        <div class="grid two">{gal}</div>
      </section>
{head('next', 'h-next', "What's next", 'Coming to the Mills College Art Museum')}
        {text("We're not done with it yet. Right now we're rebuilding and upgrading the Light Theremin for an installation at the Mills College Art Museum. Once the new version is finished, come try it out in person!")}
      </section>"""
    body = project_page(
        p,
        intro='For our final project, my team (the Musical Maniacs: me, Jim Kuang and Kyle Li) built an instrument you play with light. Three light sensors sit under an LED strip, and when you cover one with your hand, its buzzer plays a note.',
        sections=sections,
        toc=[('checkpoint-0', 'Team and project'), ('checkpoint-1', 'Project plan'),
             ('checkpoint-2', 'Electronics and code'), ('showcase', 'Finished project'), ('next', "What's next")],
        meta=[('Date', 'December 2026'), ('Team', 'Ethan Rapoport, Jim Kuang, Kyle Li'),
              ('Built with', 'Raspberry Pi Pico, MicroPython, laser-cut cardboard')],
    )
    return layout(title=f'{p["code"]}: {p["name"]} · {NAME}',
                  description='Light Theremin: a light-based instrument built with a Raspberry Pi Pico, three LDRs, three buzzers and an ultrasonic sensor.',
                  body=body, current=p['slug'], progress=True)


def redirect(to, label):
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(label)} · {NAME}</title>
<meta http-equiv="refresh" content="0; url={to}">
<link rel="canonical" href="{to}">
<style>body{{margin:0;background:#0b0b0b;color:#f3f3ee;font:16px/1.5 system-ui,sans-serif;min-height:100vh;display:grid;place-items:center}}a{{color:#e4ff3a}}</style>
</head>
<body><p>This page moved to <a href="{to}">{E(label)}</a>.</p></body>
</html>
'''


def main():
    build_generated_images()
    pages = {
        'index.html': build_home(),
        'pico-0.html': build_pico01(),
        'pico-2.html': build_pico2(),
        'pico-3.html': build_pico3(),
        'final.html': build_final(),
        'pico-1.html': redirect('pico-0.html', 'Pico-0-1'),
        'video.html': redirect('pico-3.html', 'Pico-3'),
    }
    for name, content in pages.items():
        (ROOT / name).write_text(content, encoding='utf-8')
        print(f'wrote {name} ({len(content.encode()) // 1024} KB)')


if __name__ == '__main__':
    main()
