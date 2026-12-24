package dev.gamerr.tv;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.Test;

public class FinderTest {
    @Test
    public void asksEveryNeighbourButItself() throws Exception {
        List<String> hosts = Finder.neighbours(InetAddress.getByName("192.168.1.20"));
        assertEquals(253, hosts.size());
        assertTrue(hosts.contains("192.168.1.1"));
        assertTrue(hosts.contains("192.168.1.254"));
        assertFalse(hosts.contains("192.168.1.20"));
    }

    @Test
    public void keepsOnlyGamerrServers() throws Exception {
        try (ServerSocket gamerr = answer("{\"local\":\"192.168.1.20\"}");
                ServerSocket offline = answer("{\"local\":null}");
                ServerSocket otherVite = answer("<!doctype html><title>Something else</title>");
                ServerSocket closed = new ServerSocket(0)) {
            closed.close();
            List<String> found = Finder.answering(List.of(url(closed), url(otherVite), url(gamerr), url(offline)), 2000);
            assertEquals(List.of(url(gamerr), url(offline)), found);
        }
    }

    private static String url(ServerSocket socket) {
        return "http://127.0.0.1:" + socket.getLocalPort();
    }

    private static ServerSocket answer(String body) throws IOException {
        ServerSocket server = new ServerSocket(0);
        Thread thread = new Thread(() -> {
            try (Socket client = server.accept()) {
                client.getInputStream().read(new byte[2000]);
                String head = "HTTP/1.1 200 OK\r\nConnection: close\r\nContent-Length: " + body.length() + "\r\n\r\n";
                client.getOutputStream().write((head + body).getBytes(StandardCharsets.UTF_8));
            } catch (IOException e) {
                // The test is over.
            }
        });
        thread.setDaemon(true);
        thread.start();
        return server;
    }
}
