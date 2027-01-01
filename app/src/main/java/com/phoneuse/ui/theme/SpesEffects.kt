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
  val ts = rememberInfiniteTransition("s").animateFloat(0f, 6.283f, infiniteRepeatable(tween(11000, easing = LinearEasing)), "t")
  Canvas(Modifier.fillMaxSize()) {
    val t = ts.value; val w = size.width; val h = size.height
    drawRect(Brush.radialGradient(listOf(Color(0x2CDC143C), Color(0x12DC143C), Color.Transparent), Offset(w * 0.96f, h * 0.02f), maxOf(w, h) * 0.7f))
    for (i in 0 until 22) {
      val x = w * (((i * 73 % 100) / 100f) * 0.46f + 0.52f) + sin(t + i) * 8f
      val y = h * (((i * 41 % 100) / 100f) * 0.32f + 0.02f) + cos(t * 1.1f + i) * 8f
      val s = 3.2f + (i % 4) * 1.3f
      val a = 0.2f + 0.42f * ((sin(t * 1.4f + i) + 1f) * 0.5f)
      drawRoundRect(Color(0xFFE11D48).copy(alpha = a), Offset(x, y), Size(s, s), CornerRadius(2f, 2f))
    }
    if (running) {
      val g = Color(0x75DC143C)
      drawRect(Brush.verticalGradient(listOf(Color.Transparent, g), h * 0.75f, h))
      drawRect(Brush.horizontalGradient(listOf(g, Color.Transparent), 0f, w * 0.12f), Offset(0f, h * 0.5f), Size(w * 0.12f, h * 0.5f))
      drawRect(Brush.horizontalGradient(listOf(Color.Transparent, g), w * 0.88f, w), Offset(w * 0.88f, h * 0.5f), Size(w * 0.12f, h * 0.5f))
    }
  }
}
