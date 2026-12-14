package com.polydrugai.app.ui.screens

import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.data.model.ReportRecord
import com.polydrugai.app.ui.components.GlassCard
import com.polydrugai.app.ui.components.GradientButton
import com.polydrugai.app.ui.components.ThemeSelectorBar
import com.polydrugai.app.ui.theme.LocalPolyDrugPalette
import com.polydrugai.app.ui.viewmodel.MainViewModel

@Composable
fun CatalogAndHistoryScreen(
    viewModel: MainViewModel,
    onOpenResults: () -> Unit,
    onOpenPredict: () -> Unit,
    onOpenPdf: (Uri) -> Unit,
    onSharePdf: (Uri, String) -> Unit,
    onSignedOut: () -> Unit
) {
    val palette = LocalPolyDrugPalette.current
    var catalogSearch by rememberSaveable { mutableStateOf("") }
    var pendingDeleteReport by remember { mutableStateOf<ReportRecord?>(null) }

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = palette.input,
        unfocusedContainerColor = palette.input,
        focusedBorderColor = palette.cyanAccent,
        unfocusedBorderColor = palette.borderSubtle,
        focusedTextColor = palette.primaryText,
        unfocusedTextColor = palette.primaryText
    )

    pendingDeleteReport?.let { rep ->
        AlertDialog(
            onDismissRequest = { pendingDeleteReport = null },
            title = { Text("Delete Cloud PDF?") },
            text = { Text("Remove ${rep.fileName} from private Supabase Storage and Firestore metadata?") },
            confirmButton = {
                TextButton(onClick = {
                    viewModel.deleteReport(rep)
                    pendingDeleteReport = null
                }) {
                    Text("Delete", color = palette.roseDanger)
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteReport = null }) {
                    Text("Cancel")
                }
            }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("History, Reports & Settings", color = palette.primaryText, fontSize = 22.sp, fontWeight = FontWeight.Bold)

        GlassCard(borderColor = palette.borderAccent) {
            Text("Profile, Theme & Backend Endpoint", color = palette.cyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            Text(
                viewModel.currentProfile?.let {
                    "${it.displayName} (${it.role.uppercase()} · ${it.tier.uppercase()}) • ${it.institution}"
                } ?: "Guest Explorer Session",
                color = palette.primaryText,
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                modifier = Modifier.testTag("hist_profile_text")
            )
            viewModel.quotaInfo?.let { q ->
                Text(
                    "Daily Quota: ${q.dailyPredictionsRemaining}/${q.dailyPredictionLimit} predictions · ${q.dailyPdfUploadsRemaining}/${q.dailyPdfUploadLimit} PDF uploads",
                    color = palette.emeraldSuccess,
                    fontSize = 11.sp,
                    modifier = Modifier.testTag("hist_quota_text")
                )
            }
            ThemeSelectorBar(selected = viewModel.themePreference, onSelect = { viewModel.updateTheme(it) })

            OutlinedTextField(
                value = viewModel.apiBaseUrl,
                onValueChange = { viewModel.apiBaseUrl = it },
                label = { Text("Flask API Base URL (persisted)") },
                colors = fieldColors,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().testTag("hist_api_url_field")
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                GradientButton(
                    text = "Save & Reconnect",
                    onClick = { viewModel.saveApiBaseUrlAndReconnect(viewModel.apiBaseUrl) },
                    modifier = Modifier.weight(1f).testTag("hist_save_reconnect_btn")
                )
                OutlinedButton(
                    onClick = {
                        viewModel.signOut()
                        onSignedOut()
                    },
                    border = BorderStroke(1.dp, palette.roseDanger.copy(alpha = 0.5f)),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.weight(1f).testTag("hist_signout_btn")
                ) {
                    Text(if (viewModel.isSignedIn) "Sign Out" else "Sign In", color = palette.roseDanger, fontWeight = FontWeight.SemiBold)
                }
            }
            viewModel.errorMessage?.let {
                Text(it, color = palette.roseDanger, fontSize = 11.sp, modifier = Modifier.testTag("hist_api_error_text"))
            }
            viewModel.statusMessage?.let {
                Text(it, color = palette.emeraldSuccess, fontSize = 11.sp, modifier = Modifier.testTag("hist_api_status_text"))
            }
        }

        // Stored PDF Reports (Supabase Storage via Flask)
        GlassCard(modifier = Modifier.testTag("hist_reports_card")) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Cloud PDF Reports (${viewModel.reports.size})", color = palette.cyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                TextButton(onClick = { viewModel.refreshReports() }, enabled = viewModel.isSignedIn) {
                    Text("Sync", color = palette.cyanAccent, fontSize = 11.sp)
                }
            }
            if (viewModel.isReportBusy && viewModel.reportProgress > 0f) {
                LinearProgressIndicator(progress = { viewModel.reportProgress }, color = palette.cyanAccent, modifier = Modifier.fillMaxWidth())
            }
            viewModel.reportStatus?.let { Text(it, color = palette.emeraldSuccess, fontSize = 11.sp) }
            viewModel.reportError?.let { Text(it, color = palette.roseDanger, fontSize = 11.sp) }

            if (viewModel.reports.isEmpty()) {
                Text("No PDF reports stored yet.", color = palette.mutedText, fontSize = 12.sp)
            } else {
                viewModel.reports.forEach { rep ->
                    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(rep.fileName, color = palette.primaryText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        Text(
                            "${rep.storagePath} (${rep.fileSize / 1024} KB)",
                            color = palette.mutedText,
                            fontSize = 10.sp
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedButton(
                                onClick = { viewModel.downloadReport(rep, onOpenPdf) },
                                enabled = !viewModel.isReportBusy,
                                border = BorderStroke(1.dp, palette.borderAccent),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Open", color = palette.cyanAccent, fontSize = 11.sp)
                            }
                            OutlinedButton(
                                onClick = {
                                    val cached = viewModel.getDownloadedUri(rep)
                                    if (cached != null) onSharePdf(cached, rep.fileName)
                                    else viewModel.downloadReport(rep) { uri -> onSharePdf(uri, rep.fileName) }
                                },
                                enabled = !viewModel.isReportBusy,
                                border = BorderStroke(1.dp, palette.borderSubtle),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Share", color = palette.primaryText, fontSize = 11.sp)
                            }
                            OutlinedButton(
                                onClick = { pendingDeleteReport = rep },
                                enabled = !viewModel.isReportBusy,
                                border = BorderStroke(1.dp, palette.roseDanger.copy(alpha = 0.5f)),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Delete", color = palette.roseDanger, fontSize = 11.sp)
                            }
                        }
                    }
                }
            }
        }

        GlassCard(modifier = Modifier.testTag("hist_history_card")) {
            Text("Prediction History (${viewModel.history.size})", color = palette.cyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            if (viewModel.history.isEmpty()) {
                Text("No predictions saved yet.", color = palette.mutedText, fontSize = 12.sp)
            } else {
                viewModel.history.forEach { rec ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                viewModel.openHistoryRecord(rec)
                                onOpenResults()
                            },
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(rec.title, color = palette.primaryText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                            Text("${rec.modelName} • ${rec.createdAtLabel} (${rec.predictions.size} pts)", color = palette.mutedText, fontSize = 11.sp)
                        }
                        IconButton(onClick = { viewModel.deleteHistoryRecord(rec) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Delete ${rec.title}", tint = palette.mutedText)
                        }
                    }
                }
            }
        }

        GlassCard {
            Text("Search PLGA Catalog (standardized_df.pkl)", color = palette.cyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            OutlinedTextField(
                value = catalogSearch,
                onValueChange = { catalogSearch = it },
                label = { Text("Search drugs or PLGA ratios (e.g. 75:25)") },
                colors = fieldColors,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().testTag("hist_search_field")
            )
            val matchedDrugs = viewModel.drugs.filter {
                catalogSearch.isBlank() || it.label.contains(catalogSearch, ignoreCase = true)
            }.take(12)
            val matchedPolymers = viewModel.polymers.filter {
                catalogSearch.isBlank() || it.label.contains(catalogSearch, ignoreCase = true)
            }.take(12)

            Text(
                "Reference Drugs (${matchedDrugs.size} shown of ${viewModel.drugs.size})",
                color = palette.mutedText,
                fontSize = 11.sp,
                modifier = Modifier.testTag("hist_drug_count")
            )
            matchedDrugs.forEach { d ->
                Row(
                    Modifier
                        .fillMaxWidth()
                        .testTag("hist_drug_item_${d.id}")
                        .clickable {
                            viewModel.applyDrug(d)
                            onOpenPredict()
                        },
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("${d.label} | LogP ${"%.2f".format(d.drugLogP)}", color = palette.primaryText, fontSize = 11.sp, modifier = Modifier.weight(1f))
                    Text("Use", color = palette.cyanAccent, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }

            Text(
                "Reference PLGA Grades (${matchedPolymers.size} shown of ${viewModel.polymers.size})",
                color = palette.mutedText,
                fontSize = 11.sp,
                modifier = Modifier.testTag("hist_polymer_count")
            )
            matchedPolymers.forEach { p ->
                Row(
                    Modifier
                        .fillMaxWidth()
                        .testTag("hist_polymer_item_${p.id}")
                        .clickable {
                            viewModel.applyPolymer(p)
                            onOpenPredict()
                        },
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("${p.label} · ${p.formulationCount} forms", color = palette.secondaryText, fontSize = 11.sp, modifier = Modifier.weight(1f))
                    Text("Use", color = palette.tealAccent, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}
