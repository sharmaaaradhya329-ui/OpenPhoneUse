package com.phoneuse.ui.theme
import android.graphics.Paint
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import kotlin.math.*
private val tagRx = Regex("(?:label|summary|title|detail|tool|action|name)=([^,)]+)")
private fun cleanStep(raw: String): String {
  val m = tagRx.find(raw)?.groupValues?.get(1)?.trim() ?: raw.substringBefore("(")
  return m.replace("\"", "").take(18)
}
@Composable
fun SpesBackdrop(running: Boolean, steps: List<String> = emptyList()) {
  if (!running && steps.isEmpty()) return
  val ts = rememberInfiniteTransition("s").animateFloat(0f, 1f, infiniteRepeatable(tween(2400, easing = LinearEasing)), "p")
  val paint = remember { Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x55FFFFFF; textSize = 26f } }
  val list = remember(steps) { steps.takeLast(8).map(::cleanStep) }
  Canvas(Modifier.fillMaxSize()) {
    val p = ts.value; val w = size.width; val h = size.height
    val n = list.size.coerceAtLeast(1)
    val pts = List(n) { i ->
      val x = w * (if (i % 2 == 0) 0.74f else 0.83f)
      val y = h * (0.16f + (i.toFloat() / maxOf(n, 6)) * 0.62f)
      Offset(x, y)
    }
    for (i in 0 until pts.size - 1) drawLine(Color.White.copy(alpha = 0.18f), pts[i], pts[i + 1], 1.4f)
    if (running && pts.size >= 2) {
      val a = pts[pts.size - 2]; val b = pts.last()
      drawCircle(Color.White.copy(alpha = 0.45f), 3f, Offset(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p))
    }
    pts.forEachIndexed { i, pt ->
      val last = i == pts.lastIndex && running
      drawCircle(Color.White.copy(alpha = if (last) 0.5f else 0.25f), if (last) 4.5f else 3f, pt)
      list.getOrNull(i)?.let { drawContext.canvas.nativeCanvas.drawText(it, pt.x + 12f, pt.y + 8f, paint) }
    }
  }
}
