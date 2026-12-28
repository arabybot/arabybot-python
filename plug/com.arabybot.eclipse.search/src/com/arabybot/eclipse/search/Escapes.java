package com.arabybot.eclipse.search;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Reads escapes, so that a word selected in a properties file arrives on the search page in letters. */
final class Escapes {

    private static final Pattern ONE = Pattern.compile("\\\\u+(?:([0-9a-fA-F]{4})|\\{([0-9a-fA-F]{1,6})\\})|&#(?:x([0-9a-fA-F]{1,6})|([0-9]{1,7}));");

    private Escapes() {
    }

    static String read(String text) {
        Matcher found = ONE.matcher(text);
        StringBuilder all = new StringBuilder();
        while (found.find()) {
            String hex = found.group(1) != null ? found.group(1) : found.group(2) != null ? found.group(2) : found.group(3);
            int code = hex != null ? Integer.parseInt(hex, 16) : Integer.parseInt(found.group(4));
            found.appendReplacement(all, Matcher.quoteReplacement(Character.isValidCodePoint(code) ? Character.toString(code) : found.group()));
        }
        return found.appendTail(all).toString();
    }
}
