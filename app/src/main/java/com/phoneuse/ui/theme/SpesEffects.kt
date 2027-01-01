package com.phoneuse.ui.theme
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import kotlin.math.*
@Composable
fun SpesBackdrop(running: Boolean) {
  val ts = rememberInfiniteTransition("s").animateFloat(0f, 6.283f, infiniteRepeatable(tween(14000, easing = LinearEasing)), "t")
  val act = animateFloatAsState(if (running) 1f else 0f, tween(450), label = "a")
  Canvas(Modifier.fillMaxSize()) {
    val t = ts.value; val a = act.value; val w = size.width; val h = size.height
    val pts = Array(20) { i ->
      val x = w * (((i * 67 + 19) % 92 + 4) / 100f) + sin(t + i) * (18f + 18f * a)
      val y = h * (((i * 43 + 11) % 88 + 6) / 100f) + cos(t * 1.2f + i) * (18f + 18f * a)
      Offset(x, y)
    }
    val md = minOf(w, h) * (0.24f + 0.14f * a)
    for (i in pts.indices) {
      for (j in i + 1 until pts.size) {
        val d = hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)
        if (d < md) {
          val k = (1f - d / md) * (0.12f + 0.36f * a)
          drawLine(Color.White.copy(alpha = k), pts[i], pts[j], 0.9f + 0.8f * a)
          if (a > 0.05f) {
            val u = ((t * 0.8f + i * 0.37f + j * 0.21f) % 1f + 1f) % 1f
            drawCircle(Color.White.copy(alpha = (k * 1.7f).coerceAtMost(0.95f)), 2.4f, Offset(pts[i].x + (pts[j].x - pts[i].x) * u, pts[i].y + (pts[j].y - pts[i].y) * u))
          }
        }
      }
      drawCircle(Color.White.copy(alpha = 0.18f + 0.45f * a), 2.2f + 1.4f * a, pts[i])
    }
  }
}
