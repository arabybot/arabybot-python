"""Arabic text that shows as symbols: what happened to it, and the text it was.

The letters are still there in nearly every case. Their bytes were read with the wrong table, so
"السلام" became "Ø§Ù„Ø³Ù„Ø§Ù…", "ط§ظ„ط³ظ„ط§ظ…" or "ÇáÓáÇã". Writing the symbols back to bytes with that same
table and reading them with the right one gives the letters again, as many times as it happened.

This module knows nothing about QGIS and needs only Python.
"""
import base64
import binascii
import math
import re
import unicodedata

# The upper half (bytes 80 to FF) of each table that text is read with by mistake. \0 is an unused byte.
TABLES = {
    "win1252": (
        "€\x81‚ƒ„…†‡ˆ‰Š‹Œ\x8dŽ\x8f\x90‘’“”•–—˜™š›œ\x9džŸ"
        "\xa0¡¢£¤¥¦§¨©ª«¬\xad®¯°±²³´µ¶·¸¹º»¼½¾¿"
        "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞß"
        "àáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ"
    ),
    "win1256": (
        "€\u067e‚ƒ„…†‡ˆ‰\u0679‹Œ\u0686\u0698\u0688\u06af‘’“”•–—\u06a9™\u0691›œ\u200c\u200d\u06ba"
        "\xa0\u060c¢£¤¥¦§¨©\u06be«¬\xad®¯°±²³´µ¶·¸¹\u061b»¼½¾\u061f"
        "\u06c1\u0621\u0622\u0623\u0624\u0625\u0626\u0627\u0628\u0629\u062a\u062b\u062c\u062d\u062e\u062f\u0630\u0631\u0632\u0633\u0634\u0635\u0636×\u0637\u0638\u0639\u063a\u0640\u0641\u0642\u0643"
        "à\u0644â\u0645\u0646\u0647\u0648çèéêë\u0649\u064aîï\u064b\u064c\u064d\u064eô\u064f\u0650÷\u0651ù\u0652ûü\u200e\u200f\u06d2"
    ),
    "mac": (
        "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü"
        "†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø"
        "¿¡¬√ƒ≈∆«»…\xa0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ"
        "‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\uf8ffÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ"
    ),
    "dos437": (
        "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒ"
        "áíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐"
        "└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀"
        "αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\xa0"
    ),
    "dos850": (
        "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒ"
        "áíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐"
        "└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀"
        "ÓßÔÒõÕµþÞÚÛÙýÝ¯´\xad±‗¾¶§÷¸°¨·¹³²■\xa0"
    ),
    "dos720": (
        "\x80\x81éâ\x84à\x86çêëèïî\x8d\x8e\x8f\x90\u0651\u0652ô¤\u0640ûù\u0621\u0622\u0623\u0624£\u0625\u0626\u0627"
        "\u0628\u0629\u062a\u062b\u062c\u062d\u062e\u062f\u0630\u0631\u0632\u0633\u0634\u0635«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐"
        "└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀"
        "\u0636\u0637\u0638\u0639\u063a\u0641µ\u0642\u0643\u0644\u0645\u0646\u0647\u0648\u0649\u064a≡\u064b\u064c\u064d\u064e\u064f\u0650≈°∙·√ⁿ²■\xa0"
    ),
    "iso6": (
        "\x80\x81\x82\x83\x84\x85\x86\x87\x88\x89\x8a\x8b\x8c\x8d\x8e\x8f\x90\x91\x92\x93\x94\x95\x96\x97\x98\x99\x9a\x9b\x9c\x9d\x9e\x9f"
        "\xa0\x00\x00\x00¤\x00\x00\x00\x00\x00\x00\x00\u060c\xad\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\u061b\x00\x00\x00\u061f"
        "\x00\u0621\u0622\u0623\u0624\u0625\u0626\u0627\u0628\u0629\u062a\u062b\u062c\u062d\u062e\u062f\u0630\u0631\u0632\u0633\u0634\u0635\u0636\u0637\u0638\u0639\u063a\x00\x00\x00\x00\x00"
        "\u0640\u0641\u0642\u0643\u0644\u0645\u0646\u0647\u0648\u0649\u064a\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"
    ),
}
BYTES = {name: {sign: at + 128 for at, sign in enumerate(signs) if sign != "\0"} for name, signs in TABLES.items()}

ARABIC = re.compile("[\u0621-\u064a\u0671-\u06d3]")
NOT_ASCII = re.compile(r"[^\x00-\x7f]+")
FOREIGN = re.compile(r"[^\x00-\x7f\u0600-\u06ff]")
RUN = re.compile(r"[^\x00-\x7f]+(?:[ \t][^\x00-\x7f]+)*")
LOST = re.compile("\ufffd+|\\?{3,}")

# What a repaired sign may be: Arabic, its marks and shapes, emoji, or a sign from the tables (text that was damaged twice)
SIGNS = set("".join(TABLES.values())) - {"\0"}
RANGES = ((0x60C, 0x60F), (0x61B, 0x6FF), (0x2000, 0x206F), (0x20A0, 0x20CF), (0x2190, 0x22FF), (0x2500, 0x27BF), (0xFB50, 0xFDFF),
          (0xFE0F, 0xFE0F), (0xFE70, 0xFEFF), (0xFFFD, 0xFFFD), (0x1F000, 0x1FAFF))


class Fixed:
    """A repaired text. No steps means that nothing was found to repair."""

    def __init__(self, text, steps, guessed, lost):
        self.text = text
        self.steps = steps  # what had happened, in the order it was undone: ("utf8", "win1252"), ("shapes",) …
        self.guessed = guessed  # letters whose second byte was missing and that were put back by what fits best (ف, ح)
        self.lost = lost  # what no tool can bring back: runs of ??? and the replacement character


def count(text, pattern):
    return len(pattern.findall(text))


def expected(sign):
    return sign in SIGNS or any(low <= ord(sign) <= high for low, high in RANGES)


def utf8(text, table):
    """Undoes UTF-8 that was read with a one-byte table: (text, letters guessed, bytes used), or None.

    Only whole, valid sequences are put back, so good text beside the symbols stays as it is.
    """
    codes = BYTES[table]
    arabic_table = table in ("win1256", "dos720")
    total = {"guessed": 0, "hits": 0, "longest": 0}

    def word(chars):
        made, good, used, bad, filled = [], 0, 0, 0, 0
        at = 0
        while at < len(chars):
            byte = codes.get(chars[at], -1)
            size = 2 if 0xC2 <= byte <= 0xDF else 3 if 0xE0 <= byte <= 0xEF else 4 if 0xF0 <= byte <= 0xF4 else 0
            rest = [codes.get(sign, -1) for sign in chars[at + 1:at + size]] if size else []
            if size and len(rest) == size - 1 and all(0x80 <= code <= 0xBF for code in rest):
                point = byte & {2: 31, 3: 15, 4: 7}[size]
                for code in rest:
                    point = point << 6 | code & 63
                if point < 0x110000 and not 0xD800 <= point < 0xE000 and expected(chr(point)):
                    made.append(chr(point))
                    good += 1
                    used += size
                    at += size
                    continue
            # The second byte of ف (81) and of ح (AD) has no visible symbol, and is often lost when text is copied
            if byte in (0xD9, 0xD8):
                made.append("\u0641" if byte == 0xD9 else "\u062d")
                filled += 1
            else:
                made.append(chars[at])
                bad += 1
            at += 1
        # Two of the tables hold Arabic letters themselves, so one letter that does not fit means that it is real text
        if not good or bad * 2 > used or (arabic_table and (bad or filled > good)):
            return chars
        total["hits"] += used
        total["longest"] = max(total["longest"], good)
        total["guessed"] += filled
        return "".join(made)

    fixed = RUN.sub(lambda run: "".join(part if part in (" ", "\t") else word(part) for part in re.split("([ \t])", run[0])), text)
    # A lone "ط،" in good text looks like one damaged letter, and a few signs can fit by chance
    if not total["hits"] or (arabic_table and total["longest"] < 2) or total["hits"] * 2 < count(text, FOREIGN):
        return None
    return fixed, total["guessed"], total["hits"]


def one_byte(text, source, table):
    """Undoes one-byte Arabic that was read with a Western table, as in "ÇáÓáÇã": (text, signs left), or None"""
    # In Arabic text with « » or » signs, the signs are the only thing that fits
    if count(text, ARABIC) >= count(text, FOREIGN):
        return None
    total = {"hits": 0, "left": 0}

    def run(found):
        made = "".join(TABLES[source][BYTES[table][sign] - 128] if sign in BYTES[table] else "\0" for sign in found[0])
        if "\0" in made:
            total["left"] += len(found[0])
            return found[0]
        total["hits"] += count(made, ARABIC)
        return made

    fixed = NOT_ASCII.sub(run, text)
    # French and Spanish have such letters too, but always beside plain ones: "déjà", never whole words of them
    words = [word for word in re.findall("[A-Za-z\u0080-\uffff]{2,}", text) if NOT_ASCII.search(word)]
    whole = sum(1 for word in words if not re.search("[A-Za-z]", word))
    return (fixed, total["left"]) if total["hits"] >= 2 and whole and whole * 2 >= len(words) else None


# How often each letter comes in Arabic, per thousand. Tells two readings of the same bytes apart.
COMMON = dict(zip("ا ل ي م ن و ر ت ب ة ع د س ف ه ك أ ق ح ج ش ص ى خ إ ط ز ض ث ذ غ ئ ء آ ظ ؤ".split(),
                  (150, 115, 80, 65, 60, 60, 50, 50, 40, 38, 35, 32, 30, 28, 28, 22, 22, 22, 20, 15, 12, 11, 11, 9, 9, 9, 7, 6, 6, 5, 4, 4, 4, 2, 2, 2)))
LETTERS = re.compile("[\u0621-\u0652\u0671-\u06d3]")
WESTERN = re.compile("[À-ÿ]")
THE = re.compile("(?:^|[^\u0621-\u064a])[وفبك]?ال")


def likely(text):
    signs = LETTERS.findall(text)
    share = sum(math.log(COMMON.get(sign, 1 if "\u064a" < sign < "\u0653" else 0.05) / 1000) for sign in signs)
    return (share - 4 * count(text, WESTERN)) / (len(signs) or 1) + 2 * count(text, THE) / (len(signs) or 1)


NAMED = {"amp": "&", "lt": "<", "gt": ">", "quot": '"', "apos": "'", "nbsp": "\u00a0", "laquo": "«", "raquo": "»", "zwnj": "\u200c",
         "zwj": "\u200d", "rlm": "\u200f", "lrm": "\u200e", "hellip": "…", "ndash": "–", "mdash": "—"}
ENTITY = re.compile(r"&(?:#(\d{2,7})|#[xX]([0-9a-fA-F]{2,6})|(\w{2,6}));", re.A)


def entity(found):
    if found[3]:
        return NAMED.get(found[3], found[0])
    code = int(found[1]) if found[1] else int(found[2], 16)
    return chr(code) if 0 < code < 0x110000 and not 0xD800 <= code < 0xE000 else found[0]


def header_word(found):
    try:
        if found[2].lower() == "b":
            data = base64.b64decode(found[3], validate=True)
        else:
            data = re.sub("=([0-9a-fA-F]{2})", lambda code: chr(int(code[1], 16)), found[3].replace("_", " ")).encode("latin-1")
        if found[1].lower() == "windows-1256":
            return "".join(chr(byte) if byte < 128 else TABLES["win1256"][byte - 128] for byte in data)
        return data.decode("utf-8")
    except (binascii.Error, ValueError):
        return found[0]


def coded(text, mark):
    """%D8%A7 or =D8=A7 back to letters, or None when there are none"""
    found = []

    def run(codes):
        try:
            made = bytes(int(code, 16) for code in codes[0][1:].split(mark)).decode("utf-8")
        except ValueError:
            return codes[0]
        found.extend(ARABIC.findall(made))
        return made

    if mark == "=":
        text = re.sub("=\r?\n", "", text)
    made = re.sub("(?:" + mark + "[0-9a-fA-F]{2})+", run, text)
    return made if found else None


def written(text):
    """Letters that are written out as codes: (text, kind), or None"""
    if re.search(r"&#(?:x0?6|1[5-7]\d\d)", text, re.I | re.A):
        return ENTITY.sub(entity, text), "entities"
    if re.search(r"(?:\\+u|%u)(?:0?6[0-9a-f]{2}|f[bde][0-9a-f]{2})", text, re.I):
        text = re.sub(r"(?:\\+u|%u)\{?([0-9a-fA-F]{4})\}?", lambda code: chr(int(code[1], 16)), text)
        return re.sub(r"\\r?n", "\n", re.sub(r'\\+([/"])', r"\1", text)), "escapes"
    if re.search(r"=\?[\w-]+\?[bq]\?", text, re.I | re.A):
        made = re.sub(r"=\?([\w-]+)\?([bq])\?([^?]*)\?=", header_word, re.sub(r"\?=\s+=\?", "?==?", text), flags=re.I | re.A)
        if made != text:
            return made, "header"
    if re.search("%[dD][89]%[89abAB]", text):
        made = coded(text, "%")
        if made:
            return made, "percent"
    if re.search("=[dD][89]=(?:\r?\n=)?[89abAB]", text):
        made = coded(text, "=")
        if made:
            return made, "quoted"
    return None


# Letters stored as finished shapes, which is how many drawings, PDF files and old programs keep Arabic
SHAPE = re.compile("[\ufb50-\ufd3d\ufd50-\ufdc7\ufe70-\ufefc]")


def forms():
    """Where each shape stands in its word, from the order of the block"""
    place, at = {}, 0xFE80
    for size in re.findall(r"\d", "ء1آ2أ2ؤ2إ2ئ4ا2ب4ة2ت4ث4ج4ح4خ4د2ذ2ر2ز2س4ش4ص4ض4ط4ظ4ع4غ4ف4ق4ك4ل4م4ن4ه4و2ى2ي4"):
        for kind in ("alone", "last", "first", "middle")[:int(size)]:
            place[chr(at)] = kind
            at += 1
    for lam_alef in range(at, 0xFEFD, 2):
        place[chr(lam_alef)], place[chr(lam_alef + 1)] = "alone", "last"
    return place


FORMS = forms()
MIRROR = dict(zip("()[]«»<>", ")(][»«><"))
LATIN = "0-9A-Za-z\u0660-\u0669\u06f0-\u06f9"
KEEPS_ORDER = re.compile("[%s][%s.,:/%%@_+-]*[%s]" % (LATIN, LATIN, LATIN))


def backwards(text):
    """True when the shapes run backwards: words that begin with a last shape and end with a first one"""
    yes = no = 0
    for word in re.findall("[\ufe80-\ufefc\u064b-\u0652]+", text):
        kinds = [FORMS[sign] for sign in word if sign in FORMS]
        for one, two in zip(kinds, kinds[1:]):
            no += one in ("first", "middle") and two in ("middle", "last")
            yes += one in ("last", "middle") and two in ("middle", "first")
    return yes > no


def backwards_plain(text):
    """Plain letters in reverse: "ةبتكملا" for "المكتبة". No word begins with ة, and none of these ends with it."""
    words = re.findall("[\u0621-\u0652]{3,}", text)
    right = sum(1 for word in words if re.search("ة$|^[وفبك]?ال", word))
    wrong = sum(1 for word in words if re.search("^ة|.لا$", word))
    return any(word.startswith("ة") for word in words) and wrong > right * 2


def turn(text):
    """Lines written from left to right as they look, put back in reading order. Numbers and Latin words keep theirs."""
    lines = ("".join(MIRROR.get(sign, sign) for sign in reversed(line)) for line in text.split("\n"))
    return "\n".join(KEEPS_ORDER.sub(lambda word: word[0][::-1], line) for line in lines)


def letters(text):
    """Shapes to letters. A phrase kept as one sign (ﷺ, ﷻ, ﷽) is typed on purpose and stays."""
    return SHAPE.sub(lambda sign: unicodedata.normalize("NFKC", sign[0]), text).replace("\ufdf2", "الله")


def step(text):
    """Undoes the last thing that happened: (text, step, letters guessed), or None"""
    plain = written(text)
    if plain and plain[0] != text:
        return plain[0], (plain[1],), 0
    tries = []
    for table in ("win1252", "win1256", "mac", "dos437", "dos850", "dos720"):
        made = utf8(text, table)
        if made:
            # No letters yet can still be right: it was damaged more than once, and the next round goes on
            gained = count(made[0], ARABIC) + count(made[0], SHAPE)
            tries.append((made[2] - made[1] + (1 if gained else 0), made[0], ("utf8", table), made[1]))
    if not tries:
        for table in ("win1252", "mac"):
            for source in ("win1256", "iso6"):
                made = one_byte(text, source, table)
                if made:
                    tries.append((likely(made[0]) - made[1] * 2 + (0.4 if source == "win1256" else 0), made[0], (source, table), 0))
    if tries:
        best = max(tries, key=lambda one: one[0])
        return best[1], best[2], best[3]
    if SHAPE.search(text):
        if backwards(text):
            return letters(turn(text)), ("reversed",), 0
        return letters(text), ("shapes",), 0
    if backwards_plain(text):
        return turn(text), ("reversed",), 0
    return None


NOTHING_TO_DO = re.compile(r"[^&%=\\\x80-\U0010ffff]*")


def fix(text):
    """The text as it was, with what had happened to it"""
    given, steps, guessed = text, [], 0
    if NOTHING_TO_DO.fullmatch(text):
        return Fixed(text, steps, 0, 0)
    for _ in range(6):
        found = step(text)
        if not found or found[0] == text:
            break
        text = found[0]
        steps.append(found[1])
        guessed += found[2]
    return Fixed(text if steps else given, steps, guessed, count(text, LOST))


def garble(text, table, source="utf8"):
    """The other direction, for the tests: how a text looks after a mistake"""
    data = text.encode("utf-8") if source == "utf8" else bytes(ord(sign) if sign < "\x80" else BYTES[source].get(sign, 63) for sign in text)
    return "".join(chr(byte) if byte < 128 else TABLES[table][byte - 128] for byte in data)


TO_ARABIC = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
TO_LATIN = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")


def digits(text, kind):
    """kind: "latin" for 0123, "arabic" for ٠١٢٣. Anything else leaves them as they are."""
    return text.translate(TO_LATIN) if kind == "latin" else text.translate(TO_ARABIC) if kind == "arabic" else text
