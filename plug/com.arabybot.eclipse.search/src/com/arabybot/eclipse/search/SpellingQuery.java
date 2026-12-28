package com.arabybot.eclipse.search;

import java.util.regex.Pattern;
import org.eclipse.search.internal.ui.text.FileSearchQuery;
import org.eclipse.search.ui.text.FileTextSearchScope;

/** Eclipse's own file search with another idea of what matches. Results, filters and "search again" are Eclipse's. */
@SuppressWarnings("restriction")
final class SpellingQuery extends FileSearchQuery {

    private final Pattern pattern;

    SpellingQuery(String typed, Pattern pattern, FileTextSearchScope scope) {
        super(typed, false, false, scope);
        this.pattern = pattern;
    }

    @Override
    protected Pattern getSearchPattern() {
        return pattern;
    }
}
