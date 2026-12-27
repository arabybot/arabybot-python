"""The repair itself, without QGIS: python3 -m unittest discover tests"""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "arabic_text_repair"))
import arabic  # noqa: E402

TEXTS = ("القاهرة", "شارع التحرير", "مدينة نصر - الحي الثامن", "طريق مصر/الإسكندرية الصحراوي 28 كم", "الشركة المتحدة للتجارة، القاهرة (مصر)",
         "مسجد الفتح ٢٥", "لا إله إلا الله", "Hello أهلا world", "محمد")
OTHERS = ("", "Main Street 12", "déjà vu à Orléans", "Île-de-France", "İstanbul Büyükşehir", "Straße", "São Paulo", "Đà Nẵng", "東京都", "Москва", "100%",
          "a=b&c", "C:\\data\\x", "50° 12′ N", "€ 1,250", "???", "О́стров", "Zürich – Genève", "Łódź", "تهران", "گلستان", "کراچی")


class Repair(unittest.TestCase):
    def test_text_that_is_fine_stays(self):
        for text in TEXTS + OTHERS:
            found = arabic.fix(text)
            self.assertEqual((found.text, found.steps), (text, []))

    def test_utf8_read_with_another_table(self):
        for text in TEXTS:
            for table in ("win1252", "win1256", "mac", "dos437", "dos850", "dos720"):
                once = arabic.garble(text, table)
                self.assertEqual(arabic.fix(once).text, text, table)
                self.assertEqual(arabic.fix(arabic.garble(once, "win1252")).text, text, table + " twice")

    def test_windows_1256_read_with_another_table(self):
        for text in TEXTS:
            if "٢" in text:  # Windows-1256 has no such digits
                continue
            for table in ("win1252", "mac"):
                self.assertEqual(arabic.fix(arabic.garble(text, table, "win1256")).text, text, table)

    def test_shapes_and_order(self):
        self.assertEqual(arabic.fix("ﺍﻟﻤﻜﺘﺒﺔ").text, "المكتبة")
        self.assertEqual(arabic.fix("25 ﺔﺒﺘﻜﻤﻟﺍ").text, "المكتبة 25")
        self.assertEqual(arabic.fix("ةبتكملا").text, "المكتبة")
        self.assertEqual(arabic.fix("محمد ﷺ").text, "محمد ﷺ")

    def test_codes(self):
        for text in ("&#1605;&#1589;&#1585;", "\\u0645\\u0635\\u0631", "%D9%85%D8%B5%D8%B1", "=D9=85=D8=B5=D8=B1", "=?UTF-8?B?2YXYtdix?="):
            self.assertEqual(arabic.fix(text).text, "مصر", text)

    def test_what_is_lost_is_counted(self):
        self.assertEqual(arabic.fix("شارع ????").lost, 1)
        damaged = arabic.garble("شارع الفتح", "win1252").replace("\u0081", "")
        found = arabic.fix(damaged)
        self.assertEqual((found.text, found.guessed), ("شارع الفتح", 1))

    def test_digits(self):
        self.assertEqual(arabic.digits("شارع ٢٥ و26", "latin"), "شارع 25 و26")
        self.assertEqual(arabic.digits("شارع 25", "arabic"), "شارع ٢٥")
        self.assertEqual(arabic.digits("شارع 25", "keep"), "شارع 25")


if __name__ == "__main__":
    unittest.main()
