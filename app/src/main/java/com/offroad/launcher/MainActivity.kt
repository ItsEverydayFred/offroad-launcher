package com.offroad.launcher

import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.roundToInt

/**
 * Offroad Launcher — Phase 1 (v0.1)
 *
 * A WebView-hosted launcher. The UI lives in app/src/main/assets (index.html / app.css / app.js)
 * so it can reuse the approved design and be iterated quickly. Native Android is bridged in for the
 * things a web page can't do on its own: listing & launching installed apps, and reading the
 * unit's motion sensors to drive the inclinometer.
 *
 * Set as the default Home app after install:  Settings > Apps > Default apps > Home app.
 */
class MainActivity : AppCompatActivity(), SensorEventListener {

    private lateinit var webView: WebView
    private var sensorManager: SensorManager? = null
    private var accelerometer: Sensor? = null
    private var magnetometer: Sensor? = null

    private val gravity = FloatArray(3)
    private val geomagnetic = FloatArray(3)
    private var haveGravity = false
    private var haveGeo = false
    private var lastPushMs = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setFlags(
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        )

        webView = WebView(this)
        setContentView(webView)
        hideSystemBars()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            cacheMode = android.webkit.WebSettings.LOAD_NO_CACHE
            textZoom = 100
        }
        webView.setBackgroundColor(0xFF0D0F11.toInt())
        webView.addJavascriptInterface(Bridge(), "Android")
        webView.loadUrl("file:///android_asset/index.html")

        sensorManager = getSystemService(SENSOR_SERVICE) as? SensorManager
        accelerometer = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        magnetometer = sensorManager?.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD)
    }

    private fun hideSystemBars() {
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility =
            (View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_FULLSCREEN)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    override fun onResume() {
        super.onResume()
        accelerometer?.let { sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_UI) }
        magnetometer?.let { sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_UI) }
    }

    override fun onPause() {
        super.onPause()
        sensorManager?.unregisterListener(this)
    }

    // Staying on Home: don't exit on back.
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() { /* no-op: this is the Home screen */ }

    // ---- Sensors -> inclinometer ----
    override fun onSensorChanged(event: SensorEvent) {
        when (event.sensor.type) {
            Sensor.TYPE_ACCELEROMETER -> { System.arraycopy(event.values, 0, gravity, 0, 3); haveGravity = true }
            Sensor.TYPE_MAGNETIC_FIELD -> { System.arraycopy(event.values, 0, geomagnetic, 0, 3); haveGeo = true }
        }
        if (!haveGravity || !haveGeo) return
        val now = System.currentTimeMillis()
        if (now - lastPushMs < 120) return // throttle ~8 Hz
        lastPushMs = now

        val r = FloatArray(9)
        val i = FloatArray(9)
        if (SensorManager.getRotationMatrix(r, i, gravity, geomagnetic)) {
            val orientation = FloatArray(3)
            SensorManager.getOrientation(r, orientation)
            val azimuth = ((Math.toDegrees(orientation[0].toDouble()) + 360) % 360)
            val pitch = Math.toDegrees(orientation[1].toDouble())
            val roll = Math.toDegrees(orientation[2].toDouble())
            val js = "window.OL && OL.onSensor(${pitch.roundToInt()}, ${roll.roundToInt()}, ${azimuth.roundToInt()});"
            webView.post { webView.evaluateJavascript(js, null) }
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}

    // ---- JS bridge ----
    inner class Bridge {
        /** Returns installed launchable apps as a JSON array of {label, pkg}. */
        @JavascriptInterface
        fun getApps(): String {
            val pm = packageManager
            val intent = Intent(Intent.ACTION_MAIN, null).addCategory(Intent.CATEGORY_LAUNCHER)
            val acts = pm.queryIntentActivities(intent, 0)
            val list = acts.mapNotNull { ri ->
                val pkg = ri.activityInfo.packageName
                if (pkg == packageName) return@mapNotNull null
                val label = ri.loadLabel(pm)?.toString() ?: pkg
                Pair(label, pkg)
            }.distinctBy { it.second }.sortedBy { it.first.lowercase() }

            val arr = JSONArray()
            for ((label, pkg) in list) {
                arr.put(JSONObject().put("label", label).put("pkg", pkg))
            }
            return arr.toString()
        }

        /** Launch an app by package name. Returns true if launched. */
        @JavascriptInterface
        fun launch(pkg: String): Boolean {
            return try {
                val i = packageManager.getLaunchIntentForPackage(pkg)
                if (i != null) { i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(i); true } else false
            } catch (e: Exception) { false }
        }

        /** Open the system "Home app" picker so the user can set this launcher as default. */
        @JavascriptInterface
        fun openHomeSettings() {
            try { startActivity(Intent(Settings.ACTION_HOME_SETTINGS)) }
            catch (e: Exception) {
                try { startActivity(Intent(Settings.ACTION_SETTINGS)) } catch (_: Exception) {}
            }
        }

        /** True if a package is installed (used to hide dock buttons for missing apps). */
        @JavascriptInterface
        fun isInstalled(pkg: String): Boolean {
            return try { packageManager.getLaunchIntentForPackage(pkg) != null } catch (e: Exception) { false }
        }
    }
}
