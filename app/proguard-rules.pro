# Keep the JS bridge methods callable from WebView
-keepclassmembers class com.offroad.launcher.** {
    @android.webkit.JavascriptInterface <methods>;
}
