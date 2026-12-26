'use strict';
// What a word would have been with the other keyboard language: hgfk; is البنك.

const LATIN = "`qwertyuiop[]asdfghjkl;'zxcvnm,./";
const ARABIC = 'ذضصثقفغعهخحجدشسيبلاتنمكطئءؤرىةوزظ';
const LAM_ALEF = 'لا';

function toArabic(typed) {
  let result = '';
  let letter = false;
  for (const c of typed) {
    const low = c.toLowerCase();
    const at = LATIN.indexOf(low);
    if (low === 'b') { result += LAM_ALEF; letter = true; }
    else if (at >= 0) { result += ARABIC[at]; letter = true; }
    else result += c;
  }
  return letter ? result : null;
}

function toLatin(typed) {
  let result = '';
  let letter = false;
  for (const c of typed.split(LAM_ALEF).join('b')) {
    const at = ARABIC.indexOf(c);
    if (at >= 0) { result += LATIN[at]; letter = true; }
    else result += c;
  }
  return letter ? result : null;
}

module.exports = { toArabic, toLatin };
