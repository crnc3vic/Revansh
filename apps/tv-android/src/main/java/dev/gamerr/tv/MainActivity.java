package dev.gamerr.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;
import java.util.List;
import java.util.function.IntFunction;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Shows the TV page of a Gamerr server: the one used last, else one on the home network, else the public one.
 * Until one is open, it shows a screen to choose.
 */
public final class MainActivity extends Activity {
    /** The same oldest version as the build target in apps/web/vite.config.ts. */
    private static final int OLDEST_CHROMIUM = 94;
    /** Longest wait for the first sign of a page, and then for the rest of it. */
    private static final int ANSWER_MS = 15_000;
    private static final int LOAD_MS = 60_000;
    /** The page draws its lobby a few seconds after it has loaded. The note must still be there to read. */
    private static final int NOTE_MS = 12_000;
    /** The page takes over the music once it has its own. After this long it does not, as on an older server. */
    private static final int TAKE_OVER_MS = 15_000;
    private static final int SEARCH_PAUSE_MS = 3000;
    /** So many searches must find nothing at home before the public server opens by itself. */
    private static final int SEARCHES_AT_HOME = 3;
    private static final int FIRST_PATIENCE_MS = 600;
    private static final int MOST_PATIENCE_MS = 5000;
    private static final String SERVER = "server";

    /** Tests replace this, so that they do not search a real network. */
    static IntFunction<List<String>> finder = Finder::search;
    /** Empty when there is none. Tests replace this too. */
    static String publicServer = BuildConfig.PUBLIC_SERVER;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable tooSlow = () -> fail(R.string.no_answer);
    private final Runnable hideNote = () -> findViewById(R.id.note).setVisibility(View.GONE);

    final Intro intro = new Intro(this);
    private final Runnable stopIntro = intro::stop;

    private SharedPreferences store;
    private ViewGroup root;
    private WebView web;
    private View start;
    private View form;
    private TextView status;
    private TextView note;
    private ViewGroup foundList;
    private EditText address;

    /** The server that is open, being opened, or that failed last. */
    private String server = "";
    private boolean opening;
    private List<String> found = List.of();
    /** What the app put in the address field, to tell it from what a person typed. */
    private String filledIn = "";
    /** False after a person asked to choose a server. */
    private boolean openByItself = true;
    private volatile boolean visible;
    private volatile int searchTicket;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.main);
        store = getPreferences(MODE_PRIVATE);
        root = findViewById(R.id.root);
        start = findViewById(R.id.start);
        form = findViewById(R.id.form);
        status = findViewById(R.id.status);
        note = findViewById(R.id.note);
        foundList = findViewById(R.id.found);
        address = findViewById(R.id.address);
        findViewById(R.id.connect).setOnClickListener(v -> connect());
        address.setOnEditorActionListener((v, action, event) -> {
            if (action != EditorInfo.IME_ACTION_GO) return false;
            connect();
            return true;
        });
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher()
                    .registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        addWebView();

        int chromium = chromium(web.getSettings().getUserAgentString());
        String saved = store.getString(SERVER, "");
        if (chromium < OLDEST_CHROMIUM) status.setText(getString(R.string.too_old, String.valueOf(chromium)));
        else if (saved.isEmpty()) showStart(getString(R.string.searching));
        else open(saved);
    }

    @Override
    protected void onStart() {
        super.onStart();
        visible = true;
        web.onResume();
        web.resumeTimers();
        if (start.getVisibility() == View.VISIBLE) playIntro();
        if (opening) open(server);
        else search();
    }

    @Override
    protected void onStop() {
        super.onStop();
        visible = false;
        handler.removeCallbacks(tooSlow);
        intro.stop();
        web.onPause();
        web.pauseTimers();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        web.destroy();
    }

    /** Android 12 and older. Newer versions call back() directly. */
    @Override
    @SuppressLint("GestureBackNavigation")
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        back();
    }

    private void back() {
        if (start.getVisibility() == View.VISIBLE) {
            finish();
            return;
        }
        // One press by accident must not end a match for the whole sofa.
        new AlertDialog.Builder(this)
                .setTitle(R.string.leave_title)
                .setMessage(getString(R.string.connected, name(server)))
                .setPositiveButton(R.string.leave_no, null)
                .setNeutralButton(R.string.leave_change, (d, which) -> {
                    openByItself = false;
                    web.loadUrl("about:blank");
                    showStart(getString(R.string.searching));
                })
                .setNegativeButton(R.string.leave_yes, (d, which) -> finish())
                .show()
                .getButton(AlertDialog.BUTTON_POSITIVE)
                .requestFocus();
    }

    private void connect() {
        String typed = Address.parse(address.getText().toString());
        if (typed == null) status.setText(R.string.not_an_address);
        else open(typed);
    }

    private void open(String target) {
        server = target;
        opening = true;
        searchTicket++;
        form.setVisibility(View.GONE);
        status.setText(getString(R.string.opening, name(target)));
        giveUpAfter(ANSWER_MS);
        web.loadUrl(target + "/");
    }

    private void giveUpAfter(int ms) {
        handler.removeCallbacks(tooSlow);
        handler.postDelayed(tooSlow, ms);
    }

    private void opened() {
        opening = false;
        openByItself = true;
        handler.removeCallbacks(tooSlow);
        // The public server is not remembered, so that the next start looks at home first.
        if (!server.equals(publicServer)) store.edit().putString(SERVER, server).apply();
        note.setText(getString(R.string.connected, name(server)));
        note.setVisibility(View.VISIBLE);
        handler.postDelayed(hideNote, NOTE_MS);
        handler.postDelayed(stopIntro, TAKE_OVER_MS);
        start.setVisibility(View.GONE);
        web.setVisibility(View.VISIBLE);
        web.requestFocus();
    }

    private void fail(int message) {
        web.stopLoading();
        showStart(getString(message, name(server)));
    }

    /** How the screen calls a server, so that people can tell the public one from their own. */
    private String name(String one) {
        String address = Address.withoutScheme(one);
        return one.equals(publicServer) ? getString(R.string.public_server, address) : address;
    }

    private void showStart(String message) {
        opening = false;
        handler.removeCallbacks(tooSlow);
        handler.removeCallbacks(hideNote);
        note.setVisibility(View.GONE);
        web.setVisibility(View.INVISIBLE);
        start.setVisibility(View.VISIBLE);
        form.setVisibility(View.VISIBLE);
        status.setText(message);
        if (visible) playIntro();
        filledIn = server.isEmpty() ? "" : Address.withoutScheme(server);
        address.setText(filledIn);
        showFound(List.of());
        // Whoever does not want to wait for the search presses OK.
        if (publicServer.isEmpty()) address.requestFocus();
        else foundList.getChildAt(0).requestFocus();
        search();
    }

    private void playIntro() {
        handler.removeCallbacks(stopIntro);
        intro.play();
    }

    /** Looks for servers until one is opened or the app is left. */
    private void search() {
        if (!visible || form.getVisibility() != View.VISIBLE) return;
        int ticket = ++searchTicket;
        new Thread(() -> {
            // A good network answers at once. Each new try gives a slow TV or network more time.
            int patience = FIRST_PATIENCE_MS;
            int nothing = 0;
            while (visible && ticket == searchTicket) {
                List<String> servers = finder.apply(patience);
                // Without a network, nobody was asked: neither the patience nor the count goes on.
                if (servers != null) {
                    patience = Math.min(patience * 2, MOST_PATIENCE_MS);
                    nothing = servers.isEmpty() ? nothing + 1 : 0;
                }
                boolean noneAtHome = nothing >= SEARCHES_AT_HOME;
                handler.post(() -> {
                    if (visible && ticket == searchTicket) searched(servers == null ? List.of() : servers, noneAtHome);
                });
                try {
                    Thread.sleep(SEARCH_PAUSE_MS);
                } catch (InterruptedException e) {
                    return;
                }
            }
        }).start();
    }

    private void searched(List<String> servers, boolean noneAtHome) {
        boolean typing = !address.getText().toString().equals(filledIn);
        // The server that just failed waits for a person. Otherwise a broken one would be opened forever.
        if (servers.size() == 1 && openByItself && !typing && !servers.get(0).equals(server)) {
            open(servers.get(0));
            return;
        }
        if (noneAtHome && openByItself && !typing && !publicServer.isEmpty() && !publicServer.equals(server)) {
            open(publicServer);
            return;
        }
        if (servers.equals(found)) return;
        showFound(servers);
        // Posted, because the very first answer can come before the window is on the screen.
        if (!servers.isEmpty() && !typing) foundList.post(foundList.getChildAt(0)::requestFocus);
    }

    private void showFound(List<String> servers) {
        found = servers;
        foundList.removeAllViews();
        for (String one : servers) offer(one);
        if (!publicServer.isEmpty()) offer(publicServer);
    }

    private void offer(String one) {
        Button button = (Button) LayoutInflater.from(this).inflate(R.layout.found, foundList, false);
        button.setText(getString(R.string.play_on, name(one)));
        button.setOnClickListener(v -> open(one));
        foundList.addView(button);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void addWebView() {
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setVisibility(View.INVISIBLE);
        web.setKeepScreenOn(true);
        web.setWebViewClient(new Client());
        web.addJavascriptInterface(intro, "revanshIntro");
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // The page tells people when the server hands out a newer app.
        settings.setUserAgentString(settings.getUserAgentString() + " GamerrTV/" + BuildConfig.VERSION_CODE);
        // The page has its own fixed sizes. The system's text size would break them.
        settings.setTextZoom(100);
        boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(debuggable);
        root.addView(web, 0);
    }

    /** The Chromium version in a browser name, or the oldest good one when it is not there. */
    static int chromium(String userAgent) {
        Matcher version = Pattern.compile("Chrome/(\\d+)").matcher(userAgent == null ? "" : userAgent);
        return version.find() ? Integer.parseInt(version.group(1)) : OLDEST_CHROMIUM;
    }

    private final class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            // The page sends small touch screens to the phone page, and some TV boxes look like one.
            return request.isForMainFrame()
                    && !request.isRedirect()
                    && !Address.isTvPage(server, request.getUrl().toString());
        }

        @Override
        public void onPageCommitVisible(WebView view, String url) {
            if (opening) giveUpAfter(LOAD_MS);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            if (opening) opened();
            // The page starts its sound at the first key. Here sound is allowed from the start.
            view.evaluateJavascript("dispatchEvent(new KeyboardEvent('keydown'))", null);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) fail(R.string.no_answer);
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame()) fail(R.string.no_game);
        }

        @Override
        public void onReceivedSslError(WebView view, SslErrorHandler ssl, SslError error) {
            ssl.cancel();
            fail(R.string.bad_certificate);
        }

        /** The page used too much memory or crashed. Without this, Android would close the app. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            root.removeView(view);
            view.destroy();
            addWebView();
            showStart(getString(R.string.stopped));
            return true;
        }
    }
}
