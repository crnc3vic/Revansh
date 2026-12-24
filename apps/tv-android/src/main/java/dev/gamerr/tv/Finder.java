package dev.gamerr.tv;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.regex.Pattern;

/** Finds Gamerr servers on the home network by asking every neighbour, so nobody types an address with a remote. */
final class Finder {
    private static final int AT_ONCE = 64;
    /** What the server answers at /address. */
    private static final Pattern ANSWER = Pattern.compile("\\s*\\{\\s*\"local\"\\s*:\\s*(null|\"[0-9.]+\")\\s*\\}\\s*");

    private Finder() {}

    /**
     * Waits up to `patience` milliseconds for each neighbour. Returns null when there is no home network
     * to search, such as right after the TV wakes up. Do not call it on the main thread.
     */
    static List<String> search(int patience) {
        List<String> servers = new ArrayList<>();
        try {
            for (NetworkInterface network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!network.isUp() || network.isLoopback() || network.isPointToPoint()) continue;
                for (InetAddress own : Collections.list(network.getInetAddresses())) {
                    if (own instanceof Inet4Address && own.isSiteLocalAddress()) {
                        for (String host : neighbours(own)) servers.add("http://" + host + ":" + Address.PORT);
                    }
                }
            }
        } catch (IOException e) {
            // No network yet. The caller asks again.
        }
        return servers.isEmpty() ? null : answering(servers, patience);
    }

    /** The other addresses that share the first three numbers. That covers nearly every home router. */
    static List<String> neighbours(InetAddress own) {
        String address = own.getHostAddress();
        String start = address.substring(0, address.lastIndexOf('.') + 1);
        List<String> hosts = new ArrayList<>();
        for (int i = 1; i < 255; i++) if (!address.equals(start + i)) hosts.add(start + i);
        return hosts;
    }

    /** Keeps the servers that are Gamerr, in the same order. */
    static List<String> answering(List<String> servers, int patience) {
        ExecutorService pool = Executors.newFixedThreadPool(AT_ONCE);
        try {
            List<Future<Boolean>> answers = new ArrayList<>();
            for (String server : servers) answers.add(pool.submit(() -> isGamerr(server, patience)));
            List<String> found = new ArrayList<>();
            for (int i = 0; i < servers.size(); i++) if (answers.get(i).get()) found.add(servers.get(i));
            return found;
        } catch (Exception e) {
            return List.of();
        } finally {
            pool.shutdownNow();
        }
    }

    private static boolean isGamerr(String server, int patience) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(server + "/address").openConnection();
            connection.setConnectTimeout(patience);
            connection.setReadTimeout(patience);
            connection.setInstanceFollowRedirects(false);
            if (connection.getResponseCode() != 200) return false;
            try (InputStream in = connection.getInputStream()) {
                byte[] start = new byte[200];
                int length = 0;
                int read;
                while (length < start.length && (read = in.read(start, length, start.length - length)) > 0) length += read;
                return ANSWER.matcher(new String(start, 0, length, StandardCharsets.UTF_8)).matches();
            }
        } catch (IOException e) {
            return false;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }
}
