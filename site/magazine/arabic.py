import re

from arabic_search import normalize

ARTICLE = re.compile(r"\b(?:[وفبك]?ال|لل)(?=\w{3})")


def arabic_words(text):
    """One spelling for each word: أحمد becomes احمد, المدرسة and مدرسة become مدرسه."""
    return ARTICLE.sub("", normalize(text))
