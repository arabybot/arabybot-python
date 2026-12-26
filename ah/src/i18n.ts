import type { Cause } from "./note.ts";

const en = {
  selection: "Repair selection or line",
  note: "Repair this note",
  find: "Find damaged Arabic in all notes",
  menu: "Repair Arabic text",
  fine: "No damaged Arabic found here.",
  only: (lost: number) => `Nothing to repair. ${lost === 1 ? "One place holds" : `${lost} places hold`} letters that were never saved; only a backup has them.`,
  repaired: (lines: number) => (lines === 1 ? "Repaired 1 line." : `Repaired ${lines} lines.`),
  pasted: "Repaired the Arabic text you pasted.",
  cause: {
    symbols: "The letters had been read with the wrong table and showed as symbols.",
    backwards: "The letters were in reverse order, as copied from many PDF files.",
    shapes: "The letters were stored as finished shapes, so search could not find them.",
    codes: "The letters were written as codes.",
  } satisfies Record<Cause, string>,
  guessed: (n: number) => `${n === 1 ? "One letter was" : `${n} letters were`} missing and filled in by what fits best. Read those words again.`,
  lost: (n: number) => `${n === 1 ? "One place holds" : `${n} places hold`} letters that were never saved.`,
  paste: "Repair on paste",
  pasteText: "When you paste damaged Arabic, the repaired text goes into the note. Everything else is pasted as usual.",
  findText: "Lists every note with letters that turned into symbols or run backwards, and shows a line of each before anything changes.",
  search: "Search",
  title: "Damaged Arabic in your notes",
  reading: (done: number, all: number) => `Reading note ${done} of ${all}`,
  result: (n: number) => (n === 0 ? "No damaged Arabic in your notes." : n === 1 ? "One note needs a repair." : `${n} notes need a repair.`),
  backup: "Look at the lines below first. Make a backup of your vault before you repair many notes at once.",
  lines: (n: number) => (n === 1 ? "1 line" : `${n} lines`),
  name: "The name of the file",
  repair: "Repair",
  done: "Repaired",
  failed: "Could not be changed",
  all: (n: number) => `Repair all ${n}`,
  sure: (n: number) => `Press again to change ${n} notes`,
};

const ar: typeof en = {
  selection: "إصلاح النص المحدد أو السطر",
  note: "إصلاح هذه الملاحظة",
  find: "البحث عن العربي التالف في كل الملاحظات",
  menu: "إصلاح النص العربي",
  fine: "لا يوجد هنا نص عربي تالف.",
  only: (lost) => `لا يوجد ما يمكن إصلاحه. عدد المواضع التي لم تُحفظ حروفها أصلًا: ${lost}، ولا توجد إلا في نسخة احتياطية.`,
  repaired: (lines) => `عدد السطور التي أُصلحت: ${lines}.`,
  pasted: "أُصلح النص العربي الذي لصقته.",
  cause: {
    symbols: "كانت الحروف مقروءة بجدول ترميز خاطئ فظهرت رموزًا.",
    backwards: "كانت الحروف مرتبة بالعكس، كما يحدث عند النسخ من ملفات PDF.",
    shapes: "كانت الحروف محفوظة كأشكال جاهزة، فلا يجدها البحث.",
    codes: "كانت الحروف مكتوبة كأكواد.",
  },
  guessed: (n) => `حروف كانت ناقصة ووُضع مكانها الأقرب: ${n}. راجع هذه الكلمات.`,
  lost: (n) => `مواضع لم تُحفظ حروفها أصلًا: ${n}.`,
  paste: "الإصلاح عند اللصق",
  pasteText: "عندما تلصق نصًا عربيًا تالفًا يدخل الملاحظة بعد إصلاحه. أي نص آخر يُلصق كالمعتاد.",
  findText: "يعرض كل ملاحظة تحولت حروفها إلى رموز أو انعكس ترتيبها، مع سطر من كل واحدة قبل أي تعديل.",
  search: "بحث",
  title: "العربي التالف في ملاحظاتك",
  reading: (done, all) => `قراءة الملاحظة ${done} من ${all}`,
  result: (n) => (n === 0 ? "لا يوجد نص عربي تالف في ملاحظاتك." : `ملاحظات تحتاج إلى إصلاح: ${n}`),
  backup: "راجع السطور أولًا، واحتفظ بنسخة احتياطية من ملاحظاتك قبل إصلاح عدد كبير منها مرة واحدة.",
  lines: (n) => `السطور: ${n}`,
  name: "اسم الملف",
  repair: "إصلاح",
  done: "تم الإصلاح",
  failed: "تعذر التعديل",
  all: (n) => `إصلاح الكل (${n})`,
  sure: (n) => `اضغط مرة أخرى لتعديل ${n} ملاحظة`,
};

export type Texts = typeof en;

export function texts(language: string): Texts {
  return language.startsWith("ar") ? ar : en;
}
