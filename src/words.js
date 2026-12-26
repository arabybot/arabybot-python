'use strict';
const ENGLISH = {
  dir: 'ltr',
  name: 'Arabic search',
  toggle: 'Show or hide Arabic search',
  placeholder: 'Arabic, Franco, or the wrong keyboard',
  close: 'Close',
  reading: 'Reading your notes: {0}',
  hint: 'أ إ آ ا are one letter here, and so are ة ه and ى ي. You can also type kahraba for كهرباء, or hgfk; when you meant البنك.',
  none: 'No note has this.',
  count: 'Notes found: {0}',
  first: 'Notes found: {0}. These are the first {1}.',
  untitled: 'Untitled',
  keyboard: 'other keyboard',
  franco: 'Franco',
  failed: 'Joplin did not hand over the notes: {0}',
  gone: 'This note is not there any more.',
};
const ARABIC = {
  dir: 'rtl',
  name: 'البحث العربي',
  toggle: 'إظهار البحث العربي أو إخفاؤه',
  placeholder: 'بالعربي، أو بالفرانكو، أو بلغة كيبورد غلط',
  close: 'إغلاق',
  reading: 'جارٍ قراءة ملاحظاتك: {0}',
  hint: 'هنا أ إ آ ا حرف واحد، وكذلك ة ه، وكذلك ى ي. ويمكنك أن تكتب kahraba لتجد كهرباء، أو hgfk; وأنت تقصد البنك.',
  none: 'لا توجد ملاحظة فيها هذا.',
  count: 'الملاحظات: {0}',
  first: 'الملاحظات: {0}. هذه أول {1}.',
  untitled: 'بدون عنوان',
  keyboard: 'لغة كيبورد أخرى',
  franco: 'فرانكو',
  failed: 'لم يسلّم جوبلين الملاحظات: {0}',
  gone: 'هذه الملاحظة لم تعد موجودة.',
};
const wordsFor = locale => (/^ar\b|^ar_/i.test(locale || '') ? ARABIC : ENGLISH);
const fill = (text, ...values) => text.replace(/\{(\d)\}/g, (all, i) => values[i]);
module.exports = { wordsFor, fill };
