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

    // Reecrit le MP4 de l enregistreur en MP4 standard (sans reencoder)
    private fun remuxMp4(data: ByteArray): ByteArray {
      val src = File(cacheDir, "rec-in.mp4")
      val dst = File(cacheDir, "rec-out.mp4")
      val ex = android.media.MediaExtractor()
      var mux: android.media.MediaMuxer? = null
      return try {
        src.writeBytes(data)
        ex.setDataSource(src.absolutePath)
        val out = android.media.MediaMuxer(dst.absolutePath, android.media.MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        mux = out
        val tracks = HashMap<Int, Int>()
        for (i in 0 until ex.trackCount) {
          tracks[i] = out.addTrack(ex.getTrackFormat(i))
          ex.selectTrack(i)
        }
        out.start()
        val buf = java.nio.ByteBuffer.allocate(4 * 1024 * 1024)
        val info = android.media.MediaCodec.BufferInfo()
        while (true) {
          val size = ex.readSampleData(buf, 0)
          if (size < 0) break
          val key = (ex.sampleFlags and android.media.MediaExtractor.SAMPLE_FLAG_SYNC) != 0
          info.set(0, size, ex.sampleTime, if (key) android.media.MediaCodec.BUFFER_FLAG_KEY_FRAME else 0)
          out.writeSampleData(tracks.getValue(ex.sampleTrackIndex), buf, info)
          ex.advance()
        }
        out.stop()
        dst.readBytes()
      } catch (_: Exception) {
        data
      } finally {
        try { mux?.release() } catch (_: Exception) {}
        ex.release()
        src.delete()
        dst.delete()
      }
    }

    @JavascriptInterface
    fun saveFile(fileName: String, mime: String, b64Data: String): Boolean {
      return try {
        val raw = Base64.decode(b64Data, Base64.DEFAULT)
        val bytes = if (mime == "video/mp4") remuxMp4(raw) else raw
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
  private var fileCb: android.webkit.ValueCallback<Array<android.net.Uri>>? = null

  override fun onActivityResult(requestCode: Int, resultCode: Int, data: android.content.Intent?) {
    super.onActivityResult(requestCode, resultCode, data)
    if (requestCode != 77) return
    fileCb?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
    fileCb = null
  }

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
    web.webChromeClient = object : WebChromeClient() {
      override fun onShowFileChooser(v: WebView, cb: android.webkit.ValueCallback<Array<android.net.Uri>>, params: WebChromeClient.FileChooserParams): Boolean {
        fileCb?.onReceiveValue(null)
        fileCb = cb
        return try {
          startActivityForResult(params.createIntent(), 77)
          true
        } catch (_: Exception) {
          fileCb = null
          false
        }
      }
    }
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
