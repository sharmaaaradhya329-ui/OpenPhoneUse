package com.phoneuse.ui.chat
import android.annotation.SuppressLint
import android.graphics.Color
import android.webkit.*
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import com.phoneuse.chat.MessageRole
import org.json.*
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun SpesWebChat(vm: ChatViewModel, onDrawer: () -> Unit, onSkydive: () -> Unit) {
  val msgs by vm.messages.collectAsState()
  val run by vm.running.collectAsState()
  val st by vm.streamingText.collectAsState()
  var wv by remember { mutableStateOf<WebView?>(null) }
  var ok by remember { mutableStateOf(false) }
  LaunchedEffect(ok, msgs, st, run) {
    if (!ok) return@LaunchedEffect
    val arr = JSONArray()
    msgs.forEach { m ->
      val r = if (m.role == MessageRole.USER) "user" else "spes"
      arr.put(JSONObject().put("role", r).put("text", m.text))
    }
    val js = "window.spesRender&&window.spesRender($arr,${JSONObject.quote(st)},$run)"
    wv?.evaluateJavascript(js, null)
  }
  AndroidView(modifier = Modifier.fillMaxSize(), factory = { ctx ->
    WebView(ctx).apply {
      setBackgroundColor(Color.BLACK)
      settings.javaScriptEnabled = true
      settings.domStorageEnabled = true; settings.allowFileAccess = true
      webViewClient = object : WebViewClient() {
        override fun onPageFinished(v: WebView, u: String) { ok = true }
      }
      addJavascriptInterface(object {
        @JavascriptInterface fun send(t: String) { post { vm.send(t) } }
        @JavascriptInterface fun stop() { post { vm.stop() } }
        @JavascriptInterface fun openDrawer() { post { onDrawer() } }
        @JavascriptInterface fun openSkydive() { post { onSkydive() } }
      }, "NativeBridge")
      loadUrl("file:///android_asset/spes/index.html")
      wv = this
    }
  })
}
