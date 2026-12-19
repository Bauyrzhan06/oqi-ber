"""Pull Kazakh word candidates from Wikidata for review.

Wikidata items such as "dog" (Q144) carry a Kazakh label (ит) and often an emoji (P487 🐕).
This script asks Wikidata for such items under a few broad classes, flags the ones that need
a closer look, and writes them to tools/out/wikidata-candidates.json.

Nothing here reaches the game on its own. To add a word, copy it into
src/content/wikidata.json with an act and a sentence, after checking it:
  - is it the singular, everyday word a 3-7 year old knows? (labels are sometimes plural: Аюлар)
  - is it Kazakh, not a Russian loanword? (Акула, Косатка)
  - is it in the right category? (еркек shows up under animals)

Then run tools/make_audio.py so the new words get recorded clips too.

Usage:  python3 tools/wikidata_words.py
Wikidata limits how often it can be asked; if it is busy, the script waits and tries again.
"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

import content

ENDPOINT = 'https://query.wikidata.org/sparql'
USER_AGENT = 'oqi-ber-word-import/0.1 (https://github.com/Bauyrzhan06/oqi-ber)'
OUT = os.path.join(content.ROOT, 'tools', 'out', 'wikidata-candidates.json')

# Game category -> the Wikidata classes whose subclasses we look through.
CLASSES = {
    'animals': ['Q729'],  # animal
    'home': ['Q2095'],  # food
    'nature': ['Q1364', 'Q11004'],  # fruit, vegetable
}

QUERY = """
SELECT ?item ?cat ?kk ?en ?emoji WHERE {
  VALUES (?class ?cat) { %s }
  ?item wdt:P279+ ?class ; wdt:P487 ?emoji ; rdfs:label ?kk .
  FILTER(LANG(?kk) = "kk")
  OPTIONAL { ?item rdfs:label ?en . FILTER(LANG(?en) = "en") }
}
"""

PLURAL = re.compile(r'(лар|лер|дар|дер|тар|тер)$')


def ask(query, tries=3):
    """One SPARQL query. Waits and retries when Wikidata says it is busy (HTTP 429)."""
    url = ENDPOINT + '?' + urllib.parse.urlencode({'query': query, 'format': 'json'})
    req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT, 'Accept': 'application/sparql-results+json'})
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.load(r)['results']['bindings']
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == tries - 1:
                raise
            wait = int(e.headers.get('Retry-After') or 60)
            print(f'Wikidata is busy, waiting {wait}s...', file=sys.stderr)
            time.sleep(wait)


def flags(word, kazakh_letters, known):
    out = []
    if word in known:
        out.append('already in the game or the reviewed list')
    if PLURAL.search(word):
        out.append('may be plural')
    if any(c not in kazakh_letters for c in word):
        out.append('has letters outside the Kazakh alphabet')
    if ' ' in word or len(word) > 7:
        out.append('long for a first reader')
    return out


def main():
    kazakh_letters = set(content.vowels()) | set(content.letter_say())
    known = {w['word'] for w in content.words() + content.reviewed_words()}
    found = {}
    values = ' '.join(f'(wd:{c} "{cat}")' for cat, classes in CLASSES.items() for c in classes)
    for row in ask(QUERY % values):
        category = row['cat']['value']
        qid = row['item']['value'].rsplit('/', 1)[-1]
        label = row['kk']['value']
        entry = found.setdefault(qid, {
            'qid': qid,
            'label': label,
            'word': label.lower(),
            'en': row.get('en', {}).get('value', ''),
            'category': category,
            'emoji': [],
        })
        if row['emoji']['value'] not in entry['emoji']:
            entry['emoji'].append(row['emoji']['value'])
    for entry in found.values():
        entry['flags'] = flags(entry['word'], kazakh_letters, known)
    candidates = sorted(found.values(), key=lambda e: (e['category'], bool(e['flags']), e['word']))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(candidates, f, ensure_ascii=False, indent=2)
        f.write('\n')
    clean = sum(1 for e in candidates if not e['flags'])
    print(f'{len(candidates)} candidates, {clean} with no flags -> {os.path.relpath(OUT, content.ROOT)}')
    for e in candidates:
        mark = '  ' if not e['flags'] else '? '
        print(f"{mark}{e['category']:8} {e['word']:12} {e['emoji'][0]}  {e['en']:20} {', '.join(e['flags'])}")


if __name__ == '__main__':
    sys.exit(main())
