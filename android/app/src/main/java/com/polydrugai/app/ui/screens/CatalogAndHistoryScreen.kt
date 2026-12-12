package com.polydrugai.app.ui.screens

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
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.ui.components.GlassCard
import com.polydrugai.app.ui.components.GradientButton
import com.polydrugai.app.ui.theme.BorderCyan
import com.polydrugai.app.ui.theme.BorderSubtle
import com.polydrugai.app.ui.theme.CyanAccent
import com.polydrugai.app.ui.theme.EmeraldSuccess
import com.polydrugai.app.ui.theme.MutedText
import com.polydrugai.app.ui.theme.NavyInput
import com.polydrugai.app.ui.theme.RoseDanger
import com.polydrugai.app.ui.theme.VioletBright
import com.polydrugai.app.ui.theme.WhiteText
import com.polydrugai.app.ui.viewmodel.MainViewModel

@Composable
fun CatalogAndHistoryScreen(
    viewModel: MainViewModel,
    onSignedOut: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("History, Reports & Profile", color = WhiteText, fontSize = 22.sp, fontWeight = FontWeight.Bold)

        GlassCard(borderColor = BorderCyan) {
            Text("Researcher Profile & API Endpoint", color = CyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            Text(
                viewModel.currentProfile?.let {
                    "${it.displayName} (${it.role.uppercase()}) • ${it.institution}"
                } ?: "Local API Evaluation Session",
                color = WhiteText,
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium
            )
            OutlinedTextField(
                value = viewModel.apiBaseUrl,
                onValueChange = { viewModel.apiBaseUrl = it },
                label = { Text("Flask API Base URL") },
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = NavyInput,
                    unfocusedContainerColor = NavyInput,
                    focusedBorderColor = CyanAccent,
                    unfocusedBorderColor = BorderSubtle,
                    focusedTextColor = WhiteText,
                    unfocusedTextColor = WhiteText
                ),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                GradientButton(
                    text = "Reconnect API",
                    onClick = { viewModel.refreshBackend() },
                    modifier = Modifier.weight(1f)
                )
                OutlinedButton(
                    onClick = {
                        viewModel.signOut()
                        onSignedOut()
                    },
                    border = BorderStroke(1.dp, RoseDanger.copy(alpha = 0.5f)),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Text("Sign Out", color = RoseDanger, fontWeight = FontWeight.SemiBold)
                }
            }
        }

        // Stored PDF Reports (Supabase Storage via Flask)
        GlassCard {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("PDF Reports (${viewModel.reports.size})", color = CyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                TextButton(onClick = { viewModel.refreshReports() }) {
                    Text("Sync", color = CyanAccent, fontSize = 11.sp)
                }
            }
            viewModel.reportStatus?.let { Text(it, color = EmeraldSuccess, fontSize = 11.sp) }
            viewModel.reportError?.let { Text(it, color = RoseDanger, fontSize = 11.sp) }

            if (viewModel.reports.isEmpty()) {
                Text("No PDF reports stored yet.", color = MutedText, fontSize = 12.sp)
            } else {
                viewModel.reports.forEach { rep ->
                    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(rep.fileName, color = WhiteText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        Text(
                            "${rep.storagePath} (${rep.fileSize / 1024} KB)",
                            color = MutedText,
                            fontSize = 10.sp
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(
                                onClick = { viewModel.downloadReport(rep) },
                                enabled = !viewModel.isReportBusy,
                                border = BorderStroke(1.dp, BorderCyan),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Download PDF", color = CyanAccent, fontSize = 11.sp)
                            }
                            OutlinedButton(
                                onClick = { viewModel.deleteReport(rep) },
                                enabled = !viewModel.isReportBusy,
                                border = BorderStroke(1.dp, RoseDanger.copy(alpha = 0.5f)),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Delete", color = RoseDanger, fontSize = 11.sp)
                            }
                        }
                    }
                }
            }
        }

        GlassCard {
            Text("Prediction History (${viewModel.history.size})", color = CyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            if (viewModel.history.isEmpty()) {
                Text("No predictions saved in this session yet.", color = MutedText, fontSize = 12.sp)
            } else {
                viewModel.history.forEach { rec ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Column(Modifier.weight(1f)) {
                            Text(rec.title, color = WhiteText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                            Text("${rec.modelName} • ${rec.createdAtLabel}", color = MutedText, fontSize = 11.sp)
                        }
                        Text("${rec.predictions.size} pts", color = VioletBright, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        GlassCard {
            Text("Reference PLGA Catalog (standardized_df.pkl)", color = CyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            viewModel.drugs.take(5).forEach { d ->
                Text(
                    "${d.label} | TPSA ${d.drugTpsa} | LogP ${"%.2f".format(d.drugLogP)}",
                    color = WhiteText,
                    fontSize = 11.sp
                )
            }
            viewModel.polymers.take(5).forEach { p ->
                Text(
                    "${p.label} | Formulations: ${p.formulationCount}",
                    color = MutedText,
                    fontSize = 11.sp
                )
            }
        }
    }
}
