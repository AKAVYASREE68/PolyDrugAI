package com.polydrugai.app.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.data.model.ReleasePointDto
import com.polydrugai.app.ui.theme.LocalPolyDrugPalette
import kotlin.math.abs

data class CurveSeries(
    val label: String,
    val color: Color,
    val points: List<ReleasePointDto>
)

data class CurveBounds(
    val minTime: Double,
    val maxTime: Double,
    val minY: Double,
    val maxY: Double,
    val ySpan: Double
)

object ReleaseCurveMath {
    fun computeBounds(points: List<ReleasePointDto>, showRaw: Boolean): CurveBounds {
        val minTime = points.minOfOrNull { it.timeDays } ?: 0.0
        val maxTime = (points.maxOfOrNull { it.timeDays } ?: 1.0).coerceAtLeast(minTime + 1.0)
        val minY = if (showRaw) minOf(0.0, points.minOfOrNull { it.releaseFractionRaw } ?: 0.0) else 0.0
        val maxY = if (showRaw) maxOf(1.0, points.maxOfOrNull { it.releaseFractionRaw } ?: 1.0) else 1.0
        val ySpan = (maxY - minY).coerceAtLeast(0.1)
        return CurveBounds(minTime = minTime, maxTime = maxTime, minY = minY, maxY = maxY, ySpan = ySpan)
    }

    fun normalizePoint(point: ReleasePointDto, bounds: CurveBounds, showRaw: Boolean): Pair<Float, Float> {
        val tSpan = (bounds.maxTime - bounds.minTime).coerceAtLeast(1e-6)
        val xNorm = ((point.timeDays - bounds.minTime) / tSpan).toFloat().coerceIn(0f, 1f)
        val yVal = if (showRaw) point.releaseFractionRaw else point.releaseFractionClipped.coerceIn(0.0, 1.0)
        val yNorm = ((yVal - bounds.minY) / bounds.ySpan).toFloat().coerceIn(0f, 1f)
        return xNorm to yNorm
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ReleaseCurveCanvas(
    seriesList: List<CurveSeries>,
    showRaw: Boolean = false,
    modifier: Modifier = Modifier
) {
    val palette = LocalPolyDrugPalette.current
    val sortedSeries = remember(seriesList) {
        seriesList.map { s -> s.copy(points = s.points.sortedBy { it.timeDays }) }
    }
    val allPoints = sortedSeries.flatMap { it.points }
    if (allPoints.isEmpty()) return

    val bounds = remember(allPoints, showRaw) { ReleaseCurveMath.computeBounds(allPoints, showRaw) }
    val minTime = bounds.minTime
    val maxTime = bounds.maxTime
    val minY = bounds.minY
    val ySpan = bounds.ySpan

    var selectedDay by remember(sortedSeries) { mutableStateOf<Double?>(null) }
    val textMeasurer = rememberTextMeasurer()
    val density = LocalDensity.current

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(palette.input, RoundedCornerShape(14.dp))
            .border(1.dp, palette.borderSubtle, RoundedCornerShape(14.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(220.dp)
                .pointerInput(sortedSeries, minTime, maxTime) {
                    detectTapGestures { offset ->
                        val leftPadPx = with(density) { 40.dp.toPx() }
                        val rightPadPx = with(density) { 14.dp.toPx() }
                        val plotW = (size.width - leftPadPx - rightPadPx).coerceAtLeast(1f)
                        val relX = ((offset.x - leftPadPx) / plotW).coerceIn(0f, 1f)
                        val targetDay = minTime + relX * (maxTime - minTime)
                        selectedDay = allPoints.minByOrNull { abs(it.timeDays - targetDay) }?.timeDays
                    }
                }
        ) {
            val leftPad = 40.dp.toPx()
            val rightPad = 14.dp.toPx()
            val topPad = 12.dp.toPx()
            val bottomPad = 24.dp.toPx()
            val plotW = (size.width - leftPad - rightPad).coerceAtLeast(1f)
            val plotH = (size.height - topPad - bottomPad).coerceAtLeast(1f)
            val strokePx = 2.dp.toPx()
            val dotPx = 3.dp.toPx()

            val axisLabelStyle = TextStyle(color = palette.mutedText, fontSize = 9.sp)

            // Horizontal gridlines & Y-axis labels
            for (step in 0..4) {
                val frac = step / 4f
                val y = topPad + plotH * (1f - frac)
                drawLine(
                    color = palette.gridLine,
                    start = Offset(leftPad, y),
                    end = Offset(leftPad + plotW, y),
                    strokeWidth = 1.dp.toPx()
                )
                val yVal = minY + ySpan * frac
                val label = if (showRaw) "%.2f".format(yVal) else "${(yVal * 100).toInt()}%"
                drawText(
                    textMeasurer = textMeasurer,
                    text = label,
                    topLeft = Offset(2.dp.toPx(), (y - 6.dp.toPx()).coerceAtLeast(0f)),
                    style = axisLabelStyle
                )
            }

            // Axis lines
            drawLine(palette.borderSubtle, Offset(leftPad, topPad), Offset(leftPad, topPad + plotH), 1.dp.toPx())
            drawLine(palette.borderSubtle, Offset(leftPad, topPad + plotH), Offset(leftPad + plotW, topPad + plotH), 1.dp.toPx())

            // X-axis tick labels
            listOf(minTime, (minTime + maxTime) / 2.0, maxTime).forEachIndexed { idx, tVal ->
                val x = leftPad + (idx / 2f) * plotW
                val txt = "${"%.0f".format(tVal)}d"
                drawText(
                    textMeasurer = textMeasurer,
                    text = txt,
                    topLeft = Offset((x - 10.dp.toPx()).coerceIn(leftPad, size.width - 28.dp.toPx()), topPad + plotH + 4.dp.toPx()),
                    style = axisLabelStyle
                )
            }

            // Selected vertical crosshair
            selectedDay?.let { selT ->
                val selX = leftPad + (((selT - minTime) / (maxTime - minTime)).toFloat()) * plotW
                drawLine(
                    color = palette.cyanAccent.copy(alpha = 0.6f),
                    start = Offset(selX, topPad),
                    end = Offset(selX, topPad + plotH),
                    strokeWidth = 1.dp.toPx()
                )
            }

            // Series paths
            sortedSeries.forEach { series ->
                if (series.points.isEmpty()) return@forEach
                val path = Path()
                series.points.forEachIndexed { idx, pt ->
                    val (xNorm, yNorm) = ReleaseCurveMath.normalizePoint(pt, bounds, showRaw)
                    val x = leftPad + xNorm * plotW
                    val y = topPad + plotH * (1f - yNorm)
                    if (idx == 0) path.moveTo(x, y) else path.lineTo(x, y)
                    drawCircle(color = series.color, radius = dotPx, center = Offset(x, y))
                }
                drawPath(
                    path = path,
                    color = series.color,
                    style = Stroke(width = strokePx, cap = StrokeCap.Round)
                )
            }
        }

        // Interactive tap inspection banner
        selectedDay?.let { selT ->
            val summary = sortedSeries.mapNotNull { s ->
                s.points.firstOrNull { abs(it.timeDays - selT) < 1e-4 }?.let { pt ->
                    val valTxt = if (showRaw) "${"%.3f".format(pt.releaseFractionRaw)} raw" else "${"%.1f".format(pt.releasePercent)}%"
                    "${s.label}: $valTxt"
                }
            }.joinToString(" · ")
            if (summary.isNotBlank()) {
                Text(
                    text = "Day ${"%.1f".format(selT)} -> $summary",
                    color = palette.cyanAccent,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium
                )
            }
        }

        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            sortedSeries.forEach { s ->
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Box(Modifier.size(8.dp).background(s.color, CircleShape))
                    Text(s.label, color = palette.secondaryText, fontSize = 11.sp)
                }
            }
        }
    }
}
