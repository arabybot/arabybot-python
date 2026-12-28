package com.arabybot.eclipse.search;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.TreeMap;
import java.util.function.Consumer;
import org.eclipse.core.resources.IFile;
import org.eclipse.core.resources.IFolder;
import org.eclipse.core.resources.IProject;
import org.eclipse.core.resources.ResourcesPlugin;
import org.eclipse.core.runtime.NullProgressMonitor;
import org.eclipse.core.runtime.Path;
import org.eclipse.jface.text.TextSelection;
import org.eclipse.search.internal.ui.text.FileSearchResult;
import org.eclipse.search.internal.ui.text.ReplaceRefactoring;
import org.eclipse.search.ui.ISearchQuery;
import org.eclipse.search.ui.NewSearchUI;
import org.eclipse.search.ui.text.AbstractTextSearchResult;
import org.eclipse.swt.SWT;
import org.eclipse.swt.widgets.Button;
import org.eclipse.swt.widgets.Combo;
import org.eclipse.swt.widgets.Composite;
import org.eclipse.swt.widgets.Control;
import org.eclipse.swt.widgets.Display;
import org.eclipse.swt.widgets.Event;
import org.eclipse.swt.widgets.Shell;
import org.eclipse.swt.widgets.Text;
import org.eclipse.swt.widgets.Tree;
import org.eclipse.swt.widgets.TreeItem;
import org.eclipse.ui.IWorkbenchPage;
import org.eclipse.ui.PlatformUI;
import org.eclipse.ui.handlers.IHandlerService;
import org.eclipse.ui.ide.IDE;
import org.eclipse.ui.intro.IIntroManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Uses the page the way a person does: opens the dialog from the menu's command, types, ticks and presses Search. */
@SuppressWarnings("restriction")
class SearchPageTest {

    private static IProject shop;

    @BeforeEach
    void workspace() throws Exception {
        IIntroManager welcome = PlatformUI.getWorkbench().getIntroManager();
        if (welcome.getIntro() != null) {
            welcome.closeIntro(welcome.getIntro());
        }
        if (shop != null) {
            return;
        }
        shop = ResourcesPlugin.getWorkspace().getRoot().getProject("shop");
        shop.create(null);
        shop.open(null);
        shop.setDefaultCharset("UTF-8", null);
        write("src/messages_ar.properties", StandardCharsets.ISO_8859_1,
                "# \\u0627\\u0644\\u0637\\u0644\\u0628\\u0627\\u062A\n"
                + "order.sent=\\u062A\\u0645 \\u0625\\u0631\\u0633\\u0627\\u0644 \\u0627\\u0644\\u0637\\u0644\\u0628\n"
                + "order.late=\\u0637\\u0644\\u0628\\u0643 \\u0645\\u062A\\u0623\\u062E\\u0631\n");
        write("src/Order.java", StandardCharsets.UTF_8,
                "class Order {\n    // عنوان الطَّلَب كما يراه العميل\n    static final String TITLE = \"الطلب رقم \";\n}\n");
        write("web/order.html", StandardCharsets.UTF_8, "<h1>&#1575;&#1604;&#1591;&#1604;&#1576;</h1>\n<p>تم الارسال</p>\n");
        write("data/old.txt", Charset.forName("windows-1256"), "إرسال الطلب إلى أحمد\n");
        shop.getFile("data/old.txt").setCharset("windows-1256", null);
    }

    @Test
    void findsEverySpelling() throws Exception {
        assertEquals("{messages_ar.properties=1, old.txt=1, order.html=1}", search(null, dialog -> {
            type(dialog, 0, "ارسال");
        }).toString());
    }

    @Test
    void wholeWordsAndFileNames() throws Exception {
        assertEquals("{messages_ar.properties=3}", search(null, dialog -> {
            type(dialog, 0, "طلب");
            type(dialog, 1, "*.properties");
        }).toString());
        assertEquals("{Order.java=2, messages_ar.properties=1, old.txt=1, order.html=1}", search(null, dialog -> {
            type(dialog, 0, "الطلب");
            type(dialog, 1, "*");
            tick(dialog, "Whole", true);
        }).toString());
        // the choice is kept for the next search
        assertEquals("{old.txt=1}", search(null, dialog -> {
            type(dialog, 0, "احمد");
        }).toString());
        assertEquals("{}", search(null, dialog -> {
            type(dialog, 0, "احمد");
            tick(dialog, "spellings", false);
        }).toString());
        search(null, dialog -> {
            type(dialog, 0, "احمد");
            tick(dialog, "Whole", false);
            tick(dialog, "spellings", true);
        });
    }

    @Test
    void startsFromTheSelection() throws Exception {
        IFile file = shop.getFile("src/messages_ar.properties");
        var editor = IDE.openEditor(page(), file, "org.eclipse.ui.DefaultTextEditor");
        String all = new String(file.getContents().readAllBytes(), StandardCharsets.ISO_8859_1);
        String word = "\\u0645\\u062A\\u0623\\u062E\\u0631";
        editor.getSite().getSelectionProvider().setSelection(new TextSelection(all.indexOf(word), word.length()));
        List<String> shown = new ArrayList<>();
        TreeMap<String, Integer> found = search(null, dialog -> shown.add(all(dialog, Combo.class).get(0).getText()));
        assertEquals("متأخر", shown.get(0));
        assertEquals("{messages_ar.properties=1}", found.toString());
        page().closeAllEditors(false);
    }

    /** Makes the two pictures of the readme. */
    @Test
    void pictures() throws Exception {
        Shell window = page().getWorkbenchWindow().getShell();
        window.setBounds(0, 0, 1280, 800);
        wait(500);
        search("dialog", dialog -> {
            type(dialog, 0, "الطلب");
            dialog.setLocation(380, 90);
        });
        wait(1500);
        for (Tree tree : all(window, Tree.class)) {
            for (int depth = 0; depth < 5; depth++) {
                expand(tree, tree.getItems());
            }
        }
        IDE.openEditor(page(), shop.getFile("src/messages_ar.properties"), "org.eclipse.ui.DefaultTextEditor");
        wait(2500);
        shoot("results");
        page().closeAllEditors(false);
    }

    private static void expand(Tree tree, TreeItem[] items) {
        for (TreeItem item : items) {
            if (!item.getExpanded() && item.getItemCount() > 0) {
                Event event = new Event();
                event.item = item;
                tree.notifyListeners(SWT.Expand, event);
                item.setExpanded(true);
            }
            expand(tree, item.getItems());
        }
    }

    /** What "Replace All..." in the menu of the results does. */
    @Test
    void replacesWhatWasFound() throws Exception {
        write("web/note.txt", StandardCharsets.UTF_8, "الطلب ثم الطَّلَب ثم \\u0627\\u0644\\u0637\\u0644\\u0628\n");
        assertEquals("{note.txt=3}", search(null, dialog -> {
            type(dialog, 0, "الطلب");
            type(dialog, 1, "note.txt");
        }).toString());
        ReplaceRefactoring replace = new ReplaceRefactoring((FileSearchResult) NewSearchUI.getQueries()[0].getSearchResult(), null);
        replace.setReplaceString("الشحنة");
        assertTrue(replace.checkAllConditions(new NullProgressMonitor()).isOK());
        replace.createChange(new NullProgressMonitor()).perform(new NullProgressMonitor());
        IFile note = shop.getFile("web/note.txt");
        note.refreshLocal(0, null);
        assertEquals("الشحنة ثم الشحنة ثم الشحنة\n", new String(note.getContents().readAllBytes(), StandardCharsets.UTF_8));
        note.delete(true, null);
        search(null, dialog -> {
            type(dialog, 0, "الطلب");
            type(dialog, 1, "*");
        });
    }

    @Test
    void nothingTypedCannotBeSearched() {
        Display display = Display.getCurrent();
        boolean[] enabled = {true, false};
        display.timerExec(1500, () -> {
            Shell dialog = dialog();
            type(dialog, 0, "ـَ");
            enabled[0] = button(dialog, "Search").isEnabled();
            type(dialog, 0, "ا");
            enabled[1] = button(dialog, "Search").isEnabled();
            button(dialog, "Cancel").notifyListeners(SWT.Selection, new Event());
        });
        open();
        assertEquals("[false, true]", Arrays.toString(enabled));
    }

    /** Opens the dialog, lets a person's hands work in it, presses Search and counts the matches by file. */
    private static TreeMap<String, Integer> search(String shot, Consumer<Shell> hands) {
        Throwable[] trouble = {null};
        ISearchQuery[] before = NewSearchUI.getQueries();
        Display.getCurrent().timerExec(1500, () -> {
            Shell dialog = dialog();
            try {
                hands.accept(dialog);
                if (shot != null) {
                    wait(700);
                    shoot(shot);
                }
                button(dialog, "Search").notifyListeners(SWT.Selection, new Event());
            } catch (RuntimeException | Error e) {
                trouble[0] = e;
                dialog.close();
            }
        });
        open();
        if (trouble[0] != null) {
            throw new AssertionError(trouble[0]);
        }
        ISearchQuery query = NewSearchUI.getQueries()[0];
        assertTrue(before.length == 0 || before[0] != query, "no new search");
        long end = System.currentTimeMillis() + 20000;
        do {
            wait(200);
        } while (NewSearchUI.isQueryRunning(query) && System.currentTimeMillis() < end);
        AbstractTextSearchResult result = (AbstractTextSearchResult) query.getSearchResult();
        assertTrue(result.getLabel().startsWith("'\u2068"), result.getLabel());
        TreeMap<String, Integer> found = new TreeMap<>();
        for (Object file : result.getElements()) {
            found.put(((IFile) file).getName(), result.getMatchCount(file));
        }
        return found;
    }

    private static void open() {
        try {
            PlatformUI.getWorkbench().getActiveWorkbenchWindow().getService(IHandlerService.class)
                    .executeCommand("com.arabybot.eclipse.search.open", null);
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }

    private static Shell dialog() {
        for (Shell shell : Display.getCurrent().getShells()) {
            if (shell.isVisible() && shell.getText().equals("Search")) {
                return shell;
            }
        }
        throw new AssertionError("The search dialog is not open");
    }

    private static void type(Shell dialog, int which, String text) {
        all(dialog, Combo.class).get(which).setText(text);
    }

    private static void tick(Shell dialog, String label, boolean on) {
        all(dialog, Button.class).stream().filter(box -> box.getText().replace("&", "").contains(label)).findFirst().orElseThrow().setSelection(on);
    }

    private static Button button(Shell dialog, String label) {
        return all(dialog, Button.class).stream().filter(one -> one.getText().replace("&", "").equals(label)).findFirst().orElseThrow();
    }

    private static <T extends Control> List<T> all(Composite parent, Class<T> kind) {
        List<T> found = new ArrayList<>();
        for (Control child : parent.getChildren()) {
            if (kind.isInstance(child) && child.isVisible()) {
                found.add(kind.cast(child));
            }
            if (child instanceof Composite && !(child instanceof Text)) {
                found.addAll(all((Composite) child, kind));
            }
        }
        return found;
    }

    private static void wait(int milliseconds) {
        Display display = Display.getCurrent();
        long end = System.currentTimeMillis() + milliseconds;
        while (System.currentTimeMillis() < end) {
            if (!display.readAndDispatch()) {
                try {
                    Thread.sleep(20);
                } catch (InterruptedException e) {
                    return;
                }
            }
        }
    }

    /** The whole screen, for the pictures on our page. Only where the program "import" is installed. */
    private static void shoot(String name) {
        File folder = new File(System.getProperty("shots", "target/shots"));
        folder.mkdirs();
        try {
            new ProcessBuilder("import", "-window", "root", new File(folder, name + ".png").getPath()).inheritIO().start().waitFor();
        } catch (Exception e) {
            System.out.println("No picture: " + e.getMessage());
        }
    }

    private static IWorkbenchPage page() {
        return PlatformUI.getWorkbench().getActiveWorkbenchWindow().getActivePage();
    }

    private static void write(String path, Charset charset, String text) throws Exception {
        IFile file = shop.getFile(new Path(path));
        if (file.getParent() instanceof IFolder && !file.getParent().exists()) {
            ((IFolder) file.getParent()).create(true, true, null);
        }
        file.create(new ByteArrayInputStream(text.getBytes(charset)), true, null);
    }
}
