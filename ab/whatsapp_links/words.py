"""Every sentence the plugin shows, in English, Arabic and French."""
from qgis.core import QgsApplication

from .phones import REGIONS

WORDS = {
    "plugin": ("WhatsApp Links", "روابط واتساب", "Liens WhatsApp"),
    "add": ("Add WhatsApp links", "إضافة روابط واتساب", "Ajouter des liens WhatsApp"),
    "share": ("Share a place on WhatsApp", "مشاركة مكان على واتساب", "Partager un lieu sur WhatsApp"),
    "action": ("Open chats from the map", "فتح المحادثات من الخريطة", "Ouvrir les conversations depuis la carte"),
    # The tool in the toolbox
    "layer": ("Layer", "الطبقة", "Couche"),
    "phone": ("Field with the phone number", "حقل رقم الهاتف", "Champ du numéro de téléphone"),
    "country": ("Country of the numbers that do not start with +", "دولة الأرقام التي لا تبدأ بعلامة +", "Pays des numéros qui ne commencent pas par +"),
    "message": ("Message that waits in the chat (it may stay empty)", "الرسالة التي تنتظر في المحادثة (يمكن تركها فارغة)",
                "Message qui attend dans la conversation (facultatif)"),
    "map": ("Link to the place of the feature, under the message", "رابط لمكان العنصر أسفل الرسالة", "Lien vers le lieu de l'entité, sous le message"),
    "map_none": ("None", "بلا رابط", "Aucun"),
    "map_google": ("Google Maps", "خرائط Google", "Google Maps"),
    "map_osm": ("OpenStreetMap", "OpenStreetMap", "OpenStreetMap"),
    "output": ("With WhatsApp links", "بروابط واتساب", "Avec liens WhatsApp"),
    "done": ("Links written: {n}", "الروابط المكتوبة: {n}", "Liens écrits : {n}"),
    "left": ("Numbers that could not be read: {n}. The reason is in the field {field}.", "أرقام لم تُقرأ: {n}. والسبب مكتوب في الحقل {field}.",
             "Numéros illisibles : {n}. La raison est dans le champ {field}."),
    "help_add": (
        "<p>Adds a field with a <b>wa.me</b> link for each feature. Whoever opens it, on a phone or a computer, lands in the chat with that number, with your "
        "message already written.</p>"
        "<p>Numbers may be written in any usual way: <code>0100 123 4567</code>, <code>+20 100 123 4567</code> or <code>٠١٠٠١٢٣٤٥٦٧</code>. The rules of every "
        "country are built in.</p>"
        "<p>The message can use fields and expressions, as in a print layout: <code>Hello [% \"name\" %]</code></p>"
        "<p>Nothing is sent. Links are only written into the layer.</p>",
        "<p>تضيف حقلًا فيه رابط <b dir='ltr'>wa.me</b> لكل عنصر. من يفتحه على الهاتف أو الكمبيوتر يصل إلى المحادثة مع ذلك الرقم ورسالتك مكتوبة فيها.</p>"
        "<p>يمكن كتابة الرقم بأي شكل معتاد: <code dir='ltr'>0100 123 4567</code> أو <code dir='ltr'>+20 100 123 4567</code> أو <code>٠١٠٠١٢٣٤٥٦٧</code>. وقواعد أرقام كل "
        "الدول موجودة داخل الإضافة.</p>"
        "<p>يمكن أن تستخدم الرسالة الحقول والتعبيرات كما في تخطيط الطباعة: <code>أهلًا [% \"name\" %]</code></p>"
        "<p>لا يُرسل أي شيء، فالروابط تُكتب في الطبقة فقط.</p>",
        "<p>Ajoute un champ avec un lien <b>wa.me</b> pour chaque entité. Qui l'ouvre, sur un téléphone ou un ordinateur, arrive dans la conversation avec ce numéro, "
        "votre message déjà écrit.</p>"
        "<p>Les numéros peuvent être écrits de toute façon habituelle : <code>06 12 34 56 78</code>, <code>+33 6 12 34 56 78</code> ou <code>٠١٠٠١٢٣٤٥٦٧</code>. Les règles "
        "de chaque pays sont incluses.</p>"
        "<p>Le message peut utiliser des champs et des expressions, comme dans une mise en page : <code>Bonjour [% \"nom\" %]</code></p>"
        "<p>Rien n'est envoyé. Les liens sont seulement écrits dans la couche.</p>"),
    # The window of the map tool
    "point_here": ("Click a feature or any point on the map.", "انقر عنصرًا أو أي نقطة على الخريطة.", "Cliquez une entité ou un point de la carte."),
    "place_name": ("Name of the place", "اسم المكان", "Nom du lieu"),
    "note": ("Note", "ملاحظة", "Note"),
    "note_hint": ("Third floor, blue door", "الدور الثالث، الباب الأزرق", "Troisième étage, porte bleue"),
    "service": ("Map", "الخريطة", "Carte"),
    "to": ("Phone number", "رقم الهاتف", "Numéro de téléphone"),
    "to_hint": ("Leave it empty to choose the chat in WhatsApp", "اتركه فارغًا لتختار المحادثة من واتساب", "Laissez vide pour choisir la conversation dans WhatsApp"),
    "message_is": ("Message", "الرسالة", "Message"),
    "open": ("Open WhatsApp", "فتح واتساب", "Ouvrir WhatsApp"),
    "copy": ("Copy the message", "نسخ الرسالة", "Copier le message"),
    "copied": ("Copied", "تم النسخ", "Copié"),
    "outside": ("This point has no latitude and longitude.", "ليس لهذه النقطة خط عرض وخط طول.", "Ce point n'a ni latitude ni longitude."),
    # The window that adds an action to a layer
    "action_help": ("Adds the action “{name}” to a layer. Then choose “{tool}” in the toolbar and click a feature: its chat opens.",
                    "تضيف الإجراء «{name}» إلى الطبقة. بعدها اختر «{tool}» من شريط الأدوات وانقر عنصرًا فتُفتح محادثته.",
                    "Ajoute l'action « {name} » à une couche. Choisissez ensuite « {tool} » dans la barre d'outils et cliquez une entité : sa conversation s'ouvre."),
    "action_name": ("Open WhatsApp chat", "فتح محادثة واتساب", "Ouvrir la conversation WhatsApp"),
    "insert": ("Insert a field", "إدراج حقل", "Insérer un champ"),
    "add_action": ("Add to the layer", "إضافة إلى الطبقة", "Ajouter à la couche"),
    "added": ("The action is in the layer {layer}. Choose “{tool}” in the toolbar and click a feature.", "أصبح الإجراء في الطبقة {layer}. اختر «{tool}» من شريط الأدوات وانقر عنصرًا.",
              "L'action est dans la couche {layer}. Choisissez « {tool} » dans la barre d'outils et cliquez une entité."),
    "no_layer": ("Add a layer with a field for phone numbers first.", "أضف أولًا طبقة فيها حقل لأرقام الهواتف.", "Ajoutez d'abord une couche avec un champ de numéros de téléphone."),
    "close": ("Close", "إغلاق", "Fermer"),
    "any_country": ("Not needed", "غير مطلوبة", "Inutile"),
    # Why a number cannot be used
    "empty": ("There is no number here.", "لا يوجد رقم هنا.", "Il n'y a pas de numéro ici."),
    "letters": ("This is not a phone number.", "هذا ليس رقم هاتف.", "Ce n'est pas un numéro de téléphone."),
    "several": ("There is more than one number here.", "هنا أكثر من رقم.", "Il y a plus d'un numéro ici."),
    "short": ("The number is too short.", "الرقم ناقص.", "Le numéro est trop court."),
    "long": ("The number is too long.", "الرقم أطول من اللازم.", "Le numéro est trop long."),
    "country_missing": ("Choose the country, or start the number with +.", "اختر الدولة، أو ابدأ الرقم بعلامة +.", "Choisissez le pays, ou commencez le numéro par +."),
    "country_unknown": ("There is no such country: {country}", "لا توجد دولة بهذا الاسم: {country}", "Ce pays n'existe pas : {country}"),
    "code_unknown": ("No country has this code.", "لا توجد دولة بهذا الكود.", "Aucun pays n'a cet indicatif."),
    "not_a_number": ("The country has no number like this one. Is a digit missing?", "لا يوجد رقم بهذا الشكل في الدولة. هل سقط منه رقم؟",
                     "Aucun numéro de ce pays n'a cette forme. Manque-t-il un chiffre ?"),
    "not_in_country": ("{country} has no number like this one. Is a digit missing?", "لا يوجد رقم بهذا الشكل في {country}. هل سقط منه رقم؟",
                       "{country} : aucun numéro n'a cette forme. Manque-t-il un chiffre ?"),
    # The functions of the expression editor
    "expr_link": ("Returns the address that opens a WhatsApp chat with a phone number, or NULL when the number cannot be read.",
                  "تعيد العنوان الذي يفتح محادثة واتساب مع رقم هاتف، أو NULL إذا لم يُفهم الرقم.",
                  "Renvoie l'adresse qui ouvre une conversation WhatsApp avec un numéro, ou NULL quand le numéro est illisible."),
    "expr_number": ("Returns a phone number with its country code and nothing but digits, or NULL when it cannot be read.",
                    "تعيد رقم الهاتف بكود الدولة وبأرقام فقط، أو NULL إذا لم يُفهم.",
                    "Renvoie un numéro de téléphone avec son indicatif, en chiffres seulement, ou NULL quand il est illisible."),
    "expr_place": ("Returns a web address that shows the place of a geometry on a map. The second value is 'google' or 'osm', the third the reference system of the "
                   "geometry, which is otherwise the one of the layer.",
                   "تعيد عنوان ويب يعرض مكان الشكل الهندسي على خريطة. القيمة الثانية 'google' أو 'osm'، والثالثة النظام الإحداثي للشكل، وإلا فنظام الطبقة.",
                   "Renvoie une adresse web qui montre le lieu d'une géométrie sur une carte. La deuxième valeur est 'google' ou 'osm', la troisième le système de "
                   "coordonnées de la géométrie, sinon celui de la couche."),
}


def language():
    return {"ar": 1, "fr": 2}.get((QgsApplication.locale() or "en")[:2].lower(), 0)


def say(key, **values):
    text = WORDS[key][language()]
    for name, value in values.items():
        text = text.replace("{%s}" % name, str(value))
    return text


def country_name(region):
    return REGIONS[region]["names"][language()]


def countries():
    """(name, id) of every country, in the order of the alphabet"""
    return sorted((rules["names"][language()], region) for region, rules in REGIONS.items())


def reason(wrong, country=None):
    """Why a number cannot be used, in words"""
    from . import phones

    name = country or ""
    if wrong.reason == "not_in_country":
        name = country_name(phones.region_of(country))
    return say(wrong.reason, country=name)
