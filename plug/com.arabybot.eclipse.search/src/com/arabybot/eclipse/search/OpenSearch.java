package com.arabybot.eclipse.search;

import org.eclipse.core.commands.AbstractHandler;
import org.eclipse.core.commands.ExecutionEvent;
import org.eclipse.core.commands.ExecutionException;
import org.eclipse.search.ui.NewSearchUI;
import org.eclipse.ui.handlers.HandlerUtil;

/** Search &gt; Arabic Text... opens Eclipse's search dialog on our page. */
public final class OpenSearch extends AbstractHandler {

    @Override
    public Object execute(ExecutionEvent event) throws ExecutionException {
        NewSearchUI.openSearchDialog(HandlerUtil.getActiveWorkbenchWindowChecked(event), SpellingSearchPage.ID);
        return null;
    }
}
