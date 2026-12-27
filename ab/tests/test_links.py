import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from whatsapp_links import links  # noqa: E402


class Links(unittest.TestCase):
    def test_chat(self):
        self.assertEqual(links.chat("201001234567"), "https://wa.me/201001234567")
        self.assertEqual(links.chat("201001234567", " أهلًا & 50%\n#1 "), "https://wa.me/201001234567?text=%D8%A3%D9%87%D9%84%D9%8B%D8%A7%20%26%2050%25%0A%231")
        self.assertEqual(links.chat("", "Hi"), "https://wa.me/?text=Hi")

    def test_place(self):
        self.assertEqual(links.place(30.0444, 31.2357), "https://maps.google.com/?q=30.044400,31.235700")
        self.assertEqual(links.place(-33.5, -70.65, "osm"), "https://www.openstreetmap.org/?mlat=-33.500000&mlon=-70.650000#map=17/-33.500000/-70.650000")

    def test_message(self):
        self.assertEqual(links.join(" Shop ", "", None, "https://x"), "Shop\nhttps://x")

    def test_template(self):
        def quoted(text):
            return "'" + text.replace("'", "''") + "'"

        self.assertEqual(links.as_expression('It\'s [% "name" %]!', quoted), "'It''s ' || coalesce(\"name\", '') || '!'")
        self.assertEqual(links.as_expression("", quoted), "")
        self.assertEqual(links.as_expression('[%"a"%][%"b"%]', quoted), "coalesce(\"a\", '') || coalesce(\"b\", '')")


if __name__ == "__main__":
    unittest.main()
