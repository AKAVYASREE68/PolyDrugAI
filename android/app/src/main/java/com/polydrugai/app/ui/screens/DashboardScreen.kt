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
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.ui.components.DomainNoticeCard
import com.polydrugai.app.ui.components.GlassCard
import com.polydrugai.app.ui.components.GradientButton
import com.polydrugai.app.ui.components.PolyDrugLogoMark
import com.polydrugai.app.ui.theme.AmberWarning
import com.polydrugai.app.ui.theme.BorderCyan
import com.polydrugai.app.ui.theme.BorderSubtle
import com.polydrugai.app.ui.theme.CyanAccent
import com.polydrugai.app.ui.theme.EmeraldSuccess
import com.polydrugai.app.ui.theme.MutedText
import com.polydrugai.app.ui.theme.VioletAccent
import com.polydrugai.app.ui.theme.WhiteText
import com.polydrugai.app.ui.viewmodel.MainViewModel

@Composable
fun DashboardScreen(
    viewModel: MainViewModel,
    onNavigatePredict: () -> Unit,
    onNavigateCompare: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            PolyDrugLogoMark(size = 40.dp)
            Column {
                Text("Dashboard", color = WhiteText, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Text(
                    "PLGA Microparticles • Ablation C (Time > 1.0d)",
                    color = CyanAccent,
                    fontSize = 11.sp
                )
            }
        }

        viewModel.errorMessage?.let {
            DomainNoticeCard(title = "Backend Connectivity", messages = listOf(it))
        }

        // 3 Compact KPI Tiles matching Android Dashboard design
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            GlassCard(modifier = Modifier.weight(1f), borderColor = BorderCyan) {
                Text("Models", color = MutedText, fontSize = 10.sp)
                Text(
                    viewModel.health?.let { "${it.modelsLoaded}/${it.totalModels}" } ?: "0/7",
                    color = if (viewModel.health != null) EmeraldSuccess else AmberWarning,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp
                )
                Text("Ready", color = MutedText, fontSize = 10.sp)
            }
            GlassCard(modifier = Modifier.weight(1f)) {
                Text("Dataset", color = MutedText, fontSize = 10.sp)
                Text(
                    "${viewModel.datasetFormulations}",
                    color = CyanAccent,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp
                )
                Text("PLGA", color = MutedText, fontSize = 10.sp)
            }
            GlassCard(modifier = Modifier.weight(1f)) {
                Text("History", color = MutedText, fontSize = 10.sp)
                Text(
                    "${viewModel.history.size}",
                    color = VioletAccent,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp
                )
                Text("Runs", color = MutedText, fontSize = 10.sp)
            }
        }

        GradientButton(text = "New Prediction  →", onClick = onNavigatePredict)

        GlassCard {
            Text("MODEL_CARD.md Hold-Out Metrics", color = CyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            viewModel.models.forEach { m ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(
                        m.name + if (m.isDefault) " (Default)" else "",
                        color = WhiteText,
                        fontSize = 12.sp,
                        fontWeight = if (m.isDefault) FontWeight.SemiBold else FontWeight.Normal
                    )
                    Text("MAE ${m.testMae} | RMSE ${m.testRmse}", color = MutedText, fontSize = 11.sp)
                }
            }
        }

        GlassCard {
            Text("Quick Release Presets", color = CyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            viewModel.presets.forEach { preset ->
                OutlinedButton(
                    onClick = {
                        viewModel.applyPreset(preset)
                        onNavigatePredict()
                    },
                    border = BorderStroke(1.dp, BorderSubtle),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("${preset.presetName} Preset (#${preset.formulationIndex})", color = WhiteText, fontSize = 12.sp)
                }
            }
        }

        OutlinedButton(
            onClick = onNavigateCompare,
            border = BorderStroke(1.dp, BorderCyan),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Compare Slow / Medium / Fast Presets", color = CyanAccent, fontWeight = FontWeight.SemiBold)
        }
    }
}
