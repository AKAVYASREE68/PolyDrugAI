package com.polydrugai.app.ui.viewmodel

import android.app.Application
import android.content.Context
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.FileProvider
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.polydrugai.app.BuildConfig
import com.polydrugai.app.data.firebase.FirebaseRepository
import com.polydrugai.app.data.firebase.ResearcherProfile
import com.polydrugai.app.data.model.AccessQuotaResponse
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
import com.polydrugai.app.ui.theme.ThemePreference
import com.polydrugai.app.utils.PdfReportGenerator
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import retrofit2.HttpException
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainViewModel(application: Application) : AndroidViewModel(application) {
    private val appContext = application.applicationContext
    private val prefs = appContext.getSharedPreferences("polydrug_prefs", Context.MODE_PRIVATE)
    private val firebaseRepo = FirebaseRepository(appContext)

    var apiBaseUrl by mutableStateOf(
        prefs.getString("api_base_url", BuildConfig.DEFAULT_API_BASE_URL)
            ?: BuildConfig.DEFAULT_API_BASE_URL
    )
    var themePreference by mutableStateOf(
        runCatching {
            ThemePreference.valueOf(prefs.getString("theme_pref", ThemePreference.DARK.name) ?: ThemePreference.DARK.name)
        }.getOrDefault(ThemePreference.DARK)
    )
    var guestMode by mutableStateOf(false)
    private var guestToken by mutableStateOf(prefs.getString("guest_token", null))
    var quotaInfo by mutableStateOf<AccessQuotaResponse?>(null)

    var health by mutableStateOf<HealthResponse?>(null)
    var models by mutableStateOf<List<ModelSpecDto>>(emptyList())
    var presets by mutableStateOf<List<PresetDto>>(emptyList())
    var drugs by mutableStateOf<List<ReferenceDrugDto>>(emptyList())
    var polymers by mutableStateOf<List<ReferencePolymerDto>>(emptyList())
    var datasetTotalRows by mutableStateOf(0)
    var datasetFormulations by mutableStateOf(0)

    var currentProfile by mutableStateOf<ResearcherProfile?>(null)
    val isFirebaseConfigured: Boolean get() = firebaseRepo.isConfigured
    val isSignedIn: Boolean get() = firebaseRepo.currentUserUid() != null
    var authError by mutableStateOf<String?>(null)
    var authMessage by mutableStateOf<String?>(null)

    var selectedModel by mutableStateOf("LightGBM")
    var selectedOverlays by mutableStateOf(setOf("RandomForest", "CatBoost"))
    var formulation by mutableStateOf(FormulationPayload())
    var timePointsInput by mutableStateOf("2, 5, 7, 10, 14, 21, 28, 45, 60")
    var runTitle by mutableStateOf("PLGA Release Run")

    var latestPrediction by mutableStateOf<PredictResponse?>(null)
    var latestPredictionId by mutableStateOf("")
    var latestCompare by mutableStateOf<CompareResponse?>(null)
    var resultsTab by mutableStateOf("profile")
    var history by mutableStateOf<List<HistoryRecord>>(emptyList())
    var reports by mutableStateOf<List<ReportRecord>>(emptyList())
    var lastDownloadedFilePath by mutableStateOf<String?>(null)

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

    fun updateTheme(next: ThemePreference) {
        themePreference = next
        prefs.edit().putString("theme_pref", next.name).apply()
    }

    fun saveApiBaseUrlAndReconnect(newUrl: String) {
        val cleaned = newUrl.trim().ifBlank { BuildConfig.DEFAULT_API_BASE_URL }
        apiBaseUrl = cleaned
        prefs.edit().putString("api_base_url", cleaned).apply()
        refreshBackend()
    }

    fun enterGuestMode() {
        guestMode = true
        selectedModel = "LightGBM"
        selectedOverlays = emptySet()
        presets.getOrNull(1)?.let { applyPreset(it) }
        refreshQuota()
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
                    guestMode = false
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
                refreshQuota()
            } catch (e: Exception) {
                errorMessage = "API connection failed ($apiBaseUrl): ${e.localizedMessage}"
            }
        }
    }

    fun refreshQuota() {
        viewModelScope.launch {
            runCatching {
                val api = RetrofitClient.getService(apiBaseUrl)
                val token = firebaseRepo.getIdToken()
                val res = api.getAccessQuota(
                    authHeader = token?.let { "Bearer $it" },
                    guestToken = if (token == null) guestToken else null
                )
                quotaInfo = res
                res.guestToken?.let {
                    guestToken = it
                    prefs.edit().putString("guest_token", it).apply()
                }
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

    fun applyDrug(drug: ReferenceDrugDto) {
        formulation = formulation.copy(
            drugMw = drug.drugMw,
            drugTpsa = drug.drugTpsa,
            numberOfHeteroatoms = drug.numberOfHeteroatoms.toDouble(),
            drugLogP = drug.drugLogP
        )
        statusMessage = "Applied ${drug.label} descriptors."
    }

    fun applyPolymer(polymer: ReferencePolymerDto) {
        formulation = formulation.copy(
            polymerMw = polymer.polymerMw,
            laGa = polymer.laGa
        )
        statusMessage = "Applied ${polymer.label}."
    }

    fun toggleOverlayModel(model: String) {
        if (!isSignedIn || model == selectedModel) return
        selectedOverlays = if (selectedOverlays.contains(model)) {
            selectedOverlays - model
        } else {
            selectedOverlays + model
        }
    }

    fun signIn(email: String, password: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            isBusy = true
            authError = null
            authMessage = null
            try {
                currentProfile = firebaseRepo.signIn(email.trim(), password)
                guestMode = false
                val histRes = firebaseRepo.loadHistory()
                history = histRes.value
                statusMessage = histRes.warning
                refreshReports()
                refreshQuota()
                onSuccess()
            } catch (e: Exception) {
                authError = com.polydrugai.app.data.firebase.FirebaseErrorHandler.formatAuthError(e)
            } finally {
                isBusy = false
            }
        }
    }

    fun signInWithGoogleIdToken(googleIdToken: String, onSuccess: () -> Unit) {
        if (googleIdToken.isBlank()) {
            authError = "Received empty Google ID token from account selector."
            return
        }
        viewModelScope.launch {
            isBusy = true
            authError = null
            authMessage = null
            try {
                val res = firebaseRepo.signInWithGoogleIdToken(googleIdToken)
                currentProfile = res.value
                guestMode = false
                val histRes = firebaseRepo.loadHistory()
                history = histRes.value
                statusMessage = res.warning ?: histRes.warning
                refreshReports()
                refreshQuota()
                onSuccess()
            } catch (e: Exception) {
                authError = com.polydrugai.app.data.firebase.FirebaseErrorHandler.formatAuthError(e)
            } finally {
                isBusy = false
            }
        }
    }

    fun sendPasswordReset(email: String) {
        if (email.isBlank()) {
            authError = "Enter your email address to reset your password."
            return
        }
        viewModelScope.launch {
            isBusy = true
            authError = null
            authMessage = null
            try {
                firebaseRepo.sendPasswordReset(email)
                authMessage = "Password reset instructions sent if this email exists."
            } catch (e: Exception) {
                authError = e.localizedMessage ?: "Failed to send password reset email."
            } finally {
                isBusy = false
            }
        }
    }

    fun register(email: String, password: String, name: String, institution: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            isBusy = true
            authError = null
            authMessage = null
            try {
                val regRes = firebaseRepo.register(email.trim(), password, name.trim(), institution.trim())
                currentProfile = regRes.value
                guestMode = false
                history = emptyList()
                reports = emptyList()
                statusMessage = regRes.warning
                refreshQuota()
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
        guestMode = false
        guestToken = null
        prefs.edit().remove("guest_token").apply()
        history = emptyList()
        reports = emptyList()
        latestPrediction = null
        latestPredictionId = ""
        latestCompare = null
        lastDownloadedFilePath = null
        quotaInfo = null
        reportStatus = null
        reportError = null
        statusMessage = null
        errorMessage = null
    }

    fun openHistoryRecord(rec: HistoryRecord) {
        latestPrediction = PredictResponse(
            modelInfo = com.polydrugai.app.data.model.ModelInfoSummaryDto(
                name = rec.modelName,
                algorithm = rec.modelName,
                reportedTestMae = models.firstOrNull { it.name == rec.modelName }?.testMae ?: 0.0,
                reportedTestRmse = models.firstOrNull { it.name == rec.modelName }?.testRmse ?: 0.0,
                isDefault = rec.modelName == "LightGBM",
                notes = "Loaded from saved prediction history."
            ),
            predictions = rec.predictions,
            warnings = rec.warnings
        )
        latestPredictionId = rec.id
        runTitle = rec.title
        resultsTab = "profile"
    }

    fun deleteHistoryRecord(rec: HistoryRecord) {
        viewModelScope.launch {
            runCatching { firebaseRepo.deletePrediction(rec.id) }
            history = history.filterNot { it.id == rec.id }
            if (latestPredictionId == rec.id) {
                latestPrediction = null
                latestPredictionId = ""
            }
        }
    }

    fun runPrediction(onSuccess: () -> Unit) {
        val timeParse = parseAndValidateTimePoints(timePointsInput)
        if (timeParse.error != null) {
            errorMessage = timeParse.error
            return
        }
        val parsedTimes = timeParse.times
        if (!formulationValid(formulation)) {
            errorMessage = "All formulation fields must be finite numbers (no NaN/Infinity)."
            return
        }

        viewModelScope.launch {
            isBusy = true
            errorMessage = null
            try {
                val api = RetrofitClient.getService(apiBaseUrl)
                val token = firebaseRepo.getIdToken()
                val effectiveModel = if (token == null) "LightGBM" else selectedModel
                val effectiveOverlays = if (token == null) emptyList() else selectedOverlays.filter { it != effectiveModel }
                val res = api.predict(
                    request = PredictRequest(
                        modelName = effectiveModel,
                        formulation = formulation,
                        timePoints = parsedTimes,
                        additionalModels = effectiveOverlays
                    ),
                    authHeader = token?.let { "Bearer $it" },
                    guestToken = if (token == null) guestToken else null
                )
                latestPrediction = res
                resultsTab = "profile"
                res.access?.let { acc ->
                    acc.guestToken?.let {
                        guestToken = it
                        prefs.edit().putString("guest_token", it).apply()
                    }
                    quotaInfo = (quotaInfo ?: AccessQuotaResponse()).copy(
                        tier = acc.tier,
                        dailyPredictionLimit = acc.dailyPredictionLimit,
                        dailyPredictionsUsed = acc.dailyPredictionsUsed,
                        dailyPredictionsRemaining = acc.dailyPredictionsRemaining
                    )
                }
                if (token != null) {
                    val saveRes = firebaseRepo.savePrediction(runTitle, res)
                    latestPredictionId = saveRes.value.id
                    history = listOf(saveRes.value) + history
                    statusMessage = saveRes.warning
                } else {
                    val localRec = com.polydrugai.app.data.firebase.FirebaseErrorHandler.buildLocalHistoryRecord(
                        title = runTitle,
                        response = res,
                        idPrefix = "local"
                    )
                    latestPredictionId = localRec.id
                    history = listOf(localRec) + history.take(19)
                    statusMessage = "Guest preview complete (saved to local session history)."
                }
                onSuccess()
            } catch (e: HttpException) {
                errorMessage = "Prediction rejected (HTTP ${e.code()}): ${e.response()?.errorBody()?.string() ?: e.message()}"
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
        val timeParse = parseAndValidateTimePoints(timePointsInput)
        val parsedTimes = if (timeParse.times.isNotEmpty()) timeParse.times else listOf(2.0, 7.0, 14.0, 28.0, 60.0)

        viewModelScope.launch {
            isBusy = true
            errorMessage = null
            resultsTab = "compare"
            try {
                val token = firebaseRepo.getIdToken() ?: run {
                    errorMessage = "Preset comparison requires signing in with a Free Researcher account."
                    isBusy = false
                    return@launch
                }
                val api = RetrofitClient.getService(apiBaseUrl)
                latestCompare = api.compare(
                    request = CompareRequest(
                        modelName = selectedModel,
                        timePoints = parsedTimes,
                        formulations = presets.map {
                            CompareEntryRequest(label = it.presetName, formulation = it.formulation)
                        }
                    ),
                    authHeader = "Bearer $token"
                )
                refreshQuota()
            } catch (e: Exception) {
                errorMessage = "Comparison failed: ${e.localizedMessage}"
            } finally {
                isBusy = false
            }
        }
    }

    fun generateLocalPdfPreview(onReadyUri: ((Uri) -> Unit)? = null) {
        val pred = latestPrediction ?: run {
            reportError = "Run a prediction before generating a PDF preview."
            return
        }
        viewModelScope.launch {
            isReportBusy = true
            reportProgress = 0.2f
            reportError = null
            reportStatus = "Generating local scientific PDF preview..."
            try {
                val researcher = currentProfile?.displayName ?: firebaseRepo.currentUserEmail() ?: "Guest Explorer"
                val reportId = "preview_${System.currentTimeMillis()}"
                val fileName = "PolyDrugAI_${pred.modelInfo.name}_$reportId.pdf"
                val pdfBytes = withContext(Dispatchers.Default) {
                    PdfReportGenerator.buildPredictionPdfBytes(runTitle, researcher, formulation, pred)
                }
                val targetFile = File(appContext.filesDir, fileName)
                withContext(Dispatchers.IO) {
                    targetFile.writeBytes(pdfBytes)
                }
                lastDownloadedFilePath = targetFile.absolutePath
                reportProgress = 1.0f
                val uri = createFileProviderUri(targetFile)
                reportStatus = if (uri != null) {
                    "Local FileProvider PDF ready: ${targetFile.name} (${pdfBytes.size / 1024} KB)"
                } else {
                    "Generated local PDF: ${targetFile.name} (${pdfBytes.size / 1024} KB)"
                }
                if (uri != null) onReadyUri?.invoke(uri)
            } catch (e: Exception) {
                reportError = "Local PDF generation failed: ${e.localizedMessage}"
                reportProgress = 0f
            } finally {
                isReportBusy = false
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
            reportProgress = 0.15f
            reportError = null
            reportStatus = "Generating scientific PDF report..."

            try {
                val researcher = currentProfile?.displayName ?: firebaseRepo.currentUserEmail() ?: "Researcher"
                val reportId = "rep_${System.currentTimeMillis()}"
                val fileName = "PolyDrugAI_${pred.modelInfo.name}_$reportId.pdf"
                val pdfBytes = withContext(Dispatchers.Default) {
                    PdfReportGenerator.buildPredictionPdfBytes(runTitle, researcher, formulation, pred)
                }
                reportProgress = 0.45f

                val token = firebaseRepo.getIdToken()
                if (token.isNullOrBlank()) {
                    reportError = "Guest accounts cannot upload or export cloud PDFs. Sign in free to generate and store reports."
                    reportProgress = 0f
                    return@launch
                }

                reportStatus = "Uploading PDF to private Supabase Storage via Flask..."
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
                reportProgress = 0.8f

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
                try {
                    firebaseRepo.saveReportMetadataStrict(record)
                } catch (fsErr: Exception) {
                    runCatching { api.deleteReport("Bearer $token", uploaded.reportId) }
                    throw IllegalStateException("Firestore metadata sync failed (${fsErr.localizedMessage}); rolled back upload.")
                }

                reports = listOf(record) + reports.filterNot { it.reportId == record.reportId }
                reportProgress = 1.0f
                reportStatus = "Uploaded ${uploaded.fileName} (${uploaded.fileSize / 1024} KB)."
                refreshQuota()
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
                        predictionId = it.predictionId ?: "",
                        predictionTitle = it.predictionTitle ?: "",
                        modelName = it.modelName ?: "",
                        createdAtLabel = it.createdAt ?: ""
                    )
                }
            } catch (e: Exception) {
                reportError = "Unable to sync cloud reports: ${e.localizedMessage}"
            }
        }
    }

    fun downloadReport(report: ReportRecord, onReadyUri: ((Uri) -> Unit)? = null) {
        viewModelScope.launch {
            val token = firebaseRepo.getIdToken() ?: run {
                reportError = "Sign in with Firebase Auth to download private PDF reports."
                return@launch
            }
            isReportBusy = true
            reportProgress = 0.05f
            reportError = null
            reportStatus = "Downloading ${report.fileName}..."
            try {
                val api = RetrofitClient.getService(apiBaseUrl)
                val body = api.downloadReport("Bearer $token", report.reportId)
                val targetFile = File(appContext.filesDir, report.fileName.ifBlank { "${report.reportId}.pdf" })
                val expectedBytes = body.contentLength()
                withContext(Dispatchers.IO) {
                    val buf = ByteArray(16 * 1024)
                    var copied = 0L
                    body.byteStream().use { input ->
                        targetFile.outputStream().use { output ->
                            while (true) {
                                val read = input.read(buf)
                                if (read == -1) break
                                output.write(buf, 0, read)
                                copied += read
                                if (expectedBytes > 0) {
                                    withContext(Dispatchers.Main) {
                                        reportProgress = (copied.toFloat() / expectedBytes.toFloat()).coerceIn(0.1f, 0.99f)
                                    }
                                }
                            }
                        }
                    }
                }
                lastDownloadedFilePath = targetFile.absolutePath
                reportProgress = 1.0f
                reportStatus = "Downloaded ${targetFile.name} (${targetFile.length() / 1024} KB)."
                createFileProviderUri(targetFile)?.let { uri -> onReadyUri?.invoke(uri) }
            } catch (e: Exception) {
                reportError = "Download failed: ${e.localizedMessage}"
                reportProgress = 0f
            } finally {
                isReportBusy = false
            }
        }
    }

    fun getDownloadedUri(report: ReportRecord): Uri? {
        val candidate = File(appContext.filesDir, report.fileName.ifBlank { "${report.reportId}.pdf" })
        if (!candidate.exists()) return null
        return createFileProviderUri(candidate)
    }

    private fun createFileProviderUri(file: File): Uri? =
        runCatching {
            FileProvider.getUriForFile(appContext, "${appContext.packageName}.fileprovider", file)
        }.getOrNull()

    fun deleteReport(report: ReportRecord) {
        viewModelScope.launch {
            val token = firebaseRepo.getIdToken() ?: return@launch
            isReportBusy = true
            reportError = null
            try {
                val api = RetrofitClient.getService(apiBaseUrl)
                try {
                    api.deleteReport("Bearer $token", report.reportId)
                } catch (httpEx: HttpException) {
                    if (httpEx.code() != 404) throw httpEx
                }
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

    companion object {
        data class TimeParseResult(val times: List<Double>, val error: String? = null)

        fun parseAndValidateTimePoints(raw: String): TimeParseResult {
            val tokens = raw.split(",").map { it.trim() }.filter { it.isNotEmpty() }
            if (tokens.isEmpty()) {
                return TimeParseResult(emptyList(), "Provide at least one time point strictly > 1.0 day.")
            }
            val valid = mutableListOf<Double>()
            for (tok in tokens) {
                val parsed = tok.toDoubleOrNull()
                if (parsed == null || !parsed.isFinite()) {
                    return TimeParseResult(emptyList(), "Invalid time value '$tok'. Must be finite numbers > 1.0.")
                }
                if (parsed <= 1.0) {
                    return TimeParseResult(emptyList(), "Ablation C requires Time > 1.0 day (received $parsed).")
                }
                valid.add(parsed)
            }
            return TimeParseResult(valid.sorted())
        }

        fun formulationValid(f: FormulationPayload): Boolean =
            listOf(
                f.drugMw, f.drugTpsa, f.numberOfHeteroatoms, f.drugLogP,
                f.polymerMw, f.laGa, f.initialDrugToPolymerRatio,
                f.particleSize, f.drugLoadingCapacity, f.drugEncapsulationEfficiency, f.surfactantPercent,
                f.kpK, f.kpN, f.kpR2, f.kpKSe, f.kpNSe,
                f.weibullAlpha, f.weibullBeta, f.weibullR2, f.weibullAlphaSe, f.weibullBetaSe
            ).all { it.isFinite() }

        fun formatPlgaRatio(laGa: Double): String {
            if (!laGa.isFinite() || laGa <= 0.0) return "PLGA"
            val laPct = kotlin.math.round(100.0 * laGa / (1.0 + laGa)).toInt()
            val gaPct = 100 - laPct
            return "$laPct:$gaPct"
        }
    }
}
