package com.polydrugai.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.ui.components.CurveSeries
import com.polydrugai.app.ui.components.DomainNoticeCard
import com.polydrugai.app.ui.components.GlassCard
import com.polydrugai.app.ui.components.GradientButton
import com.polydrugai.app.ui.components.ReleaseCurveCanvas
import com.polydrugai.app.ui.components.SegmentedTabBar
import com.polydrugai.app.ui.theme.AmberWarning
import com.polydrugai.app.ui.theme.BorderCyan
import com.polydrugai.app.ui.theme.CyanAccent
import com.polydrugai.app.ui.theme.EmeraldSuccess
import com.polydrugai.app.ui.theme.MutedText
import com.polydrugai.app.ui.theme.RoseDanger
import com.polydrugai.app.ui.theme.VioletAccent
import com.polydrugai.app.ui.theme.VioletBright
import com.polydrugai.app.ui.theme.WhiteText
import com.polydrugai.app.ui.viewmodel.MainViewModel

@Composable
fun ResultsAndComparisonScreen(viewModel: MainViewModel) {
    var activeTab by remember { mutableStateOf("profile") }
    val pred = viewModel.latestPrediction
    val compare = viewModel.latestCompare

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Prediction Results", color = WhiteText, fontSize = 22.sp, fontWeight = FontWeight.Bold)

        SegmentedTabBar(
            tabs = listOf("profile" to "Release Profile", "compare" to "Preset Comparison"),
            selectedId = activeTab,
            onSelect = { activeTab = it }
        )

        if (activeTab == "profile") {
            if (pred != null) {
                val series = buildList {
                    add(CurveSeries(pred.modelInfo.name, CyanAccent, pred.predictions))
                    val palette = listOf(VioletBright, AmberWarning, EmeraldSuccess)
                    pred.overlayModels.entries.forEachIndexed { idx, entry ->
                        add(CurveSeries(entry.key, palette[idx % palette.size], entry.value))
                    }
                }

                GlassCard(borderColor = BorderCyan) {
                    Text(
                        "${pred.modelInfo.name} Release Curve",
                        color = CyanAccent,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 14.sp
                    )
                    ReleaseCurveCanvas(seriesList = series)

                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        GlassCard(modifier = Modifier.weight(1f)) {
                            Text("Model", color = MutedText, fontSize = 10.sp)
                            Text(pred.modelInfo.name, color = WhiteText, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        }
                        GlassCard(modifier = Modifier.weight(1f)) {
                            Text("Test MAE", color = MutedText, fontSize = 10.sp)
                            Text("${pred.modelInfo.reportedTestMae}", color = CyanAccent, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        }
                        GlassCard(modifier = Modifier.weight(1f)) {
                            Text("Test RMSE", color = MutedText, fontSize = 10.sp)
                            Text("${pred.modelInfo.reportedTestRmse}", color = VioletAccent, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        }
                    }

                    pred.predictions.forEach { pt ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Day ${"%.2f".format(pt.timeDays)}", color = WhiteText, fontSize = 12.sp)
                            Text("Raw ${"%.4f".format(pt.releaseFractionRaw)}", color = MutedText, fontSize = 12.sp)
                            Text("${"%.1f".format(pt.releasePercent)}%", color = EmeraldSuccess, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                    }
                }

                // Native PDF Generation & Supabase Upload via Flask
                GlassCard {
                    Text("PDF Research Report (Supabase Storage)", color = CyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    GradientButton(
                        text = if (viewModel.isReportBusy) "Uploading PDF..." else "Generate & Upload PDF Report",
                        enabled = !viewModel.isReportBusy,
                        onClick = { viewModel.generateAndUploadReport() }
                    )
                    if (viewModel.isReportBusy && viewModel.reportProgress > 0f) {
                        LinearProgressIndicator(
                            progress = { viewModel.reportProgress },
                            color = CyanAccent,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    viewModel.reportStatus?.let {
                        Text(it, color = EmeraldSuccess, fontSize = 11.sp)
                    }
                    viewModel.reportError?.let {
                        Text(it, color = RoseDanger, fontSize = 11.sp)
                    }
                }

                if (pred.warnings.isNotEmpty()) {
                    DomainNoticeCard(title = "Scientific Applicability Notices", messages = pred.warnings)
                }
            } else {
                GlassCard {
                    Text(
                        "No prediction executed yet. Use the Predict tab to run the shared Flask ML engine.",
                        color = MutedText,
                        fontSize = 13.sp
                    )
                }
            }
        } else {
            GradientButton(
                text = if (viewModel.isBusy) "Comparing..." else "Compare Slow / Medium / Fast Presets",
                enabled = !viewModel.isBusy,
                onClick = { viewModel.runPresetComparison() }
            )

            if (compare != null) {
                val palette = listOf(CyanAccent, VioletBright, EmeraldSuccess)
                val compSeries = compare.comparisons.mapIndexed { idx, s ->
                    CurveSeries(s.label, palette[idx % palette.size], s.predictions)
                }
                GlassCard(borderColor = BorderCyan) {
                    Text("Preset Comparison (${viewModel.selectedModel})", color = CyanAccent, fontWeight = FontWeight.SemiBold)
                    ReleaseCurveCanvas(seriesList = compSeries)
                    compare.comparisons.forEach { item ->
                        val last = item.predictions.lastOrNull()
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(item.label, color = WhiteText, fontWeight = FontWeight.Medium, fontSize = 12.sp)
                            Text(
                                last?.let { "Final: ${"%.1f".format(it.releasePercent)}% @ ${it.timeDays}d" } ?: "-",
                                color = EmeraldSuccess,
                                fontSize = 12.sp
                            )
                        }
                    }
                }
            }
        }
    }
}
