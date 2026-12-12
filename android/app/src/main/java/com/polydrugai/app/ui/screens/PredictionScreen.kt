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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.ui.components.ExpandableSectionCard
import com.polydrugai.app.ui.components.GlassCard
import com.polydrugai.app.ui.components.GradientButton
import com.polydrugai.app.ui.theme.BorderCyan
import com.polydrugai.app.ui.theme.BorderSubtle
import com.polydrugai.app.ui.theme.CyanAccent
import com.polydrugai.app.ui.theme.MutedText
import com.polydrugai.app.ui.theme.NavyInput
import com.polydrugai.app.ui.theme.NavySurface
import com.polydrugai.app.ui.theme.RoseDanger
import com.polydrugai.app.ui.theme.WhiteText
import com.polydrugai.app.ui.viewmodel.MainViewModel

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PredictionScreen(
    viewModel: MainViewModel,
    onPredictionComplete: () -> Unit
) {
    val f = viewModel.formulation
    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = NavyInput,
        unfocusedContainerColor = NavyInput,
        focusedBorderColor = CyanAccent,
        unfocusedBorderColor = BorderSubtle,
        focusedTextColor = WhiteText,
        unfocusedTextColor = WhiteText
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("New Prediction", color = WhiteText, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Text("212-feature Ablation C pipeline • Time > 1.0 day", color = MutedText, fontSize = 12.sp)

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            viewModel.presets.forEach { preset ->
                OutlinedButton(
                    onClick = { viewModel.applyPreset(preset) },
                    border = BorderStroke(1.dp, BorderCyan),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Text(preset.presetName, color = CyanAccent, fontSize = 11.sp)
                }
            }
        }

        GlassCard {
            Text("Select ML Model", color = CyanAccent, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            val modelNames = viewModel.models.map { it.name }.ifEmpty {
                listOf("LightGBM", "RandomForest", "CatBoost", "XGBoost", "DecisionTree", "NeuralNetwork", "LogisticRegression_TTR")
            }
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                modelNames.forEach { m ->
                    val selected = viewModel.selectedModel == m
                    FilterChip(
                        selected = selected,
                        onClick = { viewModel.selectedModel = m },
                        label = { Text(m, fontSize = 11.sp) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = CyanAccent.copy(alpha = 0.22f),
                            selectedLabelColor = CyanAccent,
                            containerColor = NavyInput,
                            labelColor = MutedText
                        )
                    )
                }
            }
        }

        ExpandableSectionCard(
            title = "Drug Properties",
            subtitle = "MW, TPSA, Heteroatoms, LogP",
            initiallyExpanded = true
        ) {
            OutlinedTextField(
                value = viewModel.runTitle,
                onValueChange = { viewModel.runTitle = it },
                label = { Text("Run Title") },
                colors = fieldColors,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Drug MW", f.drugMw, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(drugMw = it)
                }
                NumericInput("Drug TPSA", f.drugTpsa, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(drugTpsa = it)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Heteroatoms", f.numberOfHeteroatoms, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(numberOfHeteroatoms = it)
                }
                NumericInput("Drug LogP", f.drugLogP, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(drugLogP = it)
                }
            }
        }

        ExpandableSectionCard(
            title = "Polymer (PLGA) Properties",
            subtitle = "Polymer MW & LA:GA ratio",
            initiallyExpanded = true
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Polymer MW (kDa)", f.polymerMw, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(polymerMw = it)
                }
                NumericInput("LA:GA (1.0-5.67)", f.laGa, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(laGa = it)
                }
            }
        }

        ExpandableSectionCard(
            title = "Formulation Parameters",
            subtitle = "Particle size, loading, encapsulation, surfactant",
            initiallyExpanded = false
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Particle Size (um)", f.particleSize, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(particleSize = it)
                }
                NumericInput("Encap. Eff (%)", f.drugEncapsulationEfficiency, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(drugEncapsulationEfficiency = it)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Drug Loading (0-1)", f.drugLoadingCapacity, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(drugLoadingCapacity = it)
                }
                NumericInput("Surfactant (%)", f.surfactantPercent, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(surfactantPercent = it)
                }
            }
        }

        ExpandableSectionCard(
            title = "PK & Process Parameters",
            subtitle = "Time points (> 1.0d), Korsmeyer-Peppas & Weibull",
            initiallyExpanded = true
        ) {
            OutlinedTextField(
                value = viewModel.timePointsInput,
                onValueChange = { viewModel.timePointsInput = it },
                label = { Text("Time Points in Days (> 1.0)") },
                colors = fieldColors,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("KP k", f.kpK, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(kpK = it)
                }
                NumericInput("KP n", f.kpN, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(kpN = it)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumericInput("Weibull alpha", f.weibullAlpha, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(weibullAlpha = it)
                }
                NumericInput("Weibull beta", f.weibullBeta, Modifier.weight(1f)) {
                    viewModel.formulation = f.copy(weibullBeta = it)
                }
            }
        }

        viewModel.errorMessage?.let {
            Text(it, color = RoseDanger, fontSize = 12.sp)
        }

        GradientButton(
            text = if (viewModel.isBusy) "Running Inference..." else "Predict Drug Release  →",
            enabled = !viewModel.isBusy,
            onClick = { viewModel.runPrediction(onPredictionComplete) }
        )
    }
}

@Composable
private fun NumericInput(
    label: String,
    value: Double,
    modifier: Modifier = Modifier,
    onChange: (Double) -> Unit
) {
    OutlinedTextField(
        value = value.toString(),
        onValueChange = { text -> text.toDoubleOrNull()?.let(onChange) },
        label = { Text(label, fontSize = 11.sp) },
        colors = OutlinedTextFieldDefaults.colors(
            focusedContainerColor = NavyInput,
            unfocusedContainerColor = NavyInput,
            focusedBorderColor = CyanAccent,
            unfocusedBorderColor = BorderSubtle,
            focusedTextColor = WhiteText,
            unfocusedTextColor = WhiteText
        ),
        shape = RoundedCornerShape(12.dp),
        modifier = modifier
    )
}
