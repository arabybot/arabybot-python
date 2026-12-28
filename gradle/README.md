# WhatsApp messages from Gradle

A Gradle plugin that tells your team on WhatsApp when a build fails, with the task that stopped and the reason, and sends a message from any task, for example after a release.

```groovy
plugins {
    id 'com.arabybot.whatsapp' version '1.0.0'
}

whatsapp {
    to = ['201001234567', '966501234567']
    template = 'build_result'
}
```

What arrives:

> Build result: BUILD FAILED: shop
> Details: build.gradle line 24: Execution failed for task ':checkTexts'. 3 texts have no Arabic translation.

It writes only where the send key is. Put the key on the build server alone, and the laptops of your developers stay silent.

The messages go through [ArabyBot](https://arabybot.com/integrations/gradle?lang=en) and Meta's official WhatsApp Business API, so there is no phone to keep connected. ArabyBot is a paid service; Meta charges template messages by the recipient's country.

## Set it up

**1. In ArabyBot.** Connect your WhatsApp number, then create a send key under *Developer tools*. It starts with `abk_`.

**2. The template.** WhatsApp delivers a business message at any hour only when it uses a template Meta approved. Create one named `build_result` in the *utility* category, with two variables:

> Build result: {{1}}
> Details: {{2}}
> Sent by your build server.

**3. The key.** Add it to the secrets of your build server as the environment variable `ARABYBOT_SEND_KEY`. On a machine of your own it may also stand as `arabybotSendKey=...` in the file `.gradle/gradle.properties` of your home folder. Do not write it into the build file.

**4. The plugin.** Add the lines above to the `build.gradle` in the main folder of the project. In a project with several modules, one is enough: it hears about the whole build.

## Settings

| In `whatsapp` | What it is |
|---|---|
| `to` | The phones with their country codes. |
| `template`, `language` | The approved template and its language. The default language is `en`. |
| `on` | When a build writes: `failure` (the default), `success`, `always` or `never`. |
| `from` | The number to send from, when your account has more than one. |

In Kotlin:

```kotlin
whatsapp {
    to.set(listOf("201001234567"))
    template.set("build_result")
}
```

## Send a message from a task

```groovy
import com.arabybot.gradle.WhatsAppMessage

tasks.register('tellTeam', WhatsAppMessage) {
    dependsOn 'publish'
    variables = ["Release $version is live", 'Published by Sara']
}
```

What the task does not set comes from the block `whatsapp`. With `text = '...'` in place of `variables` a free text goes out. WhatsApp delivers that only within 24 hours of the person's last message to your number.

## Good to know

- The message about a build never changes its result. When it cannot be sent, the reason stands in the log and nothing else happens. A task of your own fails like any other task.
- A send that fails for a moment is tried twice more with the same reference, so nobody receives a message twice.
- The key is sent only to ArabyBot, over HTTPS, and is never written to the log. The log shows the last four digits of a phone.
- A mistake that keeps Gradle from reading the build file cannot be told, because the plugin has not started by then.

It works with the configuration cache, needs Gradle 8.1 or later and Java 8 or later, and brings no other library.

## Tests

`gradle check` runs real builds on Gradle 8.1, 8.14 and 9.2 against a stand-in for ArabyBot's API.

MIT licence. Made by [ArabyBot](https://arabybot.com/?lang=en). Gradle is a trademark of Gradle, Inc.; this plugin is not affiliated with it.
