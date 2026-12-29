/** The names of countries in a language, "Egypt" in English when the browser does not know the language. */
export function namesIn(language) {
  let names;
  try {
    names = new Intl.DisplayNames([language, 'en'], { type: 'region' });
  } catch {
    names = new Intl.DisplayNames(['en'], { type: 'region' });
  }
  return id => names.of(id) ?? id;
}
