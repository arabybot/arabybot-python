package com.arabybot.ant;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** One WhatsApp message to one or more phones, sent through ArabyBot's API. */
final class Message {

    static final String VERSION = "1.0.0";
    static final String KEY_VARIABLE = "ARABYBOT_SEND_KEY";
    private static final String API = "https://app.arabybot.com/api/v1";
    private static final int[] WAITS = {2, 5};
    private static final Pattern FIELD = Pattern.compile("\"(error_code|message_en)\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"");

    /** Why a message did not leave. */
    static final class NotSent extends Exception {
        private static final long serialVersionUID = 1L;
        final transient boolean tryAgain;

        NotSent(String reason, boolean tryAgain) {
            super(reason);
            this.tryAgain = tryAgain;
        }
    }

    String api = API;
    String key;
    String to = "";
    String from = "";
    String template = "";
    String language = "en";
    String text = "";
    final List<String> variables = new ArrayList<>();

    /** The key from a file, or from the environment when no file is named. */
    static String readKey(File file) throws NotSent {
        String key = System.getenv(KEY_VARIABLE);
        if (file != null) {
            try {
                key = new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8);
            } catch (IOException e) {
                throw new NotSent("the key file " + file + " cannot be read", false);
            }
        }
        key = key == null ? "" : key.trim();
        if (!key.matches("abk_\\S+")) {
            throw new NotSent(file == null
                    ? "no send key. Name a file with keyfile, or set " + KEY_VARIABLE
                    : "the key file " + file + " must hold one send key and nothing else. It starts with abk_", false);
        }
        return key;
    }

    /** Sends to every phone, and returns how many. */
    int send() throws NotSent {
        // The send key travels only over HTTPS. A test on the same machine may use plain HTTP.
        if (!api.startsWith("https://") && !api.matches("http://(127\\.0\\.0\\.1|localhost)[:/].*")) {
            throw new NotSent("the API address must begin with https://", false);
        }
        Set<String> phones = phones(to);
        String once = UUID.randomUUID().toString();
        NotSent first = null;
        for (String phone : phones) {
            try {
                send(phone, "ant-" + once);
            } catch (NotSent e) {
                first = first == null ? new NotSent(shown(phone) + ": " + e.getMessage(), false) : first;
            }
        }
        if (first != null) {
            throw first;
        }
        return phones.size();
    }

    static Set<String> phones(String list) throws NotSent {
        Set<String> phones = new LinkedHashSet<>();
        for (String entry : list.split("[,;]")) {
            String digits = entry.replaceAll("\\D", "").replaceFirst("^00", "");
            if (!entry.trim().isEmpty() && digits.length() < 8) {
                throw new NotSent(entry.trim() + " is not a phone number with its country code, such as 201001234567", false);
            }
            if (!digits.isEmpty()) {
                phones.add(digits);
            }
        }
        if (phones.isEmpty()) {
            throw new NotSent("no phone to send to", false);
        }
        return phones;
    }

    /** The last four digits: enough to know whose phone it is, in a log that others read. */
    static String shown(String phone) {
        return "..." + phone.substring(phone.length() - 4);
    }

    private void send(String phone, String reference) throws NotSent {
        // Every try carries the same reference, and ArabyBot sends a reference to a phone once.
        String body = body(phone, reference);
        for (int i = 0; ; i++) {
            try {
                post(body);
                return;
            } catch (NotSent e) {
                if (!e.tryAgain || i == WAITS.length) {
                    throw e;
                }
                try {
                    Thread.sleep(WAITS[i] * 1000L);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw e;
                }
            }
        }
    }

    private String body(String phone, String reference) {
        StringBuilder json = new StringBuilder("{\"to\":").append(quote(phone)).append(",\"reference\":").append(quote(reference));
        if (!from.trim().isEmpty()) {
            json.append(",\"from\":").append(quote(from.replaceAll("\\D", "")));
        }
        if (template.isEmpty()) {
            return json.append(",\"text\":").append(quote(cut(text.trim(), 4000))).append('}').toString();
        }
        json.append(",\"template\":").append(quote(template)).append(",\"language\":").append(quote(language)).append(",\"variables\":[");
        for (int i = 0; i < variables.size(); i++) {
            // WhatsApp refuses a variable that is empty or has a line break.
            String value = cut(variables.get(i).replaceAll("\\s+", " ").trim(), 600);
            json.append(i == 0 ? "" : ",").append(quote(value.isEmpty() ? "-" : value));
        }
        return json.append("]}").toString();
    }

    private void post(String body) throws NotSent {
        HttpURLConnection http = null;
        try {
            http = (HttpURLConnection) new URL(api.replaceAll("/+$", "") + "/messages/" + (template.isEmpty() ? "text" : "template")).openConnection();
            http.setConnectTimeout(8000);
            http.setReadTimeout(15000);
            http.setInstanceFollowRedirects(false); // the send key goes to ArabyBot and nowhere else
            http.setRequestMethod("POST");
            http.setDoOutput(true);
            http.setRequestProperty("Authorization", "Bearer " + key);
            http.setRequestProperty("Content-Type", "application/json");
            http.setRequestProperty("User-Agent", "arabybot-ant/" + VERSION);
            try (OutputStream out = http.getOutputStream()) {
                out.write(body.getBytes(StandardCharsets.UTF_8));
            }
            int status = http.getResponseCode();
            if (status == 200 || status == 202) {
                return;
            }
            throw new NotSent(reason(http.getErrorStream(), status), status == 429 || status >= 500);
        } catch (IOException e) {
            throw new NotSent("no answer from ArabyBot (" + e.getClass().getSimpleName() + ")", true);
        } finally {
            if (http != null) {
                http.disconnect();
            }
        }
    }

    private static String reason(InputStream stream, int status) throws IOException {
        String code = "HTTP " + status;
        String told = "";
        if (stream != null) {
            ByteArrayOutputStream answer = new ByteArrayOutputStream();
            byte[] part = new byte[4096];
            for (int n = stream.read(part); n > 0 && answer.size() < 65536; n = stream.read(part)) {
                answer.write(part, 0, n);
            }
            Matcher field = FIELD.matcher(new String(answer.toByteArray(), StandardCharsets.UTF_8));
            while (field.find()) {
                String value = field.group(2).replaceAll("\\\\(.)", "$1");
                if (field.group(1).equals("error_code")) {
                    code = value;
                } else {
                    told = ": " + value;
                }
            }
        }
        return code + told;
    }

    static String cut(String value, int most) {
        return value.codePointCount(0, value.length()) <= most ? value : value.substring(0, value.offsetByCodePoints(0, most - 1)) + "\u2026";
    }

    static String quote(String value) {
        StringBuilder json = new StringBuilder("\"");
        for (char c : value.toCharArray()) {
            if (c == '"' || c == '\\') {
                json.append('\\').append(c);
            } else if (c == '\n') {
                json.append("\\n");
            } else if (c < 0x20) {
                json.append(String.format("\\u%04x", (int) c));
            } else {
                json.append(c);
            }
        }
        return json.append('"').toString();
    }
}
