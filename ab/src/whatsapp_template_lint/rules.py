"""The rules. Every number and every reason comes from Meta's own pages, read on 26 December 2026:

https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components (updated 14 December 2026)
https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview
https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review
"""

import re

HEADER, BODY, FOOTER, LABEL, SHORT_LABEL, URL, CODE, NAME = 60, 1024, 60, 40, 25, 2000, 20, 512
BUTTONS, URL_BUTTONS, PHONE_BUTTONS, CODE_BUTTONS = 10, 2, 1, 1
CATEGORIES = ("MARKETING", "UTILITY", "AUTHENTICATION")
HEADER_FORMATS = ("TEXT", "IMAGE", "VIDEO", "GIF", "DOCUMENT", "LOCATION", "PRODUCT")

RULES = {
    "json": ("error", "The file is not valid JSON."),
    "name": ("error", "A name has lowercase letters, digits and underscores, up to 512 characters."),
    "language": ("error", "A language is written the way Meta writes it: en, en_US, ar, pt_BR."),
    "category": ("error", "A category is MARKETING, UTILITY or AUTHENTICATION."),
    "component-twice": ("error", "A template has one header, one body, one footer and one list of buttons."),
    "header-format": ("error", "A header is TEXT, IMAGE, VIDEO, GIF, DOCUMENT, LOCATION or PRODUCT."),
    "header-length": ("error", "A text header has up to 60 characters."),
    "header-variables": ("error", "A text header takes one variable."),
    "header-markdown": ("error", "A text header takes no formatting marks."),
    "body-missing": ("error", "The body is the only part a template must have."),
    "body-length": ("error", "A body has up to 1,024 characters."),
    "footer-length": ("error", "A footer has up to 60 characters."),
    "footer-variables": ("error", "A footer takes no variables."),
    "braces": ("error", "A variable stands between two pairs of braces: {{1}} or {{first_name}}."),
    "variable-name": ("error", "A variable is a number, or a name of lowercase letters and underscores."),
    "variable-order": ("error", "Numbered variables run from {{1}} without gaps, in order."),
    "variable-mix": ("error", "A text uses numbers or names, not both."),
    "variable-format": ("error", "Named variables need \"parameter_format\": \"named\"."),
    "variable-edge": ("error", "A body does not start or end with a variable."),
    "variable-density": ("warning", "Too many variables for the length of the text is a common reason for a refusal."),
    "sample": ("error", "Every variable needs a sample value."),
    "button-count": ("error", "Up to 10 buttons: 10 replies, 2 links, 1 phone number, 1 copy code."),
    "button-order": ("error", "Quick replies stand together, and the other buttons stand together."),
    "button-label": ("error", "A label has 1 to 40 characters and no variables."),
    "button-label-long": ("warning", "The limit was 25 characters before Meta raised it, and a longer label may be cut on a small screen."),
    "button-twice": ("warning", "Two buttons with the same label cannot be told apart."),
    "button-url": ("error", "A link has up to 2,000 characters, and one variable at its end."),
    "button-code": ("error", "A code to copy has up to 20 characters."),
    "desktop": ("warning", "Four buttons or more, or a quick reply beside another kind, cannot be read on WhatsApp Desktop."),
    "short-link": ("warning", "A shortened link hides where it goes. Use the full address."),
    "script": ("warning", "The text is not written in the script of its language."),
    "template-twice": ("warning", "The same name and language stand twice in these files."),
}

VARIABLE = re.compile(r"\{\{\s*([^{}]*?)\s*\}\}")
GOOD_NAME = re.compile(r"[1-9][0-9]*|[a-z_][a-z0-9_]*")
LANGUAGE = re.compile(r"[a-z]{2,3}(_[A-Z]{2,3})?")
SHORTENER = re.compile(r"\b(?:bit\.ly|tinyurl\.com|goo\.gl|t\.co|cutt\.ly|rb\.gy|is\.gd|shorturl\.at|ow\.ly|buff\.ly)/", re.I)
STRAY = re.compile(r"\{+[^{}\n]{0,20}\}*|[^{}\s]{0,20}\}+")
MARKS = re.compile(r"[*~`]|(?:^|\s)_|_(?:\s|$)")
# letters of the scripts whose languages Meta offers templates in; a language that is not here is not checked
SCRIPTS = {
    "ar": "\u0600-\u06ff", "fa": "\u0600-\u06ff", "ur": "\u0600-\u06ff", "he": "\u0590-\u05ff", "el": "\u0370-\u03ff",
    "ru": "\u0400-\u04ff", "uk": "\u0400-\u04ff", "bg": "\u0400-\u04ff", "mk": "\u0400-\u04ff", "kk": "\u0400-\u04ff",
    "hi": "\u0900-\u097f", "mr": "\u0900-\u097f", "bn": "\u0980-\u09ff", "pa": "\u0a00-\u0a7f", "gu": "\u0a80-\u0aff",
    "ta": "\u0b80-\u0bff", "te": "\u0c00-\u0c7f", "kn": "\u0c80-\u0cff", "ml": "\u0d00-\u0d7f", "th": "\u0e00-\u0e7f",
    "lo": "\u0e80-\u0eff", "ka": "\u10a0-\u10ff", "ko": "\uac00-\ud7af", "ja": "\u3040-\u30ff\u4e00-\u9fff", "zh": "\u4e00-\u9fff",
}
LETTER = re.compile(r"[^\W\d_]")


def number(n):
    return format(n, ",")


def too_long(text, limit):
    """(characters, sure): an emoji can count for two on Meta's side, so a text that only passes by that is a doubt"""
    points, units = len(text), len(text.encode("utf-16-le")) // 2
    return (points, True) if points > limit else (units, False) if units > limit else None


def is_template(value):
    """A template's definition, not a message that uses one: a message carries "parameters", and its language is an object."""
    if not isinstance(value, dict) or not isinstance(value.get("components"), list) or isinstance(value.get("language"), dict):
        return False
    parts = [c for c in value["components"] if isinstance(c, dict)]
    return any(isinstance(c.get("type"), str) for c in parts) and not any("parameters" in c or "sub_type" in c for c in parts)


def templates(value):
    """Every template in a file: one, a list of them, or the answer of Meta's API with them in "data"."""
    if is_template(value):
        yield value
    elif isinstance(value, dict):
        for v in value.values():
            for t in templates(v):
                yield t
    elif isinstance(value, list):
        for v in value:
            for t in templates(v):
                yield t


def _upper(value):
    return value.upper() if isinstance(value, str) else ""


def check(template):
    """Yields (rule, message, where) for one template. "where" is the piece of the file the finding stands at."""
    name, language, category = template.get("name"), template.get("language"), _upper(template.get("category"))
    if name is not None and not (isinstance(name, str) and re.fullmatch(r"[a-z0-9_]{1,%d}" % NAME, name)):
        yield "name", "the name %r is not lowercase letters, digits and underscores (up to %d)" % (str(name)[:60], NAME), name
    if language is not None and not (isinstance(language, str) and LANGUAGE.fullmatch(language)):
        hint = str(language).replace("-", "_")
        yield "language", "the language %r is not a code Meta uses%s" % (str(language), ", write %s" % hint if LANGUAGE.fullmatch(hint) else ""), language
    if category and category not in CATEGORIES:
        yield "category", "%r is not a category; use %s" % (str(template["category"]), ", ".join(CATEGORIES)), template["category"]

    parts, seen = [c for c in template["components"] if isinstance(c, dict)], set()
    for c in parts:
        kind = _upper(c.get("type"))
        if kind in ("HEADER", "BODY", "FOOTER", "BUTTONS"):
            if kind in seen:
                yield "component-twice", "a second %s" % kind.lower(), c
            seen.add(kind)
    if "BODY" not in seen:
        yield "body-missing", "the template has no body", template
    named = _upper(template.get("parameter_format")) == "NAMED"
    for c in parts:
        kind = _upper(c.get("type"))
        for finding in _header(c, named) if kind == "HEADER" else _body(c, category, language, named) if kind == "BODY" else _footer(c) if kind == "FOOTER" else _buttons(c) if kind == "BUTTONS" else ():
            yield finding


def _variables(text, field, where, named):
    found = [(m.group(1), m.start(), m.end()) for m in VARIABLE.finditer(text)]
    for n, a, b in found:
        if not GOOD_NAME.fullmatch(n):
            yield "variable-name", "%s: %s is not a number or a lowercase name" % (field, text[a:b][:40]), where
    rest = STRAY.search(VARIABLE.sub("", text))
    if rest:
        yield "braces", "%s: the braces of %r do not match" % (field, rest.group(0)[:30]), where
    names = [n for n, _, _ in found if GOOD_NAME.fullmatch(n)]
    numbers = [int(n) for n in names if n.isdigit()]
    if numbers and len(numbers) < len(names):
        yield "variable-mix", "%s: numbered and named variables in one text" % field, where
    elif numbers:
        firsts = list(dict.fromkeys(numbers))
        if firsts != list(range(1, len(firsts) + 1)):
            yield "variable-order", "%s: the variables run %s" % (field, ", ".join("{{%d}}" % n for n in firsts)), where
    elif names and not named:
        yield "variable-format", "%s: {{%s}} is a named variable, and the template does not say \"parameter_format\": \"named\"" % (field, names[0]), where


def _samples(component, key, names, field, where):
    """Header samples are a list, body samples a list in a list, and named samples a list of pairs."""
    names = list(dict.fromkeys(names))
    if not names:
        return
    example = component.get("example")
    example = example if isinstance(example, dict) else {}
    pairs = example.get(key + "_named_params")
    if isinstance(pairs, list):
        given = {str(p.get("param_name")) for p in pairs if isinstance(p, dict) and str(p.get("example", "")).strip()}
        missing = [n for n in names if n not in given]
    else:
        values = example.get(key)
        if isinstance(values, list) and values and isinstance(values[0], list):
            values = values[0]
        values = values if isinstance(values, list) else []
        full = sum(1 for v in values if str(v).strip())
        missing = names[full:]
    if missing:
        yield "sample", "%s: no sample value for %s" % (field, ", ".join("{{%s}}" % n for n in missing)), where


def _header(c, named):
    kind = _upper(c.get("format"))
    if kind not in HEADER_FORMATS:
        yield "header-format", "%r is not a header format" % str(c.get("format")), c.get("format") or c
    if kind != "TEXT":
        return
    text = c.get("text")
    text = text if isinstance(text, str) else ""
    where = c.get("text") or c
    if not text.strip():
        yield "header-length", "the text header is empty", where
    long = too_long(text, HEADER)
    if long:
        yield "header-length", "the header has %d characters%s; the limit is %d" % (long[0], "" if long[1] else " if an emoji counts for two", HEADER), where
    names = [m.group(1) for m in VARIABLE.finditer(text)]
    if len(names) > 1:
        yield "header-variables", "the header has %d variables; the limit is 1" % len(names), where
    if MARKS.search(VARIABLE.sub("", text)):
        yield "header-markdown", "the header has a formatting mark, and it would be shown as it is", where
    for f in _variables(text, "header", where, named):
        yield f
    for f in _samples(c, "header_text", names, "header", where):
        yield f


def _body(c, category, language, named):
    text, where = c.get("text"), c.get("text") or c
    if category == "AUTHENTICATION" and text is None:
        return  # the text of an authentication template is written by WhatsApp
    if not isinstance(text, str) or not text.strip():
        yield "body-missing", "the body has no text", where
        return
    long = too_long(text, BODY)
    if long:
        yield "body-length", "the body has %s characters%s; the limit is %s" % (number(long[0]), "" if long[1] else " if an emoji counts for two", number(BODY)), where
    trim = text.strip()
    found = list(VARIABLE.finditer(trim))
    for f in _variables(text, "body", where, named):
        yield f
    if found:
        if found[0].start() == 0:
            yield "variable-edge", "the body starts with %s" % found[0].group(0), where
        if not re.search(r"\w", trim[found[-1].end():]):
            yield "variable-edge", "the body ends with %s" % found[-1].group(0), where
        words = len([w for w in VARIABLE.sub(" ", trim).split() if re.search(r"\w", w)])
        if words < 2 * len(found):
            yield "variable-density", "the body has %d variables and %d words" % (len(found), words), where
    for f in _samples(c, "body_text", [m.group(1) for m in found], "body", where):
        yield f
    if SHORTENER.search(text):
        yield "short-link", "the body has a shortened link", where
    script = SCRIPTS.get(str(language or "").split("_")[0])
    if script:
        letters = LETTER.findall(VARIABLE.sub(" ", re.sub(r"https?://\S+", " ", text)))
        if len(letters) > 10 and sum(1 for x in letters if re.match("[%s]" % script, x)) * 4 < len(letters):
            yield "script", "the language is %s, and most of the body is in another script" % language, where


def _footer(c):
    text, where = c.get("text"), c.get("text") or c
    if text is None and "code_expiration_minutes" in c:
        return  # an authentication template's footer
    text = text if isinstance(text, str) else ""
    long = too_long(text, FOOTER)
    if long or not text.strip():
        yield "footer-length", "the footer has %d characters%s; the limit is 1 to %d" % (long[0] if long else 0, " if an emoji counts for two" if long and not long[1] else "", FOOTER), where
    if "{{" in text or "}}" in text:
        yield "footer-variables", "the footer has a variable", where


def _buttons(c):
    buttons = [b for b in c.get("buttons") or [] if isinstance(b, dict)] if isinstance(c.get("buttons"), list) else []
    kinds = [_upper(b.get("type")) for b in buttons]
    if not buttons:
        yield "button-count", "the list of buttons is empty", c
    for kind, limit, word in ((None, BUTTONS, "buttons"), ("URL", URL_BUTTONS, "links"), ("PHONE_NUMBER", PHONE_BUTTONS, "phone numbers"), ("COPY_CODE", CODE_BUTTONS, "codes to copy")):
        n = len(kinds) if kind is None else kinds.count(kind)
        if n > limit:
            yield "button-count", "%d %s; the limit is %d" % (n, word, limit), c
    replies = [k == "QUICK_REPLY" for k in kinds]
    groups = sum(1 for i, r in enumerate(replies) if i == 0 or r != replies[i - 1])
    if groups > 2:
        yield "button-order", "quick replies and other buttons are mixed", c
    elif len(buttons) > 3 or groups == 2:
        yield "desktop", "%d buttons%s" % (len(buttons), ", quick replies beside another kind" if groups == 2 else ""), c
    seen = set()
    for i, (b, kind) in enumerate(zip(buttons, kinds), 1):
        label, where = b.get("text"), b.get("text") or b
        if kind in ("URL", "PHONE_NUMBER", "QUICK_REPLY"):
            text = label.strip() if isinstance(label, str) else ""
            long = too_long(text, LABEL)
            if not text or long:
                yield "button-label", "button %d has %s" % (i, "%d characters%s; the limit is %d" % (long[0], "" if long[1] else " if an emoji counts for two", LABEL) if long else "no label"), where
            elif len(text) > SHORT_LABEL:
                yield "button-label-long", "button %d has %d characters" % (i, len(text)), where
            if "{{" in text or "}}" in text:
                yield "button-label", "button %d has a variable in its label" % i, where
            if text and text.casefold() in seen:
                yield "button-twice", "button %d repeats the label %r" % (i, text), where
            seen.add(text.casefold())
        if kind == "URL":
            url = b.get("url")
            where = url or b
            url = url if isinstance(url, str) else ""
            found = list(VARIABLE.finditer(url))
            if not re.match(r"https?://[^\s/]", url):
                yield "button-url", "button %d: the link does not start with https:// or http://" % i, where
            if len(url) > URL:
                yield "button-url", "button %d: the link has %s characters; the limit is %s" % (i, number(len(url)), number(URL)), where
            if len(found) > 1 or (found and found[-1].end() != len(url)):
                yield "button-url", "button %d: a link takes one variable, at its end" % i, where
            example = b.get("example")
            if found and not [e for e in (example if isinstance(example, list) else [example]) if isinstance(e, str) and e.strip()]:
                yield "sample", "button %d: no sample value for %s" % (i, found[0].group(0)), where
            if SHORTENER.search(url):
                yield "short-link", "button %d has a shortened link" % i, where
        if kind == "COPY_CODE":
            code = b.get("example")
            code = code[0] if isinstance(code, list) and code else code
            if not isinstance(code, str) or not code.strip():
                yield "sample", "button %d: the code to copy has no sample" % i, b
            elif len(code) > CODE:
                yield "button-code", "button %d: the code has %d characters; the limit is %d" % (i, len(code), CODE), code
        if kind == "PHONE_NUMBER" and not re.fullmatch(r"\+?[0-9][0-9 ().-]{5,24}", str(b.get("phone_number") or "")):
            yield "button-label", "button %d has no phone number with its country code" % i, b.get("phone_number") or b
