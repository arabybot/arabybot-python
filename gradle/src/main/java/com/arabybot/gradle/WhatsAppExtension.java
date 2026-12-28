package com.arabybot.gradle;

import org.gradle.api.provider.ListProperty;
import org.gradle.api.provider.Property;

/** The block {@code whatsapp}: who hears about the build, and with which template. */
public abstract class WhatsAppExtension {

    /** Gradle makes it. */
    public WhatsAppExtension() {
    }

    /** The phones with their country codes, such as 201001234567. */
    public abstract ListProperty<String> getTo();

    /** The number to send from, when the ArabyBot account has more than one. */
    public abstract Property<String> getFrom();

    /** The name of an approved template with two variables: the result, and the details. */
    public abstract Property<String> getTemplate();

    /** The template's language. The default is en. */
    public abstract Property<String> getLanguage();

    /** When a build writes: failure (the default), success, always or never. */
    public abstract Property<String> getOn();

    /**
     * The send key. It comes from the environment variable ARABYBOT_SEND_KEY, or from the Gradle property arabybotSendKey in the
     * file gradle.properties of your home folder. A build without a key stays silent. Do not write the key into a build file.
     */
    public abstract Property<String> getKey();

    /** Another address of the API, for tests. */
    public abstract Property<String> getApi();
}
