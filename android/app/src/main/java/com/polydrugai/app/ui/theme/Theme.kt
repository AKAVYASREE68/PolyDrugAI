package com.polydrugai.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

enum class ThemePreference {
    DARK,
    LIGHT,
    SYSTEM
}

@Immutable
data class PolyDrugPalette(
    val isDark: Boolean,
    val background: Color,
    val sidebar: Color,
    val surface: Color,
    val input: Color,
    val borderSubtle: Color,
    val borderAccent: Color,
    val primaryText: Color,
    val secondaryText: Color,
    val mutedText: Color,
    val gridLine: Color,
    val tealAccent: Color,
    val cyanAccent: Color,
    val violetAccent: Color,
    val emeraldSuccess: Color,
    val amberWarning: Color,
    val roseDanger: Color
)

private val DarkPalette = PolyDrugPalette(
    isDark = true,
    background = Color(0xFF030812),
    sidebar = Color(0xFF081124),
    surface = Color(0xFF0A1629),
    input = Color(0xFF060E1F),
    borderSubtle = Color(0xFF1A2B4C),
    borderAccent = Color(0x662DD4BF),
    primaryText = Color(0xFFF8FAFC),
    secondaryText = Color(0xFFCBD5E1),
    mutedText = Color(0xFF94A3B8),
    gridLine = Color(0xFF1E293B),
    tealAccent = Color(0xFF14B8A6),
    cyanAccent = Color(0xFF22D3EE),
    violetAccent = Color(0xFF8B5CF6),
    emeraldSuccess = Color(0xFF10B981),
    amberWarning = Color(0xFFF59E0B),
    roseDanger = Color(0xFFF43F5E)
)

private val LightPalette = PolyDrugPalette(
    isDark = false,
    background = Color(0xFFF3F7FA),
    sidebar = Color(0xFFFFFFFF),
    surface = Color(0xFFFFFFFF),
    input = Color(0xFFF8FAFC),
    borderSubtle = Color(0xFFCBD5E1),
    borderAccent = Color(0x880D9488),
    primaryText = Color(0xFF0F172A),
    secondaryText = Color(0xFF334155),
    mutedText = Color(0xFF64748B),
    gridLine = Color(0xFFE2E8F0),
    tealAccent = Color(0xFF0D9488),
    cyanAccent = Color(0xFF0284C7),
    violetAccent = Color(0xFF7C3AED),
    emeraldSuccess = Color(0xFF059669),
    amberWarning = Color(0xFFD97706),
    roseDanger = Color(0xFFE11D48)
)

val LocalPolyDrugPalette = staticCompositionLocalOf { DarkPalette }

val NavyBackground = Color(0xFF030812)
val NavySidebar = Color(0xFF081124)
val NavySurface = Color(0xFF0A1629)
val NavyInput = Color(0xFF060E1F)
val BorderSubtle = Color(0xFF1A2B4C)
val BorderCyan = Color(0x662DD4BF)

val TealAccent = Color(0xFF14B8A6)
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
    colors = listOf(TealAccent, CyanAccent, VioletAccent)
)

val ActiveNavBrush = Brush.horizontalGradient(
    colors = listOf(Color(0x3810B981), Color(0x2D06B6D4), Color(0x2D8B5CF6))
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

private val PolyDrugLightColors = lightColorScheme(
    primary = Color(0xFF0D9488),
    onPrimary = Color.White,
    secondary = Color(0xFF7C3AED),
    onSecondary = Color.White,
    background = Color(0xFFF3F7FA),
    onBackground = Color(0xFF0F172A),
    surface = Color.White,
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFF8FAFC),
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFFCBD5E1)
)

@Composable
fun PolyDrugAITheme(
    themePreference: ThemePreference = ThemePreference.DARK,
    content: @Composable () -> Unit
) {
    val useDark = when (themePreference) {
        ThemePreference.DARK -> true
        ThemePreference.LIGHT -> false
        ThemePreference.SYSTEM -> isSystemInDarkTheme()
    }
    val palette = if (useDark) DarkPalette else LightPalette
    val colorScheme = if (useDark) PolyDrugDarkColors else PolyDrugLightColors

    CompositionLocalProvider(LocalPolyDrugPalette provides palette) {
        MaterialTheme(
            colorScheme = colorScheme,
            content = content
        )
    }
}
