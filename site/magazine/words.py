import re

from arabic_search import normalize

ARTICLE = re.compile(r"\b(?:[وفبك]?ال|لل)(?=\w{3})")


def arabic_words(text):
    """أحمد becomes احمد, and المدرسة becomes مدرسه, the same as مدرسة."""
    return ARTICLE.sub("", normalize(text))
