package com.polydrugai.app.ui.screens

import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.ui.components.CurveSeries
import com.polydrugai.app.ui.components.DomainNoticeCard
import com.polydrugai.app.ui.components.GlassCard
import com.polydrugai.app.ui.components.GradientButton
import com.polydrugai.app.ui.components.ReleaseCurveCanvas
import com.polydrugai.app.ui.components.SegmentedTabBar
import com.polydrugai.app.ui.theme.BlueAccent
import com.polydrugai.app.ui.theme.LocalPolyDrugPalette
import com.polydrugai.app.ui.theme.VioletBright
import com.polydrugai.app.ui.viewmodel.MainViewModel

@Composable
fun ResultsAndComparisonScreen(
    viewModel: MainViewModel,
    onOpenPdf: (Uri) -> Unit,
    onSharePdf: (Uri, String) -> Unit
) {
    val palette = LocalPolyDrugPalette.current
    var showRaw by rememberSaveable { mutableStateOf(false) }
    val activeTab = viewModel.resultsTab
    val pred = viewModel.latestPrediction
    val compare = viewModel.latestCompare

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Results & Curves", color = palette.primaryText, fontSize = 22.sp, fontWeight = FontWeight.Bold)

        SegmentedTabBar(
            tabs = listOf("profile" to "Release Profile", "compare" to "Preset Comparison"),
            selectedId = activeTab,
            onSelect = { viewModel.resultsTab = it },
            tagPrefix = "res_tab"
        )

        SegmentedTabBar(
            tabs = listOf("clipped" to "Clipped [0-1]", "raw" to "Raw Model Output"),
            selectedId = if (showRaw) "raw" else "clipped",
            onSelect = { showRaw = (it == "raw") },
            tagPrefix = "res_toggle"
        )

        if (activeTab == "profile") {
            if (pred != null) {
                val sortedPoints = pred.predictions.sortedBy { it.timeDays }
                val series = buildList {
                    add(CurveSeries(pred.modelInfo.name, palette.tealAccent, sortedPoints))
                    val lineColors = listOf(VioletBright, palette.amberWarning, palette.emeraldSuccess, palette.cyanAccent, BlueAccent)
                    pred.overlayModels.entries.forEachIndexed { idx, entry ->
                        add(CurveSeries(entry.key, lineColors[idx % lineColors.size], entry.value.sortedBy { it.timeDays }))
                    }
                }

                GlassCard(borderColor = palette.borderAccent, modifier = Modifier.testTag("res_chart_card")) {
                    Text(
                        "${pred.modelInfo.name} Release Trajectory",
                        color = palette.cyanAccent,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 14.sp
                    )
                    ReleaseCurveCanvas(seriesList = series, showRaw = showRaw, modifier = Modifier.testTag("res_canvas"))

                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        GlassCard(modifier = Modifier.weight(1f)) {
                            Text("Model", color = palette.mutedText, fontSize = 10.sp)
                            Text(pred.modelInfo.name, color = palette.primaryText, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        }
                        GlassCard(modifier = Modifier.weight(1f)) {
                            Text("Test MAE", color = palette.mutedText, fontSize = 10.sp)
                            Text("${pred.modelInfo.reportedTestMae}", color = palette.cyanAccent, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        }
                        GlassCard(modifier = Modifier.weight(1f)) {
                            Text("Test RMSE", color = palette.mutedText, fontSize = 10.sp)
                            Text("${pred.modelInfo.reportedTestRmse}", color = palette.violetAccent, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        }
                    }

                    sortedPoints.forEach { pt ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Day ${"%.2f".format(pt.timeDays)}", color = palette.primaryText, fontSize = 12.sp)
                            Text("Raw ${"%.4f".format(pt.releaseFractionRaw)}", color = palette.mutedText, fontSize = 12.sp)
                            Text("${"%.1f".format(pt.releasePercent)}%", color = palette.emeraldSuccess, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                    }
                }

                // Native PDF Generation & Supabase Upload via Flask
                GlassCard(modifier = Modifier.testTag("res_pdf_card")) {
                    Text("PDF Research Report (Private Supabase Storage)", color = palette.cyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    GradientButton(
                        text = if (viewModel.isReportBusy) "Uploading PDF..." else "Generate & Upload PDF Report",
                        enabled = !viewModel.isReportBusy && viewModel.isSignedIn,
                        modifier = Modifier.testTag("res_upload_pdf_btn"),
                        onClick = { viewModel.generateAndUploadReport() }
                    )
                    OutlinedButton(
                        onClick = { viewModel.generateLocalPdfPreview() },
                        enabled = !viewModel.isReportBusy,
                        border = BorderStroke(1.dp, palette.borderAccent),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth().testTag("res_local_pdf_btn")
                    ) {
                        Text("Export Local PDF Preview (FileProvider)", color = palette.cyanAccent, fontSize = 12.sp)
                    }
                    if (!viewModel.isSignedIn) {
                        Text("Sign in with a Free Researcher account to generate and store cloud PDFs.", color = palette.mutedText, fontSize = 11.sp)
                    }
                    if (viewModel.isReportBusy && viewModel.reportProgress > 0f) {
                        LinearProgressIndicator(
                            progress = { viewModel.reportProgress },
                            color = palette.cyanAccent,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    viewModel.reportStatus?.let { Text(it, color = palette.emeraldSuccess, fontSize = 11.sp, modifier = Modifier.testTag("res_pdf_status")) }
                    viewModel.reportError?.let { Text(it, color = palette.roseDanger, fontSize = 11.sp, modifier = Modifier.testTag("res_pdf_error")) }

                    viewModel.reports.firstOrNull()?.let { latestRep ->
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(
                                onClick = { viewModel.downloadReport(latestRep, onOpenPdf) },
                                border = BorderStroke(1.dp, palette.borderAccent),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Download & Open", color = palette.cyanAccent, fontSize = 11.sp)
                            }
                            OutlinedButton(
                                onClick = {
                                    val cachedUri = viewModel.getDownloadedUri(latestRep)
                                    if (cachedUri != null) {
                                        onSharePdf(cachedUri, latestRep.fileName)
                                    } else {
                                        viewModel.downloadReport(latestRep) { uri ->
                                            onSharePdf(uri, latestRep.fileName)
                                        }
                                    }
                                },
                                border = BorderStroke(1.dp, palette.borderSubtle),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Share PDF", color = palette.primaryText, fontSize = 11.sp)
                            }
                        }
                    }
                }

                if (pred.warnings.isNotEmpty()) {
                    DomainNoticeCard(title = "Scientific Applicability Notices", messages = pred.warnings, modifier = Modifier.testTag("res_warnings_card"))
                }
            } else {
                GlassCard(modifier = Modifier.testTag("res_empty_card")) {
                    Text(
                        "No prediction executed yet. Use the Predict tab to run the shared Flask ML engine.",
                        color = palette.mutedText,
                        fontSize = 13.sp
                    )
                }
            }
        } else {
            GradientButton(
                text = if (viewModel.isBusy) "Comparing..." else "Compare Slow / Medium / Fast Presets",
                enabled = !viewModel.isBusy && viewModel.isSignedIn,
                modifier = Modifier.testTag("res_compare_btn"),
                onClick = { viewModel.runPresetComparison() }
            )
            viewModel.errorMessage?.let {
                Text(it, color = palette.roseDanger, fontSize = 12.sp, modifier = Modifier.testTag("res_compare_error"))
            }

            if (compare != null) {
                val compPalette = listOf(palette.tealAccent, VioletBright, palette.emeraldSuccess)
                val compSeries = compare.comparisons.mapIndexed { idx, s ->
                    CurveSeries(s.label, compPalette[idx % compPalette.size], s.predictions.sortedBy { it.timeDays })
                }
                GlassCard(borderColor = palette.borderAccent, modifier = Modifier.testTag("res_chart_card")) {
                    Text("Preset Comparison (${viewModel.selectedModel})", color = palette.cyanAccent, fontWeight = FontWeight.SemiBold)
                    ReleaseCurveCanvas(seriesList = compSeries, showRaw = showRaw)
                    compare.comparisons.forEach { item ->
                        val last = item.predictions.sortedBy { it.timeDays }.lastOrNull()
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(item.label, color = palette.primaryText, fontWeight = FontWeight.Medium, fontSize = 12.sp)
                            Text(
                                last?.let { "Final: ${"%.1f".format(it.releasePercent)}% @ ${it.timeDays}d" } ?: "-",
                                color = palette.emeraldSuccess,
                                fontSize = 12.sp
                            )
                        }
                    }
                }
            }
        }
    }
}
