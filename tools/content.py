"""Shared access to src/content/words.json, the one source of words for the game and these tools."""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, 'src', 'content', 'words.json')


def load():
    with open(CONTENT, encoding='utf-8') as f:
        return json.load(f)


def words():
    """Every word as a dict: id, word, category, emoji, act, fx (optional), sentence."""
    return load()['words']


def phrases():
    """{'praise': [...], 'ui': [...]}: the praise and instruction lines the game speaks."""
    return load()['phrases']
