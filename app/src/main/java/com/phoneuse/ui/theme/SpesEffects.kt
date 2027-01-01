package com.phoneuse.ui.theme
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import kotlin.math.*
@Composable
fun SpesBackdrop(running: Boolean) {
  val inf = rememberInfiniteTransition(label = "spes")
  val t by inf.animateFloat(0f, 6.28318f, infiniteRepeatable(tween(9000, easing = LinearEasing)), label = "t")
  Canvas(Modifier.fillMaxSize()) {
    val w = size.width; val h = size.height
    drawRect(Brush.radialGradient(listOf(Color(0x38DC143C), Color.Transparent), Offset(w * 0.92f, h * 0.04f), w * 0.55f))
    for (i in 0 until 24) {
      val sx = ((i * 73 % 100) / 100f) * 0.48f + 0.50f
      val sy = ((i * 41 % 100) / 100f) * 0.34f + 0.01f
      val x = w * sx + sin(t + i) * 9f
      val y = h * sy + cos(t * 1.2f + i) * 9f
      val s = 3.5f + (i % 4) * 1.4f
      val a = 0.25f + 0.45f * ((sin(t * 1.5f + i) + 1f) * 0.5f)
      drawRoundRect(Color(0xFFE11D48).copy(alpha = a), Offset(x, y), Size(s, s), CornerRadius(2f, 2f))
    }
    if (running) {
      val g = Color(0x85DC143C)
      drawRect(Brush.verticalGradient(listOf(Color.Transparent, g), h * 0.72f, h))
      drawRect(Brush.horizontalGradient(listOf(g, Color.Transparent), 0f, w * 0.14f), Offset(0f, h * 0.45f), Size(w * 0.14f, h * 0.55f))
      drawRect(Brush.horizontalGradient(listOf(Color.Transparent, g), w * 0.86f, w), Offset(w * 0.86f, h * 0.45f), Size(w * 0.14f, h * 0.55f))
    }
  }
}
