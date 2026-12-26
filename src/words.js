const EN = {
  name: 'WhatsApp message',
  description: 'Sends an approved template or a text from your number, through ArabyBot',
  key: 'ArabyBot send key',
  key_note: 'From ArabyBot, under *Developer tools*. To keep it out of the database, write `{{ $env.ARABYBOT_SEND_KEY }}` and add that variable to `FLOWS_ENV_ALLOW_LIST`.',
  to: 'WhatsApp number',
  to_note: 'With the country code. From the flow: `{{ $trigger.payload.phone }}`',
  kind: 'What to send',
  kind_note: 'A text reaches people only within 24 hours of their last message to you.',
  kind_template: 'An approved template',
  kind_text: 'A text',
  text: 'Text',
  text_note: 'Up to 4,096 characters.',
  template: 'Template name',
  template_note: 'As it is in WhatsApp, approved by Meta.',
  template_language: 'Template language',
  template_language_note: 'Needed only when the template has more than one.',
  variables: 'Template variables',
  variables_note: 'One value for each variable in the template\'s text, in order.',
  value: 'Value',
  add: 'Add a value',
  header: 'Template header',
  header_note: 'Only for a template whose header changes: the link of the picture, video or document, or the text.',
  buttons: 'Button values',
  buttons_note: 'Only for a template with a changing button link: the changing part, in order.',
  reference: 'Reference',
  reference_note: 'The same reference never sends twice, even if the flow runs again.',
  from: 'Send from',
  from_note: 'Only when your ArabyBot account has more than one number.',
};

// Keeps the order of what is between the braces in a sentence that runs from right to left.
const code = text => `\u2066\`${text}\`\u2069`;

const AR = {
  name: 'رسالة واتساب',
  description: 'ترسل قالبًا معتمدًا أو نصًا من رقمك، عبر عربي بوت',
  key: 'مفتاح الإرسال من عربي بوت',
  key_note: `من «أدوات المطورين» في عربي بوت. حتى لا يُحفظ في قاعدة البيانات اكتب ${code('{{ $env.ARABYBOT_SEND_KEY }}')} وأضف هذا المتغير إلى ${code('FLOWS_ENV_ALLOW_LIST')}.`,
  to: 'رقم واتساب',
  to_note: `مع رمز الدولة. من التدفق: ${code('{{ $trigger.payload.phone }}')}`,
  kind: 'ماذا ترسل',
  kind_note: 'النص يصل فقط خلال 24 ساعة من آخر رسالة أرسلها إليك الشخص.',
  kind_template: 'قالب معتمد',
  kind_text: 'نص',
  text: 'النص',
  text_note: 'حتى 4096 حرفًا.',
  template: 'اسم القالب',
  template_note: 'كما هو في واتساب، بعد أن تعتمده Meta.',
  template_language: 'لغة القالب',
  template_language_note: 'مطلوبة فقط إن كان للقالب أكثر من لغة.',
  variables: 'متغيرات القالب',
  variables_note: 'قيمة لكل متغير في نص القالب، بالترتيب.',
  value: 'القيمة',
  add: 'أضف قيمة',
  header: 'رأس القالب',
  header_note: 'فقط لقالب يتغير رأسه: رابط الصورة أو الفيديو أو المستند، أو النص.',
  buttons: 'قيم الأزرار',
  buttons_note: 'فقط لقالب فيه زر يتغير رابطه: الجزء المتغير، بالترتيب.',
  reference: 'المرجع',
  reference_note: 'المرجع نفسه لا يرسل الرسالة مرتين، حتى لو عمل التدفق مرة أخرى.',
  from: 'أرسل من',
  from_note: 'فقط إن كان في حسابك على عربي بوت أكثر من رقم.',
};

/** The words in the language of the Data Studio. */
export function words() {
  return globalThis.document?.documentElement.lang.startsWith('ar') ? AR : EN;
}
