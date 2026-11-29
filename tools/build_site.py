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
    dict(slug='pico-3', num='03', code='Pico-3', name='Project video',
         date='Nov 2026', tags=['Video'], led='yellow',
         thumb='images/pico-3/cover.jpg', thumb_alt='Breadboard circuit with an LCD screen and an ultrasonic sensor'),
]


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
    projects_href = '#projects' if is_home else './#projects'
    about_href = '#about' if is_home else './#about'

    def cur(slug):
        return ' aria-current="page"' if slug == current else ''

    menu_items = '\n'.join(
        f'<li><a href="{p["slug"]}.html" style="--i:{i}"{cur(p["slug"])}><span class="menu-num">{p["num"]}</span>'
        f'<span class="menu-title">{E(p["code"])}</span><span class="menu-sub">{E(p["name"])}</span></a></li>'
        for i, p in enumerate(PROJECTS))
    footer_links = ''.join(f'<a href="{p["slug"]}.html">{E(p["code"])}</a>' for p in PROJECTS)
    marquee_half = ''.join('<span>Thank you</span><span class="star">✦</span><span class="outline">Thank you</span>'
                           '<span class="star">✦</span>' for _ in range(2))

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
    <a class="wordmark" href="{home}"><span class="led pulse" aria-hidden="true"></span>{NAME}</a>
    <nav class="header-nav" aria-label="Main">
      <a href="{projects_href}">Projects</a>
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
  <h2 class="sr-only">Thank you</h2>
  <div class="marquee" aria-hidden="true"><div class="marquee-track">{marquee_half}{marquee_half}</div></div>
  <div class="wrap"><div class="footer-grid">
    <div>
      <p class="footer-name">{NAME}</p>
      <p class="muted">{COURSE} · {TERM}</p>
    </div>
    <nav class="footer-links" aria-label="Projects">{footer_links}</nav>
    <a class="to-top" href="#top">Back to top ↑</a>
  </div></div>
</footer>
<script src="assets/site.js?v={js_v}" defer></script>
</body>
</html>
'''


# ---------------------------------------------------------------- pieces

def fig(src, alt, caption='', pos=None, reveal=True, delay=0):
    style = f'object-position:{pos}' if pos else ''
    cap = f'<figcaption>{E(caption)}</figcaption>' if caption else ''
    rv = f' data-reveal style="--d:{delay:.2f}s"' if reveal else ''
    return (f'<figure class="m"{rv}><a class="zoom" href="{src}" data-zoom aria-label="View larger: {E(alt)}">'
            f'{img(src, alt, style=style)}</a>{cap}</figure>')


def video(src, poster, label, caption='', portrait=False):
    w, h = dims(poster)
    cap = f'<figcaption>{E(caption)}</figcaption>' if caption else ''
    cls = 'm portrait-video' if portrait else 'm'
    return (f'<figure class="{cls}" data-reveal><video src="{src}" poster="{poster}" width="{w}" height="{h}" controls playsinline '
            f'preload="metadata" aria-label="{E(label)}"></video>{cap}</figure>')


def sub(title, count=None):
    c = f'<span>{count:02d}</span>' if count else ''
    return f'<div class="sub" data-reveal><h3>{E(title)}</h3>{c}</div>'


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
    n = src.count('\n') + 1
    long_ = n > 34
    more = (f'<button class="code-more" type="button" aria-expanded="false" data-lines="{n}">Show all {n} lines ↓</button>'
            if long_ else '')
    return (f'<div class="code{" is-long" if long_ else ""}" data-reveal>'
            f'<div class="code-bar"><span><span class="dots3" aria-hidden="true"><i></i><i></i><i></i></span>{E(filename)}</span>'
            f'<button class="copy" type="button">Copy</button></div>'
            f'<pre><code>{highlight(src)}</code></pre>{more}</div>')


def callout(label, text):
    return f'<p class="callout" data-reveal><b>{E(label)}</b>{E(text)}</p>'


def section_head(num_label, title, led=None):
    dot = f'<span class="led {led}" aria-hidden="true"></span>' if led else ''
    return (f'<div class="s-head" data-reveal>{dot}<p class="s-num">{E(num_label)}</p>'
            f'<h2 class="s-title">{E(title)}</h2></div>')


def project_page(p, *, intro, toc, sections, meta, cover=None, cover_caption=''):
    idx = PROJECTS.index(p)
    prev_p = PROJECTS[idx - 1] if idx > 0 else None
    next_p = PROJECTS[idx + 1] if idx < len(PROJECTS) - 1 else None

    meta_html = ''.join(f'<div><dt>{E(k)}</dt><dd>{E(v)}</dd></div>' for k, v in meta)
    toc_html = ''.join(f'<li><a href="#{sid}"><span class="n">{i:02d}</span>{E(label)}</a></li>'
                       for i, (sid, label) in enumerate(toc, 1))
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
            return (f'<div class="pn-empty"><span class="lbl">{label}</span><span class="t">—</span>'
                    f'<span class="s">That\'s the {"first" if side == "prev" else "latest"} project</span></div>')
        return (f'<a href="{q["slug"]}.html"><span class="lbl">{"← " if side == "prev" else ""}{label}{" →" if side == "next" else ""}</span>'
                f'<span class="t">{E(q["code"])}</span><span class="s">{E(q["name"])}</span></a>')

    body = f'''<article class="project">
  <header class="wrap p-hero">
    <a class="back fade-load" style="--d:.1s" href="./#projects">{ARROW_LEFT}All projects</a>
    <p class="p-kicker eyebrow fade-load" style="--d:.2s"><span class="led {p["led"]}" aria-hidden="true"></span>Project {p["num"]} / {len(PROJECTS):02d} · {E(p["date"])}</p>
    <h1 class="display p-title"><span class="line"><span>{E(p["code"])}</span></span></h1>
    <p class="p-name fade-load" style="--d:.3s">{E(p["name"])}</p>
    <dl class="p-meta fade-load" style="--d:.45s">{meta_html}</dl>
  </header>
  {cover_html}
  <div class="wrap p-body">
    <nav class="toc" data-toc aria-label="On this page" data-reveal>
      <p class="eyebrow">On this page</p>
      <ol>{toc_html}</ol>
    </nav>
    <div class="p-content">
      <p class="p-intro" data-reveal>{E(intro)}</p>
{sections}
    </div>
  </div>
  <nav class="pn" aria-label="More projects">{pn(prev_p, "Previous", "prev")}{pn(next_p, "Next project", "next")}</nav>
</article>'''
    return body


# ---------------------------------------------------------------- home

def build_home():
    rows = []
    for i, p in enumerate(PROJECTS):
        tags = ''.join(f'<span class="tag">{E(t)}</span>' for t in p['tags'])
        rows.append(f'''      <li data-reveal style="--d:{i * .08:.2f}s"><a class="row" href="{p["slug"]}.html">
        <span class="wrap row-inner">
          <span class="row-num">{p["num"]}</span>
          <span class="row-main"><span class="row-title">{E(p["code"])}</span><span class="row-sub">{E(p["name"])}</span></span>
          <span class="row-tags">{tags}</span>
          <span class="row-date">{E(p["date"])}</span>
          <span class="row-arrow">{ARROW_RIGHT}</span>
          {img(p["thumb"], "", cls="row-thumb")}
        </span>
      </a></li>''')
    previews = ''.join(img(p['thumb'], p['thumb_alt'], loading='lazy') for p in PROJECTS)

    body = f'''<section class="hero" aria-label="Intro">
  <canvas class="dots" data-dots aria-hidden="true"></canvas>
  <div class="wrap hero-inner">
    <p class="eyebrow status fade-load" style="--d:.15s"><span class="led pulse" aria-hidden="true"></span>{COURSE} · {TERM}</p>
    <h1 class="display hero-title"><span class="line"><span>Ethan</span></span><span class="line"><span>Rapoport</span></span></h1>
    <div class="hero-foot fade-load" style="--d:.5s">
      <p class="hero-lede">Projects I built with a Raspberry Pi Pico, a breadboard and MicroPython.</p>
      <a class="cue" href="#projects"><span>See the projects</span><span class="ring">{ARROW_DOWN}</span></a>
    </div>
  </div>
</section>

<section class="projects" id="projects" aria-labelledby="projects-title">
  <div class="wrap section-head" data-reveal>
    <h2 class="display section-title" id="projects-title">Projects</h2>
    <span class="count">({len(PROJECTS):02d})</span>
  </div>
  <ol class="project-list" data-project-list>
{chr(10).join(rows)}
  </ol>
  <div class="preview" aria-hidden="true"><div class="preview-inner">{previews}</div></div>
</section>

<section class="about" id="about" aria-labelledby="about-title">
  <div class="wrap about-grid">
    <h2 class="display section-title" id="about-title" data-reveal>About</h2>
    <div class="about-body">
      <p class="about-lede" data-reveal>I'm Ethan Rapoport. This site has my projects for {COURSE}, {TERM}.</p>
      <p data-reveal>Every project uses a Raspberry Pi Pico. I wire the circuits on a breadboard and write the code in MicroPython using Thonny. Each project page has photos of the circuit, my code, and an explanation of how it works.</p>
      <dl class="facts" data-reveal>
        <div><dt>Course</dt><dd>{COURSE}</dd></div>
        <div><dt>Term</dt><dd>{TERM}</dd></div>
        <div><dt>Board</dt><dd>Raspberry Pi Pico</dd></div>
        <div><dt>Code</dt><dd>MicroPython in Thonny</dd></div>
      </dl>
    </div>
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
    goals_html = ''.join(f'<li><span class="led {c}" aria-hidden="true"></span><span><b>{E(a)}</b> {E(b)}</span></li>'
                         for c, a, b in goals)

    parts = []
    parts.append(f'''      <section class="p-section first" id="overview" aria-labelledby="h-overview">
        {section_head("Overview", "What is this project?").replace('class="s-title"', 'class="s-title" id="h-overview"')}
        <div class="split media-right">
          {fig(I + "overview.jpg", "My workstation with the laptop, Pico kit, breadboard and Task 2 worksheet")}
          <div class="s-text" data-reveal><p>For Pico-0-1, I set up a Raspberry Pi Pico with MicroPython and built four breadboard circuits, each controlled by my own mapping in Thonny. I started with two LEDs blinking like a police siren flasher, then added a light sensor (LDR) to make an LED flash in the dark, used PWM to make an LED’s brightness follow the room’s brightness, and finished with an RGB LED that fades through the rainbow, plus a bonus version that translates light level into color on the visible rainbow spectrum.</p></div>
        </div>
      </section>''')
    parts.append(f'''      <section class="p-section" id="goals" aria-labelledby="h-goals">
        {section_head("Goals", "Goals of the project").replace('class="s-title"', 'class="s-title" id="h-goals"')}
        <div class="split media-right">
          {fig(I + "goals.jpg", "RGB LED and light sensor wired together on the breadboard")}
          <ul class="goals" data-reveal>{goals_html}</ul>
        </div>
      </section>''')
    for c in challenges:
        parts.append(f'''      <section class="p-section" id="{c["id"]}" aria-labelledby="h-{c["id"]}">
        {section_head(f"Challenge {c['n']}", c["title"], c["led"]).replace('class="s-title"', f'class="s-title" id="h-{c["id"]}"')}
        <div class="split">
          {fig(I + c["img"] + ".jpg", c["alt"])}
          <div class="s-text" data-reveal>
            <h3>How it’s made</h3><p>{E(c["made"])}</p>
            <h3>How it works</h3><p>{E(c["works"])}</p>
          </div>
        </div>
        {sub("Result")}
        <div class="grid one">{fig(I + c["img"] + "-wide.jpg", c["wide_alt"], c["wide_cap"])}</div>
      </section>''')
    parts.append(f'''      <section class="p-section" id="bonus" aria-labelledby="h-bonus">
        {section_head("Bonus", "Light-controlled color", "rgb").replace('class="s-title"', 'class="s-title" id="h-bonus"')}
        <div class="split center">
          {video("videos/pico-01-bonus.mp4", I + "bonus-poster.jpg", "Video: covering the LDR changes the RGB LED’s color", "Covering the LDR changes the RGB LED’s color.", portrait=True)}
          <div class="s-text" data-reveal><p>With an LDR added, the RGB LED shows the room’s light level as a color instead of a brightness, shifting smoothly across the visible spectrum and landing on red at the darkest calibrated reading.</p></div>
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
        {section_head("Gallery", "Project gallery").replace('class="s-title"', 'class="s-title" id="h-gallery"')}
        <div class="grid two gallery">{gal}</div>
      </section>''')

    body = project_page(
        p,
        intro='Setting up a Raspberry Pi Pico with MicroPython and building four LED circuits, from a police siren to a light-controlled RGB rainbow.',
        toc=[('overview', 'Overview'), ('goals', 'Goals'), ('siren', 'Police siren'), ('blinker', 'LDR blinker'),
             ('dimmer', 'Reversed dimmer'), ('rainbow', 'RGB rainbow'), ('bonus', 'Bonus: light to color'), ('gallery', 'Gallery')],
        sections='\n'.join(parts),
        meta=[('Course', COURSE), ('Date', 'October 2026'), ('Built with', 'Raspberry Pi Pico, MicroPython, Thonny'),
              ('Parts', 'LEDs, RGB LED, LDR, resistors')],
        cover=[(I + 'siren.jpg', 'Police siren circuit'), (I + 'blinker.jpg', 'LDR blinker circuit'),
               (I + 'dimmer.jpg', 'Reversed dimmer circuit'), (I + 'rainbow.jpg', 'RGB rainbow circuit')],
        cover_caption='The four challenge circuits: police siren, LDR blinker, reversed dimmer and RGB rainbow.',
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
             '        <div class="s-text" data-reveal>' + ''.join(f'<p>{E(q)}</p>' for q in t['explain']) + '</div>']
        if t.get('wiring'):
            x.append('        ' + callout('Wiring', t['wiring']))
        if sid == 'step1':
            x.append(sub('Circuit diagram'))
            x.append(media('step1_drawing', 'one narrow'))
        n_circuit = len(M.get(f'{sid}_whole', [])) + len(M.get(f'{sid}_pins', [])) + len(M.get(f'{sid}_parts', []))
        x.append(sub('The circuit', n_circuit))
        circuit = []
        for k in ('whole', 'pins', 'parts'):
            circuit += M.get(f'{sid}_{k}', [])
        M[f'{sid}_circuit'] = circuit
        x.append(media(f'{sid}_circuit'))
        x.append(sub('It works', len(M.get(f'{sid}_works', []))))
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
                    cells += (f'<td><div class="reading"><span class="v" data-count="{int(v)}">{int(v)}</span>'
                              f'<span class="bar"><i style="--p:{pct:.3f}"></i></span></div></td>')
                rows += f'<tr><th scope="row">{E(label)}</th>{cells}</tr>'
            x.append(sub('3a: Sensor readings'))
            x.append('<p class="s-text" data-reveal style="color:var(--fg-2);max-width:64ch">These are the numbers the Pico printed for each sensor. They go from 0 to 65535, and a bigger number means more light.</p>')
            x.append(f'<div class="table-wrap" data-reveal style="margin-top:18px"><table class="readings"><thead><tr><th scope="col">Situation</th>'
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
        meta=[('Course', COURSE), ('Date', 'November 2026'), ('Built with', 'Raspberry Pi Pico, MicroPython, Thonny'),
              ('Parts', 'Tilt switch, 2 LDRs, servo, obstacle sensor, potentiometer')],
        cover=('images/pico-2/hw-open.jpg', 'Box of ping-pong balls with the lid opened by the servo', 'object-position:50% 45%'),
    )
    return layout(title=f'{p["code"]}: {p["name"]} · {NAME}',
                  description='A tilt switch LED, a servo that follows light, and a box lid that opens when a hand comes near.',
                  body=body, current=p['slug'], progress=True)


# ---------------------------------------------------------------- Pico-3

def build_pico3():
    p = PROJECTS[2]
    section = '''      <section class="p-section first" id="video" aria-labelledby="h-video">
        ''' + section_head('Video', 'Watch it work', 'yellow').replace('class="s-title"', 'class="s-title" id="h-video"') + '''
        <div class="embed" data-reveal>
          <iframe src="https://www.youtube-nocookie.com/embed/i5qnnIA4JPU?rel=0" title="Pico-3 video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
        </div>
        <div class="embed-links" data-reveal><span>Video hosted on YouTube</span><a href="https://youtu.be/i5qnnIA4JPU">Watch on YouTube ↗</a></div>
      </section>'''
    body = project_page(
        p,
        intro='A video of my Pico-3 project.',
        toc=[('video', 'Video')],
        sections=section,
        meta=[('Course', COURSE), ('Date', 'November 2026'), ('Built with', 'Raspberry Pi Pico, MicroPython'), ('Format', 'Video')],
    )
    return layout(title=f'{p["code"]} · {NAME}', description='Pico-3 project video.', body=body, current=p['slug'], progress=True)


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
    pages = {
        'index.html': build_home(),
        'pico-0.html': build_pico01(),
        'pico-2.html': build_pico2(),
        'pico-3.html': build_pico3(),
        'pico-1.html': redirect('pico-0.html', 'Pico-0-1'),
        'video.html': redirect('pico-3.html', 'Pico-3'),
    }
    for name, content in pages.items():
        (ROOT / name).write_text(content, encoding='utf-8')
        print(f'wrote {name} ({len(content.encode()) // 1024} KB)')


if __name__ == '__main__':
    main()
