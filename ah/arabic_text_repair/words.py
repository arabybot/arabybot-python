"""Every sentence the plugin shows, in English, Arabic and French."""
from qgis.core import QgsApplication

WORDS = {
    "plugin": ("Arabic Text Repair", "إصلاح النص العربي", "Réparation du texte arabe"),
    "repair": ("Repair Arabic text", "إصلاح النص العربي", "Réparer le texte arabe"),
    "find": ("Find damaged Arabic text", "البحث عن النص العربي التالف", "Trouver le texte arabe abîmé"),
    "layer": ("Layer", "الطبقة", "Couche"),
    "fields": ("Fields to repair (all text fields when none is chosen)", "الحقول المطلوب إصلاحها (كل الحقول النصية إذا لم تختر شيئًا)",
               "Champs à réparer (tous les champs de texte si aucun n'est choisi)"),
    "fields_find": ("Fields to look at (all text fields when none is chosen)", "الحقول المطلوب فحصها (كل الحقول النصية إذا لم تختر شيئًا)",
                    "Champs à examiner (tous les champs de texte si aucun n'est choisi)"),
    "digits": ("Digits", "الأرقام", "Chiffres"),
    "digits_keep": ("Leave them as they are", "اتركها كما هي", "Les laisser tels quels"),
    "digits_latin": ("Write 0123456789", "اكتبها 0123456789", "Écrire 0123456789"),
    "digits_arabic": ("Write ٠١٢٣٤٥٦٧٨٩", "اكتبها ٠١٢٣٤٥٦٧٨٩", "Écrire ٠١٢٣٤٥٦٧٨٩"),
    "names": ("Repair the names of the fields too", "أصلح أسماء الحقول أيضًا", "Réparer aussi les noms des champs"),
    "repaired_layer": ("Repaired", "بعد الإصلاح", "Réparé"),
    "found_table": ("Damaged text", "النص التالف", "Texte abîmé"),
    "no_text": ("This layer has no text fields.", "لا توجد حقول نصية في هذه الطبقة.", "Cette couche n'a pas de champ de texte."),
    "no_layer": ("Choose a layer with an attribute table first.", "اختر أولًا طبقة لها جدول بيانات.",
                 "Choisissez d'abord une couche qui a une table d'attributs."),
    "done": ("Repaired values: {values}, in {features} features", "القيم التي أُصلحت: {values}، في {features} من العناصر",
             "Valeurs réparées : {values}, dans {features} entités"),
    "found": ("Damaged values: {values}, in {features} features", "القيم التالفة: {values}، في {features} من العناصر",
              "Valeurs abîmées : {values}, dans {features} entités"),
    "clean": ("No damaged Arabic text was found.", "لم يُعثر على نص عربي تالف.", "Aucun texte arabe abîmé n'a été trouvé."),
    "guessed": ("Letters that had lost half of their code and were put back by what fits best (ف or ح): {n}. Look at them once.",
                "حروف ضاع نصف رمزها فأُعيدت بأقرب احتمال (ف أو ح): {n}. راجعها مرة.",
                "Lettres dont la moitié du code était perdue, remises au mieux (ف ou ح) : {n}. À vérifier."),
    "lost": ("Values with question marks in place of letters: {n}. Those letters are gone, take them from the original file.",
             "قيم فيها علامات استفهام مكان الحروف: {n}. ضاعت تلك الحروف، فخذها من الملف الأصلي.",
             "Valeurs avec des points d'interrogation à la place des lettres : {n}. Ces lettres sont perdues, reprenez-les du fichier d'origine."),
    "name_was": ("Field {old} is now {new}", "الحقل {old} أصبح {new}", "Le champ {old} s'appelle maintenant {new}"),
    "col_feature": ("feature", "العنصر", "entite"),
    "col_field": ("field", "الحقل", "champ"),
    "col_now": ("now", "الحالي", "actuel"),
    "col_repaired": ("repaired", "بعد_الإصلاح", "repare"),
    "col_cause": ("cause", "السبب", "cause"),
    "cause_utf8": ("UTF-8 read as {table}", "ترميز <UTF-8> قُرئ على أنه {table}", "UTF-8 lu comme {table}"),
    "cause_win1256": ("Windows-1256 read as {table}", "ترميز <Windows-1256> قُرئ على أنه {table}", "Windows-1256 lu comme {table}"),
    "cause_iso6": ("ISO 8859-6 read as {table}", "ترميز <ISO 8859-6> قُرئ على أنه {table}", "ISO 8859-6 lu comme {table}"),
    "cause_shapes": ("Letters kept as finished shapes", "حروف محفوظة بأشكالها النهائية", "Lettres gardées sous leur forme finale"),
    "cause_reversed": ("Letters in reverse order", "حروف بترتيب معكوس", "Lettres dans l'ordre inverse"),
    "cause_entities": ("HTML codes", "رموز <HTML>", "Codes HTML"),
    "cause_escapes": ("\\u codes", "رموز <\\u>", "Codes \\u"),
    "cause_percent": ("Percent codes of a web address", "رموز عناوين الويب", "Codes d'une adresse web"),
    "cause_quoted": ("Mail codes (quoted-printable)", "رموز البريد", "Codes de courriel (quoted-printable)"),
    "cause_header": ("Mail header codes", "رموز ترويسة البريد", "Codes d'en-tête de courriel"),
    "help_repair": (
        "<p>Turns text such as <b>Ø§Ù„Ù‚Ø§Ù‡Ø±Ø©</b>, <b>ط§ظ„ظ‚ط§ظ‡ط±ط©</b> or <b>ÇáÞÇåÑÉ</b> back into <b>القاهرة</b>, in the attribute table of any layer.</p>"
        "<p>It also joins letters that a drawing or a PDF has kept as separate shapes, puts reversed words back in order, and can write all digits in one way.</p>"
        "<p>Values that are fine stay exactly as they are, in every language. The input layer is not changed: the result is a new layer, unless you start the "
        "tool with <b>Edit Features In-Place</b>.</p>"
        "<p>When a whole shapefile shows symbols, try its encoding first: Layer Properties, Source, Data source encoding.</p>",
        "<p>تعيد نصًا مثل <b>Ø§Ù„Ù‚Ø§Ù‡Ø±Ø©</b> أو <b>ط§ظ„ظ‚ط§ظ‡ط±ط©</b> أو <b>ÇáÞÇåÑÉ</b> إلى <b>القاهرة</b>، في جدول بيانات أي طبقة.</p>"
        "<p>وتصل الحروف التي حفظها الرسم أو ملف <span dir='ltr'>PDF</span> بأشكال منفصلة، وتعيد الكلمات المعكوسة إلى ترتيبها، ويمكنها كتابة الأرقام كلها بشكل واحد.</p>"
        "<p>القيم السليمة تبقى كما هي بكل اللغات. ولا تتغير الطبقة الأصلية: النتيجة طبقة جديدة، إلا إذا شغّلت الأداة من <b>Edit Features In-Place</b>.</p>"
        "<p>إذا ظهر ملف <span dir='ltr'>Shapefile</span> كله رموزًا فجرّب ترميزه أولًا: خصائص الطبقة، ثم المصدر، ثم ترميز مصدر البيانات.</p>",
        "<p>Transforme un texte comme <b>Ø§Ù„Ù‚Ø§Ù‡Ø±Ø©</b>, <b>ط§ظ„ظ‚ط§ظ‡ط±ط©</b> ou <b>ÇáÞÇåÑÉ</b> en <b>القاهرة</b>, dans la table attributaire de toute couche.</p>"
        "<p>Relie aussi les lettres qu'un dessin ou un PDF a gardées en formes séparées, remet les mots inversés dans l'ordre et peut écrire tous les chiffres de la même façon.</p>"
        "<p>Les valeurs correctes restent telles quelles, dans toutes les langues. La couche d'entrée n'est pas modifiée : le résultat est une nouvelle couche, "
        "sauf si vous lancez l'outil avec <b>Éditer les entités sur place</b>.</p>"
        "<p>Quand tout un shapefile montre des symboles, essayez d'abord son encodage : Propriétés de la couche, Source, Encodage de la source de données.</p>"),
    "help_find": (
        "<p>Lists every damaged Arabic value of a layer in a table: the feature, the field, the text as it is now, the text it would become, and what had happened "
        "to it. Nothing is changed.</p>",
        "<p>تعرض كل قيمة عربية تالفة في الطبقة داخل جدول: العنصر والحقل والنص الحالي والنص بعد الإصلاح وسبب التلف. ولا تغيّر شيئًا.</p>",
        "<p>Liste dans une table toutes les valeurs arabes abîmées d'une couche : l'entité, le champ, le texte actuel, le texte réparé et ce qui s'était passé. "
        "Rien n'est modifié.</p>"),
    "expr_repair": ("Returns the text with damaged Arabic repaired. Text that is fine comes back as it is.",
                    "تعيد النص بعد إصلاح العربية التالفة، والنص السليم يعود كما هو.",
                    "Renvoie le texte avec l'arabe abîmé réparé. Un texte correct revient tel quel."),
    "expr_damaged": ("Returns true when the text holds damaged Arabic that can be repaired.",
                     "تعيد <true> إذا كان في النص عربية تالفة يمكن إصلاحها.",
                     "Renvoie vrai quand le texte contient de l'arabe abîmé réparable."),
}
TABLES = {"win1252": "Windows-1252", "win1256": "Windows-1256", "mac": "Mac Roman", "dos437": "DOS 437", "dos850": "DOS 850", "dos720": "DOS 720"}


def language():
    return {"ar": 1, "fr": 2}.get((QgsApplication.locale() or "en")[:2].lower(), 0)


def say(key, **values):
    text = WORDS[key][language()]
    if not key.startswith(("help", "col")):
        # <UTF-8> in an Arabic sentence: a left-to-right piece, kept together by marks that nobody sees
        text = text.replace("<", "\u2066").replace(">", "\u2069")
    for name, value in values.items():
        text = text.replace("{%s}" % name, str(value))
    return text


def cause(steps):
    """What had happened to a text, in words"""
    return ", ".join(say("cause_" + one[0], table="\u2066%s\u2069" % TABLES[one[1]] if language() == 1 else TABLES[one[1]]) if len(one) > 1
                     else say("cause_" + one[0]) for one in steps)
