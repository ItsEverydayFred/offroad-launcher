# Offroad Launcher

A custom Android launcher for the CarTrimHome C12 (Unisoc **UIS7870**, Android 13, FYT) 14" head
unit in a 2025 Toyota 4Runner. Minimal / clean, offroad-oriented: a customizable widget home
screen, a persistent bottom taskbar, an inclinometer, and quick app switching.

This is **Phase 1 (v0.1)** — an installable launcher you can set as your Home app, no root required.

---

## What v0.1 does

- Installs as a selectable **Home / default launcher**
- **Home screen**: live clock/date, weather placeholder, onX ⇄ Google map tile, offroad
  **inclinometer** (pitch + roll + compass), scene presets, and app shortcuts
- **Persistent bottom taskbar**: app buttons (CarPlay/Radio/onX/YouTube/Music), media area
  (shown only when playing), voltage placeholder, clock
- **App drawer**: lists and launches every installed app; search included
- **Inclinometer** is driven by the unit's motion sensors (accelerometer + magnetometer). If the
  unit has no internal IMU, pitch/roll stay at 0 until an external tilt sensor is added (Phase 2).

## What's Phase 2 (needs system-app install and/or root)

- Taskbar that stays pinned **over CarPlay** (reserved space, not an overlay)
- **Live CAN vehicle data** (fuel range, temps, real voltage, TPMS) via the FYT `com.syu.canbus` layer
- Split-screen automation (CarPlay + a second app), ignition ACCON/ACCOFF behavior
- Real media session for now-playing, external IMU / TPMS sensor support

## Architecture

Kotlin `MainActivity` hosts a full-screen `WebView`. The UI lives in `app/src/main/assets`
(`index.html`, `app.css`, `app.js`) so the approved design is reused directly and is easy to
iterate. Native Android is bridged in (`window.Android`) for the things a web page can't do:
listing/launching installed apps, opening the Home-app settings, and streaming motion-sensor
data to the inclinometer.

```
app/src/main/
  AndroidManifest.xml         # HOME/DEFAULT intent-filter -> selectable as launcher
  java/.../MainActivity.kt    # WebView + JS bridge + sensors
  assets/index.html|app.css|app.js   # the UI
```

---

## Getting the installable APK

> Note: the APK is built in the cloud by GitHub Actions (or locally in Android Studio). You do not
> need to install any developer tools for Option A.

### Option A — GitHub Actions (recommended, zero tools to install)

1. Create a free GitHub account and a **new repository** (private is fine).
2. Upload the contents of this folder to the repo (drag-and-drop in the GitHub web UI, or
   `git push`). Make sure the `.github/workflows/build.yml` file is included.
3. The **Build APK** workflow runs automatically. When it finishes (~3–5 min), open the
   **Releases** page of your repo and download `app-debug.apk`.
   (You can also grab it from the workflow run's **Artifacts**.)

### Option B — Android Studio (one click)

1. Install [Android Studio](https://developer.android.com/studio) (free).
2. **Open** this folder. Let it sync (it downloads Gradle + the Android SDK automatically).
3. **Build ▸ Build Bundle(s)/APK(s) ▸ Build APK(s)**. The APK lands in
   `app/build/outputs/apk/debug/app-debug.apk`.

---

## Installing on the head unit

1. Copy `app-debug.apk` to a USB stick (FAT32) and plug it into the unit — or download it directly
   on the unit's browser.
2. Open the APK with a file manager and install (allow "install from unknown sources" if prompted).
3. Set it as Home: press Home, or go to **Settings ▸ Apps ▸ Default apps ▸ Home app**, and pick
   **Offroad Launcher**. (In the launcher, the ⚙ in the top-right opens this screen for you.)
4. To revert: **Settings ▸ Apps ▸ Default apps ▸ Home app** and choose the stock launcher again.
   Nothing is overwritten — the stock launcher stays installed.

---

## Customizing the dock / shortcut app packages

The dock and shortcut buttons map to best-guess package names in `app/src/main/assets/app.js`
(`DOCK` and `buildShortcuts`). If a button is dimmed, that app's package name is different on your
unit — open the app drawer, note the app, and update the `cands` list. (Full point-and-pick
customization is a Phase-2 UI task.)

## Versions

AGP 8.5.2 · Kotlin 1.9.24 · Gradle 8.7 · compileSdk 34 · minSdk 26 · targetSdk 34
