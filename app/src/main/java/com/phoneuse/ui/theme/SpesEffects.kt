package com.phoneuse.ui.theme
import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
private val tagRx = Regex("(?:label|summary|title|detail|tool|action|name)=([^,)]+)")
private fun cleanStep(raw: String) = (tagRx.find(raw)?.groupValues?.get(1)?.trim() ?: raw.substringBefore("(")).replace("\"", "").uppercase().take(16)
@Composable
fun SpesBackdrop(running: Boolean, steps: List<String> = emptyList()) {
  if (!running && steps.isEmpty()) return
  val ts = rememberInfiniteTransition("h").animateFloat(0f, 1f, infiniteRepeatable(tween(2200, easing = LinearEasing)), "p")
  val tp = remember { Paint(1).apply { color = 0x66FFFFFF; textSize = 23f; typeface = Typeface.MONOSPACE } }
  val bp = remember { Paint(1).apply { color = -0x1000000; textSize = 17f; typeface = Typeface.DEFAULT_BOLD } }
  val list = remember(steps) { steps.takeLast(6).map(::cleanStep) }
  Canvas(Modifier.fillMaxSize()) {
    val p = ts.value; val w = size.width; val h = size.height
    val pts = List(list.size) { i -> Offset(w * (if (i % 2 == 0) 0.66f else 0.72f), h * (0.14f + i * 0.115f)) }
    for (i in 0 until pts.size - 1) drawLine(Color.White.copy(alpha = 0.22f), pts[i], pts[i + 1], 1.3f)
    pts.forEachIndexed { i, pt ->
      val last = i == pts.lastIndex && running
      drawRect(Color(0x5508080A), Offset(pt.x, pt.y - 16f), Size(250f, 44f))
      drawRect(Color.White.copy(alpha = if (last) 0.45f else 0.2f), Offset(pt.x, pt.y - 16f), Size(250f, 44f), style = Stroke(1.2f))
      drawRect(Color.White.copy(alpha = 0.7f), Offset(pt.x, pt.y - 32f), Size(54f, 16f))
      drawContext.canvas.nativeCanvas.drawText("0${i + 1}", pt.x + 8f, pt.y - 19f, bp)
      drawContext.canvas.nativeCanvas.drawText(list[i], pt.x + 10f, pt.y + 13f, tp)
    }
    if (running) {
      val c = Offset(w - 64f, h - 180f)
      drawCircle(Color.White.copy(alpha = 0.14f + 0.18f * p), 26f + 10f * p, c, style = Stroke(1.5f))
      drawCircle(Color.White.copy(alpha = 0.35f), 14f, c, style = Stroke(1.8f))
    }
  }
}
