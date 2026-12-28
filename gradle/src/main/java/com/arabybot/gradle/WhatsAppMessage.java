package com.arabybot.gradle;

import java.util.List;
import org.gradle.api.DefaultTask;
import org.gradle.api.GradleException;
import org.gradle.api.provider.ListProperty;
import org.gradle.api.provider.Property;
import org.gradle.api.tasks.Internal;
import org.gradle.api.tasks.TaskAction;
import org.gradle.work.DisableCachingByDefault;

/** Sends a WhatsApp message. What is not set here comes from the block {@code whatsapp}. */
@DisableCachingByDefault(because = "it sends a message, and leaves nothing on this machine")
public abstract class WhatsAppMessage extends DefaultTask {

    /** Gradle makes it. */
    public WhatsAppMessage() {
    }

    /** The phones with their country codes. */
    @Internal
    public abstract ListProperty<String> getTo();

    /** The number to send from, when the account has more than one. */
    @Internal
    public abstract Property<String> getFrom();

    /** The name of an approved template. */
    @Internal
    public abstract Property<String> getTemplate();

    /** The template's language. */
    @Internal
    public abstract Property<String> getLanguage();

    /** The template's variables, in their order. */
    @Internal
    public abstract ListProperty<String> getVariables();

    /** A free text instead of a template. WhatsApp delivers it only within 24 hours of the person's last message to you. */
    @Internal
    public abstract Property<String> getText();

    /** The send key. */
    @Internal
    public abstract Property<String> getKey();

    /** Another address of the API, for tests. */
    @Internal
    public abstract Property<String> getApi();

    /** Sends. */
    @TaskAction
    public void send() {
        Message message = new Message();
        message.to = String.join(",", getTo().get());
        message.from = getFrom().getOrElse("");
        message.text = getText().getOrElse("");
        message.template = message.text.trim().isEmpty() ? getTemplate().getOrElse("") : "";
        message.language = getLanguage().getOrElse("en");
        for (Object value : (List<?>) getVariables().get()) {
            message.variables.add(String.valueOf(value)); // before Gradle 8.3 a Groovy "$text" arrives here as it is
        }
        message.key = getKey().getOrNull();
        if (getApi().isPresent()) {
            message.api = getApi().get();
        }
        if (message.template.isEmpty() && message.text.trim().isEmpty()) {
            throw new GradleException("The task " + getPath() + " needs a template or a text.");
        }
        try {
            int phones = message.send();
            getLogger().lifecycle("WhatsApp message sent to {} {}", phones, phones == 1 ? "phone" : "phones");
        } catch (Message.NotSent e) {
            throw new GradleException("The WhatsApp message was not sent. " + e.getMessage());
        }
    }
}
