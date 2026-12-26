const en = {
  convert: "Convert selection or line to Arabic",
  toggle: "Turn suggestions while typing on or off",
  menu: "Convert to Arabic",
  ribbon: "Franco: suggestions while typing",
  on: "Suggestions while typing are on.",
  off: "Suggestions while typing are off.",
  nothing: "There is no Latin text here to convert.",
  keep: "Keep as it is",
  typing: "Suggest Arabic while typing",
  typingText:
    "Write 3aref and a list of Arabic spellings opens. Space or Enter takes the marked one, Escape leaves the word as it is.",
  capitals: "Keep words in capitals",
  capitalsText: "Words such as PDF or API stay in Latin letters.",
  count: "Number of spellings",
  countText: "How many Arabic spellings the list shows.",
};

const ar: typeof en = {
  convert: "تحويل النص المحدد أو السطر إلى العربية",
  toggle: "تشغيل الاقتراحات أثناء الكتابة أو إيقافها",
  menu: "تحويل إلى العربية",
  ribbon: "فرانكو: اقتراحات أثناء الكتابة",
  on: "الاقتراحات أثناء الكتابة تعمل الآن.",
  off: "الاقتراحات أثناء الكتابة متوقفة.",
  nothing: "لا يوجد هنا نص بحروف لاتينية لتحويله.",
  keep: "اتركها كما هي",
  typing: "اقتراح العربية أثناء الكتابة",
  typingText: "اكتب 3aref فتظهر قائمة بالكتابات العربية. المسافة أو Enter تأخذ الاختيار المحدد، وEscape يترك الكلمة كما هي.",
  capitals: "ترك الكلمات المكتوبة بحروف كبيرة",
  capitalsText: "كلمات مثل PDF أو API تبقى بالحروف اللاتينية.",
  count: "عدد الاختيارات",
  countText: "عدد الكتابات العربية التي تظهر في القائمة.",
};

export function texts(language: string): typeof en {
  return language.startsWith("ar") ? ar : en;
}
