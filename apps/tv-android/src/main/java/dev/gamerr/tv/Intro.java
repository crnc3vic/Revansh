package dev.gamerr.tv;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.webkit.JavascriptInterface;
import java.io.IOException;

/**
 * Plays music from the moment the app opens. The page has the same file and goes on where this stops.
 * The page calls from a thread of its own, so every method is synchronized. An app built without a file is quiet.
 */
final class Intro {
    /** As loud as the page plays it in the lobby. */
    private static final float VOLUME = 0.41f;

    private final Context context;
    private MediaPlayer player;

    Intro(Context context) {
        this.context = context;
    }

    synchronized void play() {
        if (player != null) return;
        player = new MediaPlayer();
        try (AssetFileDescriptor file = context.getAssets().openFd("music.mp3")) {
            player.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_GAME)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build());
            player.setDataSource(file);
            player.setLooping(true);
            player.setVolume(VOLUME, VOLUME);
            player.prepare();
            player.start();
        } catch (IOException | RuntimeException e) {
            stop();
        }
    }

    synchronized void stop() {
        if (player == null) return;
        player.release();
        player = null;
    }

    synchronized boolean isPlaying() {
        return player != null;
    }

    /** The page calls this when its own music is ready. Stops this one and returns the seconds it has played. */
    @JavascriptInterface
    public synchronized double take() {
        if (player == null) return 0;
        double seconds = player.getCurrentPosition() / 1000.0;
        stop();
        return seconds;
    }
}
