package com.polydrugai.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

val NavyBackground = Color(0xFF050B18)
val NavySidebar = Color(0xFF081124)
val NavySurface = Color(0xFF0B1528)
val NavyInput = Color(0xFF070F20)
val BorderSubtle = Color(0xFF1A2B4C)
val BorderCyan = Color(0x6622D3EE)

val CyanAccent = Color(0xFF22D3EE)
val BlueAccent = Color(0xFF3B82F6)
val VioletAccent = Color(0xFF8B5CF6)
val VioletBright = Color(0xFFA855F7)

val WhiteText = Color(0xFFF8FAFC)
val SecondaryText = Color(0xFFCBD5E1)
val MutedText = Color(0xFF94A3B8)
val AmberWarning = Color(0xFFF59E0B)
val EmeraldSuccess = Color(0xFF10B981)
val RoseDanger = Color(0xFFF43F5E)

val CtaGradientBrush = Brush.horizontalGradient(
    colors = listOf(CyanAccent, BlueAccent, VioletAccent)
)

val ActiveNavBrush = Brush.horizontalGradient(
    colors = listOf(Color(0x3806B6D4), Color(0x2D3B82F6), Color(0x2D8B5CF6))
)

private val PolyDrugDarkColors = darkColorScheme(
    primary = CyanAccent,
    onPrimary = NavyBackground,
    secondary = VioletAccent,
    onSecondary = WhiteText,
    background = NavyBackground,
    onBackground = WhiteText,
    surface = NavySurface,
    onSurface = WhiteText,
    surfaceVariant = NavyInput,
    onSurfaceVariant = MutedText,
    outline = BorderSubtle
)

@Composable
fun PolyDrugAITheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = PolyDrugDarkColors,
        content = content
    )
}
