package com.arabybot.eclipse.search;

import java.util.MissingResourceException;
import java.util.ResourceBundle;

/** The sentences of the search page in the language of Eclipse. */
final class Texts {

    private static final ResourceBundle ALL = ResourceBundle.getBundle("com.arabybot.eclipse.search.texts");

    private Texts() {
    }

    static String get(String key) {
        try {
            return ALL.getString(key);
        } catch (MissingResourceException e) {
            return key;
        }
    }
}
