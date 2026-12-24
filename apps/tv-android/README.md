# Revansh for Android TV and Google TV

These TVs have no browser, so this app shows the TV page of a Revansh server full screen. The games, the lobby and the phones are the same as everywhere else, and a new game needs no new app.

## Use it

1. Start Revansh on a computer: `pnpm build && pnpm start`.
2. Open the app on a TV that uses the same network. It finds the server by itself, and remembers it.

The app picks a server in this order:

1. The one it used last, unless that was the public one.
2. The only one on the home network.
3. The public one, after three searches at home have found nothing. A button opens it at once. An app built without one goes on searching.

With two servers at home, the app shows a screen to choose one or type an address. It shows for some seconds which server it opened. Back on the remote says so too, asks before it leaves a match, and leads to that screen.

## Build it

You need JDK 21 and the Android SDK with platform 36. [Android Studio](https://developer.android.com/studio) brings both: open this folder. From a terminal, set `ANDROID_HOME`, then:

```sh
./gradlew build          # app, tests and lint
./gradlew installDebug   # onto a TV that adb is connected to
```

To connect adb, open Settings, Device Preferences, About on the TV and press OK on "Build" seven times. In the new Developer options, turn on network debugging. Then:

```sh
adb connect <address of the TV>     # allow it on the TV
adb install -r build/outputs/apk/debug/gamerr-tv-debug.apk
```

The repository names no public server. To build one in, put its address into `~/.gradle/gradle.properties` on your computer, which wins over the empty value in this folder:

```properties
gamerr.publicServer=https://play.example.com
```

## Release it

A server offers the app for download, see [docs/hosting.md](../../docs/hosting.md#offer-the-android-tv-app). TVs only install a signed app, and only update it to one with the same key.

Once, on the computer that builds the app:

1. Make a key. The folder `local/` is ignored by git, and the key never goes into the repository or onto a server. Keep a second copy of the file and the password, for example in a password manager: without them nobody can update the app any more, and everybody has to uninstall it first.

   ```sh
   mkdir -p local/tv-app
   keytool -genkeypair -keystore local/tv-app/release.jks -alias revansh -keyalg RSA -keysize 4096 -validity 20000
   ```

2. Write `local/tv-app/release.properties`:

   ```properties
   password=...
   # The public server that the app falls back to. Leave it out if there is none.
   publicServer=https://play.example.com
   # The folder that another computer hands out, for scp. Leave it out if the server runs here.
   copyTo=user@192.168.1.20:/path/to/app
   ```

For each new version:

1. Raise `versionCode` and `versionName` in `build.gradle.kts`. The page compares `versionCode` to tell people about a new version.
2. Run `pnpm release-app`. It builds, tests and signs the app, puts it into `local/app`, and copies it to the other server if there is one. No restart is needed.
3. Check that `/app.json` of the server answers the new version.

Nobody has decided on a store yet.

## What to know

- It has run on one real TV device, an Nvidia Shield. An emulated Android 16 TV without hardware acceleration runs everything except the page itself: its web engine crashes there, even on an empty page.
- The app is one activity in plain Java and ships no libraries.
- `Finder` asks all 253 neighbours of the TV for `/address` on port 5173. Networks larger than that need a typed address.
- The page needs Chromium 94. Android updates the web engine through the Play Store, so an old TV can still have a new one. The app says so when it is too old.
- Plain `http` is allowed, because a server at home has no certificate. Public names without `http://` are opened with `https`.
- It targets Android 16. From target 37 on, the app must [ask for permission](https://developer.android.com/privacy-and-security/local-network-permission) to reach the home network.
- The app adds `GamerrTV/` and its `versionCode` to the browser name. By that the page knows it.
- To look inside the page, open `chrome://inspect` in Chrome on a computer with adb. This works for debug builds.
