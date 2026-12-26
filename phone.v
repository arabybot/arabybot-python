module arabictext

import regex.pcre

// Kind says what a number is in the numbering plan of its country.
pub enum Kind {
	mobile
	other  // a landline, or a toll-free, shared-cost or company number
	either // the plan gives the range to mobiles and landlines alike: some of Tunisia and Bahrain
}

// PhoneNumber fits the numbering plan of its country. That it is in use is something only the network knows.
pub struct PhoneNumber {
pub:
	e164    string // the international form, `+201001234567`
	country string // the ISO code of the country, `EG`
	kind    Kind
}

// str gives the international form.
pub fn (number PhoneNumber) str() string {
	return number.e164
}

// is_mobile is true when the number is certainly a mobile.
pub fn (number PhoneNumber) is_mobile() bool {
	return number.kind == .mobile
}

// countries gives the ISO codes of the 22 countries that `phone` knows.
pub fn countries() []string {
	return plans.map(it.country)
}

// phone reads a phone number as people write it: Arabic digits, spaces, brackets and dashes, 00 or + or nothing before
// the code of the country, with the 0 dialled at home or without it.
//
// `country` is the ISO code of the country in which the number was written. With `''`, only numbers that begin with + or
// 00 are understood; for those it is not used. The answer is none when the text is not a number of these countries, or
// when it holds two numbers.
// Example: assert arabictext.phone('٠١٠٠ ١٢٣ ٤٥٦٧', 'EG')?.e164 == '+201001234567'
pub fn phone(written string, country string) ?PhoneNumber {
	mut digits, international := phone_digits(written)?
	if !international {
		if plan := rules[country.to_upper_ascii()] {
			// As the number is dialled inside the country, or with the code of the country but without +
			mut tries := [plan.national(digits)]
			if digits.starts_with(plan.code) {
				tries << plan.national(digits[plan.code.len..])
			}
			if number := plan.first(tries) {
				return number
			}
		}
		if !digits.starts_with('00') {
			return none
		}
		digits = digits[2..]
	}
	for _, plan in rules {
		if digits.starts_with(plan.code) {
			return plan.first([plan.national(digits[plan.code.len..])])
		}
	}
	return none
}

// Rule is a plan with its patterns ready for use.
struct Rule {
	Plan
	any_number    pcre.Regex
	mobile_number pcre.Regex
	other_number  pcre.Regex
}

const rules = compile_plans()

fn compile_plans() map[string]Rule {
	mut compiled := map[string]Rule{}
	for plan in plans {
		compiled[plan.country] = Rule{
			Plan:          plan
			any_number:    whole(plan.any)
			mobile_number: whole(plan.mobile)
			other_number:  whole(plan.other)
		}
	}
	return compiled
}

fn whole(pattern string) pcre.Regex {
	return pcre.compile('^(?:${pattern})$') or { panic(err) }
}

// national takes the 0 dialled at home away: 0100 123 4567 -> 100 123 4567
fn (rule Rule) national(digits string) string {
	if !rule.trunk || !digits.starts_with('0') {
		return digits
	}
	without := digits[1..]
	return if fits(rule.any_number, digits) && !fits(rule.any_number, without) {
		digits
	} else {
		without
	}
}

// first gives the first of these numbers that the plan has. A mobile number goes before any other.
fn (rule Rule) first(tries []string) ?PhoneNumber {
	for one in tries {
		if fits(rule.mobile_number, one) {
			kind := if fits(rule.other_number, one) { Kind.either } else { Kind.mobile }
			return PhoneNumber{'+${rule.code}${one}', rule.country, kind}
		}
	}
	for one in tries {
		if fits(rule.other_number, one) {
			return PhoneNumber{'+${rule.code}${one}', rule.country, .other}
		}
	}
	return none
}

fn fits(pattern &pcre.Regex, digits string) bool {
	pattern.find(digits) or { return false }
	return true
}

// phone_digits gives the digits of what was written, and whether a + stands before them. It gives none when the text is
// no number, or more than one.
fn phone_digits(written string) ?(string, bool) {
	mut signs := []rune{}
	for sign in written.runes() {
		if is_invisible(sign) {
			continue
		}
		signs << match true {
			sign == `\n` { sign }
			is_space(sign) { ` ` }
			sign in [`٫`, `٬`] { `_` }
			// A long dash is allowed, but it does not stand between two numbers
			int(sign) in [0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2015, 0x2212] { `~` }
			else { ascii_digit(sign) }
		}
	}
	mut line := signs.string().trim(' \n')
	for prefix in ['tel:', 'whatsapp:', 'sms:'] {
		if line.to_lower_ascii().starts_with(prefix) {
			line = line[prefix.len..].trim_left(' ')
			break
		}
	}
	if !line.contains_only('0123456789 ().+~/\\,;|\n-') {
		return none
	}
	parts := line.replace(' - ', '|').split_any('/\\,;|\n')
	if parts.filter(only_digits(it).len > 6).len > 1 {
		return none
	}
	digits := only_digits(line)
	if digits.len < 4 || digits.len > 18 {
		return none
	}
	return digits, line.trim_left(' (').starts_with('+')
}

fn only_digits(text string) string {
	return text.bytes().filter(it.is_digit()).bytestr()
}
