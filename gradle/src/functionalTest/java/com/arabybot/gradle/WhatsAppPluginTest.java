package com.arabybot.gradle;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.stream.Stream;
import org.gradle.testkit.runner.GradleRunner;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/** Real builds on several versions of Gradle, against a stand-in for ArabyBot's API. */
class WhatsAppPluginTest {

    private static final String KEY = "abk_test1234567890";
    private static final String BUILD = """
            import com.arabybot.gradle.WhatsAppMessage
            plugins { id 'java-library'; id 'com.arabybot.whatsapp' }
            version = '2.4'
            whatsapp {
                to = ['+20 100 123 4567', '966501234567']
                template = 'build_result'
                api = 'API'
            }
            tasks.register('hello') { doLast { println 'hello' } }
            tasks.register('broken') { doLast { throw new GradleException('Tests failed: 3 of "120"') } }
            tasks.register('tell', WhatsAppMessage) {
                to = ['201001234567']
                language = 'ar'
                variables = ["Release $version is live", '  تم النشر\\nبنجاح ', '']
            }
            tasks.register('say', WhatsAppMessage) { text = 'Release is "live"' }
            """;

    @TempDir Path project;
    private HttpServer server;
    private final List<String> got = Collections.synchronizedList(new ArrayList<>());
    private final Queue<Integer> answers = new ConcurrentLinkedQueue<>();

    static Stream<String> versions() {
        return Stream.of(System.getProperty("gradleVersions").split(","));
    }

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            got.add(exchange.getRequestURI().getPath() + " " + exchange.getRequestHeaders().getFirst("Authorization") + " " + body);
            Integer planned = answers.poll();
            int status = planned == null ? 200 : planned;
            byte[] answer = (status == 200 ? "{\"success\":true}" : "{\"error_code\":\"template_not_found\",\"message_en\":\"No such template\"}").getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(status, answer.length);
            exchange.getResponseBody().write(answer);
            exchange.close();
        });
        server.start();
        write("settings.gradle", "rootProject.name = 'shop'");
        build(BUILD);
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    @ParameterizedTest
    @MethodSource("versions")
    void aFailedBuildWritesOnceToEachPhone(String version) {
        for (int i = 1; i <= 2; i++) { // the second time from the configuration cache
            String output = run(version, "broken").buildAndFail().getOutput();
            assertEquals(2 * i, got.size(), output);
            assertEquals(i == 2, output.contains("Reusing configuration cache"), output);
            assertTrue(output.contains("WhatsApp: the result went to 2 phones"), output);
            assertFalse(output.contains(KEY));
        }
        String first = got.get(0);
        assertTrue(first.startsWith("/v1/messages/template Bearer " + KEY + " {\"to\":\"201001234567\""), first);
        assertTrue(first.contains("\"template\":\"build_result\",\"language\":\"en\",\"variables\":[\"BUILD FAILED: shop\",\"build.gradle line 10: Execution failed for task ':broken'"), first);
        assertTrue(first.contains("Tests failed: 3 of \\\"120\\\"\"]}"), first);
        assertTrue(got.get(1).contains("\"to\":\"966501234567\""));
    }

    @ParameterizedTest
    @MethodSource("versions")
    void aMistakeInTheCodeIsToldToo(String version) throws IOException {
        write("src/main/java/com/example/Shop.java", "package com.example; class Shop { int a = \"b\"; }");
        String output = run(version, "build").buildAndFail().getOutput();
        assertEquals(2, got.size(), output);
        assertTrue(got.get(0).contains("Execution failed for task ':compileJava'. Compilation failed"), got.get(0));
    }

    @ParameterizedTest
    @MethodSource("versions")
    void aGoodBuildIsSilentUnlessAsked(String version) throws IOException {
        run(version, "hello").build();
        assertEquals(0, got.size());
        build(BUILD.replace("api = 'API'", "api = 'API'\n on = 'always'"));
        run(version, "hello").build();
        assertTrue(got.get(0).contains("[\"BUILD SUCCESSFUL: shop\",\"No errors\"]"), got.toString());
    }

    @ParameterizedTest
    @MethodSource("versions")
    void withoutAKeyALaptopStaysSilent(String version) {
        String output = GradleRunner.create().withProjectDir(project.toFile()).withPluginClasspath().withGradleVersion(version)
                .withArguments("broken").buildAndFail().getOutput();
        assertEquals(0, got.size());
        assertFalse(output.contains("WhatsApp"), output);
        output = GradleRunner.create().withProjectDir(project.toFile()).withPluginClasspath().withGradleVersion(version)
                .withArguments("tell").buildAndFail().getOutput();
        assertTrue(output.contains("no send key. Set the environment variable ARABYBOT_SEND_KEY"), output);
    }

    @ParameterizedTest
    @MethodSource("versions")
    void aTaskSendsATemplateOrAText(String version) {
        String output = run(version, "tell", "say").build().getOutput();
        assertTrue(output.contains("WhatsApp message sent to 1 phone"), output);
        assertEquals(3, got.size());
        assertTrue(got.stream().anyMatch(m -> m.contains("\"language\":\"ar\",\"variables\":[\"Release 2.4 is live\",\"تم النشر بنجاح\",\"-\"]")), got.toString());
        assertTrue(got.stream().anyMatch(m -> m.startsWith("/v1/messages/text") && m.contains("\"text\":\"Release is \\\"live\\\"\"")), got.toString());
    }

    @ParameterizedTest
    @MethodSource("versions")
    void aRefusedMessageIsExplained(String version) {
        answers.addAll(List.of(404, 404));
        String output = run(version, "broken").buildAndFail().getOutput();
        assertTrue(output.contains("WhatsApp: the result was not sent. ...4567: template_not_found: No such template"), output);
        got.clear();
        answers.addAll(List.of(503, 200));
        run(version, "tell").build();
        assertEquals(2, got.size());
        assertEquals(got.get(0), got.get(1), "both tries carry one reference");
        assertEquals(0, new ArrayDeque<>(answers).size());
    }

    private GradleRunner run(String version, String... arguments) {
        List<String> all = new ArrayList<>(List.of(arguments));
        all.addAll(List.of("-ParabybotSendKey=" + KEY, "--configuration-cache", "--warning-mode=fail"));
        return GradleRunner.create().withProjectDir(project.toFile()).withPluginClasspath().withGradleVersion(version).withArguments(all);
    }

    private void build(String text) throws IOException {
        write("build.gradle", text.replace("'API'", "'http://127.0.0.1:" + server.getAddress().getPort() + "/v1'"));
    }

    private void write(String name, String text) throws IOException {
        Path file = project.resolve(name);
        Files.createDirectories(file.getParent());
        Files.writeString(file, text);
    }
}
