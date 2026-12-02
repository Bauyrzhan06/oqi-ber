"""Generate Kazakh voice clips for the game with a Microsoft neural voice (edge-tts).

Reads WORDS from index.html, records every word, sentence, letter sound, praise and
instruction, and writes audio/manifest.json (text -> file) that the game loads at start.

Setup once:   py -m venv .venv && .venv\\Scripts\\python -m pip install edge-tts
Run:          .venv\\Scripts\\python tools/make_audio.py            (only missing clips)
              .venv\\Scripts\\python tools/make_audio.py --force    (re-record everything)
Options:      --voice kk-KZ-DauletNeural   (male voice instead of Aigul)

These are synthetic placeholders. A native-speaker recording can replace any file:
keep the same file name and the game picks it up.
"""
import argparse, asyncio, json, os, re, sys

import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio')

VOWELS = set('аәеёиіоөуұүыэюя')
# How each consonant is voiced when a word is sounded out.
# Continuants are held ("ммм"); stops get a short vowel, back or front to match Kazakh harmony.
LETTER_SAY = {
    'б': 'бы', 'в': 'вы', 'г': 'гі', 'ғ': 'ғы', 'д': 'ды', 'ж': 'жжж', 'з': 'ззз', 'й': 'йы',
    'к': 'кі', 'қ': 'қы', 'л': 'ллл', 'м': 'ммм', 'н': 'ннн', 'ң': 'ың', 'п': 'пы', 'р': 'ры',
    'с': 'ссс', 'т': 'ты', 'ф': 'ффф', 'х': 'хы', 'һ': 'һы', 'ц': 'цы', 'ч': 'чы', 'ш': 'шшш', 'щ': 'щщщ',
}
UI = ['Тыңда!', 'Әріптерді орнына қой', 'Сөзді сөйлемге апар', 'Сәлем! Мен Ботамын. Бірге оқиық!']
PRAISE = ['Жарайсың!', 'Керемет!', 'Тамаша!', 'Бәрекелді!']
TRANSLIT = dict(zip('аәбвгғдеёжзийкқлмнңоөпрстуұүфхһцчшщъыіьэюя',
    ['a','ae','b','v','g','gh','d','e','yo','zh','z','i','j','k','q','l','m','n','ng','o','oe','p','r','s','t',
     'u','uu','ue','f','kh','h','ts','ch','sh','shch','','y','ih','','e','yu','ya']))

def slug(text):
    return ''.join(TRANSLIT.get(c, c if c.isascii() and c.isalnum() else '_') for c in text.lower()).strip('_')[:40] or 'x'

def read_words():
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    block = html[html.index('const WORDS'):html.index('];', html.index('const WORDS'))]
    items = re.findall(r"\{id:'(\w+)',\s*w:'([^']+)'.*?s:'([^']+)'\}", block)
    if not items:
        sys.exit('No WORDS found in index.html')
    return items

async def record(text, path, voice, rate, force):
    if os.path.exists(path) and not force:
        return False
    os.makedirs(os.path.dirname(path), exist_ok=True)
    await edge_tts.Communicate(text, voice, rate=rate).save(path)
    return True

async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--voice', default='kk-KZ-AigulNeural')
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()
    words = read_words()
    jobs = []  # (key, spoken text, relative path, rate)
    letters = sorted({c for _, w, _ in words for c in w if c != ' '})
    for c in letters:
        jobs.append((c, c if c in VOWELS else LETTER_SAY.get(c, c), f'letters/{slug(c)}.mp3', '-10%'))
    for wid, w, s in words:
        jobs.append((w, w, f'words/{wid}.mp3', '-20%'))
        plain = s.replace('{', '').replace('}', '')
        jobs.append((plain, plain, f'sentences/{wid}.mp3', '-12%'))
    for t in PRAISE + UI:
        jobs.append((t, t, f'ui/{slug(t)}.mp3', '-5%'))
    made = 0
    for key, text, rel, rate in jobs:
        made += await record(text, os.path.join(OUT, rel), a.voice, rate, a.force)
    manifest = {'voice': a.voice, 'clips': {key.lower(): 'audio/' + rel for key, _, rel, _ in jobs}}
    with open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f'{len(jobs)} clips in manifest, {made} recorded now, voice {a.voice}')

asyncio.run(main())
