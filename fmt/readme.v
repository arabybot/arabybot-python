// The examples of the README: v run examples/readme.v
import arabybot.arabictext

text := 'وصل طلب أحْمَد أمس'
println(arabictext.contains(text, 'احمد'))
if place := arabictext.find(text, 'احمد') {
	println('${place.start} to ${place.end}: ${text[place.start..place.end]}')
}
println(arabictext.normalize('مُحَمَّـد  أَحْمَد'))
println(arabictext.normalize('مدرسة', keep_teh_marbuta: true))
println(arabictext.strip_marks('الـعَـرَبِيَّة'))
println(arabictext.ascii_digits('١٬٢٥٠٫٧٥'))
println(arabictext.arabic_digits('2026'))
println(arabictext.persian_digits('2026'))

for written in ['٠١٠٠ ١٢٣ ٤٥٦٧', '02 2391 2345', '00966 50 123 4567', '0100 123 456'] {
	if number := arabictext.phone(written, 'EG') {
		println('${number} ${number.country} ${number.kind}')
	} else {
		println('not a number')
	}
}
