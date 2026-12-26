// Module arabictext finds Arabic words whatever their spelling, and reads phone numbers of the Arab countries.
//
// `normalize` gives one spelling to words that people type in many ways, `find` finds such a word and says where it
// stands in the original text, `phone` turns a number as people write it into E.164. All texts are UTF-8.
module arabictext

import strings

// Options of `normalize` and of the functions that search.
@[params]
pub struct Options {
pub:
	keep_teh_marbuta bool // keeps `ة` apart from `ه`
}

// Place is a part of a text, in bytes: `text[place.start..place.end]` is what stands there.
pub struct Place {
pub:
	start int
	end   int
}

// normalize gives one spelling of a text, for comparing and for a search index. It is not for showing: `فاطمة` comes
// back as `فاطمه`.
//
// The forms of alef become `ا`, `ى` and `ئ` become `ي`, `ؤ` becomes `و`, letters of Persian and Urdu keyboards become
// the Arabic ones, joined shapes become letters, digits become 0-9. Vowel signs, Quran marks and tatweel go, several
// spaces become one. Latin letters stay as they are.
// Example: assert arabictext.normalize('مُحَمَّـد  أَحْمَد') == 'محمد احمد'
pub fn normalize(text string, options Options) string {
	folded, _ := fold(text, options)
	return folded.trim_right(' ')
}

// find gives the first place of a word in a text, whatever the spelling of either, or none. The place holds the vowel
// signs that belong to the word. The word can also be a part of one, or several words.
// Example: assert arabictext.find('طلب أحْمَد', 'احمد')? == arabictext.Place{7, 19}
pub fn find(text string, word string, options Options) ?Place {
	places := find_all(text, word, options)
	return if places.len > 0 { places[0] } else { none }
}

// find_all gives every place of a word in a text, from left to right, without overlaps.
pub fn find_all(text string, word string, options Options) []Place {
	wanted := normalize(word, options)
	if wanted == '' {
		return []
	}
	folded, places := fold(text, options)
	mut found := []Place{}
	mut from := 0
	for {
		at := folded.index_after(wanted, from) or { break }
		start := places[at]
		mut end := places[at + wanted.len - 1]
		end += sign_at(text, end).len
		for end < text.len && is_mark(sign_at(text, end).utf32_code()) {
			end += sign_at(text, end).len
		}
		// One sign can hold several letters (ﷲ), so two finds can share it: the second is dropped.
		if found.len == 0 || start >= found.last().end {
			found << Place{start, end}
		}
		from = at + wanted.len
	}
	return found
}

// contains tells whether a word stands in a text, whatever the spelling of either.
// Example: assert arabictext.contains('المَدْرَسَةُ الثانوية', 'مدرسه')
pub fn contains(text string, word string, options Options) bool {
	wanted := normalize(word, options)
	return wanted != '' && normalize(text, options).contains(wanted)
}

// strip_marks takes vowel signs, Quran marks and tatweel away. The letters stay as they are, so the text can be shown.
// Example: assert arabictext.strip_marks('الـعَـرَبِيَّة') == 'العربية'
pub fn strip_marks(text string) string {
	return text.runes().filter(!is_mark(it)).string()
}

// ascii_digits writes Arabic and Persian digits as 0-9, with the point and the comma of numbers.
// Example: assert arabictext.ascii_digits('١٬٢٥٠٫٧٥') == '1,250.75'
pub fn ascii_digits(text string) string {
	return text.runes().map(ascii_digit(it)).string()
}

// arabic_digits writes 0-9 as Arabic digits.
// Example: assert arabictext.arabic_digits('2026') == '٢٠٢٦'
pub fn arabic_digits(text string) string {
	return text.runes().map(if it >= `0` && it <= `9` { it - `0` + `٠` } else { it }).string()
}

// persian_digits writes 0-9 as Persian digits, which Urdu uses too.
// Example: assert arabictext.persian_digits('2026') == '۲۰۲۶'
pub fn persian_digits(text string) string {
	return text.runes().map(if it >= `0` && it <= `9` { it - `0` + `۰` } else { it }).string()
}

// fold gives the normalized text, and for each of its bytes the place of the sign it came from.
fn fold(text string, options Options) (string, []int) {
	mut folded := strings.new_builder(text.len)
	mut places := []int{cap: text.len}
	mut after_space := true // a text does not begin with a space
	mut at := 0
	for at < text.len {
		sign := sign_at(text, at)
		for letter in letters_of(sign) {
			if is_mark(letter) || is_invisible(letter) {
				continue
			}
			mut one := plain(letter, options)
			if is_space(one) {
				one = ` `
				if after_space {
					continue
				}
			}
			after_space = one == ` `
			folded.write_rune(one)
			places << []int{len: one.length_in_bytes(), init: at}
		}
		at += sign.len
	}
	return folded.str(), places
}

// sign_at gives the character that begins at this byte.
fn sign_at(text string, at int) string {
	end := at + utf8_char_len(text[at])
	return text[at..if end < text.len { end } else { text.len }]
}

// letters_of gives the letters that a joined shape stands for, and every other sign as it is.
fn letters_of(sign string) []rune {
	code := int(sign.utf32_code())
	shape := match code {
		0xFB50...0xFDFF { shapes_a[code - 0xFB50] }
		0xFE70...0xFEFC { shapes_b[code - 0xFE70] }
		else { '-' }
	}
	return match shape {
		'-' { sign.runes() }
		'~' { []rune{} }
		else { shape.replace('_', ' ').runes() }
	}
}

fn plain(letter rune, options Options) rune {
	return match letter {
		`آ`, `أ`, `إ`, `ٱ` { `ا` }
		`ى`, `ی`, `ې`, `ئ` { `ي` }
		`ؤ` { `و` }
		`ک` { `ك` }
		`ھ`, `ہ`, `ە` { `ه` }
		`ة` {
			if options.keep_teh_marbuta { `ة` } else { `ه` }
		}
		else { ascii_digit(letter) }
	}
}

fn ascii_digit(sign rune) rune {
	return match sign {
		`٠`...`٩` { sign - `٠` + `0` }
		`۰`...`۹` { sign - `۰` + `0` }
		`０`...`９` { sign - `０` + `0` }
		`٫` { `.` }
		`٬` { `,` }
		else { sign }
	}
}

// is_mark is true for vowel signs, Quran marks and tatweel.
fn is_mark(sign rune) bool {
	return match int(sign) {
		0x0610...0x061A, 0x0640, 0x064B...0x065F, 0x0670, 0x06D6...0x06DC, 0x06DF...0x06E4, 0x06E7,
		0x06E8, 0x06EA...0x06ED, 0x08CA...0x08E1, 0x08E3...0x08FF {
			true
		}
		else { false }
	}
}

// is_invisible is true for marks of direction and other signs that nobody sees.
fn is_invisible(sign rune) bool {
	return match int(sign) {
		0x061C, 0x00AD, 0x200B...0x200F, 0x202A...0x202E, 0x2060...0x2069, 0xFEFF { true }
		else { false }
	}
}

fn is_space(sign rune) bool {
	return match int(sign) {
		0x09...0x0D, 0x20, 0x85, 0xA0, 0x2000...0x200A, 0x2028, 0x2029, 0x202F, 0x205F, 0x3000 {
			true
		}
		else { false }
	}
}
