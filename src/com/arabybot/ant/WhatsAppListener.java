package com.arabybot.ant;

import java.io.File;
import java.util.Locale;
import org.apache.tools.ant.BuildEvent;
import org.apache.tools.ant.BuildException;
import org.apache.tools.ant.BuildListener;
import org.apache.tools.ant.Location;
import org.apache.tools.ant.Project;

/**
 * Says on WhatsApp how a build ended: {@code ant -listener com.arabybot.ant.WhatsAppListener}.
 * It is set with the properties whatsapp.to, whatsapp.template, whatsapp.language, whatsapp.from, whatsapp.keyfile
 * and whatsapp.on (failure, success or always). It never changes the result of the build.
 */
public class WhatsAppListener implements BuildListener {

    private final long started = System.currentTimeMillis();

    @Override
    public void buildFinished(BuildEvent event) {
        Project project = event.getProject();
        Throwable failure = event.getException();
        if (project == null) {
            return;
        }
        String on = property(project, "whatsapp.on", "failure").toLowerCase(Locale.ROOT);
        if (!on.equals("always") && !on.equals(failure == null ? "success" : "failure")) {
            return;
        }
        try {
            String keyFile = property(project, "whatsapp.keyfile", "");
            Message message = new Message();
            message.key = Message.readKey(keyFile.isEmpty() ? null : project.resolveFile(keyFile));
            message.api = property(project, "whatsapp.api", message.api);
            message.to = property(project, "whatsapp.to", "");
            message.from = property(project, "whatsapp.from", "");
            message.template = property(project, "whatsapp.template", "");
            message.language = property(project, "whatsapp.language", "en");
            String name = project.getName() == null || project.getName().isEmpty() ? project.getBaseDir().getName() : project.getName();
            String title = (failure == null ? "BUILD SUCCESSFUL: " : "BUILD FAILED: ") + name;
            String details = (failure == null ? "" : why(failure) + "; ") + "after " + length(System.currentTimeMillis() - started);
            message.variables.add(title);
            message.variables.add(details);
            message.text = title + "\n\n" + details;
            message.send();
        } catch (Message.NotSent e) {
            System.err.println("The WhatsApp message about this build was not sent. " + e.getMessage());
        }
    }

    private static String property(Project project, String name, String otherwise) {
        String value = project.getProperty(name);
        return value == null || value.trim().isEmpty() ? otherwise : value.trim();
    }

    /** The first cause, and where it is in the build file. */
    static String why(Throwable failure) {
        Location place = null;
        Throwable cause = failure;
        while (true) {
            if (cause instanceof BuildException && ((BuildException) cause).getLocation() != null
                    && ((BuildException) cause).getLocation().getFileName() != null) {
                place = ((BuildException) cause).getLocation();
            }
            if (cause.getCause() == null || cause.getCause() == cause) {
                break;
            }
            cause = cause.getCause();
        }
        String told = cause.getMessage() == null ? cause.getClass().getName() : cause.getMessage();
        return place == null ? told : new File(place.getFileName()).getName() + " line " + place.getLineNumber() + ": " + told;
    }

    static String length(long milliseconds) {
        long seconds = Math.max(1, Math.round(milliseconds / 1000.0));
        return seconds < 60 ? seconds + " s" : seconds / 60 + " min " + seconds % 60 + " s";
    }

    @Override
    public void buildStarted(BuildEvent event) {
    }

    @Override
    public void targetStarted(BuildEvent event) {
    }

    @Override
    public void targetFinished(BuildEvent event) {
    }

    @Override
    public void taskStarted(BuildEvent event) {
    }

    @Override
    public void taskFinished(BuildEvent event) {
    }

    @Override
    public void messageLogged(BuildEvent event) {
    }
}
