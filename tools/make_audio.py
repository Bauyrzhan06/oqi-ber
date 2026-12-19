"""Generate Kazakh voice clips for the game with a Microsoft neural voice (edge-tts).

Reads words and phrases from src/content/words.json, records every word, sentence, sentence token,
syllable, letter sound, praise and instruction, and writes audio/manifest.json (text -> file)
that the game loads at start.

Setup once:   py -m venv .venv && .venv\\Scripts\\python -m pip install edge-tts
Run:          .venv\\Scripts\\python tools/make_audio.py            (only missing clips)
              .venv\\Scripts\\python tools/make_audio.py --force    (re-record everything)
Options:      --voice kk-KZ-DauletNeural   (male voice instead of Aigul)

These are synthetic placeholders. A native-speaker recording can replace any file:
keep the same file name and the game picks it up.
"""
import argparse, asyncio, json, os, re, sys

import edge_tts

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import content

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio')

VOWELS, LETTER_SAY = content.vowels(), content.letter_say()
TRANSLIT = dict(zip('аәбвгғдеёжзийкқлмнңоөпрстуұүфхһцчшщъыіьэюя',
    ['a','ae','b','v','g','gh','d','e','yo','zh','z','i','j','k','q','l','m','n','ng','o','oe','p','r','s','t',
     'u','uu','ue','f','kh','h','ts','ch','sh','shch','','y','ih','','e','yu','ya']))

def slug(text):
    return ''.join(TRANSLIT.get(c, c if c.isascii() and c.isalnum() else '_') for c in text.lower()).strip('_')[:40] or 'x'

def split_single_word_syllables(word):
    vpos = [i for i, c in enumerate(word) if c in VOWELS]
    if len(vpos) <= 1:
        return [word]
    cuts = []
    for k in range(len(vpos) - 1):
        v1, v2 = vpos[k], vpos[k + 1]
        cc = v2 - v1 - 1
        if cc == 0:
            cuts.append(v2)
        elif cc == 1:
            cuts.append(v1 + 1)
        elif cc == 2:
            cuts.append(v1 + 2)
        else:
            cuts.append(v2 - 1)
    out, start = [], 0
    for cut in cuts:
        out.append(word[start:cut])
        start = cut
    out.append(word[start:])
    return out

def split_syllables(word, custom=None):
    if custom:
        return list(custom)
    out = []
    for part in word.split():
        out.extend(split_single_word_syllables(part))
    return out

def read_words():
    items = [(w['id'], w['word'], w['sentence'], w.get('syllables')) for w in content.words()]
    if not items:
        sys.exit(f'No words found in {content.CONTENT}')
    return items

async def record(sem, text, path, voice, rate, force):
    if os.path.exists(path) and not force:
        return 0
    os.makedirs(os.path.dirname(path), exist_ok=True)
    async with sem:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(text, voice, rate=rate).save(path)
                return 1
            except Exception:
                if attempt == 2:
                    raise
                await asyncio.sleep(1.0 * (attempt + 1))
    return 0

async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--voice', default='kk-KZ-AigulNeural')
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()
    words = read_words()
    jobs = []  # (key, spoken text, relative path, rate)
    seen_keys = set()

    def add_job(key, text, rel, rate):
        k = key.lower()
        if k in seen_keys:
            return
        seen_keys.add(k)
        jobs.append((k, text, rel, rate))

    letters = sorted({c for _, w, _, _ in words for c in w if c != ' '})
    for c in letters:
        add_job(c, c if c in VOWELS else LETTER_SAY.get(c, c), f'letters/{slug(c)}.mp3', '-10%')

    for wid, w, s, _ in words:
        add_job(w, w, f'words/{wid}.mp3', '-20%')
        plain = s.replace('{', '').replace('}', '')
        add_job(plain, plain, f'sentences/{wid}.mp3', '-12%')

    # Syllables for syllable reading mode
    for _, w, _, custom in words:
        syls = split_syllables(w, custom)
        if len(syls) > 1:
            for syl in syls:
                add_job(syl, syl, f'syllables/{slug(syl)}.mp3', '-15%')

    # Individual sentence tokens so tapping any word in SentenceStage has crisp audio
    for _, _, s, _ in words:
        plain = s.replace('{', '').replace('}', '')
        for raw_tok in plain.split():
            tok = re.sub(r'[.,!?]', '', raw_tok).strip().lower()
            if tok:
                add_job(tok, tok, f'tokens/{slug(tok)}.mp3', '-18%')

    ph = content.phrases()
    for t in ph['praise'] + ph['ui']:
        add_job(t, t, f'ui/{slug(t)}.mp3', '-5%')

    sem = asyncio.Semaphore(6)
    results = await asyncio.gather(
        *(record(sem, text, os.path.join(OUT, rel), a.voice, rate, a.force) for _, text, rel, rate in jobs)
    )
    made = sum(results)
    manifest = {'voice': a.voice, 'clips': {key: 'audio/' + rel for key, _, rel, _ in jobs}}
    with open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f'{len(jobs)} clips in manifest, {made} recorded now, voice {a.voice}')

asyncio.run(main())
