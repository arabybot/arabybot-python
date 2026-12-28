package com.arabybot.eclipse.search;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.nio.charset.StandardCharsets;
import org.eclipse.core.resources.IFile;
import org.eclipse.core.resources.IProject;
import org.eclipse.core.resources.ResourcesPlugin;
import org.eclipse.core.runtime.Platform;
import org.eclipse.jface.preference.PreferenceDialog;
import org.eclipse.jface.text.IDocument;
import org.eclipse.swt.custom.StyledText;
import org.eclipse.swt.widgets.Control;
import org.eclipse.swt.widgets.Display;
import org.eclipse.swt.widgets.Shell;
import org.eclipse.ui.IEditorPart;
import org.eclipse.ui.IWorkbenchPage;
import org.eclipse.ui.PlatformUI;
import org.eclipse.ui.dialogs.PreferencesUtil;
import org.eclipse.ui.ide.IDE;
import org.eclipse.ui.texteditor.ITextEditor;
import org.junit.jupiter.api.Test;

class FactsTest {

    static void say(String s) { System.out.println("FACT " + s); }

    @Test
    void facts() throws Exception {
        org.eclipse.jface.dialogs.ErrorDialog.AUTOMATED_MODE = false;
        var intro = PlatformUI.getWorkbench().getIntroManager();
        if (intro.getIntro() != null) intro.closeIntro(intro.getIntro());
        IWorkbenchPage page = PlatformUI.getWorkbench().getActiveWorkbenchWindow().getActivePage();
        Shell window = page.getWorkbenchWindow().getShell();
        window.setBounds(0, 0, 1280, 800);
        say("workspace encoding " + ResourcesPlugin.getEncoding() + ", root " + ResourcesPlugin.getWorkspace().getRoot().getDefaultCharset());
        for (String id : new String[] {"org.eclipse.jdt.core.javaProperties", "org.eclipse.jdt.core.javaSource"}) {
            var type = Platform.getContentTypeManager().getContentType(id);
            say(id + " " + (type == null ? "none" : type.getName() + " " + type.getDefaultCharset()));
        }
        IProject project = ResourcesPlugin.getWorkspace().getRoot().getProject("shop");
        project.create(null);
        project.open(null);
        for (String charset : new String[] {null, "UTF-8"}) {
            IFile file = project.getFile("messages" + charset + ".properties");
            file.create(new ByteArrayInputStream("title=\n".getBytes(StandardCharsets.US_ASCII)), true, null);
            if (charset != null) file.setCharset(charset, null);
            say(file.getName() + " charset " + file.getCharset());
            IEditorPart part = IDE.openEditor(page, file, true);
            say("editor " + part.getClass().getName() + " id " + part.getSite().getId());
            wait(800);
            StyledText text = (StyledText) part.getAdapter(Control.class);
            text.setSelection(6);
            text.insert("أحمد");
            wait(300);
            IDocument document = ((ITextEditor) part).getDocumentProvider().getDocument(part.getEditorInput());
            say("after typing: " + document.get().replace("\n", "|"));
            part.doSave(new org.eclipse.core.runtime.NullProgressMonitor());
            wait(500);
            say("on disk: " + new String(file.getContents().readAllBytes(), StandardCharsets.ISO_8859_1).replace("\n", "|") + " dirty " + part.isDirty());
            shoot("properties-" + charset);
        }
        // The plain text editor on the same kind of file
        IFile plain = project.getFile("plain.properties");
        plain.create(new ByteArrayInputStream("title=\n".getBytes(StandardCharsets.US_ASCII)), true, null);
        IEditorPart part = IDE.openEditor(page, plain, "org.eclipse.ui.DefaultTextEditor");
        wait(500);
        StyledText text = (StyledText) part.getAdapter(Control.class);
        text.setSelection(6);
        text.insert("أحمد");
        Display.getCurrent().timerExec(1500, () -> {
            shoot("plain-save");
            for (Shell shell : Display.getCurrent().getShells()) {
                if (shell != window && shell.isVisible()) { say("dialog: " + shell.getText()); dump(shell); shell.close(); }
            }
        });
        part.doSave(new org.eclipse.core.runtime.NullProgressMonitor());
        wait(2500);
        say("plain on disk: " + new String(plain.getContents().readAllBytes(), StandardCharsets.ISO_8859_1).replace("\n", "|") + " dirty " + part.isDirty() + " charset " + plain.getCharset());
        IFile java = project.getFile("Order.java");
        java.create(new ByteArrayInputStream("class Order {\n    // رسالة المتجر بعد الطلب رقم 25\n    static final String SENT = \"تم إرسال الطلب\";\n    static final String[] DAYS = {\"السبت\", \"الأحد\", \"الاثنين\"};\n}\n".getBytes(StandardCharsets.UTF_8)), true, null);
        java.setCharset("UTF-8", null);
        IDE.openEditor(page, java, true);
        wait(1500);
        shoot("java");
        for (String id : new String[] {"org.eclipse.ui.preferencePages.Globalization", "org.eclipse.ui.preferencePages.ContentTypes", "org.eclipse.ui.preferencePages.Workspace"}) {
            PreferenceDialog dialog = PreferencesUtil.createPreferenceDialogOn(window, id, null, null);
            dialog.setBlockOnOpen(false);
            dialog.open();
            wait(1000);
            say(id + ": " + dialog.getShell().getText());
            dump(dialog.getShell());
            shoot(id.substring(id.lastIndexOf('.') + 1));
            dialog.close();
        }
        page.closeAllEditors(false);
    }

    private static void dump(org.eclipse.swt.widgets.Composite in) {
        for (Control one : in.getChildren()) {
            String s = one instanceof org.eclipse.swt.widgets.Label l ? l.getText() : one instanceof org.eclipse.swt.widgets.Button b ? "[" + b.getText() + "]" + b.getSelection() : one instanceof org.eclipse.swt.widgets.Combo c ? "<" + c.getText() + ">" + String.join("/", c.getItems()) : one instanceof org.eclipse.swt.widgets.Text t ? "_" + t.getText() + "_" : "";
            if (!s.isBlank() && one.isVisible()) System.out.println("FACT    " + s.replace('\n', ' '));
            if (one instanceof org.eclipse.swt.widgets.Composite c) dump(c);
        }
    }

    static void wait(int ms) {
        Display display = Display.getCurrent();
        long end = System.currentTimeMillis() + ms;
        while (System.currentTimeMillis() < end) if (!display.readAndDispatch()) try { Thread.sleep(20); } catch (InterruptedException e) { return; }
    }

    static void shoot(String name) {
        try { File f = new File(System.getProperty("shots")); f.mkdirs(); new ProcessBuilder("import", "-window", "root", new File(f, name + ".png").getPath()).start().waitFor(); } catch (Exception e) { say(e.toString()); }
    }
}
