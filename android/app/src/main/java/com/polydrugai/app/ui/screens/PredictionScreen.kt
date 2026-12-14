package com.polydrugai.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.ui.components.DomainNoticeCard
import com.polydrugai.app.ui.components.ExpandableSectionCard
import com.polydrugai.app.ui.components.GlassCard
import com.polydrugai.app.ui.components.GradientButton
import com.polydrugai.app.ui.theme.LocalPolyDrugPalette
import com.polydrugai.app.ui.viewmodel.MainViewModel

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PredictionScreen(
    viewModel: MainViewModel,
    onPredictionComplete: () -> Unit
) {
    val palette = LocalPolyDrugPalette.current
    val f = viewModel.formulation
    val isGuest = !viewModel.isSignedIn

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = palette.input,
        unfocusedContainerColor = palette.input,
        focusedBorderColor = palette.cyanAccent,
        unfocusedBorderColor = palette.borderSubtle,
        focusedTextColor = palette.primaryText,
        unfocusedTextColor = palette.primaryText
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Formulation Prediction Wizard", color = palette.primaryText, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Text("212-feature Ablation C pipeline • Time > 1.0 day", color = palette.mutedText, fontSize = 12.sp)

        if (isGuest) {
            DomainNoticeCard(
                title = "Guest Explorer Mode",
                messages = listOf(
                    "Guests get 2 LightGBM preset predictions/day (${viewModel.quotaInfo?.dailyPredictionsRemaining ?: 2} left).",
                    "Sign in free for custom formulation descriptors, all 7 models, and PDF exports."
                ),
                modifier = Modifier.testTag("pred_guest_notice")
            )
        }

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            viewModel.presets.forEach { preset ->
                OutlinedButton(
                    onClick = { viewModel.applyPreset(preset) },
                    border = BorderStroke(1.dp, palette.borderAccent),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f).testTag("pred_preset_${preset.presetName}")
                ) {
                    Text(preset.presetName, color = palette.cyanAccent, fontSize = 11.sp)
                }
            }
        }

        GlassCard {
            Text("Primary ML Model", color = palette.cyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            val modelNames = viewModel.models.map { it.name }.ifEmpty {
                listOf("LightGBM", "RandomForest", "CatBoost", "XGBoost", "DecisionTree", "NeuralNetwork", "LogisticRegression_TTR")
            }
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                modelNames.forEach { m ->
                    val enabled = !isGuest || m == "LightGBM"
                    val selected = (if (isGuest) "LightGBM" else viewModel.selectedModel) == m
                    FilterChip(
                        selected = selected,
                        enabled = enabled,
                        onClick = { if (enabled) viewModel.selectedModel = m },
                        label = { Text(m, fontSize = 11.sp) },
                        modifier = Modifier.testTag("pred_model_$m"),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = palette.tealAccent.copy(alpha = 0.25f),
                            selectedLabelColor = palette.cyanAccent,
                            containerColor = palette.input,
                            labelColor = palette.mutedText
                        )
                    )
                }
            }

            if (!isGuest) {
                Text("Overlay Comparison Models", color = palette.mutedText, fontSize = 11.sp)
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    modelNames.filter { it != viewModel.selectedModel }.forEach { m ->
                        val selected = viewModel.selectedOverlays.contains(m)
                        FilterChip(
                            selected = selected,
                            onClick = { viewModel.toggleOverlayModel(m) },
                            label = { Text(m, fontSize = 10.sp) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = palette.violetAccent.copy(alpha = 0.25f),
                                selectedLabelColor = palette.primaryText,
                                containerColor = palette.input,
                                labelColor = palette.mutedText
                            )
                        )
                    }
                }
            }
        }

        ExpandableSectionCard(
            title = "1. Drug Properties",
            subtitle = "MW, TPSA, Heteroatoms, LogP",
            initiallyExpanded = true,
            headerTag = "pred_section_drug"
        ) {
            OutlinedTextField(
                value = viewModel.runTitle,
                onValueChange = { viewModel.runTitle = it },
                label = { Text("Run Title") },
                colors = fieldColors,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().testTag("pred_title_field")
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Drug MW (g/mol)", f.drugMw, !isGuest, Modifier.weight(1f).testTag("pred_num_drug_mw")) {
                    viewModel.formulation = f.copy(drugMw = it)
                }
                NumericInput("Drug TPSA (A2)", f.drugTpsa, !isGuest, Modifier.weight(1f).testTag("pred_num_drug_tpsa")) {
                    viewModel.formulation = f.copy(drugTpsa = it)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Heteroatoms", f.numberOfHeteroatoms, !isGuest, Modifier.weight(1f).testTag("pred_num_heteroatoms")) {
                    viewModel.formulation = f.copy(numberOfHeteroatoms = it)
                }
                NumericInput("Drug LogP", f.drugLogP, !isGuest, Modifier.weight(1f).testTag("pred_num_drug_logp")) {
                    viewModel.formulation = f.copy(drugLogP = it)
                }
            }
        }

        ExpandableSectionCard(
            title = "2. Polymer (PLGA) Properties",
            subtitle = "Stoichiometry: PLGA ${MainViewModel.formatPlgaRatio(f.laGa)}",
            initiallyExpanded = true,
            headerTag = "pred_section_polymer"
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Polymer MW (kDa)", f.polymerMw, !isGuest, Modifier.weight(1f).testTag("pred_num_polymer_mw")) {
                    viewModel.formulation = f.copy(polymerMw = it)
                }
                NumericInput("LA:GA (1.0-5.67)", f.laGa, !isGuest, Modifier.weight(1f).testTag("pred_num_la_ga")) {
                    viewModel.formulation = f.copy(laGa = it)
                }
            }
        }

        ExpandableSectionCard(
            title = "3. Formulation Parameters",
            subtitle = "Drug/polymer ratio, size, loading, EE%, surfactant",
            initiallyExpanded = false,
            headerTag = "pred_section_formulation"
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Drug/Polymer Ratio", f.initialDrugToPolymerRatio, !isGuest, Modifier.weight(1f).testTag("pred_num_ratio")) {
                    viewModel.formulation = f.copy(initialDrugToPolymerRatio = it)
                }
                NumericInput("Particle Size (um)", f.particleSize, !isGuest, Modifier.weight(1f).testTag("pred_num_particle_size")) {
                    viewModel.formulation = f.copy(particleSize = it)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Drug Loading (0-1)", f.drugLoadingCapacity, !isGuest, Modifier.weight(1f).testTag("pred_num_loading")) {
                    viewModel.formulation = f.copy(drugLoadingCapacity = it)
                }
                NumericInput("Encap. Eff (%)", f.drugEncapsulationEfficiency, !isGuest, Modifier.weight(1f).testTag("pred_num_ee")) {
                    viewModel.formulation = f.copy(drugEncapsulationEfficiency = it)
                }
            }
            NumericInput("Surfactant (%)", f.surfactantPercent, !isGuest, Modifier.fillMaxWidth().testTag("pred_num_surfactant")) {
                viewModel.formulation = f.copy(surfactantPercent = it)
            }
        }

        ExpandableSectionCard(
            title = "4. Release Kinetics & Time Conditions",
            subtitle = "Time > 1.0d + all 10 Korsmeyer-Peppas & Weibull inputs",
            initiallyExpanded = true,
            headerTag = "pred_section_kinetics"
        ) {
            OutlinedTextField(
                value = viewModel.timePointsInput,
                onValueChange = { viewModel.timePointsInput = it },
                label = { Text("Time Points in Days (> 1.0)") },
                colors = fieldColors,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().testTag("pred_time_points_field")
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("KP k", f.kpK, !isGuest, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(kpK = it)
                }
                NumericInput("KP n", f.kpN, !isGuest, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(kpN = it)
                }
                NumericInput("KP R2", f.kpR2, !isGuest, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(kpR2 = it)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("KP k SE", f.kpKSe, !isGuest, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(kpKSe = it)
                }
                NumericInput("KP n SE", f.kpNSe, !isGuest, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(kpNSe = it)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Weibull alpha", f.weibullAlpha, !isGuest, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(weibullAlpha = it)
                }
                NumericInput("Weibull beta", f.weibullBeta, !isGuest, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(weibullBeta = it)
                }
                NumericInput("Weibull R2", f.weibullR2, !isGuest, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(weibullR2 = it)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Weibull alpha SE", f.weibullAlphaSe, !isGuest, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(weibullAlphaSe = it)
                }
                NumericInput("Weibull beta SE", f.weibullBetaSe, !isGuest, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(weibullBetaSe = it)
                }
            }
        }

        viewModel.errorMessage?.let {
            Text(it, color = palette.roseDanger, fontSize = 12.sp, modifier = Modifier.testTag("pred_error_text"))
        }

        GradientButton(
            text = if (viewModel.isBusy) "Running Inference..." else "Predict Drug Release  →",
            enabled = !viewModel.isBusy,
            modifier = Modifier.testTag("pred_run_btn"),
            onClick = { viewModel.runPrediction(onPredictionComplete) }
        )
    }
}

@Composable
private fun NumericInput(
    label: String,
    value: Double,
    enabled: Boolean,
    modifier: Modifier = Modifier,
    onChange: (Double) -> Unit
) {
    val palette = LocalPolyDrugPalette.current
    var textValue by remember(value) { mutableStateOf(value.toString()) }
    var isInvalid by remember { mutableStateOf(false) }

    OutlinedTextField(
        value = textValue,
        enabled = enabled,
        isError = isInvalid,
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        onValueChange = { incoming ->
            textValue = incoming
            val trimmed = incoming.trim()
            if (trimmed.isEmpty() || trimmed == "-" || trimmed == "." || trimmed == "-.") {
                isInvalid = false
                return@OutlinedTextField
            }
            val parsed = trimmed.toDoubleOrNull()
            if (parsed == null || !parsed.isFinite()) {
                isInvalid = true
            } else {
                isInvalid = false
                onChange(parsed)
            }
        },
        label = { Text(label, fontSize = 10.sp) },
        colors = OutlinedTextFieldDefaults.colors(
            focusedContainerColor = palette.input,
            unfocusedContainerColor = palette.input,
            focusedBorderColor = palette.cyanAccent,
            unfocusedBorderColor = palette.borderSubtle,
            focusedTextColor = palette.primaryText,
            unfocusedTextColor = palette.primaryText
        ),
        shape = RoundedCornerShape(12.dp),
        modifier = modifier
    )
}
