package com.polydrugai.app.ui.viewmodel

import android.app.Application
import com.polydrugai.app.BuildConfig
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.polydrugai.app.data.firebase.FirebaseRepository
import com.polydrugai.app.data.firebase.ResearcherProfile
import com.polydrugai.app.data.model.CompareEntryRequest
import com.polydrugai.app.data.model.CompareRequest
import com.polydrugai.app.data.model.CompareResponse
import com.polydrugai.app.data.model.FormulationPayload
import com.polydrugai.app.data.model.HealthResponse
import com.polydrugai.app.data.model.HistoryRecord
import com.polydrugai.app.data.model.ModelSpecDto
import com.polydrugai.app.data.model.PredictRequest
import com.polydrugai.app.data.model.PredictResponse
import com.polydrugai.app.data.model.PresetDto
import com.polydrugai.app.data.model.ReferenceDrugDto
import com.polydrugai.app.data.model.ReferencePolymerDto
import com.polydrugai.app.data.model.ReportRecord
import com.polydrugai.app.data.remote.RetrofitClient
import com.polydrugai.app.utils.PdfReportGenerator
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainViewModel(application: Application) : AndroidViewModel(application) {
    private val appContext = application.applicationContext
    private val firebaseRepo = FirebaseRepository(appContext)

    var apiBaseUrl by mutableStateOf(BuildConfig.DEFAULT_API_BASE_URL)
    var health by mutableStateOf<HealthResponse?>(null)
    var models by mutableStateOf<List<ModelSpecDto>>(emptyList())
    var presets by mutableStateOf<List<PresetDto>>(emptyList())
    var drugs by mutableStateOf<List<ReferenceDrugDto>>(emptyList())
    var polymers by mutableStateOf<List<ReferencePolymerDto>>(emptyList())
    var datasetTotalRows by mutableStateOf(0)
    var datasetFormulations by mutableStateOf(0)

    var currentProfile by mutableStateOf<ResearcherProfile?>(null)
    val isFirebaseConfigured: Boolean get() = firebaseRepo.isConfigured
    var authError by mutableStateOf<String?>(null)

    var selectedModel by mutableStateOf("LightGBM")
    var formulation by mutableStateOf(FormulationPayload())
    var timePointsInput by mutableStateOf("2, 5, 7, 10, 14, 21, 28, 45, 60")
    var runTitle by mutableStateOf("PLGA Release Run")

    var latestPrediction by mutableStateOf<PredictResponse?>(null)
    var latestPredictionId by mutableStateOf("")
    var latestCompare by mutableStateOf<CompareResponse?>(null)
    var history by mutableStateOf<List<HistoryRecord>>(emptyList())
    var reports by mutableStateOf<List<ReportRecord>>(emptyList())

    var isBusy by mutableStateOf(false)
    var isReportBusy by mutableStateOf(false)
    var reportProgress by mutableStateOf(0f)
    var reportStatus by mutableStateOf<String?>(null)
    var reportError by mutableStateOf<String?>(null)
    var statusMessage by mutableStateOf<String?>(null)
    var errorMessage by mutableStateOf<String?>(null)

    init {
        refreshBackend()
    }

    fun refreshBackend() {
        viewModelScope.launch {
            errorMessage = null
            try {
                val api = RetrofitClient.getService(apiBaseUrl)
                health = api.getHealth()
                models = api.getModels().models
                val ref = api.getReferenceDatasets()
                presets = ref.presets
                drugs = ref.drugs
                polymers = ref.polymers
                datasetTotalRows = ref.summary.totalRows
                datasetFormulations = ref.summary.uniqueFormulations
                val uid = firebaseRepo.currentUserUid()
                if (uid != null) {
                    runCatching { firebaseRepo.fetchProfile(uid) }.getOrNull()?.let {
                        currentProfile = it
                    }
                    val histRes = firebaseRepo.loadHistory()
                    history = histRes.value
                    if (!histRes.syncedToCloud && histRes.warning != null) {
                        statusMessage = histRes.warning
                    }
                    refreshReports()
                }
            } catch (e: Exception) {
                errorMessage = "API connection failed (${apiBaseUrl}): ${e.localizedMessage}"
            }
        }
    }

    fun applyPreset(preset: PresetDto) {
        formulation = preset.formulation
        runTitle = "${preset.presetName} Preset (#${preset.formulationIndex})"
        if (preset.suggestedTimePoints.isNotEmpty()) {
            timePointsInput = preset.suggestedTimePoints.joinToString(", ")
        }
        statusMessage = "Loaded ${preset.presetName} preset."
    }

    fun signIn(email: String, password: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            isBusy = true
            authError = null
            try {
                currentProfile = firebaseRepo.signIn(email.trim(), password)
                val histRes = firebaseRepo.loadHistory()
                history = histRes.value
                statusMessage = histRes.warning
                refreshReports()
                onSuccess()
            } catch (e: Exception) {
                authError = e.localizedMessage ?: "Sign in failed."
            } finally {
                isBusy = false
            }
        }
    }

    fun register(email: String, password: String, name: String, institution: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            isBusy = true
            authError = null
            try {
                val regRes = firebaseRepo.register(email.trim(), password, name.trim(), institution.trim())
                currentProfile = regRes.value
                statusMessage = regRes.warning
                onSuccess()
            } catch (e: Exception) {
                authError = e.localizedMessage ?: "Registration failed."
            } finally {
                isBusy = false
            }
        }
    }

    fun signOut() {
        firebaseRepo.signOut()
        currentProfile = null
        reports = emptyList()
    }

    fun runPrediction(onSuccess: () -> Unit) {
        val parsedTimes = timePointsInput
            .split(",")
            .mapNotNull { it.trim().toDoubleOrNull() }
            .filter { it > 1.0 }

        if (parsedTimes.isEmpty()) {
            errorMessage = "Provide at least one time point strictly > 1.0 day."
            return
        }

        viewModelScope.launch {
            isBusy = true
            errorMessage = null
            try {
                val api = RetrofitClient.getService(apiBaseUrl)
                val overlays = listOf("RandomForest", "CatBoost").filter { it != selectedModel }
                val res = api.predict(
                    PredictRequest(
                        modelName = selectedModel,
                        formulation = formulation,
                        timePoints = parsedTimes,
                        additionalModels = overlays
                    )
                )
                latestPrediction = res
                val saveRes = firebaseRepo.savePrediction(runTitle, res)
                latestPredictionId = saveRes.value.id
                history = listOf(saveRes.value) + history
                statusMessage = saveRes.warning
                onSuccess()
            } catch (e: Exception) {
                errorMessage = "Prediction failed: ${e.localizedMessage}"
            } finally {
                isBusy = false
            }
        }
    }

    fun runPresetComparison() {
        if (presets.isEmpty()) {
            errorMessage = "Reference presets unavailable; check backend connection."
            return
        }
        val parsedTimes = timePointsInput
            .split(",")
            .mapNotNull { it.trim().toDoubleOrNull() }
            .filter { it > 1.0 }
            .ifEmpty { listOf(2.0, 7.0, 14.0, 28.0, 60.0) }

        viewModelScope.launch {
            isBusy = true
            errorMessage = null
            try {
                val api = RetrofitClient.getService(apiBaseUrl)
                latestCompare = api.compare(
                    CompareRequest(
                        modelName = selectedModel,
                        timePoints = parsedTimes,
                        formulations = presets.map {
                            CompareEntryRequest(label = it.presetName, formulation = it.formulation)
                        }
                    )
                )
            } catch (e: Exception) {
                errorMessage = "Comparison failed: ${e.localizedMessage}"
            } finally {
                isBusy = false
            }
        }
    }

    fun generateAndUploadReport() {
        val pred = latestPrediction ?: run {
            reportError = "Run a prediction before generating a PDF report."
            return
        }
        viewModelScope.launch {
            isReportBusy = true
            reportProgress = 0.2f
            reportError = null
            reportStatus = "Generating scientific PDF report..."

            try {
                val researcher = currentProfile?.displayName ?: firebaseRepo.currentUserEmail() ?: "Researcher"
                val reportId = "rep_${System.currentTimeMillis()}"
                val fileName = "PolyDrugAI_${pred.modelInfo.name}_$reportId.pdf"
                val pdfBytes = withContext(Dispatchers.Default) {
                    PdfReportGenerator.buildPredictionPdfBytes(runTitle, researcher, formulation, pred)
                }
                reportProgress = 0.55f

                val token = firebaseRepo.getIdToken()
                if (token.isNullOrBlank()) {
                    val localFile = File(appContext.filesDir, fileName)
                    withContext(Dispatchers.IO) { localFile.writeBytes(pdfBytes) }
                    reportError = "Sign in with Firebase Auth to upload to private Supabase Storage. Saved locally at ${localFile.name}."
                    reportProgress = 0f
                    return@launch
                }

                reportStatus = "Uploading PDF to Supabase Storage via Flask..."
                val api = RetrofitClient.getService(apiBaseUrl)
                val part = MultipartBody.Part.createFormData(
                    "file",
                    fileName,
                    pdfBytes.toRequestBody("application/pdf".toMediaType())
                )
                val uploaded = api.uploadReport(
                    authHeader = "Bearer $token",
                    file = part,
                    reportId = reportId.toRequestBody("text/plain".toMediaType()),
                    predictionId = latestPredictionId.toRequestBody("text/plain".toMediaType())
                )
                reportProgress = 0.85f

                val nowLabel = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(Date())
                val record = ReportRecord(
                    reportId = uploaded.reportId,
                    ownerUid = uploaded.ownerUid,
                    fileName = uploaded.fileName,
                    storagePath = uploaded.storagePath,
                    contentType = uploaded.contentType,
                    fileSize = uploaded.fileSize,
                    predictionId = uploaded.predictionId,
                    predictionTitle = runTitle,
                    modelName = pred.modelInfo.name,
                    createdAtLabel = nowLabel
                )
                firebaseRepo.saveReportMetadata(record)
                reports = listOf(record) + reports.filterNot { it.reportId == record.reportId }
                reportProgress = 1.0f
                reportStatus = "Uploaded ${uploaded.fileName} (${uploaded.fileSize / 1024} KB)."
            } catch (e: Exception) {
                reportError = "Report upload failed: ${e.localizedMessage}"
                reportProgress = 0f
            } finally {
                isReportBusy = false
            }
        }
    }

    fun refreshReports() {
        viewModelScope.launch {
            val token = firebaseRepo.getIdToken() ?: return@launch
            try {
                val api = RetrofitClient.getService(apiBaseUrl)
                val listRes = api.listReports("Bearer $token")
                reports = listRes.reports.map {
                    ReportRecord(
                        reportId = it.reportId,
                        ownerUid = it.ownerUid,
                        fileName = it.fileName,
                        storagePath = it.storagePath,
                        contentType = it.contentType,
                        fileSize = it.fileSize ?: 0L,
                        createdAtLabel = it.createdAt ?: ""
                    )
                }
            } catch (e: Exception) {
                reportError = "Unable to sync cloud reports: ${e.localizedMessage}"
            }
        }
    }

    fun downloadReport(report: ReportRecord) {
        viewModelScope.launch {
            val token = firebaseRepo.getIdToken() ?: run {
                reportError = "Sign in with Firebase Auth to download private PDF reports."
                return@launch
            }
            isReportBusy = true
            reportError = null
            try {
                val api = RetrofitClient.getService(apiBaseUrl)
                val body = api.downloadReport("Bearer $token", report.reportId)
                val targetFile = File(appContext.filesDir, report.fileName.ifBlank { "${report.reportId}.pdf" })
                withContext(Dispatchers.IO) {
                    body.byteStream().use { input ->
                        targetFile.outputStream().use { output -> input.copyTo(output) }
                    }
                }
                reportStatus = "Downloaded PDF to ${targetFile.absolutePath}"
            } catch (e: Exception) {
                reportError = "Download failed: ${e.localizedMessage}"
            } finally {
                isReportBusy = false
            }
        }
    }

    fun deleteReport(report: ReportRecord) {
        viewModelScope.launch {
            val token = firebaseRepo.getIdToken() ?: return@launch
            isReportBusy = true
            reportError = null
            try {
                val api = RetrofitClient.getService(apiBaseUrl)
                api.deleteReport("Bearer $token", report.reportId)
                firebaseRepo.deleteReportMetadata(report.reportId)
                reports = reports.filterNot { it.reportId == report.reportId }
                reportStatus = "Deleted report ${report.fileName}"
            } catch (e: Exception) {
                reportError = "Delete failed: ${e.localizedMessage}"
            } finally {
                isReportBusy = false
            }
        }
    }
}
