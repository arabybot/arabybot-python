module arabictext

import os

const same_words = [
	['أحمد', 'احمد', 'إحمد', 'أَحْمَد', 'أحـــمد', 'ﺃﺣﻤﺪ'],
	['مدرسة', 'مدرسه', 'مَدْرَسَةٌ'],
	['على', 'علي', 'علی', 'عَلَى'],
	['مسؤول', 'مسوول', 'مَسْؤُول'],
	['شاطئ', 'شاطي', 'شاطى'],
	['كريم', 'کریم', 'كَرِيم'],
	['هدى', 'ہدی', 'هُدى'],
	['الرحمن', 'ٱلرَّحْمَٰنِ'],
	['2026', '٢٠٢٦', '۲۰۲۶', '２０２６'],
]

fn test_spellings_of_one_word() {
	for words in same_words {
		for word in words {
			assert normalize(word) == normalize(words[0]), word
		}
	}
}

fn test_other_words_stay_apart() {
	assert normalize('علم') != normalize('عالم')
	assert normalize('سماء') != normalize('سما')
}

fn test_teh_marbuta_can_stay() {
	assert normalize('مَدْرَسَة', keep_teh_marbuta: true) == 'مدرسة'
	assert !contains('مدرسة', 'مدرسه', keep_teh_marbuta: true)
	assert find('مدرسة', 'مدرسه', keep_teh_marbuta: true) == none
	assert find('مدرسة', 'مدرسة', keep_teh_marbuta: true)? == Place{0, 10}
}

fn test_spaces_and_latin_letters() {
	assert normalize('\u00A0iPhone  ١٥\n\u200Fجديد ') == 'iPhone 15 جديد'
	assert normalize(' \u064E ') == ''
	assert normalize('') == ''
}

fn what_stands(text string, word string) string {
	place := find(text, word) or { return '-' }
	return text[place.start..place.end]
}

fn test_find_gives_the_place_in_the_original() {
	assert what_stands('وصل طلب أحْمَد أمس', 'احمد') == 'أحْمَد'
	assert what_stands('قال مُحَمَّـد  أَحْمَدُ لي', 'محمد احمد') == 'مُحَمَّـد  أَحْمَدُ'
	assert what_stands('عام ٢٠٢٦', '2026') == '٢٠٢٦'
}

fn test_find_nothing() {
	assert find('وصل الطلب', 'احمد') == none
	assert find('وصل الطلب', '') == none
	assert find('وصل الطلب', '\u064E') == none
	assert find('', 'احمد') == none
	assert !contains('وصل الطلب', ' ')
}

fn test_find_all() {
	text := 'مدرسة ومدرسه و مَدْرَسَةُ'
	assert find_all(text, 'مدرسة').map(text[it.start..it.end]) == ['مدرسة', 'مدرسه',
		'مَدْرَسَةُ']
	// One sign for the whole word, and a letter that stands in it twice
	assert find_all('ﷲ', 'الله') == [Place{0, 3}]
	assert find_all('ﷲ', 'ل') == [Place{0, 3}]
}

fn test_digits() {
	assert ascii_digits('١٬٢٥٠٫٧٥') == '1,250.75'
	assert arabic_digits('2026/1/5') == '٢٠٢٦/١/٥'
	assert persian_digits('2026') == '۲۰۲۶'
}

fn test_broken_text_does_no_harm() {
	broken := [u8(0xD8), 0xA3, 0xD8, 0xAD, 0xFF, 0xD9].bytestr()
	assert find(broken, 'اح')? == Place{0, 4}
	normalize(broken)
}

// The answers come from the PostgreSQL extension with the same rules (github.com/arabybot/pg-arabic).
fn test_the_shared_cases() {
	mut count := 0
	for line in os.read_file(os.join_path(@VMODROOT, 'testdata', 'cases.tsv'))!.trim_right('\n').split('\n') {
		part := line.split('\t')
		written, expected := part[1], part[3]
		match part[0] {
			'normalize' {
				assert normalize(written) == expected, line
			}
			'strip' {
				assert strip_marks(written) == expected, line
			}
			'ascii' {
				assert ascii_digits(written) == expected, line
			}
			'arabic' {
				assert arabic_digits(written) == expected, line
			}
			else { continue }
		}

		count++
		if part[0] != 'normalize' {
			continue
		}
		// Every word of the normalized text is found in the original, and what stands there is that word
		for word in expected.split(' ').filter(it != '') {
			assert normalize(what_stands(written, word)).contains(word), line
			mut last := 0
			for place in find_all(written, word) {
				assert place.start >= last, line
				last = place.end
			}
		}
	}
	assert count == 800
}
