package com.polydrugai.app

import com.polydrugai.app.BuildConfig
import com.polydrugai.app.data.firebase.FirebaseErrorHandler
import com.polydrugai.app.data.model.AccessQuotaResponse
import com.polydrugai.app.data.model.FormulationPayload
import com.polydrugai.app.data.model.ModelInfoSummaryDto
import com.polydrugai.app.data.model.PredictRequest
import com.polydrugai.app.data.model.PredictResponse
import com.polydrugai.app.data.model.ReleasePointDto
import com.polydrugai.app.data.model.ReportRecord
import com.polydrugai.app.data.remote.RetrofitClient
import com.polydrugai.app.ui.theme.ThemePreference
import com.polydrugai.app.ui.viewmodel.MainViewModel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PolyDrugValidationTest {

    @Test
    fun defaultFormulationRespectsPlgaDomainDefaults() {
        val payload = FormulationPayload()
        assertTrue(MainViewModel.formulationValid(payload))
        assertTrue(payload.laGa in 1.0..5.67)
        assertTrue(payload.drugLoadingCapacity in 0.0..1.0)
        assertTrue(payload.drugEncapsulationEfficiency in 0.0..100.0)
    }

    @Test
    fun formulationRejectsNaNAndInfinity() {
        val withNaN = FormulationPayload(drugMw = Double.NaN)
        assertFalse(MainViewModel.formulationValid(withNaN))
        val withInf = FormulationPayload(laGa = Double.POSITIVE_INFINITY)
        assertFalse(MainViewModel.formulationValid(withInf))
    }

    @Test
    fun timeParserSortsAscendingAndRejectsInvalidOrLe1Values() {
        val ok = MainViewModel.parseAndValidateTimePoints("28, 2, 14, 7")
        assertEquals(null, ok.error)
        assertEquals(listOf(2.0, 7.0, 14.0, 28.0), ok.times)

        val leOne = MainViewModel.parseAndValidateTimePoints("1.0, 7")
        assertNotNull(leOne.error)

        val badStr = MainViewModel.parseAndValidateTimePoints("2, NaN, 7")
        assertNotNull(badStr.error)

        val empty = MainViewModel.parseAndValidateTimePoints(" , ")
        assertNotNull(empty.error)
    }

    @Test
    fun plgaRatioFormattingMapsExpectedStoichiometry() {
        assertEquals("50:50", MainViewModel.formatPlgaRatio(1.0))
        assertEquals("75:25", MainViewModel.formatPlgaRatio(3.0))
        assertEquals("85:15", MainViewModel.formatPlgaRatio(5.67))
    }

    @Test
    fun retrofitUrlNormalizationEnforcesTrailingSlash() {
        assertEquals("https://polydrug-ai-backend.onrender.com/", RetrofitClient.normalizeBaseUrl("https://polydrug-ai-backend.onrender.com"))
        assertEquals("https://polydrug-ai-backend.onrender.com/", RetrofitClient.normalizeBaseUrl("https://polydrug-ai-backend.onrender.com/"))
    }

    @Test
    fun predictRequestUsesLightGbmDefaultAndValidTimes() {
        val request = PredictRequest(
            modelName = "LightGBM",
            formulation = FormulationPayload(),
            timePoints = listOf(2.0, 7.0, 14.0)
        )
        assertEquals("LightGBM", request.modelName)
        assertTrue(request.timePoints.all { it > 1.0 })
    }

    @Test
    fun guestQuotaModelDefaultsEnforceTwoRunsAndLightGbmOnly() {
        val guest = AccessQuotaResponse()
        assertEquals("guest", guest.tier)
        assertEquals(2, guest.dailyPredictionLimit)
        assertEquals(listOf("LightGBM"), guest.allowedModels)
        assertTrue(guest.presetsOnly)
        assertFalse(guest.canCompare)
        assertFalse(guest.canExportPdf)
    }

    @Test
    fun firestoreFailureFallsBackGracefullyWithoutLosingPrediction() = runBlocking {
        val sampleResponse = PredictResponse(
            modelInfo = ModelInfoSummaryDto(
                name = "LightGBM",
                algorithm = "LightGBM Regressor",
                reportedTestMae = 0.129,
                reportedTestRmse = 0.201,
                isDefault = true,
                notes = "Default predictor"
            ),
            predictions = listOf(ReleasePointDto(7.0, 0.62, 0.62, 62.0))
        )
        val local = FirebaseErrorHandler.buildLocalHistoryRecord("Fallback Run", sampleResponse)
        val result = FirebaseErrorHandler.runWithFallback(fallbackValue = local) {
            throw RuntimeException("Simulated Firestore outage")
        }
        assertFalse(result.syncedToCloud)
        assertEquals("Fallback Run", result.value.title)
        assertEquals("LightGBM", result.value.modelName)
        assertNotNull(result.warning)
    }

    @Test
    fun firestoreTimeoutFallsBackGracefully() = runBlocking {
        val fallback = listOf<String>()
        val result = FirebaseErrorHandler.runWithFallback(timeoutMs = 50L, fallbackValue = fallback) {
            delay(250L)
            listOf("never-returned")
        }
        assertFalse(result.syncedToCloud)
        assertEquals(emptyList<String>(), result.value)
    }

    @Test
    fun reportMetadataMatchesSupabasePathAndSizeLimits() {
        val uid = "uid_researcher_android"
        val reportId = "rep_android_001"
        val rec = ReportRecord(
            reportId = reportId,
            ownerUid = uid,
            fileName = "PolyDrugAI_LightGBM_rep_android_001.pdf",
            storagePath = "$uid/$reportId.pdf",
            contentType = "application/pdf",
            fileSize = 24_576L
        )
        assertEquals("$uid/$reportId.pdf", rec.storagePath)
        assertEquals("application/pdf", rec.contentType)
        assertTrue(rec.fileSize > 0L && rec.fileSize <= 15L * 1024L * 1024L)
    }

    @Test
    fun themePreferenceSupportsDarkLightAndSystem() {
        assertEquals(
            setOf("DARK", "LIGHT", "SYSTEM"),
            ThemePreference.entries.map { it.name }.toSet()
        )
    }

    @Test
    fun predictRequestSupportsMultiModelOverlaysAndZeroDescriptors() {
        val withZeros = FormulationPayload(
            drugTpsa = 0.0,
            numberOfHeteroatoms = 0.0,
            surfactantPercent = 0.0,
            initialDrugToPolymerRatio = 0.0
        )
        assertTrue(MainViewModel.formulationValid(withZeros))
        val req = PredictRequest(
            modelName = "LightGBM",
            additionalModels = listOf("RandomForest", "CatBoost", "XGBoost"),
            formulation = withZeros,
            timePoints = listOf(2.0, 14.0, 28.0)
        )
        assertEquals(3, req.additionalModels.size)
        assertEquals(0.0, req.formulation.drugTpsa, 1e-6)
    }

    @Test
    fun formulationValidRejectsNegInfinityAndAllNonFiniteFields() {
        assertFalse(MainViewModel.formulationValid(FormulationPayload(polymerMw = Double.NEGATIVE_INFINITY)))
        assertFalse(MainViewModel.formulationValid(FormulationPayload(kpN = Double.NaN)))
        assertFalse(MainViewModel.formulationValid(FormulationPayload(weibullBeta = Double.POSITIVE_INFINITY)))
    }

    @Test
    fun buildConfigDefaultsPointToProductionRenderApi() {
        assertTrue(BuildConfig.DEFAULT_API_BASE_URL.startsWith("https://"))
        assertFalse(BuildConfig.DEFAULT_API_BASE_URL.contains("10.0.2.2"))
        assertFalse(BuildConfig.DEFAULT_API_BASE_URL.contains("localhost"))
    }
}
