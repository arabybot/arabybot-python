// Arabic and Persian digits, as many phones type them.
const EASTERN = /[\u0660-\u0669\u06f0-\u06f9]/g;

/** What a flow gives for a value that is not there is the text "undefined" or "null". */
export function text(value) {
  const plain = value === null || value === undefined ? '' : String(value).trim();
  return plain === 'undefined' || plain === 'null' ? '' : plain;
}

/** The number as WhatsApp wants it, with the country code first and digits only, or null when it has no country code. */
export function phone(value) {
  const digits = text(value).replace(EASTERN, digit => digit.charCodeAt(0) % 16).replace(/\D/g, '').replace(/^00/, '');
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

/** The values of a list in the options: rows like { value }, or plain values when the list comes from an earlier step. */
export function rows(list) {
  // WhatsApp refuses a template variable with a line break or a tab in it.
  return (Array.isArray(list) ? list : []).map(row => text(row && typeof row === 'object' ? row.value : row).replace(/\s+/g, ' '));
}
