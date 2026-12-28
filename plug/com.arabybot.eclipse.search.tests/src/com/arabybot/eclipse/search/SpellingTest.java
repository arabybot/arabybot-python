package com.arabybot.eclipse.search;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.regex.Matcher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class SpellingTest {

    /** What is found in the text, or "-". */
    private static String find(String typed, String text, boolean variants, boolean whole) {
        Matcher found = Spelling.pattern(typed, variants, whole).matcher(text);
        return found.find() ? found.group() : "-";
    }

    @ParameterizedTest
    @CsvSource({
        "احمد, وصل طلب أحمد أمس, أحمد",
        "أحمد, احمد, احمد",
        "احمد, أَحْمَد, أَحْمَد",
        "إحمد, آحمد, آحمد",
        "احمد, أحـــمد, أحـــمد",
        "مدرسه, المدرسة, مدرسة",
        "مدرسة, مدرسه, مدرسه",
        "على, علي, علي",
        "شئ, شيء, شي",
        "شيء, شئ, -",
        "مسؤول, مسوول, مسوول",
        "كريم, کریم, کریم",
        "سلام, ﺳﻼﻡ, ﺳﻼﻡ",
        "الاسلام, اﻹسلام, اﻹسلام",
        "لأ, ﻻ, ﻻ",
        "محمد أحمد, محمد   احمد, محمد   احمد",
        "طلب 123, طلب ١٢٣, طلب ١٢٣",
        "طلب ١٢٣, طلب 123, طلب 123",
        "۱۲۳, 123, 123",
        "كتاب, كتب, -",
        "ahmed احمد, AHMED أحمد, AHMED أحمد",
        "(احمد), (أحمد), (أحمد)",
    })
    void otherSpellings(String typed, String text, String found) {
        assertEquals(found, find(typed, text, true, false));
    }

    @ParameterizedTest
    @CsvSource({
        // properties and Java, small and capital letters, more than one u
        "احمد, name=\\u0623\\u062D\\u0645\\u062F, \\u0623\\u062D\\u0645\\u062F",
        "أحمد, name=\\u0627\\u062d\\u0645\\u062f1, \\u0627\\u062d\\u0645\\u062f",
        "احمد, \\uu0623\\uu062D\\uu0645\\uu062F, \\uu0623\\uu062D\\uu0645\\uu062F",
        // with a vowel sign in the middle, also escaped
        "احمد, \\u0623\\u064E\\u062D\\u0645\\u062F, \\u0623\\u064E\\u062D\\u0645\\u062F",
        // JavaScript, HTML in both numbers
        "احمد, \\u{623}\\u{62d}\\u{0645}\\u{62F}, \\u{623}\\u{62d}\\u{0645}\\u{62F}",
        "احمد, &#1571;&#1581;&#1605;&#1583;, &#1571;&#1581;&#1605;&#1583;",
        "احمد, &#x623;&#x062D;&#x645;&#x62f;, &#x623;&#x062D;&#x645;&#x62f;",
        // half in letters
        "احمد, أ\\u062Dمد, أ\\u062Dمد",
        "سلام, \\uFEB3\\uFEFC\\uFEE1, -",
        "12, \\u0661\\u0662, \\u0661\\u0662",
    })
    void escapes(String typed, String text, String found) {
        assertEquals(found, find(typed, text, true, false));
    }

    @ParameterizedTest
    @CsvSource({
        "احمد, أحمد, -",
        "أحمد, أَحْمَد, أَحْمَد",
        "أحمد, \\u0623\\u062D\\u0645\\u062F, \\u0623\\u062D\\u0645\\u062F",
        "مدرسة, مدرسه, -",
        "لا, ﻻ, ﻻ",
        "لا, ﻷ, -",
        "لٱ, لٱ, لٱ",
        "12, ١٢, ١٢",
    })
    void oneSpellingOnly(String typed, String text, String found) {
        assertEquals(found, find(typed, text, false, false));
    }

    @ParameterizedTest
    @CsvSource({
        "حمد, أحمد, -",
        "حمد, حمدي, -",
        "حمد, يا حمد!, حمد",
        "حمد, حَمَدٌ, حَمَد",
        "حمد, \"\\nحمد\", حمد",
        "حمد, \\u0623\\u062D\\u0645\\u062F, -",
        "حمد, \\u060C\\u062D\\u0645\\u062F\\u060C, \\u062D\\u0645\\u062F",
        "حمد, \\u062D\\u0645\\u062F\\u064A, -",
        "حمد, &#1571;&#1581;&#1605;&#1583;, -",
        "حمد, &#1581;&#1605;&#1583;&#1548;, &#1581;&#1605;&#1583;",
        "حمد, &#1581;&#1605;&#1583;&#1610;, -",
        "حمد, <b>حمد</b>, حمد",
        "12, 2012, -",
        "حمد, _حمد, -",
    })
    void wholeWords(String typed, String text, String found) {
        assertEquals(found, find(typed, text, true, true));
    }

    @Test
    void nothingToLookFor() {
        assertNull(Spelling.pattern("", true, false));
        assertNull(Spelling.pattern("  ", true, false));
        assertNull(Spelling.pattern("ـَ", true, false));
    }

    @Test
    void readsEscapes() {
        assertEquals("أحمد", Escapes.read("\\u0623\\u062D\\u0645\\u062F"));
        assertEquals("أح", Escapes.read("&#1571;&#x62D;"));
        assertEquals("a \\n $1 \\u12", Escapes.read("a \\n $1 \\u12"));
        assertEquals("&#9999999;", Escapes.read("&#9999999;"));
    }

    @Test
    void aLongLineIsQuick() {
        String line = "ا".repeat(200_000) + "أحمد";
        long start = System.nanoTime();
        assertEquals("أحمد", find("احمد", line, true, false));
        assertEquals("-", find("احمد", line, true, true));
        assertEquals("-", find("ااااااااااااااااااااااااااب", line, true, false));
        assertTrue(System.nanoTime() - start < 5_000_000_000L, "slow");
    }
}
