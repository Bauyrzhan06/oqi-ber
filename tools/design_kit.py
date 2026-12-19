"""Build the design files (layered SVG for Affinity) and the game's word pictures.

Run:  python tools/design_kit.py
Out:  design/bota.svg                     Бота in four poses, every body part on its own layer
      design/words-pixel.svg              all 20 word pictures on one sheet
      design/ui-kit.svg                   palette, logo, ornaments, buttons, tiles, cards, icons
      design/play-feature-graphic.svg     Google Play feature graphic 1024x500
      design/play-screenshots.svg         three 1080x1920 screenshot frames with captions
      assets/words/<id>.svg               16x16 word pictures used by the game

Layer names use Affinity's serif:id attribute, so they show up readable in the Layers panel.
Text uses Press Start 2P, Handjet and Nunito (Google Fonts, OFL): install them before opening,
or Affinity substitutes another font."""
import math, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sprites import PALETTE, SPRITES, check
import content

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESIGN = os.path.join(ROOT, 'design')
# The logo grids still live in the old game's script; they move to shared data in a later step.
HTML = open(os.path.join(ROOT, 'legacy', 'index.html'), encoding='utf-8').read()

INK, BROWN, OCHRE, OCHRE_EDGE = '#3B1D0E', '#5C2E12', '#E9A23B', '#B9741C'
CREAM, CREAM_HI, SAND, RED, RED_EDGE = '#F8E2B8', '#FFF3DA', '#F2CF8F', '#B5371F', '#7E2312'
TURQ, TURQ_EDGE, VOWEL, VOWEL_EDGE, CONS, CONS_EDGE = '#1E8C93', '#125E63', '#C63D22', '#7E2312', '#2367A8', '#143F69'
F_PIXEL, F_UI, F_READ = "'Press Start 2P', monospace", "Handjet, sans-serif", "Nunito, sans-serif"

def esc(s): return s.replace('&', '&amp;').replace('<', '&lt;').replace('"', '&quot;')
def layer(lid, name, body, extra=''):
    return f'<g id="{lid}" serif:id="{esc(name)}"{extra}>{body}</g>'
def svg(w, h, body, vb=None):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:serif="http://www.serif.com/" '
            f'width="{w}" height="{h}" viewBox="{vb or f"0 0 {w} {h}"}">{body}</svg>')
def text(x, y, s, size, fill=INK, family=F_UI, weight=800, anchor='start', extra=''):
    return (f'<text x="{x}" y="{y}" font-family="{family}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}" text-anchor="{anchor}"{extra}>{esc(s)}</text>')
def save(path, content):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'w', encoding='utf-8').write(content)

def grid_from_html(name):
    block = HTML[HTML.index(f'const {name} = ['):]
    block = block[:block.index('];')]
    return re.findall(r'"([.#]+)"', block)
LOGO, SMALL = grid_from_html('LOGO'), grid_from_html('SMALL')

def runs(rows, ox, oy, s, colors):
    """Merge horizontal runs of each colour into rects, one sub-layer per colour."""
    by = {}
    for y, r in enumerate(rows):
        x = 0
        while x < len(r):
            c = r[x]
            if c in colors:
                e = x
                while e < len(r) and r[e] == c: e += 1
                by.setdefault(c, []).append(f'<rect x="{ox+x*s}" y="{oy+y*s}" width="{(e-x)*s}" height="{s}"/>')
                x = e
            else: x += 1
    return by

def sprite(rows, ox=0, oy=0, s=1, lid='sprite'):
    by = runs(rows, ox, oy, s, PALETTE)
    return ''.join(layer(f'{lid}-{c}', PALETTE[c][1], ''.join(rs), f' fill="{PALETTE[c][0]}" shape-rendering="crispEdges"')
                   for c, rs in by.items())

def mono(rows, ox, oy, s, fill, lid, name):
    rs = runs(rows, ox, oy, s, {'#'}).get('#', [])
    return layer(lid, name, ''.join(rs), f' fill="{fill}" shape-rendering="crispEdges"')

def logo(ox, oy, s, lid='logo'):
    N = 40; cut = lambda i, j, k: min(i, N-1-i) + min(j, N-1-j) < k
    bg = [''.join('.' if cut(i, j, 3) else '#' for i in range(N)) for j in range(N)]
    fr = [''.join('#' if (not cut(i, j, 3) and min(i, j, N-1-i, N-1-j) == 2 and not cut(i, j, 6)) else '.' for i in range(N)) for j in range(N)]
    orn = ['....' + r + '....' for r in ['.' * 32] * 0] or ['.' * 4 + r + '.' * 4 for r in LOGO]
    orn = ['.' * 40] * 4 + orn + ['.' * 40] * 4
    return layer(lid, 'Логотип қошқар мүйіз',
                 mono(bg, ox, oy, s, RED, f'{lid}-bg', 'Фон') + mono(fr, ox, oy, s, OCHRE, f'{lid}-frame', 'Рамка')
                 + mono(orn, ox, oy, s, CREAM_HI, f'{lid}-orn', 'Орнамент'))

def pxbox(x, y, w, h, fill, lid, name, border=BROWN, shadow='#3B1D0E59', p=4, body=''):
    """Pixel box as in the game: notched corners from four border bars plus a hard drop shadow."""
    parts = (f'<rect serif:id="Тень" x="{x}" y="{y+h+p}" width="{w}" height="{round(p*1.4)}" fill="{shadow}"/>'
             f'<g serif:id="Рамка" fill="{border}"><rect x="{x}" y="{y-p}" width="{w}" height="{p}"/><rect x="{x}" y="{y+h}" width="{w}" height="{p}"/>'
             f'<rect x="{x-p}" y="{y}" width="{p}" height="{h}"/><rect x="{x+w}" y="{y}" width="{p}" height="{h}"/></g>'
             f'<rect serif:id="Заливка" x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}"/>')
    return layer(lid, name, parts + body, ' shape-rendering="crispEdges"')

# ---------------------------------------------------------------- Бота
def bota(pose, ox, oy, scale=1.0, lid='bota'):
    head_rot = {'base': 0, 'happy': -10, 'think': 9, 'wave': -4}[pose]
    if pose == 'happy':
        eye = '<path d="M99 28 q5 -6 10 0" stroke="#3B1D0E" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
        mouth = '<path d="M109 37 q5 6 10 -1 z" fill="#7E2312"/>'
    elif pose == 'think':
        eye = '<circle cx="104" cy="27" r="3" fill="#3B1D0E"/><circle cx="105.5" cy="24.8" r="1.1" fill="#fff"/>'
        mouth = '<path d="M111 38.5 h6" stroke="#3B1D0E" stroke-width="1.8" stroke-linecap="round"/>'
    else:
        eye = '<circle cx="104" cy="27" r="2.8" fill="#3B1D0E"/><circle cx="105" cy="26" r="1" fill="#fff"/>'
        mouth = '<path d="M111 38 q3.5 2.5 7 -.5" stroke="#3B1D0E" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
    front_leg = ('<rect x="80" y="76" width="8" height="30" rx="4" fill="#E0A766" transform="rotate(-62 84 79)"/>'
                 if pose == 'wave' else '<rect x="80" y="76" width="8" height="30" rx="4" fill="#E0A766"/>')
    extras = {
        'happy': '<g fill="#E9A23B"><path d="M20 30 l3 -8 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3z"/><path d="M120 6 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2z"/></g>',
        'think': f'<text x="122" y="16" font-family="{esc(F_PIXEL)}" font-size="16" fill="#E9A23B">?</text>',
        'wave': '<g stroke="#B9741C" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M112 58 q6 -4 4 -11"/><path d="M118 63 q9 -6 6 -17"/></g>',
        'base': ''}[pose]
    parts = (
        layer(f'{lid}-shadow', 'Тень', '<ellipse cx="62" cy="108" rx="44" ry="4" fill="#3B1D0E" opacity=".12"/>') +
        layer(f'{lid}-legs-back', 'Задние ноги', '<rect x="34" y="76" width="8" height="30" rx="4" fill="#B87A42"/><rect x="68" y="78" width="8" height="28" rx="4" fill="#B87A42"/>') +
        layer(f'{lid}-tail', 'Хвост', '<path d="M27 70 q-9 5 -6 16" stroke="#B87A42" stroke-width="4" fill="none" stroke-linecap="round"/>') +
        layer(f'{lid}-body', 'Тело', '<ellipse cx="58" cy="72" rx="33" ry="17" fill="#E0A766"/>') +
        layer(f'{lid}-legs-front', 'Передние ноги', '<rect x="46" y="78" width="8" height="28" rx="4" fill="#E0A766"/>' + front_leg) +
        layer(f'{lid}-hump', 'Горб', '<ellipse cx="55" cy="56" rx="18" ry="16" fill="#E0A766"/>') +
        layer(f'{lid}-blanket', 'Попона (текемет)', '<rect x="39" y="57" width="32" height="13" rx="3" fill="#B5371F"/>'
              '<polyline points="41,66 45,61 49,66 53,61 57,66 61,61 65,66 69,61" fill="none" stroke="#E9A23B" stroke-width="2" stroke-linejoin="round"/>') +
        layer(f'{lid}-neck', 'Шея', '<path d="M80 72 C 90 62, 87 46, 93 34 L 105 37 C 100 50, 101 63, 90 78 Z" fill="#E0A766"/>') +
        layer(f'{lid}-head', 'Голова',
              layer(f'{lid}-ear', 'Ухо', '<ellipse cx="97" cy="20" rx="3.2" ry="5.5" fill="#B87A42" transform="rotate(-15 97 20)"/>') +
              layer(f'{lid}-skull', 'Голова-форма', '<ellipse cx="104" cy="30" rx="14" ry="11" fill="#E0A766"/><ellipse cx="114" cy="33" rx="7" ry="6.5" fill="#E0A766"/>') +
              layer(f'{lid}-eye', 'Глаз', eye) +
              layer(f'{lid}-cheek', 'Щека', '<circle cx="108" cy="35" r="2.6" fill="#F58A7A" opacity=".7"/>') +
              layer(f'{lid}-nose', 'Ноздря', '<circle cx="118" cy="31" r="1.1" fill="#3B1D0E"/>') +
              layer(f'{lid}-mouth', 'Рот', mouth),
              f' transform="rotate({head_rot} 94 44)"') +
        layer(f'{lid}-fx', 'Эффекты', extras))
    return layer(lid, {'base': 'Бота — обычная', 'happy': 'Бота — радуется', 'think': 'Бота — думает', 'wave': 'Бота — машет'}[pose],
                 parts, f' transform="translate({ox} {oy}) scale({scale})"')

def build_bota():
    poses = [('base', 'Негізгі', 'обычная'), ('happy', 'Қуанышты', 'радуется'), ('think', 'Ойланып тұр', 'думает'), ('wave', 'Сәлем!', 'машет')]
    W, cell, sc = 1360, 340, 2.2
    body = f'<rect serif:id="Фон" width="{W}" height="440" fill="{CREAM}"/>'
    body += text(30, 46, 'Бота — позы персонажа', 26, family=F_PIXEL, weight=400)
    for i, (p, kk, ru) in enumerate(poses):
        x = i * cell + 26
        body += bota(p, x, 80, sc, lid=f'bota-{p}')
        body += layer(f'label-{p}', f'Подпись {ru}', text(x + 140, 400, kk, 30) + text(x + 140, 428, ru, 20, fill='#7A5A43', weight=600), ' text-anchor="middle"')
    save(os.path.join(DESIGN, 'bota.svg'), svg(W, 440, body))

# ---------------------------------------------------------------- word pictures
WORDS = [(w['id'], w['word']) for w in content.words()]

def build_words():
    for wid, _ in WORDS:
        save(os.path.join(ROOT, 'assets', 'words', f'{wid}.svg'), svg(16, 16, sprite(SPRITES[wid], lid=wid)))
    s, pad, cols = 10, 40, 5
    cw, ch = 16 * s + pad, 16 * s + 70
    W, H = cols * cw + pad, math.ceil(len(WORDS) / cols) * ch + 110
    body = f'<rect serif:id="Фон" width="{W}" height="{H}" fill="{CREAM}"/>' + text(pad, 56, 'Картинки слов 16×16', 26, family=F_PIXEL, weight=400)
    for i, (wid, w) in enumerate(WORDS):
        x, y = pad + (i % cols) * cw, 100 + (i // cols) * ch
        card = pxbox(x - 10, y - 10, 16 * s + 20, 16 * s + 54, CREAM_HI, f'card-{wid}', 'Карточка', p=4)
        body += layer(f'word-{wid}', f'{w}', card + layer(f'pic-{wid}', f'Картинка {w}', sprite(SPRITES[wid], x, y, s, lid=f'px-{wid}'))
                      + text(x + 8 * s, y + 16 * s + 34, w, 26, family=F_READ, weight=900, anchor='middle'))
    save(os.path.join(DESIGN, 'words-pixel.svg'), svg(W, H, body))

# ---------------------------------------------------------------- UI kit
def icon_home(x, y, s):
    return (f'<g transform="translate({x} {y}) scale({s})" shape-rendering="crispEdges"><path fill="{BROWN}" d="M6 1h1v1h1v1h1v1h1v1h1v1h1v1h-1v5h-3v-3h-3v3h-3v-5h-1v-1h1v-1h1v-1h1v-1h1v-1h1z"/>'
            f'<path fill="{RED}" d="M6 3h1v1h1v1h1v1h1v1H3V6h1V5h1V4h1z"/></g>')
def icon_speaker(x, y, s):
    return (f'<g transform="translate({x} {y}) scale({s})" shape-rendering="crispEdges"><path fill="{BROWN}" d="M1 4h3v-1h1v-1h1v-1h1v11h-1v-1h-1v-1h-1v-1h-3z"/>'
            f'<path fill="{TURQ}" d="M9 4h1v5h-1zM11 2h1v9h-1z"/></g>')

def build_ui_kit():
    W, H = 1400, 1060
    b = f'<rect serif:id="Фон" width="{W}" height="{H}" fill="{CREAM}"/>' + text(40, 60, 'Оқи бер — UI-кит', 28, family=F_PIXEL, weight=400)
    sw = [('ink', INK), ('brown', BROWN), ('ochre', OCHRE), ('ochre-2', OCHRE_EDGE), ('cream', CREAM), ('cream-hi', CREAM_HI),
          ('sand', SAND), ('red', RED), ('turq', TURQ), ('vowel', VOWEL), ('cons', CONS), ('good', '#3E8E3A')]
    pal = ''.join(layer(f'sw-{n}', f'{n} {c}', f'<rect x="{40+i*110}" y="100" width="90" height="70" fill="{c}" stroke="{BROWN}" stroke-width="3"/>'
                        + text(40 + i * 110, 196, n, 18) + text(40 + i * 110, 216, c, 16, fill='#7A5A43', weight=600)) for i, (n, c) in enumerate(sw))
    b += layer('palette', 'Палитра', text(40, 92, 'Палитра', 20) + pal)
    b += layer('logo-block', 'Логотип', text(40, 266, 'Логотип', 20) + logo(40, 280, 5) + logo(260, 280, 2, lid='logo-sm') + logo(360, 280, 1, lid='logo-xs'))
    orn_small = mono(SMALL, 520, 300, 8, BROWN, 'orn-small', 'Орнамент малый')
    band = f'<rect x="520" y="400" width="820" height="44" fill="{RED}"/><rect x="520" y="400" width="820" height="5" fill="{OCHRE}"/><rect x="520" y="439" width="820" height="5" fill="{OCHRE}"/>'
    band += ''.join(mono(SMALL, 530 + k * 68, 410, 3, OCHRE, f'band-m{k}', f'Мотив {k+1}') for k in range(12))
    b += layer('ornaments', 'Орнаменты', text(520, 266, 'Орнаменты', 20) + orn_small + mono(LOGO, 680, 280, 3, RED, 'orn-big', 'Орнамент большой') + layer('band', 'Лента', band))
    y0 = 520
    btns = (pxbox(40, y0 + 40, 260, 70, OCHRE, 'btn-play', 'Кнопка Ойнау', shadow=OCHRE_EDGE, body=text(170, y0 + 86, '▶ ОЙНАУ', 22, family=F_PIXEL, weight=400, anchor='middle'))
            + pxbox(340, y0 + 46, 250, 56, OCHRE, 'btn-next', 'Кнопка Әрі қарай', shadow=OCHRE_EDGE, body=text(465, y0 + 84, 'Әрі қарай →', 30, anchor='middle'))
            + pxbox(630, y0 + 46, 280, 56, CREAM_HI, 'btn-ghost', 'Кнопка вторичная', body=text(770, y0 + 84, 'Ата-анаға', 30, anchor='middle'))
            + pxbox(950, y0 + 44, 60, 60, CREAM_HI, 'icon-home', 'Иконка Басты бет', body=icon_home(958, y0 + 52, 3.4))
            + pxbox(1040, y0 + 44, 60, 60, CREAM_HI, 'icon-speaker', 'Иконка Тыңда', body=icon_speaker(1048, y0 + 52, 3.4))
            + pxbox(1130, y0 + 56, 90, 40, TURQ, 'step-on', 'Шаг активный', shadow=TURQ_EDGE, body=text(1175, y0 + 86, 'Сөз', 26, fill=CREAM_HI, anchor='middle'))
            + pxbox(1240, y0 + 56, 120, 40, CREAM_HI, 'step-off', 'Шаг', body=text(1300, y0 + 86, 'Сөйлем', 26, fill='#7A5A43', anchor='middle')))
    b += layer('buttons', 'Кнопки', text(40, y0 + 10, 'Кнопки и иконки', 20) + btns)
    y1 = 700
    def tile(x, ch, fill, edge, lid):
        return pxbox(x, y1 + 40, 90, 90, fill, lid, f'Плитка {ch}', border=INK, shadow=edge,
                     body=f'<rect x="{x+6}" y="{y1+46}" width="7" height="7" fill="#FFF3DA" opacity=".55"/>' + text(x + 45, y1 + 106, ch, 58, fill=CREAM_HI, family=F_READ, weight=900, anchor='middle'))
    slot = layer('slot', 'Пустая клетка', f'<rect x="300" y="{y1+40}" width="90" height="90" fill="#FFF3DA" opacity=".45"/>'
                 f'<rect x="301.5" y="{y1+41.5}" width="87" height="87" fill="none" stroke="#FFF3DA" stroke-width="3" stroke-dasharray="9 6"/>'
                 + text(345, y1 + 106, 'а', 58, fill=CREAM_HI, family=F_READ, weight=900, anchor='middle', extra=' opacity=".85"'))
    slot_bg = f'<rect serif:id="Небо для примера" x="280" y="{y1+24}" width="130" height="122" fill="#7DC4CD"/>'
    tiles = tile(40, 'а', VOWEL, VOWEL_EDGE, 'tile-v') + tile(160, 'б', CONS, CONS_EDGE, 'tile-c') + slot_bg + slot
    card = pxbox(460, y1 + 30, 140, 150, CREAM_HI, 'card', 'Карточка слова',
                 body=sprite(SPRITES['ai'], 490, y1 + 40, 5, lid='card-ai') + text(530, y1 + 166, 'ай', 30, family=F_READ, weight=900, anchor='middle'))
    bubble = pxbox(660, y1 + 70, 280, 60, CREAM_HI, 'bubble', 'Пузырь Боты', body=text(684, y1 + 110, 'Жарайсың!', 34))
    sentence = pxbox(990, y1 + 60, 370, 76, CREAM_HI, 'sentence', 'Предложение',
                     body=text(1010, y1 + 112, 'Мен', 40, family=F_READ, weight=900) + text(1104, y1 + 112, 'су', 40, fill=TURQ, family=F_READ, weight=900)
                     + f'<rect x="1100" y="{y1+120}" width="62" height="5" fill="{TURQ}"/>' + text(1180, y1 + 112, 'ішемін.', 40, family=F_READ, weight=900))
    b += layer('game', 'Игровые элементы', text(40, y1 + 10, 'Плитки, клетка, карточка, пузырь, предложение', 20) + tiles + card + bubble + sentence)
    b += layer('bota-ui', 'Бота', bota('base', 40, 900, 1.1, lid='bota-kit') + bota('happy', 220, 900, 1.1, lid='bota-kit2'))
    b += layer('fonts', 'Шрифты', text(460, 940, 'Press Start 2P — заголовки', 22, family=F_PIXEL, weight=400) + text(460, 984, 'Handjet — интерфейс: Әріптерді орнына қой', 34)
               + text(460, 1030, 'Nunito 900 — буквы и чтение: ӘҒҚҢӨҰҮҺІ', 30, family=F_READ, weight=900))
    save(os.path.join(DESIGN, 'ui-kit.svg'), svg(W, H, b))

# ---------------------------------------------------------------- pixel scene (same look as the game)
YURT = ["....oo....", "...wwww...", "..wwwwww..", ".wwwwwwww.", "rrrrrrrrrr", "wwwwddwwww", "wwwwddwwww", "rrrrddrrrr"]
CLOUD = ["...www....", ".wwwwwww..", "wwwwwwwwww", ".ssssssss."]
SP = {'o': OCHRE, 'w': CREAM_HI, 'r': RED, 'd': BROWN, 's': '#E8D3AE'}

def scene_grid(W, H, yurt_at=.74, clouds=((10, 6), (55, 13), (95, 4))):
    g = [[None] * W for _ in range(H)]
    def put(x, y, c):
        if 0 <= x < W and 0 <= y < H: g[y][x] = c
    bands = ['#5FB4C2', '#7DC4CD', '#A0D4D6', '#C6E6DC']; bh = math.ceil(H * .6 / len(bands))
    for y in range(H):
        for x in range(W): put(x, y, bands[min(3, y // bh)])
    for i in range(1, 4):
        for x in range(i % 2, W, 2): put(x, i * bh - 1, bands[i])
    for y in range(-9, 10):
        for x in range(-9, 10):
            d = math.hypot(x, y)
            if d <= 5.6: put(9 + x, 9 + y, '#F4B23E')
            elif d <= 8 and (x + y) % 2 == 0: put(9 + x, 9 + y, '#F8D78A')
    for cx, cy in clouds:
        for y, r in enumerate(CLOUD):
            for x, c in enumerate(r):
                if c != '.': put(cx + x, cy + y, SP[c])
    tri = lambda u: abs((u - math.floor(u)) * 2 - 1)
    for x in range(W):
        tm = tri((x + 5) / 26); m = round(H * .30 + H * .17 * tm + (1 if x % 3 == 0 else 0))
        for y in range(m, H):
            put(x, y, CREAM_HI if (y < m + 3 and tm < .3) else ('#E2EEF0' if (y < m + 3 and tm < .4 and (x + y) % 2) else '#7E9DAF'))
    hill = lambda x, b, a, f, p: round(H * b + a * math.sin(x / f + p))
    layers = [(.60, 3, 9, 0, '#E2B867', '#D6A955'), (.72, 2.5, 7, 1, '#C08A43', '#AE7A37'), (.86, 2, 5, 2, '#8C5A2B', '#7A4D24')]
    for li, (b, a, f, p, c1, c2) in enumerate(layers):
        for x in range(W):
            for y in range(hill(x, b, a, f, p), H): put(x, y, c2 if (x * 3 + y * 5) % 11 == 0 else c1)
        if li == 1 and yurt_at:
            yx = round(W * yurt_at); yy = hill(yx, b, a, f, p) - 7
            for y, r in enumerate(YURT):
                for x, c in enumerate(r):
                    if c != '.': put(yx - 5 + x, yy + y, SP[c])
    return g

def grid_rects(g, s):
    out = []
    for y, row in enumerate(g):
        x = 0
        while x < len(row):
            c = row[x]; e = x
            while e < len(row) and row[e] == c: e += 1
            if c: out.append(f'<rect x="{x*s}" y="{y*s}" width="{(e-x)*s}" height="{s}" fill="{c}"/>')
            x = e
    return ''.join(out)

def title_text(x, y, s, size):
    return text(x, y, s, size, fill=CREAM_HI, family=F_PIXEL, weight=400,
                extra=f' stroke="{BROWN}" stroke-width="{size*.22:.0f}" paint-order="stroke fill" stroke-linejoin="miter"')

def build_play():
    s = 8; g = scene_grid(128, 63, yurt_at=.65)
    body = layer('scene', 'Фон: степь (пиксели)', grid_rects(g, s), ' shape-rendering="crispEdges"')
    body += logo(64, 120, 6)
    body += layer('title', 'Название', title_text(350, 210, 'ОҚИ БЕР!', 64))
    body += pxbox(354, 250, 440, 58, CREAM_HI, 'subtitle', 'Подзаголовок', body=text(374, 291, 'Қазақша оқуды үйренеміз', 38))
    body += bota('wave', 760, 250, 2.0, lid='bota-play')
    save(os.path.join(DESIGN, 'play-feature-graphic.svg'), svg(1024, 500, body))
    caps = [('Әріптерді жина', 'Собери слово из букв'), ('Сөзді сөйлемге қой', 'Вставь слово в предложение'), ('Бота көмектеседі', 'Бота подсказывает и хвалит')]
    W, H = 1080, 1920; body = ''
    for i, (kk, ru) in enumerate(caps):
        ox = i * (W + 60)
        g = scene_grid(68, 120, yurt_at=.7, clouds=((6, 8), (40, 18)))
        frame = (layer(f'shot{i}-bg', 'Фон', f'<g transform="translate({ox} 0)" shape-rendering="crispEdges">{grid_rects(g, 16)}</g>')
                 + layer(f'shot{i}-cap', 'Заголовок', title_text(ox + W / 2, 190, kk.upper() if len(kk) < 12 else kk, 54 if len(kk) < 12 else 44) .replace('text-anchor="start"', 'text-anchor="middle"')
                         + text(ox + W / 2, 260, ru, 44, fill=INK, anchor='middle'))
                 + pxbox(ox + 150, 340, 780, 1440, CREAM_HI, f'shot{i}-phone', 'Место для скриншота', p=10,
                         body=text(ox + W / 2, 1060, 'Вставьте скриншот 780×1440', 40, fill='#7A5A43', anchor='middle'))
                 + bota(['wave', 'happy', 'think'][i], ox + 760, 1610, 1.9, lid=f'shot{i}-bota'))
        body += layer(f'shot{i}', f'Скриншот {i+1}: {kk}', frame)
    save(os.path.join(DESIGN, 'play-screenshots.svg'), svg(3 * W + 120, H, body))

if __name__ == '__main__':
    check(); build_words(); build_bota(); build_ui_kit(); build_play()
    print('done:', ', '.join(sorted(os.listdir(DESIGN))))
