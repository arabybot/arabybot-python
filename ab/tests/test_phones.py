import json
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# The folder is loaded without its __init__.py, which needs QGIS only for the windows
sys.path.insert(0, ROOT)
from whatsapp_links import phones  # noqa: E402

with open(os.path.join(ROOT, "tests", "examples.json")) as source:
    EXAMPLES = json.load(source)


def number(value, country=None):
    return phones.read(value, country)[1]


class Phones(unittest.TestCase):
    def wrong(self, reason, value, country=None):
        with self.assertRaises(phones.Wrong) as caught:
            phones.read(value, country)
        self.assertEqual(caught.exception.reason, reason, value)

    def test_the_ways_one_number_is_written(self):
        for text in ("01001234567", "0100 123 4567", "0100-123-4567", "(0100) 123.4567", "+20 100 123 4567", "0020 100 123 4567",
                     "201001234567", "1001234567", 1001234567.0, 201001234567.0, "٠١٠٠١٢٣٤٥٦٧", "+20 (0)100 123 4567",
                     "\u202a+20 100 123 4567\u202c", "tel:+201001234567", "https://wa.me/201001234567?text=hi",
                     "https://api.whatsapp.com/send?phone=201001234567", "0100\u2013123\u20134567", " 01001234567\n"):
            self.assertEqual(number(text, "EG"), "201001234567", text)

    def test_a_number_from_abroad_keeps_its_own_country(self):
        self.assertEqual(phones.read("+966 50 123 4567", "EG"), ("SA", "966501234567"))
        self.assertEqual(phones.read("00971501234567", "EG"), ("AE", "971501234567"))
        self.assertEqual(phones.read("011 20 100 123 4567", "US"), ("EG", "201001234567"))
        self.assertEqual(phones.read("+1 416 555 0123")[0], "CA")

    def test_the_country_is_written_in_many_ways(self):
        for country in ("EG", "eg", 20.0, "20", "+20", "0020", "Egypt", "مصر", "Égypte", "٢٠"):
            self.assertEqual(number("01001234567", country), "201001234567", country)
        self.assertEqual(number("0501234567", "السعودية"), "966501234567")
        self.wrong("country_unknown", "01001234567", "Atlantis")

    def test_every_country_of_the_world(self):
        for region, kinds in EXAMPLES.items():
            code = phones.REGIONS[region]["code"]
            for kind, national in kinds.items():
                whole = code + national
                for text, country in (("+" + whole, None), ("00" + whole, None), (national, region), (float(national), region)):
                    if isinstance(text, float) and national.startswith("0"):
                        continue
                    self.assertEqual(number(text, country), whole, (region, kind, text))
                self.assertEqual(phones.REGIONS[phones.read("+" + whole)[0]]["code"], code)

    def test_what_is_wrong_is_named(self):
        self.wrong("empty", "  ")
        self.wrong("letters", "call Ali", "EG")
        self.wrong("letters", "ali@example.com", "EG")
        self.wrong("several", "01001234567 / 01101234567", "EG")
        self.wrong("several", "01001234567, 01101234567", "EG")
        self.wrong("short", "123", "EG")
        self.wrong("long", "0100123456701001234567", "EG")
        self.wrong("country_missing", "01001234567")
        self.wrong("country_missing", "201001234567")
        self.wrong("not_in_country", "0100123456", "EG")
        self.wrong("not_in_country", "010012345678", "EG")
        self.wrong("not_a_number", "+20 100 123 456")
        self.wrong("not_a_number", 12.5, "EG")
        self.wrong("code_unknown", "+999 1234567")


if __name__ == "__main__":
    unittest.main()
