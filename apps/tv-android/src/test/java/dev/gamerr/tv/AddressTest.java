package dev.gamerr.tv;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class AddressTest {
    @Test
    public void completesHomeAddresses() {
        assertEquals("http://192.168.1.20:5173", Address.parse(" 192.168.1.20 "));
        assertEquals("http://192.168.1.20:8080", Address.parse("192.168.1.20:8080"));
        assertEquals("http://laptop.local:5173", Address.parse("Laptop.local"));
        assertEquals("http://laptop:5173", Address.parse("laptop/play"));
    }

    @Test
    public void usesHttpsForPublicNames() {
        assertEquals("https://play.example.com", Address.parse("play.example.com"));
    }

    @Test
    public void keepsWhatWasTypedInFull() {
        assertEquals("http://192.168.1.20", Address.parse("http://192.168.1.20"));
        assertEquals("https://play.example.com:444", Address.parse("HTTPS://play.example.com:444/x?y"));
    }

    @Test
    public void refusesEverythingElse() {
        for (String bad : new String[] {"", "two words", "file:///etc/hosts", "javascript://x", "http://", "a@b.com", ":5173"})
            assertNull(bad, Address.parse(bad));
    }

    @Test
    public void knowsTheTvPage() {
        String server = "http://192.168.1.20:5173";
        assertTrue(Address.isTvPage(server, server + "/"));
        assertTrue(Address.isTvPage(server, server + "/?game=papercut-rally"));
        assertFalse(Address.isTvPage(server, server + "/play"));
        assertFalse(Address.isTvPage(server, "http://192.168.1.21:5173/"));
        assertFalse(Address.isTvPage(server, "about:blank"));
    }
}
