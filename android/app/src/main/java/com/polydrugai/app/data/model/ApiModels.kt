package com.polydrugai.app.data.model

import com.google.gson.annotations.SerializedName

data class HealthResponse(
    val status: String,
    val service: String,
    @SerializedName("models_loaded") val modelsLoaded: Int,
    @SerializedName("total_models") val totalModels: Int,
    @SerializedName("default_model") val defaultModel: String
)

data class ModelSpecDto(
    val name: String,
    val filename: String,
    val algorithm: String,
    @SerializedName("test_mae") val testMae: Double,
    @SerializedName("test_rmse") val testRmse: Double,
    @SerializedName("is_default") val isDefault: Boolean,
    val notes: String,
    val loaded: Boolean
)

data class ModelsResponse(
    @SerializedName("default_model") val defaultModel: String,
    val domain: String,
    val models: List<ModelSpecDto>
)

data class AccessQuotaResponse(
    val tier: String = "guest",
    @SerializedName("entitlement_source") val entitlementSource: String = "anonymous_guest",
    @SerializedName("daily_prediction_limit") val dailyPredictionLimit: Int = 2,
    @SerializedName("daily_predictions_used") val dailyPredictionsUsed: Int = 0,
    @SerializedName("daily_predictions_remaining") val dailyPredictionsRemaining: Int = 2,
    @SerializedName("daily_pdf_upload_limit") val dailyPdfUploadLimit: Int = 0,
    @SerializedName("daily_pdf_uploads_used") val dailyPdfUploadsUsed: Int = 0,
    @SerializedName("daily_pdf_uploads_remaining") val dailyPdfUploadsRemaining: Int = 0,
    @SerializedName("max_saved_predictions") val maxSavedPredictions: Int = 0,
    @SerializedName("allowed_models") val allowedModels: List<String> = listOf("LightGBM"),
    @SerializedName("presets_only") val presetsOnly: Boolean = true,
    @SerializedName("can_compare") val canCompare: Boolean = false,
    @SerializedName("can_save_cloud") val canSaveCloud: Boolean = false,
    @SerializedName("can_export_pdf") val canExportPdf: Boolean = false,
    @SerializedName("guest_token") val guestToken: String? = null
)

data class AccessUsageSummaryDto(
    val tier: String = "guest",
    @SerializedName("daily_prediction_limit") val dailyPredictionLimit: Int = 2,
    @SerializedName("daily_predictions_used") val dailyPredictionsUsed: Int = 0,
    @SerializedName("daily_predictions_remaining") val dailyPredictionsRemaining: Int = 2,
    @SerializedName("guest_token") val guestToken: String? = null
)

data class FormulationPayload(
    @SerializedName("Drug_MW") val drugMw: Double = 314.469,
    @SerializedName("Drug_TPSA") val drugTpsa: Double = 55.98,
    @SerializedName("Number_of_Heteroatoms") val numberOfHeteroatoms: Double = 4.0,
    @SerializedName("Drug_LogP") val drugLogP: Double = 3.12,
    @SerializedName("Polymer_MW") val polymerMw: Double = 6.622,
    @SerializedName("LA_GA") val laGa: Double = 1.0,
    @SerializedName("Initial_Drug_to_Polymer_Ratio") val initialDrugToPolymerRatio: Double = 0.2,
    @SerializedName("Particle_Size") val particleSize: Double = 35.0,
    @SerializedName("Drug_Loading_Capacity") val drugLoadingCapacity: Double = 0.1,
    @SerializedName("Drug_Encapsulation_Efficiency") val drugEncapsulationEfficiency: Double = 75.0,
    @SerializedName("Surfactant_Percent") val surfactantPercent: Double = 0.5,
    @SerializedName("KP_k") val kpK: Double = 0.397073,
    @SerializedName("KP_n") val kpN: Double = 0.75,
    @SerializedName("KP_r2") val kpR2: Double = 0.985,
    @SerializedName("KP_k_se") val kpKSe: Double = 0.03,
    @SerializedName("KP_n_se") val kpNSe: Double = 0.12,
    @SerializedName("Weibull_alpha") val weibullAlpha: Double = 10.747958,
    @SerializedName("Weibull_beta") val weibullBeta: Double = 0.85,
    @SerializedName("Weibull_r2") val weibullR2: Double = 0.99,
    @SerializedName("Weibull_alpha_se") val weibullAlphaSe: Double = 1.2,
    @SerializedName("Weibull_beta_se") val weibullBetaSe: Double = 0.15
)

data class PredictRequest(
    @SerializedName("model_name") val modelName: String,
    val formulation: FormulationPayload,
    @SerializedName("time_points") val timePoints: List<Double>,
    @SerializedName("additional_models") val additionalModels: List<String> = emptyList()
)

data class ReleasePointDto(
    @SerializedName("time_days") val timeDays: Double,
    @SerializedName("release_fraction_raw") val releaseFractionRaw: Double,
    @SerializedName("release_fraction_clipped") val releaseFractionClipped: Double,
    @SerializedName("release_percent") val releasePercent: Double
)

data class ModelInfoSummaryDto(
    val name: String,
    val algorithm: String,
    @SerializedName("reported_test_mae") val reportedTestMae: Double,
    @SerializedName("reported_test_rmse") val reportedTestRmse: Double,
    @SerializedName("is_default") val isDefault: Boolean,
    val notes: String
)

data class PredictResponse(
    @SerializedName("model_info") val modelInfo: ModelInfoSummaryDto,
    val predictions: List<ReleasePointDto>,
    @SerializedName("overlay_models") val overlayModels: Map<String, List<ReleasePointDto>> = emptyMap(),
    val warnings: List<String> = emptyList(),
    val access: AccessUsageSummaryDto? = null
)

data class CompareEntryRequest(
    val label: String,
    val formulation: FormulationPayload
)

data class CompareRequest(
    @SerializedName("model_name") val modelName: String,
    @SerializedName("time_points") val timePoints: List<Double>,
    val formulations: List<CompareEntryRequest>
)

data class ComparisonSeriesDto(
    val label: String,
    @SerializedName("model_name") val modelName: String,
    val predictions: List<ReleasePointDto>,
    val warnings: List<String> = emptyList()
)

data class CompareResponse(
    @SerializedName("time_points") val timePoints: List<Double>,
    val comparisons: List<ComparisonSeriesDto>,
    @SerializedName("shared_warnings") val sharedWarnings: List<String> = emptyList(),
    val access: AccessUsageSummaryDto? = null
)

data class DatasetSummaryDto(
    @SerializedName("total_rows") val totalRows: Int,
    @SerializedName("ablation_c_rows_gt_1d") val ablationCRowsGt1d: Int,
    @SerializedName("unique_formulations") val uniqueFormulations: Int,
    @SerializedName("unique_drugs") val uniqueDrugs: Int
)

data class PresetDto(
    @SerializedName("preset_name") val presetName: String,
    val description: String,
    @SerializedName("formulation_index") val formulationIndex: Int,
    val formulation: FormulationPayload,
    @SerializedName("suggested_time_points") val suggestedTimePoints: List<Double>
)

data class ReferenceDrugDto(
    val id: String,
    val label: String,
    @SerializedName("Drug_MW") val drugMw: Double,
    @SerializedName("Drug_TPSA") val drugTpsa: Double,
    @SerializedName("Number_of_Heteroatoms") val numberOfHeteroatoms: Int,
    @SerializedName("Drug_LogP") val drugLogP: Double,
    @SerializedName("formulation_count") val formulationCount: Int
)

data class ReferencePolymerDto(
    val id: String,
    val label: String,
    @SerializedName("Polymer_MW") val polymerMw: Double,
    @SerializedName("LA_GA") val laGa: Double,
    @SerializedName("formulation_count") val formulationCount: Int
)

data class ReferenceDatasetsResponse(
    val summary: DatasetSummaryDto,
    val presets: List<PresetDto>,
    val drugs: List<ReferenceDrugDto>,
    val polymers: List<ReferencePolymerDto>
)

data class HistoryRecord(
    val id: String,
    val title: String,
    val modelName: String,
    val predictions: List<ReleasePointDto>,
    val warnings: List<String>,
    val createdAtLabel: String
)

data class ReportUploadResponse(
    val reportId: String,
    val ownerUid: String,
    val fileName: String,
    val storagePath: String,
    val contentType: String,
    val fileSize: Long,
    val predictionId: String = ""
)

data class ReportItemDto(
    val reportId: String,
    val ownerUid: String,
    val fileName: String,
    val storagePath: String,
    val contentType: String,
    val fileSize: Long? = null,
    val createdAt: String? = null,
    val predictionId: String? = null,
    val predictionTitle: String? = null,
    val modelName: String? = null
)

data class ReportListResponse(
    val ownerUid: String,
    val reports: List<ReportItemDto>
)

data class ReportDeleteResponse(
    val deleted: Boolean,
    val reportId: String,
    val storagePath: String
)

data class ReportRecord(
    val reportId: String,
    val ownerUid: String,
    val fileName: String,
    val storagePath: String,
    val contentType: String = "application/pdf",
    val fileSize: Long = 0L,
    val predictionId: String = "",
    val predictionTitle: String = "",
    val modelName: String = "",
    val createdAtLabel: String = ""
)
