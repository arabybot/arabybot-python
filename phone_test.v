module arabictext

import os

// One mobile number of each country as it is written there, and in the international form.
const mobiles = {
	'EG': ['0100 123 4567', '+201001234567']
	'SA': ['050 123 4567', '+966501234567']
	'AE': ['050 123 4567', '+971501234567']
	'KW': ['5001 2345', '+96550012345']
	'QA': ['3312 3456', '+97433123456']
	'BH': ['3600 1234', '+97336001234']
	'OM': ['9212 3456', '+96892123456']
	'JO': ['079 012 3456', '+962790123456']
	'LB': ['71 123 456', '+96171123456']
	'SY': ['0944 567 890', '+963944567890']
	'IQ': ['0791 234 5678', '+9647912345678']
	'PS': ['0599 123 456', '+970599123456']
	'YE': ['0712 345 678', '+967712345678']
	'SD': ['091 123 1234', '+249911231234']
	'LY': ['091 234 5678', '+218912345678']
	'TN': ['20 123 456', '+21620123456']
	'DZ': ['0551 23 45 67', '+213551234567']
	'MA': ['0650-123456', '+212650123456']
	'MR': ['22 12 34 56', '+22222123456']
	'SO': ['7 1123456', '+25271123456']
	'DJ': ['77 83 10 01', '+25377831001']
	'KM': ['321 23 45', '+2693212345']
}

fn test_a_mobile_of_each_country() {
	assert countries().len == 22
	for country in countries() {
		home, e164 := mobiles[country][0], mobiles[country][1]
		expected := PhoneNumber{e164, country, .mobile}
		assert phone(home, country)? == expected
		assert phone(arabic_digits(home), country.to_lower())? == expected
		assert phone(e164[1..], country)? == expected
		assert phone(e164, '')? == expected
		assert phone('00' + e164[1..], '')? == expected
	}
}

fn test_the_zero_dialled_at_home() {
	assert phone('1001234567', 'EG')?.e164 == '+201001234567'
	assert phone('+20 (0) 100 123 4567', '')?.e164 == '+201001234567'
}

fn test_mobile_or_not() {
	assert phone('0100 123 4567', 'EG')?.is_mobile()
	landline := phone('02 2391 2345', 'EG')?
	assert landline.str() == '+20223912345'
	assert landline.kind == .other
	// In Tunisia 31 1xx xxx stands in the plan of landlines and in the one of mobiles
	either := phone('31 100 000', 'TN')?
	assert either.kind == .either
	assert !either.is_mobile()
}

fn test_not_a_number() {
	for written in ['0100 123 456', '0100 123 45678', '0190 123 4567', 'call me', '', '12', '0100x1234567',
		'+44 7400 123456'] {
		assert phone(written, 'EG') == none, written
	}
	assert phone('0100 123 4567', '') == none
	assert phone('0100 123 4567', 'FR') == none
}

fn test_two_numbers_in_one_field() {
	assert phone('0100 123 4567 / 0111 222 3333', 'EG') == none
	assert phone('0100 123 4567\n0111 222 3333', 'EG') == none
	assert phone('tel:0100-123-4567\n', 'EG')?.e164 == '+201001234567'
}

fn test_the_country() {
	// A number with its own code needs no country, and a wrong one does no harm
	assert phone('+966501234567', 'EG')?.country == 'SA'
	assert phone('00966501234567', 'FR')?.country == 'SA'
}

// The answers come from the PostgreSQL extension with the same rules (github.com/arabybot/pg-arabic).
fn test_the_shared_cases() {
	mut count := 0
	for line in os.read_file(os.join_path(@VMODROOT, 'testdata', 'cases.tsv'))!.trim_right('\n').split('\n') {
		part := line.split('\t')
		if part[0] != 'phone' {
			continue
		}
		answer := if number := phone(part[1], part[2]) {
			'${number.country} ${number.e164} ${number.kind}'
		} else {
			''
		}
		assert answer == part[3], line
		count++
	}
	assert count == 1300
}
