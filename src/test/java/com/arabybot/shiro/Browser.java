package com.arabybot.shiro;

import java.io.IOException;
import java.net.CookieManager;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;

/** One person's browser: keeps cookies, follows redirects. */
final class Browser {

    private final Shop shop;
    private final HttpClient http = HttpClient.newBuilder()
            .cookieHandler(new CookieManager())
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    Browser(Shop shop) {
        this.shop = shop;
    }

    String open(String path) throws IOException, InterruptedException {
        return read(request(path).GET());
    }

    String press(String path, String... fields) throws IOException, InterruptedException {
        StringBuilder form = new StringBuilder();
        for (int i = 0; i < fields.length; i += 2) {
            form.append(i == 0 ? "" : "&").append(fields[i]).append('=')
                    .append(URLEncoder.encode(fields[i + 1], StandardCharsets.UTF_8));
        }
        return read(request(path).header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form.toString())));
    }

    String signIn(String name) throws IOException, InterruptedException {
        return press("/login", "username", name, "password", "pw");
    }

    /** Signs in as somebody else without signing out first, the way an application can do it in its own code. */
    String switchTo(String name) throws IOException, InterruptedException {
        return press("/switch", "username", name);
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create(shop.url(path))).header("Accept-Language", "ar-EG,ar;q=0.9");
    }

    private String read(HttpRequest.Builder request) throws IOException, InterruptedException {
        HttpResponse<String> response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
        return response.statusCode() == 200 ? response.body() : "status " + response.statusCode();
    }
}
