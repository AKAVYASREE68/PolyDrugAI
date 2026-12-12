package com.polydrugai.app.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.data.model.ReleasePointDto
import com.polydrugai.app.ui.theme.BorderSubtle
import com.polydrugai.app.ui.theme.CyanAccent
import com.polydrugai.app.ui.theme.MutedText
import com.polydrugai.app.ui.theme.NavyInput
import com.polydrugai.app.ui.theme.SecondaryText

data class CurveSeries(
    val label: String,
    val color: Color,
    val points: List<ReleasePointDto>
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ReleaseCurveCanvas(
    seriesList: List<CurveSeries>,
    modifier: Modifier = Modifier
) {
    val allPoints = seriesList.flatMap { it.points }
    if (allPoints.isEmpty()) return

    val minTime = allPoints.minOf { it.timeDays }
    val maxTime = (allPoints.maxOf { it.timeDays }).coerceAtLeast(minTime + 1.0)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(NavyInput, RoundedCornerShape(14.dp))
            .border(1.dp, BorderSubtle, RoundedCornerShape(14.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(210.dp)
        ) {
            val leftPad = 24f
            val rightPad = 16f
            val topPad = 16f
            val bottomPad = 24f
            val plotW = size.width - leftPad - rightPad
            val plotH = size.height - topPad - bottomPad

            for (step in 0..4) {
                val frac = step / 4f
                val y = topPad + plotH * (1f - frac)
                drawLine(
                    color = Color(0xFF1E293B),
                    start = Offset(leftPad, y),
                    end = Offset(leftPad + plotW, y),
                    strokeWidth = 1.5f
                )
            }

            seriesList.forEach { series ->
                if (series.points.isEmpty()) return@forEach
                val path = Path()
                series.points.forEachIndexed { idx, pt ->
                    val xNorm = ((pt.timeDays - minTime) / (maxTime - minTime)).toFloat()
                    val yNorm = pt.releaseFractionClipped.coerceIn(0.0, 1.0).toFloat()
                    val x = leftPad + xNorm * plotW
                    val y = topPad + plotH * (1f - yNorm)
                    if (idx == 0) path.moveTo(x, y) else path.lineTo(x, y)
                    drawCircle(color = series.color, radius = 5.5f, center = Offset(x, y))
                }
                drawPath(
                    path = path,
                    color = series.color,
                    style = Stroke(width = 4.5f, cap = StrokeCap.Round)
                )
            }
        }

        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            seriesList.forEach { s ->
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Box(Modifier.size(8.dp).background(s.color, CircleShape))
                    Text(s.label, color = SecondaryText, fontSize = 11.sp)
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(text = "Time: ${"%.1f".format(minTime)}d - ${"%.1f".format(maxTime)}d", color = MutedText, fontSize = 11.sp)
            Text(text = "Release: 0% - 100%", color = CyanAccent, fontSize = 11.sp)
        }
    }
}
