package com.arabybot.gradle;

import org.gradle.api.flow.FlowAction;
import org.gradle.api.flow.FlowParameters;
import org.gradle.api.logging.Logger;
import org.gradle.api.logging.Logging;
import org.gradle.api.provider.ListProperty;
import org.gradle.api.provider.Property;
import org.gradle.api.tasks.Input;
import org.gradle.api.tasks.Optional;

/** Writes to WhatsApp once a build has ended. It never changes the result of the build. */
@SuppressWarnings("UnstableApiUsage")
public abstract class BuildResult implements FlowAction<BuildResult.Parameters> {

    private static final Logger LOG = Logging.getLogger(WhatsAppPlugin.class);

    /** Gradle makes it. */
    public BuildResult() {
    }

    /** What the plugin hands over. */
    public interface Parameters extends FlowParameters {

        /** Why the build failed, or an empty text. */
        @Input
        Property<String> getFailure();

        @Input
        Property<String> getProject();

        @Input
        Property<String> getOn();

        @Input
        ListProperty<String> getTo();

        @Input
        @Optional
        Property<String> getFrom();

        @Input
        @Optional
        Property<String> getTemplate();

        @Input
        Property<String> getLanguage();

        @Input
        @Optional
        Property<String> getKey();

        @Input
        @Optional
        Property<String> getApi();
    }

    @Override
    public void execute(Parameters now) {
        String failure = now.getFailure().get();
        boolean failed = !failure.isEmpty();
        String on = now.getOn().get();
        // without a key or a phone nobody asked for a message: a laptop stays silent while the build server writes
        if (!on.equals("always") && !on.equals(failed ? "failure" : "success") || !now.getKey().isPresent() || now.getTo().get().isEmpty()) {
            return;
        }
        if (!now.getTemplate().isPresent()) {
            LOG.warn("WhatsApp: name the template of the build result, whatsapp.template");
            return;
        }
        Message message = new Message();
        message.to = String.join(",", now.getTo().get());
        message.from = now.getFrom().getOrElse("");
        message.template = now.getTemplate().get();
        message.language = now.getLanguage().get();
        message.key = now.getKey().get();
        if (now.getApi().isPresent()) {
            message.api = now.getApi().get();
        }
        message.variables.add((failed ? "BUILD FAILED: " : "BUILD SUCCESSFUL: ") + now.getProject().get());
        message.variables.add(failed ? failure : "No errors");
        try {
            int phones = message.send();
            LOG.lifecycle("WhatsApp: the result went to {} {}", phones, phones == 1 ? "phone" : "phones");
        } catch (Message.NotSent e) {
            LOG.warn("WhatsApp: the result was not sent. {}", e.getMessage());
        }
    }

    /** What went wrong, from the outermost reason to the innermost, once each. */
    static String reason(Throwable failure) {
        StringBuilder told = new StringBuilder();
        for (Throwable t = failure; t != null; t = t.getCause()) {
            String words = t.getMessage() == null ? t.getClass().getSimpleName() : t.getMessage().trim();
            // the folder on the build server tells nobody anything
            words = words.replaceFirst("^(?:Build|Script|Settings) file '(?:[^']*[/\\\\])?([^'/\\\\]+)' line: (\\d+)\\s*", "$1 line $2: ");
            // Gradle repeats an inner message in the outer one now and then
            if (told.indexOf(words) < 0) {
                told.append(told.length() == 0 ? "" : " ").append(words);
            }
        }
        return Message.cut(told.toString().replaceAll("\\s+", " "), 500);
    }
}
