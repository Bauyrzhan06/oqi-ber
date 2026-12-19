"""Shared access to the JSON files the game and these tools both read: words, letters and pixel grids."""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, 'src', 'content', 'words.json')
WIKIDATA = os.path.join(ROOT, 'src', 'content', 'wikidata.json')
LETTERS = os.path.join(ROOT, 'src', 'content', 'letters.json')
GRIDS = os.path.join(ROOT, 'src', 'pixel', 'grids.json')


def load():
    with open(CONTENT, encoding='utf-8') as f:
        return json.load(f)


def words():
    """Every word as a dict: id, word, category, emoji, act, fx (optional), sentence."""
    return load()['words']


def reviewed_words():
    """The reviewed Wikidata words from src/content/wikidata.json, with the ids the game gives them (wdQ144)."""
    with open(WIKIDATA, encoding='utf-8') as f:
        return [dict(w, id='wd' + w['qid']) for w in json.load(f)['words']]


def phrases():
    """{'praise': [...], 'ui': [...]}: the praise and instruction lines the game speaks."""
    return load()['phrases']


def _read(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def vowels():
    """The Kazakh vowels as a set of lowercase letters."""
    return set(_read(LETTERS)['vowels'])


def letter_say():
    """How each consonant is voiced when a word is sounded out, e.g. 'м' -> 'ммм'."""
    return _read(LETTERS)['say']


def grids():
    """Pixel grids shared with the game (logo, ornament, star, yurt, cloud) and the scene palette."""
    return _read(GRIDS)
