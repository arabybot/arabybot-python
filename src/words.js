const EN = {
  code: 'en',
  name: 'Domain expiry',
  description: 'Reads when domain names expire from their registries',
  domains: 'Domain names',
  domains_note: 'One or many: on lines of their own, or with commas. Links work too. From an earlier step: `{{ $trigger.payload.website }}`, or `{{ $last }}` for the items of Read Data.',
  field: 'Field with the name',
  field_note: 'Only when the names come from Read Data: the field of the collection that holds the domain name.',
  days: 'Warn before (days)',
  days_note: 'A domain with this many days left, or fewer, sets `due` to true.',
  language: 'Language of the message',
  language_note: 'The result has a `message` to send by email or chat.',
};

// Keeps the order of what is between the braces in a sentence that runs from right to left.
const code = text => `\u2066\`${text}\`\u2069`;

const AR = {
  code: 'ar',
  name: 'انتهاء النطاقات',
  description: 'يقرأ تاريخ انتهاء أسماء النطاقات من سجلاتها',
  domains: 'أسماء النطاقات',
  domains_note: `اسم واحد أو أكثر: كل اسم في سطر، أو بينها فواصل. الروابط تصلح أيضًا. من خطوة سابقة: ${code('{{ $trigger.payload.website }}')}، أو ${code('{{ $last }}')} لعناصر خطوة قراءة البيانات.`,
  field: 'الحقل الذي فيه الاسم',
  field_note: 'فقط حين تأتي الأسماء من خطوة قراءة البيانات: حقل المجموعة الذي يحمل اسم النطاق.',
  days: 'التنبيه قبل (أيام)',
  days_note: `النطاق الذي بقي له هذا العدد من الأيام أو أقل يجعل ${code('due')} صحيحًا.`,
  language: 'لغة الرسالة',
  language_note: `في النتيجة نص جاهز باسم ${code('message')} ترسله بالبريد أو المحادثة.`,
};

/** The words in the language of the Data Studio. */
export function words() {
  return globalThis.document?.documentElement.lang.startsWith('ar') ? AR : EN;
}
