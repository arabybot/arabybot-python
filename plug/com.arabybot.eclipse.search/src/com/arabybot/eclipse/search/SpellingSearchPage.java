package com.arabybot.eclipse.search;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import org.eclipse.core.resources.IFile;
import org.eclipse.core.resources.IResource;
import org.eclipse.core.resources.ResourcesPlugin;
import org.eclipse.core.runtime.Adapters;
import org.eclipse.jface.dialogs.DialogPage;
import org.eclipse.jface.dialogs.DialogSettings;
import org.eclipse.jface.dialogs.IDialogSettings;
import org.eclipse.jface.layout.GridDataFactory;
import org.eclipse.jface.layout.GridLayoutFactory;
import org.eclipse.jface.text.ITextSelection;
import org.eclipse.jface.viewers.IStructuredSelection;
import org.eclipse.search.ui.ISearchPage;
import org.eclipse.search.ui.ISearchPageContainer;
import org.eclipse.search.ui.NewSearchUI;
import org.eclipse.search.ui.text.FileTextSearchScope;
import org.eclipse.swt.SWT;
import org.eclipse.swt.widgets.Button;
import org.eclipse.swt.widgets.Combo;
import org.eclipse.swt.widgets.Composite;
import org.eclipse.swt.widgets.Label;
import org.eclipse.ui.IEditorInput;
import org.eclipse.ui.IEditorPart;
import org.eclipse.ui.IEditorReference;
import org.eclipse.ui.IWorkbenchPage;
import org.eclipse.ui.IWorkingSet;
import org.eclipse.ui.PartInitException;
import org.eclipse.ui.PlatformUI;
import org.osgi.framework.FrameworkUtil;

/** The page "Arabic Search" of Eclipse's search dialog. */
public final class SpellingSearchPage extends DialogPage implements ISearchPage {

    static final String ID = "com.arabybot.eclipse.search.page";

    private static final int REMEMBERED = 12;

    /** {@code ISearchPageContainer.OPENED_EDITORS_SCOPE}. Older versions of Eclipse have neither the name nor the choice. */
    private static final int OPENED_EDITORS_SCOPE = 4;

    private ISearchPageContainer container;
    private Combo text;
    private Combo files;
    private Button variants;
    private Button wholeWords;
    private boolean shownBefore;

    @Override
    public void setContainer(ISearchPageContainer container) {
        this.container = container;
    }

    @Override
    public void createControl(Composite parent) {
        initializeDialogUnits(parent);
        Composite page = new Composite(parent, SWT.NONE);
        GridLayoutFactory.fillDefaults().margins(5, 5).applyTo(page);

        label(page, "text");
        text = new Combo(page, SWT.SINGLE | SWT.BORDER);
        GridDataFactory.fillDefaults().grab(true, false).hint(convertWidthInCharsToPixels(40), SWT.DEFAULT).applyTo(text);
        text.setItems(settings("texts"));
        text.addModifyListener(event -> check());

        variants = box(page, "variants");
        wholeWords = box(page, "whole");
        Label finds = label(page, "finds");
        GridDataFactory.fillDefaults().grab(true, false).hint(convertWidthInCharsToPixels(60), SWT.DEFAULT).indent(0, 4).applyTo(finds);

        GridDataFactory.fillDefaults().indent(0, 8).applyTo(label(page, "files"));
        files = new Combo(page, SWT.SINGLE | SWT.BORDER);
        GridDataFactory.fillDefaults().grab(true, false).hint(convertWidthInCharsToPixels(40), SWT.DEFAULT).applyTo(files);
        files.setItems(settings("files"));
        files.setText(files.getItemCount() > 0 ? files.getItem(0) : "*");
        files.addModifyListener(event -> check());

        variants.setSelection(!store().getBoolean("exact"));
        wholeWords.setSelection(store().getBoolean("whole"));
        setControl(page);
    }

    private static Label label(Composite parent, String key) {
        Label label = new Label(parent, SWT.WRAP);
        label.setText(Texts.get(key));
        return label;
    }

    private static Button box(Composite parent, String key) {
        Button box = new Button(parent, SWT.CHECK);
        box.setText(Texts.get(key));
        return box;
    }

    @Override
    public void setVisible(boolean visible) {
        if (visible && !shownBefore) {
            shownBefore = true;
            String selected = container.getSelection() instanceof ITextSelection
                    ? ((ITextSelection) container.getSelection()).getText() : null;
            if (selected != null && !selected.isBlank() && selected.indexOf('\n') < 0) {
                text.setText(Escapes.read(selected.trim()));
            } else if (text.getItemCount() > 0) {
                text.setText(text.getItem(0));
            }
        }
        if (visible) {
            text.setFocus();
            check();
        }
        super.setVisible(visible);
    }

    private void check() {
        container.setPerformActionEnabled(!Spelling.plain(text.getText()).isEmpty() && patterns().length > 0);
    }

    @Override
    public boolean performAction() {
        Pattern pattern = Spelling.pattern(text.getText(), variants.getSelection(), wholeWords.getSelection());
        if (pattern == null) {
            return false;
        }
        remember("texts", text);
        remember("files", files);
        store().put("exact", !variants.getSelection());
        store().put("whole", wholeWords.getSelection());
        PlatformUI.getDialogSettingsProvider(FrameworkUtil.getBundle(SpellingSearchPage.class)).saveDialogSettings();
        NewSearchUI.runQueryInBackground(new SpellingQuery(text.getText().trim(), pattern, scope()));
        return true;
    }

    /** The place chosen in the lower part of the dialog, which Eclipse draws for every page. */
    private FileTextSearchScope scope() {
        String[] names = patterns();
        switch (container.getSelectedScope()) {
            case ISearchPageContainer.SELECTED_PROJECTS_SCOPE:
                Set<IResource> projects = new LinkedHashSet<>();
                String[] chosen = container.getSelectedProjectNames();
                for (String name : chosen == null ? new String[0] : chosen) {
                    projects.add(ResourcesPlugin.getWorkspace().getRoot().getProject(name));
                }
                return in(projects, names);
            case ISearchPageContainer.SELECTION_SCOPE:
                return in(selected(), names);
            case OPENED_EDITORS_SCOPE:
                return in(open(), names);
            case ISearchPageContainer.WORKING_SET_SCOPE:
                IWorkingSet[] sets = container.getSelectedWorkingSets();
                return FileTextSearchScope.newSearchScope(sets == null ? new IWorkingSet[0] : sets, names, false);
            default:
                return FileTextSearchScope.newWorkspaceScope(names, false);
        }
    }

    private static FileTextSearchScope in(Set<IResource> places, String[] names) {
        return FileTextSearchScope.newSearchScope(places.toArray(IResource[]::new), names, false);
    }

    private Set<IResource> selected() {
        Set<IResource> places = new LinkedHashSet<>();
        if (container.getSelection() instanceof IStructuredSelection) {
            for (Object one : (IStructuredSelection) container.getSelection()) {
                if (one instanceof IWorkingSet) {
                    for (Object inside : ((IWorkingSet) one).getElements()) {
                        add(places, inside);
                    }
                } else {
                    add(places, one);
                }
            }
        }
        if (places.isEmpty() && container.getActiveEditorInput() != null) {
            add(places, container.getActiveEditorInput().getAdapter(IFile.class));
        }
        return places;
    }

    private static Set<IResource> open() {
        Set<IResource> places = new LinkedHashSet<>();
        IWorkbenchPage page = PlatformUI.getWorkbench().getActiveWorkbenchWindow().getActivePage();
        if (page != null) {
            for (IEditorReference editor : page.getEditorReferences()) {
                try {
                    IEditorInput input = editor.getEditorInput();
                    add(places, input == null ? null : input.getAdapter(IFile.class));
                } catch (PartInitException e) {
                    IEditorPart part = editor.getEditor(false);
                    add(places, part == null ? null : part.getEditorInput().getAdapter(IFile.class));
                }
            }
        }
        return places;
    }

    private static void add(Set<IResource> places, Object one) {
        IResource place = Adapters.adapt(one, IResource.class);
        if (place != null && place.isAccessible()) {
            places.add(place);
        }
    }

    private String[] patterns() {
        List<String> names = new ArrayList<>();
        for (String name : files.getText().split(",")) {
            if (!name.isBlank()) {
                names.add(name.trim());
            }
        }
        return names.toArray(String[]::new);
    }

    private static void remember(String key, Combo combo) {
        Set<String> all = new LinkedHashSet<>();
        all.add(combo.getText().trim());
        all.addAll(List.of(combo.getItems()));
        store().put(key, all.stream().limit(REMEMBERED).toArray(String[]::new));
    }

    private static String[] settings(String key) {
        String[] all = store().getArray(key);
        return all == null ? new String[0] : all;
    }

    private static IDialogSettings store() {
        IDialogSettings all = PlatformUI.getDialogSettingsProvider(FrameworkUtil.getBundle(SpellingSearchPage.class)).getDialogSettings();
        return DialogSettings.getOrCreateSection(all, "page");
    }
}
