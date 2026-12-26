package com.ds.studio

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentValues
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import java.io.File

class MainActivity : Activity() {
  inner class ExportBridge {
    @JavascriptInterface
    fun readSampleB64(fileName: String): String {
      return try {
        val safe = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "")
        val f = File(File(filesDir, "ds/samples"), safe)
        if (!f.exists() || !f.isFile) return ""
        Base64.encodeToString(f.readBytes(), Base64.NO_WRAP)
      } catch (_: Exception) {
        ""
      }
    }

    @JavascriptInterface
    fun saveFile(fileName: String, mime: String, b64Data: String): Boolean {
      return try {
        val bytes = Base64.decode(b64Data, Base64.DEFAULT)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          val vals = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, fileName)
            put(MediaStore.Downloads.MIME_TYPE, mime)
            put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
          }
          val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, vals)
            ?: return false
          contentResolver.openOutputStream(uri)?.use { it.write(bytes) } ?: return false
        } else {
          val dl = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
          dl.mkdirs()
          val outF = File(dl, fileName)
          outF.writeBytes(bytes)
          android.media.MediaScannerConnection.scanFile(this@MainActivity, arrayOf(outF.absolutePath), arrayOf(mime), null)
        }
        runOnUiThread {
          Toast.makeText(this@MainActivity, "Exporte: Download/$fileName", Toast.LENGTH_LONG).show()
        }
        true
      } catch (e: Exception) {
        runOnUiThread {
          Toast.makeText(this@MainActivity, "Erreur export: ${e.message}", Toast.LENGTH_LONG).show()
        }
        false
      }
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val dir = File(filesDir, "ds")
    dir.mkdirs()
    fun copyAssetDir(assetPath: String, targetDir: File) {
      targetDir.mkdirs()
      val items = assets.list(assetPath) ?: return
      for (name in items) {
        val childAsset = "$assetPath/$name"
        val sub = assets.list(childAsset)
        if (!sub.isNullOrEmpty()) {
          copyAssetDir(childAsset, File(targetDir, name))
        } else {
          try {
            assets.open(childAsset).use { inp ->
              File(targetDir, name).outputStream().use { inp.copyTo(it) }
            }
          } catch (_: Exception) {}
        }
      }
    }
    copyAssetDir("ds", dir)
    val web = WebView(this)
    web.webViewClient = WebViewClient()
    web.webChromeClient = WebChromeClient()
    web.settings.javaScriptEnabled = true
    web.settings.domStorageEnabled = true
    web.settings.allowFileAccess = true
    web.settings.mediaPlaybackRequiresUserGesture = false
    web.addJavascriptInterface(ExportBridge(), "AndroidExport")
    web.settings.cacheMode = android.webkit.WebSettings.LOAD_NO_CACHE
    web.clearCache(true)
    web.loadUrl("file://${File(dir, "index.html").absolutePath}?v=${System.currentTimeMillis()}")
    setContentView(web)
  }
}
