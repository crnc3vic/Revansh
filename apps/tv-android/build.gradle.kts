plugins {
    id("com.android.application") version "9.5.3"
}

android {
    namespace = "dev.gamerr.tv"
    compileSdk = 36

    defaultConfig {
        applicationId = "dev.gamerr.tv"
        minSdk = 26
        // From 37 on, Android asks people for permission before an app may reach the home network.
        targetSdk = 36
        versionCode = 6
        versionName = "0.5.0"
        buildConfigField("String", "PUBLIC_SERVER", "\"${providers.gradleProperty("gamerr.publicServer").get()}\"")
    }

    // Set by tools/release-app.mjs. Without a key, the release is not signed and no TV installs it. See README.md.
    val keystore = providers.environmentVariable("GAMERR_KEYSTORE").orNull
    if (keystore != null) {
        val password = providers.environmentVariable("GAMERR_KEYSTORE_PASSWORD").get()
        buildTypes.getByName("release").signingConfig = signingConfigs.create("release") {
            storeFile = file(keystore)
            storePassword = password
            keyAlias = "revansh"
            keyPassword = password
        }
    }

    // Music for the start, if there is a file. The server hands the page the same one.
    sourceSets.getByName("main").assets.directories.add("../../local/app/music")

    // Plain Java. Kotlin would put its library into the app.
    enableKotlin = false

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    testOptions {
        unitTests.isIncludeAndroidResources = true
    }

    lint {
        warningsAsErrors = true
        // These three change with the calendar, not with our code.
        disable += listOf("GradleDependency", "AndroidGradlePluginVersion", "OldTargetApi")
        // The app has no backup, and a TV uses only the two sizes of the banner that exist.
        disable += listOf("DataExtractionRules", "IconMissingDensityFolder")
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
    // Runs the real activity on a computer, without a TV or an emulator.
    testImplementation("org.robolectric:robolectric:4.18.1")
}
