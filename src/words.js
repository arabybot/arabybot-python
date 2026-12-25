/** What the bar under the text box says. */
export const WORDS = {
  ar: {
    check: "دقّق النص", checking: "جارٍ التدقيق", by: "التدقيق من", ignore: "تجاهل", fixAll: "صحّح الواضح ({n})", select: "أظهر الكلمة في النص",
    none: "لم نجد أخطاء.", empty: "اكتب نصًّا أولًا.", some: (n) => (n === 1 ? "ملاحظة واحدة." : n === 2 ? "ملاحظتان." : n <= 10 ? `${n} ملاحظات.` : `${n} ملاحظة.`),
    kinds: {spelling: "إملاء", grammar: "نحو", punctuation: "ترقيم", style: "أسلوب"},
    errors: {long: "النص أطول مما تقبله الخدمة في المرة الواحدة. دقّق جزءًا منه.", busy: "الخدمة مشغولة الآن. جرّب بعد دقيقة.", offline: "تعذّر الوصول إلى خدمة التدقيق. تحقق من الاتصال.", refused: "لم تقبل خدمة التدقيق الطلب."},
    dir: "rtl",
  },
  en: {
    check: "Check the text", checking: "Checking", by: "Checked with", ignore: "Ignore", fixAll: "Fix the clear ones ({n})", select: "Show the word in the text",
    none: "No mistakes found.", empty: "Write something first.", some: (n) => (n === 1 ? "1 remark." : `${n} remarks.`),
    kinds: {spelling: "Spelling", grammar: "Grammar", punctuation: "Punctuation", style: "Style"},
    errors: {long: "The text is longer than the service takes at once. Check a part of it.", busy: "The service is busy. Try again in a minute.", offline: "The checking service can't be reached. Check your connection.", refused: "The checking service did not accept the request."},
    dir: "ltr",
  },
  fr: {
    check: "Vérifier le texte", checking: "Vérification", by: "Vérifié avec", ignore: "Ignorer", fixAll: "Corriger les cas clairs ({n})", select: "Montrer le mot dans le texte",
    none: "Aucune faute trouvée.", empty: "Écrivez d'abord un texte.", some: (n) => (n === 1 ? "1 remarque." : `${n} remarques.`),
    kinds: {spelling: "Orthographe", grammar: "Grammaire", punctuation: "Ponctuation", style: "Style"},
    errors: {long: "Le texte est trop long pour une seule vérification. Vérifiez-en une partie.", busy: "Le service est occupé. Réessayez dans une minute.", offline: "Le service de vérification est injoignable. Vérifiez votre connexion.", refused: "Le service de vérification n'a pas accepté la demande."},
    dir: "ltr",
  },
};
