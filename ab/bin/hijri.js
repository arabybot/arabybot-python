// Today in both calendars. The Hijri side follows Umm al-Qura, the calendar of Saudi Arabia; other countries may be a day off, hence "move".

const HIJRI = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
const MONTHS = {
  egypt: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  levant: ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'],
  algeria: ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  morocco: ['يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو', 'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نونبر', 'دجنبر'],
};
const WEEK = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const asked = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });

export const eastern = text => String(text).replace(/\d/g, sign => '٠١٢٣٤٥٦٧٨٩'[sign]);

/** move: days to add to the Hijri calendar, -2 to 2 */
export function today(move = 0, now = new Date()) {
  const noon = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const part = Object.fromEntries(asked.formatToParts(noon + Number(move) * 86400000).map(one => [one.type, one.value]));
  return { hijri: { day: Number(part.day), month: Number(part.month), year: Number.parseInt(part.year ?? part.relatedYear, 10) }, day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear(), week: now.getDay() };
}

export function write({ hijri, day, month, year, week }, { form = 'both', months = 'egypt', digits = 'latin', weekday = true } = {}) {
  const two = number => String(number).padStart(2, '0');
  const first = `${hijri.day} ${HIJRI[hijri.month - 1]} ${hijri.year} هـ`;
  const second = `${day} ${(MONTHS[months] ?? MONTHS.egypt)[month - 1]} ${year} م`;
  const text = { hijri: first, gregorian: second, both: `${first} الموافق ${second}`, numbers: `${hijri.year}/${two(hijri.month)}/${two(hijri.day)}` }[form] ?? first;
  const full = weekday && form !== 'numbers' ? `${WEEK[week]} ${text}` : text;
  return digits === 'arabic' ? eastern(full) : full;
}
