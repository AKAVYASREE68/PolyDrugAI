package com.polydrugai.app.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.ui.theme.BlueAccent
import com.polydrugai.app.ui.theme.CtaGradientBrush
import com.polydrugai.app.ui.theme.CyanAccent
import com.polydrugai.app.ui.theme.LocalPolyDrugPalette
import com.polydrugai.app.ui.theme.TealAccent
import com.polydrugai.app.ui.theme.ThemePreference
import com.polydrugai.app.ui.theme.VioletAccent
import com.polydrugai.app.ui.theme.VioletBright
import com.polydrugai.app.ui.theme.WhiteText
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun PolyDrugLogoMark(
    modifier: Modifier = Modifier,
    size: Dp = 48.dp
) {
    val palette = LocalPolyDrugPalette.current
    Canvas(modifier = modifier.size(size)) {
        val cx = this.size.width / 2f
        val cy = this.size.height / 2f
        val r = this.size.minDimension * 0.42f

        val hexPath = Path()
        for (i in 0 until 6) {
            val angle = Math.toRadians((60 * i - 90).toDouble())
            val x = cx + (r * cos(angle)).toFloat()
            val y = cy + (r * sin(angle)).toFloat()
            if (i == 0) hexPath.moveTo(x, y) else hexPath.lineTo(x, y)
        }
        hexPath.close()

        drawPath(
            path = hexPath,
            brush = Brush.linearGradient(listOf(TealAccent, CyanAccent, VioletAccent)),
            style = Stroke(width = 4.5f, cap = StrokeCap.Round)
        )

        val nodes = listOf(
            Offset(cx, cy - r * 0.56f),
            Offset(cx + r * 0.52f, cy - r * 0.22f),
            Offset(cx + r * 0.34f, cy + r * 0.46f),
            Offset(cx - r * 0.36f, cy + r * 0.42f),
            Offset(cx - r * 0.52f, cy - r * 0.22f)
        )
        for (i in nodes.indices) {
            val a = nodes[i]
            val b = nodes[(i + 1) % nodes.size]
            drawLine(color = TealAccent.copy(alpha = 0.8f), start = a, end = b, strokeWidth = 3f)
        }
        nodes.forEachIndexed { idx, pt ->
            val nodeColor = when (idx % 3) {
                0 -> TealAccent
                1 -> BlueAccent
                else -> VioletBright
            }
            drawCircle(color = nodeColor, radius = this.size.minDimension * 0.065f, center = pt)
        }
        drawCircle(color = palette.primaryText, radius = this.size.minDimension * 0.055f, center = Offset(cx, cy))
    }
}

@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    borderColor: Color? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val palette = LocalPolyDrugPalette.current
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = palette.surface),
        border = BorderStroke(1.dp, borderColor ?: palette.borderSubtle)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            content = content
        )
    }
}

@Composable
fun GradientButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        contentPadding = PaddingValues(0.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color.Transparent,
            disabledContainerColor = Color(0xFF1E293B)
        ),
        shape = RoundedCornerShape(12.dp),
        modifier = modifier.height(48.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
                .background(
                    brush = if (enabled) CtaGradientBrush else Brush.horizontalGradient(
                        listOf(Color(0xFF475569), Color(0xFF475569))
                    ),
                    shape = RoundedCornerShape(12.dp)
                ),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = text,
                color = WhiteText,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp
            )
        }
    }
}

@Composable
fun SegmentedTabBar(
    tabs: List<Pair<String, String>>,
    selectedId: String,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
    tagPrefix: String = "seg"
) {
    val palette = LocalPolyDrugPalette.current
    Row(
        modifier = modifier
            .fillMaxWidth()
            .background(palette.input, RoundedCornerShape(12.dp))
            .padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        tabs.forEach { (id, label) ->
            val selected = id == selectedId
            Box(
                modifier = Modifier
                    .weight(1f)
                    .testTag("${tagPrefix}_$id")
                    .clip(RoundedCornerShape(10.dp))
                    .then(
                        if (selected) Modifier.background(CtaGradientBrush)
                        else Modifier
                    )
                    .clickable { onSelect(id) }
                    .padding(vertical = 10.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = label,
                    color = if (selected) WhiteText else palette.mutedText,
                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                    fontSize = 12.sp
                )
            }
        }
    }
}

@Composable
fun ThemeSelectorBar(
    selected: ThemePreference,
    onSelect: (ThemePreference) -> Unit
) {
    SegmentedTabBar(
        tabs = listOf(
            ThemePreference.DARK.name to "Dark",
            ThemePreference.LIGHT.name to "Light",
            ThemePreference.SYSTEM.name to "System"
        ),
        selectedId = selected.name,
        onSelect = { id ->
            ThemePreference.entries.firstOrNull { it.name == id }?.let(onSelect)
        },
        tagPrefix = "theme"
    )
}

@Composable
fun ExpandableSectionCard(
    title: String,
    subtitle: String,
    initiallyExpanded: Boolean = true,
    headerTag: String? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val palette = LocalPolyDrugPalette.current
    var expanded by rememberSaveable { mutableStateOf(initiallyExpanded) }
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = palette.surface),
        border = BorderStroke(1.dp, if (expanded) palette.borderAccent else palette.borderSubtle)
    ) {
        Column {
            val headerMod = Modifier
                .fillMaxWidth()
                .then(if (headerTag != null) Modifier.testTag(headerTag) else Modifier)
                .clickable { expanded = !expanded }
                .padding(16.dp)
            Row(
                modifier = headerMod,
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(Modifier.weight(1f)) {
                    Text(title, color = palette.primaryText, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                    Text(subtitle, color = palette.mutedText, fontSize = 11.sp)
                }
                Icon(
                    imageVector = if (expanded) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                    contentDescription = if (expanded) "Collapse $title" else "Expand $title",
                    tint = palette.cyanAccent
                )
            }
            AnimatedVisibility(visible = expanded) {
                Column(
                    modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    content = content
                )
            }
        }
    }
}

@Composable
fun DomainNoticeCard(
    title: String,
    messages: List<String>,
    modifier: Modifier = Modifier
) {
    val palette = LocalPolyDrugPalette.current
    GlassCard(modifier = modifier, borderColor = palette.amberWarning.copy(alpha = 0.55f)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(Icons.Default.WarningAmber, contentDescription = null, tint = palette.amberWarning, modifier = Modifier.size(18.dp))
            Text(title, color = palette.amberWarning, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
        }
        messages.forEach { msg ->
            Text("• $msg", color = palette.secondaryText, fontSize = 11.sp)
        }
    }
}
