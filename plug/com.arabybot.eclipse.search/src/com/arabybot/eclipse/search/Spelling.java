package com.arabybot.eclipse.search;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Pattern;

/**
 * Turns a word as somebody typed it into a pattern that matches the word however it was written: with or without hamza
 * and vowel signs, in joined shapes, and as the escapes that source files are full of.
 */
public final class Spelling {

    /** Letters that people put in place of each other. The first of each row is the plain one. */
    private static final String[] ROWS = {
        "\u0627\u0623\u0625\u0622\u0671", // alef, with hamza above and below, madda, wasla
        "\u064A\u0649\u0626\u06CC", // yeh, alef maksura, yeh with hamza, Persian yeh
        "\u0648\u0624", // waw, with hamza
        "\u0647\u0629\u06C1", // heh, teh marbuta, Urdu heh
        "\u0643\u06A9", // kaf, Persian kaf
    };

    private static final char LAM = '\u0644';

    /** Escapes of the Arabic letters and digits, by their hexadecimal and decimal numbers. */
    private static final String LETTER_HEX = "6(?:[23][0-9a-f]|4[0-9a]|6[0-9]|7[1-9a-f]|[89a-c][0-9a-f]|d[0-35]|f[0-9a-c])";
    private static final String LETTER_DECIMAL = "(?:15[6-9][0-9]|160[0-9]|1610|163[2-9]|164[01]|1649|16[5-9][0-9]|17[0-3][0-9]|174[0-7]|177[6-9]|178[0-8])";

    /** One more letter right after a word. */
    private static final String LETTER = "(?:[\\p{L}\\p{N}_]|\\\\u+0" + LETTER_HEX + "|&#(?:x0?" + LETTER_HEX + "|0?" + LETTER_DECIMAL + ");)";

    /** No letter right before a word. The n of the escape \n is no letter, neither is the end of an escaped space or comma. */
    private static final String BEFORE = "(?:(?<![\\p{L}\\p{M}\\p{N}_])|(?<=\\\\[bfnrt])|(?<=\\\\u(?:0020|00a0|060c|061b|061f|200e|200f)))"
            + "(?<!&#x0?" + LETTER_HEX + ";)(?<!&#0?" + LETTER_DECIMAL + ";)";

    /** For each letter, itself and the joined shapes of it that old programs and PDF files leave behind. */
    private static final Map<Character, String> SHAPES = shapes();

    /** Vowel signs, Quran marks, tatweel and the invisible marks of direction: they may stand between any two letters. */
    private static final String MARKS = marks();

    private Spelling() {
    }

    /**
     * The pattern for a text.
     *
     * @param typed what the person typed; signs and tatweel in it are left out
     * @param variants whether other spellings of a letter match as well
     * @param wholeWords whether a letter right before or after makes it another word
     * @return the pattern, or null when the text has nothing to look for
     */
    public static Pattern pattern(String typed, boolean variants, boolean wholeWords) {
        String text = plain(typed);
        if (text.isEmpty()) {
            return null;
        }
        StringBuilder all = new StringBuilder();
        if (wholeWords) {
            all.append(BEFORE);
        }
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (i > 0) {
                all.append(MARKS).append("*+");
            }
            if (c == ' ') {
                all.append("[\\s\\u00A0]++");
            } else if (c == LAM && i + 1 < text.length() && ROWS[0].indexOf(text.charAt(i + 1)) >= 0) {
                String alef = row(text.charAt(++i), variants);
                String joined = lamAlef(alef);
                all.append("(?:").append(one(row(c, variants))).append(MARKS).append("*+").append(one(alef))
                        .append(joined.isEmpty() ? "" : "|[" + joined + "]").append(')');
            } else {
                all.append(one(row(c, variants)));
            }
        }
        if (wholeWords) {
            all.append("(?!").append(MARKS).append("*+").append(LETTER).append(')');
        }
        return Pattern.compile(all.toString(), Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    }

    /** Whether the text has a letter or digit that this search treats in a special way. */
    public static boolean isArabic(String text) {
        return plain(text).chars().anyMatch(c -> Character.UnicodeScript.of(c) == Character.UnicodeScript.ARABIC);
    }

    /** The text without signs and tatweel, with joined shapes made letters and one space between words. */
    static String plain(String typed) {
        StringBuilder text = new StringBuilder();
        for (char c : typed.toCharArray()) {
            text.append(isShape(c) ? Normalizer.normalize(String.valueOf(c), Normalizer.Form.NFKC) : String.valueOf(c));
        }
        StringBuilder left = new StringBuilder();
        for (char c : text.toString().replace('\u00A0', ' ').trim().replaceAll("\\s+", " ").toCharArray()) {
            if (!isMark(c)) {
                left.append(c);
            }
        }
        return left.toString().trim();
    }

    /** All characters that may stand in the place of this one. */
    private static String row(char c, boolean variants) {
        int digit = digit(c);
        if (digit >= 0) {
            return "" + (char) ('0' + digit) + (char) ('\u0660' + digit) + (char) ('\u06F0' + digit);
        }
        if (variants) {
            for (String row : ROWS) {
                if (row.indexOf(c) >= 0) {
                    return row;
                }
            }
        }
        return String.valueOf(c);
    }

    private static int digit(char c) {
        if (c >= '0' && c <= '9') {
            return c - '0';
        }
        if (c >= '\u0660' && c <= '\u0669') {
            return c - '\u0660';
        }
        return c >= '\u06F0' && c <= '\u06F9' ? c - '\u06F0' : -1;
    }

    /** One place in the word: the characters themselves, their joined shapes, or their escapes. */
    private static String one(String row) {
        if (row.length() == 1 && row.charAt(0) < 0x80) {
            return Pattern.quote(row);
        }
        StringBuilder letters = new StringBuilder("(?:[");
        List<Integer> codes = new ArrayList<>();
        for (char c : row.toCharArray()) {
            letters.append(SHAPES.getOrDefault(c, String.valueOf(c)));
            codes.add((int) c);
        }
        return letters.append("]|").append(escapes(codes)).append(')').toString();
    }

    /** Characters as Java, JavaScript, JSON and properties files escape them, and as HTML and XML do. */
    private static String escapes(List<Integer> codes) {
        List<String> four = new ArrayList<>();
        List<String> hex = new ArrayList<>();
        List<String> decimal = new ArrayList<>();
        for (int code : codes) {
            four.add(String.format(Locale.ROOT, "%04x", code));
            hex.add(String.format(Locale.ROOT, "%x", code));
            decimal.add(String.valueOf(code));
        }
        String any = "0*+(?:" + String.join("|", hex) + ")";
        return "\\\\u+(?:" + String.join("|", four) + "|\\{" + any + "\\})"
                + "|&#(?:x" + any + "|0*+(?:" + String.join("|", decimal) + "));";
    }

    /** The joined pairs of lam and one of these alefs, which are one character each. */
    private static String lamAlef(String alefs) {
        StringBuilder pairs = new StringBuilder();
        for (char c = '\uFEF5'; c <= '\uFEFC'; c++) {
            if (alefs.indexOf(Normalizer.normalize(String.valueOf(c), Normalizer.Form.NFKC).charAt(1)) >= 0) {
                pairs.append(c);
            }
        }
        return pairs.toString();
    }

    private static boolean isShape(char c) {
        return c >= '\uFB50' && c <= '\uFDFF' || c >= '\uFE70' && c <= '\uFEFC';
    }

    private static boolean isMark(char c) {
        return c >= '\u0610' && c <= '\u061A' || c == '\u061C' || c == '\u0640' || c >= '\u064B' && c <= '\u065F'
                || c == '\u0670' || c >= '\u06D6' && c <= '\u06ED' && c != '\u06DD' && c != '\u06DE' && c != '\u06E5' && c != '\u06E6' && c != '\u06E9'
                || c >= '\u200B' && c <= '\u200F' || c >= '\u202A' && c <= '\u202E' || c >= '\u2066' && c <= '\u2069' || c == '\uFEFF';
    }

    private static Map<Character, String> shapes() {
        Map<Character, StringBuilder> found = new TreeMap<>();
        for (char c = '\uFB50'; c <= '\uFEFC'; c++) {
            if (isShape(c)) {
                String letter = Normalizer.normalize(String.valueOf(c), Normalizer.Form.NFKC);
                if (letter.length() == 1 && letter.charAt(0) != c) {
                    found.computeIfAbsent(letter.charAt(0), key -> new StringBuilder(String.valueOf(key))).append(c);
                }
            }
        }
        Map<Character, String> shapes = new LinkedHashMap<>();
        found.forEach((letter, all) -> shapes.put(letter, all.toString()));
        return shapes;
    }

    private static String marks() {
        StringBuilder letters = new StringBuilder("(?:[");
        List<Integer> codes = new ArrayList<>();
        for (int c = 0; c <= 0xFFFF; c++) {
            if (isMark((char) c)) {
                letters.append((char) c);
                codes.add(c);
            }
        }
        return letters.append("]|").append(escapes(codes)).append(')').toString();
    }
}
