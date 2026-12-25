package com.ds.studio

import android.annotation.SuppressLint
import android.app.Activity
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.File

class MainActivity : Activity() {
  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val dir = File(filesDir, "ds")
    dir.mkdirs()
    assets.list("ds")?.forEach { name ->
      assets.open("ds/$name").use { inp -> File(dir, name).outputStream().use { inp.copyTo(it) } }
    }
    val web = WebView(this)
    web.webViewClient = WebViewClient()
    web.webChromeClient = WebChromeClient()
    web.settings.javaScriptEnabled = true
    web.settings.domStorageEnabled = true
    web.settings.allowFileAccess = true
    web.settings.mediaPlaybackRequiresUserGesture = false
    web.loadUrl("file://${File(dir, "index.html").absolutePath}")
    setContentView(web)
  }
}
