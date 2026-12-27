// Strapi's panel runs from left to right in every language. A sentence of a right-to-left language is
// marked as one, so that the numbers and the full stop inside it stay where they belong.
const RIGHT_TO_LEFT = /^(ar|fa|he|ur)\b/;

export const framed = (locale, text) => (RIGHT_TO_LEFT.test(locale) ? `\u2067${text}\u2069` : text);
