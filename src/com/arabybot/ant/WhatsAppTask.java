package com.arabybot.ant;

import java.io.File;
import org.apache.tools.ant.BuildException;
import org.apache.tools.ant.Project;
import org.apache.tools.ant.Task;

/** {@code <whatsapp>}: sends a WhatsApp message from a build file. */
public class WhatsAppTask extends Task {

    private final Message message = new Message();
    private File keyFile;
    private boolean failOnError = true;

    /** The file that holds the send key. Without it the key comes from the environment variable ARABYBOT_SEND_KEY. */
    public void setKeyfile(File keyFile) {
        this.keyFile = keyFile;
    }

    /** The phone with its country code, or several with commas between them. */
    public void setTo(String to) {
        message.to = to;
    }

    /** The number to send from, when the account has more than one. */
    public void setFrom(String from) {
        message.from = from;
    }

    /** The name of an approved template. */
    public void setTemplate(String template) {
        message.template = template;
    }

    /** The template's language. The default is en. */
    public void setLanguage(String language) {
        message.language = language;
    }

    /** Whether the build stops when the message does not leave. The default is true. */
    public void setFailonerror(boolean failOnError) {
        this.failOnError = failOnError;
    }

    /** Another address of the API, for tests. */
    public void setApi(String api) {
        message.api = api;
    }

    /** A free text, when there is no template. */
    public void addText(String text) {
        message.text += getProject().replaceProperties(text);
    }

    public Variable createVariable() {
        return new Variable();
    }

    @Override
    public void execute() {
        if (message.template.isEmpty() && message.text.trim().isEmpty()) {
            throw new BuildException("Give <whatsapp> a template, or a text between its tags.", getLocation());
        }
        try {
            message.key = Message.readKey(keyFile);
            int phones = message.send();
            log("WhatsApp message sent to " + phones + (phones == 1 ? " phone" : " phones"));
        } catch (Message.NotSent e) {
            if (failOnError) {
                throw new BuildException("The WhatsApp message was not sent. " + e.getMessage(), getLocation());
            }
            log("The WhatsApp message was not sent. " + e.getMessage(), Project.MSG_WARN);
        }
    }

    /** {@code <variable value="..."/>}: the template's variables, in their order. */
    public final class Variable {
        public void setValue(String value) {
            message.variables.add(value);
        }
    }
}
