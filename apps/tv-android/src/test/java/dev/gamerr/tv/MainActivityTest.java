package dev.gamerr.tv;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assume.assumeTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.net.Uri;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.widget.EditText;
import android.widget.TextView;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowDialog;
import org.robolectric.shadows.ShadowMediaPlayer;

/** The oldest and the newest Android that the app is built for. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 36}, qualifiers = "w960dp-h540dp-land-television-xhdpi")
public class MainActivityTest {
    private static final String SERVER = "http://192.168.1.20:5173";
    private static final String OTHER = "http://192.168.1.30:5173";

    private static final String PUBLIC = "https://play.example.com";

    private ActivityController<MainActivity> controller;
    private Activity app;

    private void launch(List<String> onTheNetwork) {
        MainActivity.finder = patience -> onTheNetwork;
        controller = Robolectric.buildActivity(MainActivity.class).setup();
        app = controller.get();
    }

    /** Skips the test when the app is built without music. */
    private void launchWithMusic(List<String> onTheNetwork) throws Exception {
        launch(onTheNetwork);
        assumeTrue(Arrays.asList(app.getAssets().list("")).contains("music.mp3"));
        assertTrue(intro().isPlaying());
    }

    private void launchOpened() throws Exception {
        launch(List.of(SERVER));
        untilSearched();
        web().getWebViewClient().onPageFinished(web(), SERVER + "/");
    }

    @Before
    public void withoutAPublicServer() {
        MainActivity.publicServer = "";
        ShadowMediaPlayer.setMediaInfoProvider(source -> new ShadowMediaPlayer.MediaInfo(125_000, 0));
    }

    @After
    public void close() {
        if (controller != null) controller.pause().stop().destroy();
    }

    @Test
    public void opensTheOnlyServerByItself() throws Exception {
        launchOpened();
        assertEquals(SERVER + "/", shadowOf(web()).getLastLoadedUrl());
        assertEquals(View.VISIBLE, web().getVisibility());
        assertEquals(View.GONE, app.findViewById(R.id.start).getVisibility());
        assertTrue(shadowOf(web()).getLastEvaluatedJavascript().contains("keydown"));
    }

    @Test
    public void playsMusicFromTheStartUntilThePageTakesOver() throws Exception {
        launchWithMusic(List.of(SERVER));
        untilSearched();
        web().getWebViewClient().onPageFinished(web(), SERVER + "/");
        assertTrue(intro().isPlaying());
        intro().take();
        assertFalse(intro().isPlaying());
        // Back from another app, the page goes on with its own music.
        controller.pause().stop().start().resume();
        assertFalse(intro().isPlaying());
    }

    @Test
    public void stopsTheMusicWhenNobodyTakesOver() throws Exception {
        launchWithMusic(List.of(SERVER));
        untilSearched();
        web().getWebViewClient().onPageFinished(web(), SERVER + "/");
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(16));
        assertFalse(intro().isPlaying());
    }

    @Test
    public void isQuietInTheBackground() throws Exception {
        launchWithMusic(List.of());
        controller.pause().stop();
        assertFalse(intro().isPlaying());
        controller.start().resume();
        assertTrue(intro().isPlaying());
    }

    @Test
    public void tellsThePageItsVersion() {
        launch(List.of());
        String name = web().getSettings().getUserAgentString();
        assertTrue(name, name.endsWith(" GamerrTV/" + BuildConfig.VERSION_CODE));
    }

    @Test
    public void saysLongEnoughWhichServerIsOpen() throws Exception {
        launchOpened();
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(10));
        assertEquals("Connected to 192.168.1.20:5173", note());
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(3));
        assertEquals(View.GONE, app.findViewById(R.id.note).getVisibility());
    }

    @Test
    public void remembersTheServer() throws Exception {
        launchOpened();
        close();
        launch(List.of());
        assertEquals(SERVER + "/", shadowOf(web()).getLastLoadedUrl());
    }

    @Test
    public void opensThePublicServerOnlyAfterSearchingAtHome() throws Exception {
        MainActivity.publicServer = PUBLIC;
        launch(List.of());
        untilSearched();
        searchAgain();
        assertNull(shadowOf(web()).getLastLoadedUrl());
        searchAgain();
        assertEquals(PUBLIC + "/", shadowOf(web()).getLastLoadedUrl());
        web().getWebViewClient().onPageFinished(web(), PUBLIC + "/");
        assertEquals("Connected to the public server play.example.com", note());
        // The next start looks at home first again.
        close();
        launch(List.of(SERVER));
        untilSearched();
        assertEquals(SERVER + "/", shadowOf(web()).getLastLoadedUrl());
    }

    @Test
    public void prefersASlowServerAtHome() throws Exception {
        MainActivity.publicServer = PUBLIC;
        launch(List.of());
        untilSearched();
        searchAgain();
        MainActivity.finder = patience -> List.of(SERVER);
        searchAgain();
        assertEquals(SERVER + "/", shadowOf(web()).getLastLoadedUrl());
        web().getWebViewClient().onPageFinished(web(), SERVER + "/");
        assertEquals("Connected to 192.168.1.20:5173", note());
    }

    @Test
    public void opensThePublicServerWhenTheRememberedOneIsGone() throws Exception {
        launchOpened();
        close();
        MainActivity.publicServer = PUBLIC;
        launch(List.of());
        assertEquals(SERVER + "/", shadowOf(web()).getLastLoadedUrl());
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(16));
        untilSearched();
        searchAgain();
        searchAgain();
        assertEquals(PUBLIC + "/", shadowOf(web()).getLastLoadedUrl());
    }

    @Test
    public void goesOnLookingAtHomeWhenThePublicServerIsDown() throws Exception {
        MainActivity.publicServer = PUBLIC;
        launch(List.of());
        ((ViewGroup) app.findViewById(R.id.found)).getChildAt(0).performClick();
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(16));
        assertEquals(
                "No answer from the public server play.example.com",
                ((TextView) app.findViewById(R.id.status)).getText());
        MainActivity.finder = patience -> List.of(SERVER);
        searchAgain();
        assertEquals(SERVER + "/", shadowOf(web()).getLastLoadedUrl());
    }

    @Test
    public void doesNotCountSearchesWithoutANetwork() throws Exception {
        MainActivity.publicServer = PUBLIC;
        launch(null);
        untilSearched();
        for (int i = 0; i < 3; i++) searchAgain();
        assertNull(shadowOf(web()).getLastLoadedUrl());
    }

    @Test
    public void offersThePublicServerAtOnce() throws Exception {
        MainActivity.publicServer = PUBLIC;
        launch(List.of());
        View button = ((ViewGroup) app.findViewById(R.id.found)).getChildAt(0);
        assertFocused(button);
        button.performClick();
        assertEquals(PUBLIC + "/", shadowOf(web()).getLastLoadedUrl());
    }

    @Test
    public void letsPeopleChooseBetweenTwo() throws Exception {
        launch(List.of(SERVER, OTHER));
        untilSearched();
        assertNull(shadowOf(web()).getLastLoadedUrl());
        ViewGroup found = app.findViewById(R.id.found);
        assertEquals(2, found.getChildCount());
        assertFocused(found.getChildAt(0));
        found.getChildAt(1).performClick();
        assertEquals(OTHER + "/", shadowOf(web()).getLastLoadedUrl());
    }

    @Test
    public void opensATypedAddress() throws Exception {
        launch(List.of());
        EditText address = app.findViewById(R.id.address);
        address.setText("not an address");
        app.findViewById(R.id.connect).performClick();
        assertNull(shadowOf(web()).getLastLoadedUrl());
        address.setText("192.168.1.20");
        app.findViewById(R.id.connect).performClick();
        assertEquals(SERVER + "/", shadowOf(web()).getLastLoadedUrl());
    }

    @Test
    public void doesNotInterruptTyping() throws Exception {
        launch(List.of());
        ((EditText) app.findViewById(R.id.address)).setText("192.1");
        MainActivity.finder = patience -> List.of(SERVER);
        controller.pause().stop().start().resume();
        untilSearched();
        assertNull(shadowOf(web()).getLastLoadedUrl());
    }

    @Test
    public void asksForHelpWhenTheServerDoesNotAnswer() throws Exception {
        launch(List.of(SERVER));
        untilSearched();
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(16));
        assertEquals(View.VISIBLE, app.findViewById(R.id.form).getVisibility());
        assertEquals("No answer from 192.168.1.20:5173", ((TextView) app.findViewById(R.id.status)).getText());
        // The failed server is offered again, but is not opened again by itself.
        untilSearched();
        assertEquals(View.VISIBLE, app.findViewById(R.id.form).getVisibility());
        assertEquals(1, ((ViewGroup) app.findViewById(R.id.found)).getChildCount());
    }

    @Test
    public void followsAServerToItsNewAddress() throws Exception {
        launch(List.of(SERVER));
        untilSearched();
        MainActivity.finder = patience -> List.of(OTHER);
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(16));
        untilSearched();
        assertEquals(OTHER + "/", shadowOf(web()).getLastLoadedUrl());
    }

    @Test
    public void staysOnTheTvPage() throws Exception {
        launchOpened();
        assertTrue(web().getWebViewClient().shouldOverrideUrlLoading(web(), request(SERVER + "/play")));
        assertFalse(web().getWebViewClient().shouldOverrideUrlLoading(web(), request(SERVER + "/")));
    }

    @Test
    public void asksBeforeLeavingAMatch() throws Exception {
        launchOpened();
        app.onBackPressed();
        assertFalse(app.isFinishing());
        AlertDialog dialog = (AlertDialog) ShadowDialog.getLatestDialog();
        assertFocused(dialog.getButton(DialogInterface.BUTTON_POSITIVE));
        assertEquals("Connected to 192.168.1.20:5173", shadowOf(dialog).getMessage().toString());
        dialog.getButton(DialogInterface.BUTTON_NEUTRAL).performClick();
        shadowOf(Looper.getMainLooper()).idle();
        // Someone who wants another server is not sent straight back to the same one.
        untilSearched();
        assertEquals(View.VISIBLE, app.findViewById(R.id.form).getVisibility());
        app.onBackPressed();
        assertTrue(app.isFinishing());
    }

    @Test
    public void survivesACrashOfThePage() throws Exception {
        launchOpened();
        WebView broken = web();
        assertTrue(broken.getWebViewClient().onRenderProcessGone(broken, null));
        assertTrue(shadowOf(broken).wasDestroyCalled());
        assertEquals(View.VISIBLE, app.findViewById(R.id.form).getVisibility());
        app.findViewById(R.id.connect).performClick();
        assertEquals(SERVER + "/", shadowOf(web()).getLastLoadedUrl());
    }

    @Test
    public void readsTheChromiumVersion() {
        assertEquals(87, MainActivity.chromium("Mozilla/5.0 (Linux; Android 9) Chrome/87.0.4280.141 Safari/537.36"));
        assertEquals(94, MainActivity.chromium("something else"));
    }

    private Intro intro() {
        return controller.get().intro;
    }

    private String note() {
        TextView note = app.findViewById(R.id.note);
        assertEquals(View.VISIBLE, note.getVisibility());
        return note.getText().toString();
    }

    private WebView web() {
        return (WebView) ((ViewGroup) app.findViewById(R.id.root)).getChildAt(0);
    }

    /** The search runs on its own thread and then posts what it found. */
    private void untilSearched() throws InterruptedException {
        Thread.sleep(200);
        shadowOf(Looper.getMainLooper()).idle();
    }

    /** The search waits three seconds on the real clock before it looks again. */
    private void searchAgain() throws InterruptedException {
        Thread.sleep(3000);
        shadowOf(Looper.getMainLooper()).idle();
    }

    /** Newer simulated devices start in touch mode, where buttons take no focus. A TV has no touch mode. */
    private static void assertFocused(View view) {
        if (!view.isInTouchMode()) assertTrue(view.isFocused());
    }

    private static WebResourceRequest request(String url) {
        return new WebResourceRequest() {
            @Override
            public Uri getUrl() {
                return Uri.parse(url);
            }

            @Override
            public boolean isForMainFrame() {
                return true;
            }

            @Override
            public boolean isRedirect() {
                return false;
            }

            @Override
            public boolean hasGesture() {
                return false;
            }

            @Override
            public String getMethod() {
                return "GET";
            }

            @Override
            public Map<String, String> getRequestHeaders() {
                return Map.of();
            }
        };
    }
}
