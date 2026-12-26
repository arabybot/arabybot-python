const EN = {
  ok: d => `${d.domain} expires on ${d.expires_on}, ${days(d.days_left)}${by(d)}.`,
  expires_soon: d => `${d.domain} expires on ${d.expires_on}, ${days(d.days_left)}${by(d)}.`,
  expired: d => `${d.domain} expired on ${d.expires_on}${by(d)}.`,
  on_hold: d => `${d.domain} is on hold and does not work${by(d)}.`,
  redemption: d => `${d.domain} was deleted and can still be restored, usually for a higher fee${by(d)}.`,
  pending_delete: d => `${d.domain} is about to be deleted${by(d)}.`,
  not_found: d => `${d.domain} is not registered, or its registry does not know it.`,
  no_date: d => `${d.domain}: its registry does not publish the expiry date.`,
  unreachable: d => `${d.domain}: its registry did not answer.`,
  nothing: n => (n === 1 ? 'No domain expires today or tomorrow.' : `No domain expires in the next ${n} days.`),
};
const days = n => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);
const by = d => (d.registrar ? ` (registrar: ${d.registrar.replace(/\.$/, '')})` : '');

const AR = {
  ok: d => `${d.domain} ينتهي في ${d.expires_on}، ${arDays(d.days_left)}${arBy(d)}.`,
  expires_soon: d => `${d.domain} ينتهي في ${d.expires_on}، ${arDays(d.days_left)}${arBy(d)}.`,
  expired: d => `${d.domain} انتهى في ${d.expires_on}${arBy(d)}.`,
  on_hold: d => `${d.domain} موقوف ولا يعمل${arBy(d)}.`,
  redemption: d => `${d.domain} حُذف ولا يزال استرداده ممكنًا، برسوم أعلى في العادة${arBy(d)}.`,
  pending_delete: d => `${d.domain} على وشك الحذف${arBy(d)}.`,
  not_found: d => `${d.domain} غير مسجل، أو لا يعرفه السجل المسؤول عنه.`,
  no_date: d => `${d.domain}: السجل المسؤول عنه لا ينشر تاريخ الانتهاء.`,
  unreachable: d => `${d.domain}: لم يرد السجل المسؤول عنه.`,
  nothing: n => `لا ينتهي أي نطاق خلال ${arCount(n)}.`,
};
const arDays = n => (n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : `بعد ${arCount(n)}`);
const arBy = d => (d.registrar ? ` (المسجل: ${d.registrar.replace(/\.$/, '')})` : '');

function arCount(n) {
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومين';
  const last = n % 100;
  return last >= 3 && last <= 10 ? `${n} أيام` : last >= 11 ? `${n} يومًا` : `${n} يوم`;
}

/** What needs a look, the nearest date first, then the names without an answer. The two spaces keep each on its own line in Markdown. */
export function message(domains, before, language) {
  const words = language === 'ar' ? AR : EN;
  const lines = [...domains.filter(d => d.due), ...domains.filter(d => !d.due && d.status !== 'ok')].map(d => words[d.status](d));
  if (domains.length === 1 && !lines.length) lines.push(words.ok(domains[0]));
  // An Arabic line that starts with a Latin name still runs from right to left with this mark.
  return (lines.length ? lines : [words.nothing(before)]).map(line => (words === AR ? `\u200f${line}` : line)).join('  \n');
}
