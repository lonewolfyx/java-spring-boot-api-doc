import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

// Run from the checkout directory after mvn clean verify. Only JDK 17+ is required.
public class CheckoutCheck {
    private static final String ORDERS = "http://127.0.0.1:19100/api/orders";
    private static final String STOCK = "http://127.0.0.1:19102/stock";
    private static final HttpClient HTTP = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(2)).build();
    private final Map<String, Process> services = new LinkedHashMap<>();
    private final Path directory;
    private final String profile;

    CheckoutCheck(Path directory, String profile) {
        this.directory = directory;
        this.profile = profile;
    }

    public static void main(String[] args) throws Exception {
        if (args.length > 1 || (args.length == 1 && !args[0].equals("nacos")))
            throw new IllegalArgumentException("Usage: java CheckoutCheck.java [nacos]");
        for (int port = 19100; port <= 19102; port++) {
            try (ServerSocket check = new ServerSocket()) {
                check.bind(new InetSocketAddress("127.0.0.1", port));
            }
        }
        Path directory = Files.createTempDirectory("checkout-test-");
        System.out.println("Logs and isolated data: " + directory);
        var check = new CheckoutCheck(directory, args.length == 0 ? "default" : "nacos");
        Runtime.getRuntime().addShutdownHook(new Thread(check::close));
        try {
            check.start("inventory", 19102);
            check.start("orders", 19101);
            check.start("gateway", 19100);
            check.verify();
        } finally {
            check.close();
        }
    }

    private void start(String service, int port) throws Exception {
        Path jar = Path.of(service, "target", service + "-1.0.0.jar").toAbsolutePath();
        if (!Files.exists(jar)) throw new IllegalStateException("Run mvn clean verify first");
        var app = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "java").toString(),
            "-jar", jar.toString(), "--spring.profiles.active=" + profile,
            "--spring.cloud.nacos.discovery.group=" + directory.getFileName())
            .directory(directory.toFile()).redirectErrorStream(true)
            .redirectOutput(ProcessBuilder.Redirect.appendTo(directory.resolve(service + ".log").toFile()))
            .start();
        services.put(service, app);
        long deadline = System.nanoTime() + Duration.ofSeconds(50).toNanos();
        while (app.isAlive() && System.nanoTime() < deadline) {
            try {
                if (get("http://127.0.0.1:" + port + "/actuator/health/readiness").statusCode() == 200)
                    return;
            } catch (java.io.IOException starting) {
                // The service has not bound its HTTP port yet.
            }
            Thread.sleep(400);
        }
        throw new IllegalStateException("Check " + service + ".log");
    }

    private static HttpResponse<String> get(String url) throws Exception {
        return HTTP.send(HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(5))
            .GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private static CompletableFuture<HttpResponse<String>> submit(String id, int quantity) {
        var request = HttpRequest.newBuilder(URI.create(ORDERS))
            .header("Content-Type", "application/json")
            .header("Idempotency-Key", id)
            .timeout(Duration.ofSeconds(12))
            .POST(HttpRequest.BodyPublishers.ofString("{\"quantity\":" + quantity + "}")).build();
        return HTTP.sendAsync(request, HttpResponse.BodyHandlers.ofString());
    }

    private static void expect(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    private static String awaitState(String id, String... expected) throws Exception {
        long deadline = System.nanoTime() + Duration.ofSeconds(60).toNanos();
        while (System.nanoTime() < deadline) {
            String body = get(ORDERS + "/" + id).body();
            for (String state : expected) {
                if (body.contains("\"state\":\"" + state + "\"")) return state;
            }
            Thread.sleep(300);
        }
        throw new AssertionError("Unexpected state for " + id + ": " + get(ORDERS + "/" + id).body());
    }

    private void verify() throws Exception {
        for (int i = 0; i < 40 && get(ORDERS).statusCode() != 200; i++) Thread.sleep(500);
        expect(get(STOCK).body().equals("10"), "initial stock");
        var duplicates = new ArrayList<CompletableFuture<HttpResponse<String>>>();
        for (int i = 0; i < 20; i++) duplicates.add(submit("same", 2));
        for (var reply : duplicates) expect(reply.get().statusCode() == 202, "duplicate status");
        awaitState("same", "CONFIRMED");
        expect(get(STOCK).body().equals("8"), "duplicate stock deduction");
        expect(submit("same", 3).get().statusCode() == 409, "conflict");
        expect(submit("invalid", 0).get().statusCode() == 400, "invalid quantity");
        expect(get(ORDERS + "/missing").statusCode() == 404, "missing order");
        System.out.println("PASS: 20 concurrent replays, conflict and validation");

        stop(services.get("inventory"));
        expect(submit("outage", 1).get().statusCode() == 202, "accept during outage");
        awaitState("outage", "PENDING");
        Thread.sleep(1500);
        start("inventory", 19102);
        awaitState("outage", "CONFIRMED");
        expect(get(STOCK).body().equals("7"), "recovery stock");
        System.out.println("PASS: inventory outage and recovery");

        var first = submit("race-a", 7);
        var second = submit("race-b", 7);
        expect(first.get().statusCode() == 202 && second.get().statusCode() == 202, "race accepted");
        String a = awaitState("race-a", "CONFIRMED", "REJECTED");
        String b = awaitState("race-b", "CONFIRMED", "REJECTED");
        expect(!a.equals(b) && get(STOCK).body().equals("0"), "stock conservation");
        System.out.println("PASS: one confirmed, one rejected, zero stock");
    }

    private static void stop(Process app) {
        if (!app.isAlive()) return;
        app.destroy();
        try {
            if (!app.waitFor(15, TimeUnit.SECONDS)) app.destroyForcibly().waitFor();
        } catch (InterruptedException interrupted) {
            app.destroyForcibly();
            Thread.currentThread().interrupt();
        }
    }

    private synchronized void close() {
        services.values().forEach(Process::destroy);
        services.values().forEach(CheckoutCheck::stop);
    }
}
