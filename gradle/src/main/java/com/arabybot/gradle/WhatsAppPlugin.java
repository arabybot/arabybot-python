package com.arabybot.gradle;

import java.util.Collections;
import javax.inject.Inject;
import org.gradle.api.GradleException;
import org.gradle.api.Plugin;
import org.gradle.api.Project;
import org.gradle.api.flow.FlowProviders;
import org.gradle.api.flow.FlowScope;
import org.gradle.util.GradleVersion;

/** Adds the block {@code whatsapp}, the message at the end of a build, and the task type {@link WhatsAppMessage}. */
@SuppressWarnings("UnstableApiUsage")
public abstract class WhatsAppPlugin implements Plugin<Project> {

    /** Gradle makes it. */
    public WhatsAppPlugin() {
    }

    /** Where an action after the build is registered. */
    @Inject
    protected abstract FlowScope getFlowScope();

    /** How the build ended. */
    @Inject
    protected abstract FlowProviders getFlowProviders();

    @Override
    public void apply(Project project) {
        if (GradleVersion.current().getBaseVersion().compareTo(GradleVersion.version("8.1")) < 0) {
            throw new GradleException("The plugin com.arabybot.whatsapp needs Gradle 8.1 or later.");
        }
        WhatsAppExtension settings = project.getExtensions().create("whatsapp", WhatsAppExtension.class);
        settings.getTo().convention(Collections.<String>emptyList());
        settings.getLanguage().convention("en");
        settings.getOn().convention("failure");
        settings.getKey().convention(project.getProviders().environmentVariable("ARABYBOT_SEND_KEY")
                .orElse(project.getProviders().gradleProperty("arabybotSendKey")));

        project.getTasks().withType(WhatsAppMessage.class).configureEach(task -> {
            task.getTo().convention(settings.getTo());
            task.getFrom().convention(settings.getFrom());
            task.getTemplate().convention(settings.getTemplate());
            task.getLanguage().convention(settings.getLanguage());
            task.getKey().convention(settings.getKey());
            task.getApi().convention(settings.getApi());
        });

        String name = project.getRootProject().getName() + (project.getParent() == null ? "" : project.getPath());
        getFlowScope().always(BuildResult.class, spec -> {
            BuildResult.Parameters now = spec.getParameters();
            now.getFailure().set(getFlowProviders().getBuildWorkResult().map(result -> result.getFailure().map(BuildResult::reason).orElse("")));
            now.getProject().set(name);
            now.getOn().set(settings.getOn());
            now.getTo().set(settings.getTo());
            now.getFrom().set(settings.getFrom());
            now.getTemplate().set(settings.getTemplate());
            now.getLanguage().set(settings.getLanguage());
            now.getKey().set(settings.getKey());
            now.getApi().set(settings.getApi());
        });
    }
}
