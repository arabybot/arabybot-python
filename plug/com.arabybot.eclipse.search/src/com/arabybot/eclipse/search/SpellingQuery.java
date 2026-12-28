package com.arabybot.eclipse.search;

import java.util.regex.Pattern;
import org.eclipse.search.internal.ui.text.FileSearchQuery;
import org.eclipse.search.ui.text.FileTextSearchScope;

/** Eclipse's own file search with another idea of what matches. Results, filters and "search again" are Eclipse's. */
@SuppressWarnings("restriction")
final class SpellingQuery extends FileSearchQuery {

    private final String typed;
    private final Pattern pattern;

    SpellingQuery(String typed, Pattern pattern, FileTextSearchScope scope) {
        super(typed, false, false, scope);
        this.typed = typed;
        this.pattern = pattern;
    }

    @Override
    protected Pattern getSearchPattern() {
        return pattern;
    }

    /** The title of the results. The marks keep an Arabic word from pulling the number after it to its other side. */
    @Override
    public String getResultLabel(int matches) {
        return super.getResultLabel(matches).replace(typed, "\u2068" + typed + "\u2069");
    }
}
