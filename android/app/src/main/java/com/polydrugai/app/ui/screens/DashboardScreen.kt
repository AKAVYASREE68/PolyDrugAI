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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.ui.components.CurveSeries
import com.polydrugai.app.ui.components.DomainNoticeCard
import com.polydrugai.app.ui.components.GlassCard
import com.polydrugai.app.ui.components.GradientButton
import com.polydrugai.app.ui.components.PolyDrugLogoMark
import com.polydrugai.app.ui.components.ReleaseCurveCanvas
import com.polydrugai.app.ui.theme.LocalPolyDrugPalette
import com.polydrugai.app.ui.viewmodel.MainViewModel

@Composable
fun DashboardScreen(
    viewModel: MainViewModel,
    onNavigatePredict: () -> Unit,
    onNavigateCompare: () -> Unit,
    onOpenAuth: () -> Unit
) {
    val palette = LocalPolyDrugPalette.current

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
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                PolyDrugLogoMark(size = 40.dp)
                Column {
                    Text("PolyDrug AI Studio", color = palette.primaryText, fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.testTag("dash_header"))
                    Text(
                        "PLGA Microparticles · ${viewModel.quotaInfo?.tier?.uppercase() ?: "WORKSPACE"}",
                        color = palette.tealAccent,
                        fontSize = 11.sp
                    )
                }
            }
            if (!viewModel.isSignedIn) {
                OutlinedButton(
                    onClick = onOpenAuth,
                    border = BorderStroke(1.dp, palette.borderAccent),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.testTag("dash_signin_btn")
                ) {
                    Text("Sign In", color = palette.cyanAccent, fontSize = 11.sp)
                }
            }
        }

        viewModel.errorMessage?.let {
            DomainNoticeCard(title = "Backend Connectivity", messages = listOf(it), modifier = Modifier.testTag("dash_error_card"))
        }

        // Real Activity & Quota Strip
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            GlassCard(modifier = Modifier.weight(1f).testTag("dash_models_kpi"), borderColor = palette.borderAccent) {
                Text("Models", color = palette.mutedText, fontSize = 10.sp)
                Text(
                    viewModel.health?.let { "${it.modelsLoaded}/${it.totalModels}" } ?: "0/7",
                    color = if (viewModel.health != null) palette.emeraldSuccess else palette.amberWarning,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp
                )
                Text("Ready", color = palette.mutedText, fontSize = 10.sp)
            }
            GlassCard(modifier = Modifier.weight(1f).testTag("dash_quota_kpi")) {
                Text("Quota Left", color = palette.mutedText, fontSize = 10.sp)
                Text(
                    viewModel.quotaInfo?.let { "${it.dailyPredictionsRemaining}/${it.dailyPredictionLimit}" } ?: "—",
                    color = palette.cyanAccent,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp
                )
                Text("Today", color = palette.mutedText, fontSize = 10.sp)
            }
            GlassCard(modifier = Modifier.weight(1f).testTag("dash_dataset_kpi")) {
                Text("Dataset", color = palette.mutedText, fontSize = 10.sp)
                Text(
                    "${viewModel.datasetFormulations}",
                    color = palette.violetAccent,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp
                )
                Text("PLGA", color = palette.mutedText, fontSize = 10.sp)
            }
        }

        viewModel.latestPrediction?.let { pred ->
            GlassCard(borderColor = palette.borderAccent, modifier = Modifier.testTag("dash_latest_card")) {
                Text("Latest Trajectory (${pred.modelInfo.name})", color = palette.cyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                ReleaseCurveCanvas(
                    seriesList = listOf(CurveSeries(pred.modelInfo.name, palette.tealAccent, pred.predictions))
                )
            }
        }

        GradientButton(text = "Launch Formulation Wizard  →", onClick = onNavigatePredict, modifier = Modifier.testTag("dash_launch_wizard_btn"))

        GlassCard {
            Text("MODEL_CARD.md Hold-Out Metrics", color = palette.cyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            viewModel.models.forEach { m ->
                Row(Modifier.fillMaxWidth().testTag("dash_model_row_${m.name}"), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(
                        m.name + if (m.isDefault) " (Default)" else "",
                        color = palette.primaryText,
                        fontSize = 12.sp,
                        fontWeight = if (m.isDefault) FontWeight.SemiBold else FontWeight.Normal
                    )
                    Text("MAE ${m.testMae} | RMSE ${m.testRmse}", color = palette.mutedText, fontSize = 11.sp)
                }
            }
        }

        GlassCard {
            Text("Quick Release Presets", color = palette.cyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            viewModel.presets.forEach { preset ->
                OutlinedButton(
                    onClick = {
                        viewModel.applyPreset(preset)
                        onNavigatePredict()
                    },
                    border = BorderStroke(1.dp, palette.borderSubtle),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().testTag("dash_preset_${preset.presetName}")
                ) {
                    Text(
                        "${preset.presetName} Preset (#${preset.formulationIndex} · PLGA ${MainViewModel.formatPlgaRatio(preset.formulation.laGa)})",
                        color = palette.primaryText,
                        fontSize = 12.sp
                    )
                }
            }
        }

        if (viewModel.isSignedIn) {
            OutlinedButton(
                onClick = onNavigateCompare,
                border = BorderStroke(1.dp, palette.borderAccent),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().testTag("dash_compare_btn")
            ) {
                Text("Compare Slow / Medium / Fast Presets", color = palette.cyanAccent, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}
