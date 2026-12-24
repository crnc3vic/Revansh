package dev.gamerr.tv;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;

/** The address of a Gamerr server, such as http://192.168.1.20:5173. */
final class Address {
    /** The port that the server uses unless someone changes it. */
    static final int PORT = 5173;

    private Address() {}

    /** Completes what a person typed with a remote. Returns null when it cannot be an address. */
    static String parse(String typed) {
        String text = typed.trim();
        boolean bare = !text.contains("://");
        try {
            URI uri = new URI(bare ? "http://" + text : text);
            String host = uri.getHost();
            String scheme = uri.getScheme().toLowerCase(Locale.ROOT);
            if (host == null || uri.getUserInfo() != null) return null;
            if (!scheme.equals("http") && !scheme.equals("https")) return null;
            int port = uri.getPort();
            if (bare) {
                boolean home = isHome(host);
                if (!home) scheme = "https";
                else if (port == -1) port = PORT;
            }
            return scheme + "://" + host.toLowerCase(Locale.ROOT) + (port == -1 ? "" : ":" + port);
        } catch (URISyntaxException e) {
            return null;
        }
    }

    /** True for the TV page itself. Everything else, such as the phone page, stays off the TV. */
    static boolean isTvPage(String server, String url) {
        try {
            URI uri = new URI(url);
            String path = uri.getPath();
            return server.equals(parse(url)) && (path == null || path.isEmpty() || path.equals("/"));
        } catch (URISyntaxException e) {
            return false;
        }
    }

    static String withoutScheme(String server) {
        return server.substring(server.indexOf("://") + 3);
    }

    /** Numbers, single names and .local names belong to a home network, where nothing has a certificate. */
    private static boolean isHome(String host) {
        return !host.contains(".") || host.endsWith(".local") || host.matches("[0-9.]+");
    }
}
