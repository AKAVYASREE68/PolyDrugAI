package com.polydrugai.app

import com.polydrugai.app.data.firebase.FirebaseErrorHandler
import com.polydrugai.app.data.model.FormulationPayload
import com.polydrugai.app.data.model.ModelInfoSummaryDto
import com.polydrugai.app.data.model.PredictRequest
import com.polydrugai.app.data.model.PredictResponse
import com.polydrugai.app.data.model.ReleasePointDto
import com.polydrugai.app.data.model.ReportRecord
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
        assertTrue(payload.laGa in 1.0..5.67)
        assertTrue(payload.drugEncapsulationEfficiency in 0.0..100.0)
        assertTrue(payload.drugLoadingCapacity in 0.0..1.0)
    }

    @Test
    fun predictRequestUsesLightGbmDefaultAndValidTimes() {
        val req = PredictRequest(
            modelName = "LightGBM",
            formulation = FormulationPayload(),
            timePoints = listOf(2.0, 7.0, 14.0, 28.0)
        )
        assertEquals("LightGBM", req.modelName)
        assertTrue(req.timePoints.all { it > 1.0 })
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
                notes = "Default"
            ),
            predictions = listOf(
                ReleasePointDto(2.0, 0.40, 0.40, 40.0)
            )
        )
        val localFallback = FirebaseErrorHandler.buildLocalHistoryRecord("Fallback Run", sampleResponse)
        val result = FirebaseErrorHandler.runWithFallback(
            timeoutMs = 500L,
            fallbackValue = localFallback
        ) {
            throw IllegalStateException("5 NOT_FOUND: Firestore database not provisioned")
        }

        assertFalse(result.syncedToCloud)
        assertEquals("Fallback Run", result.value.title)
        assertEquals(1, result.value.predictions.size)
        assertNotNull(result.warning)
        assertTrue(result.warning!!.contains("NOT_FOUND"))
    }

    @Test
    fun firestoreTimeoutFallsBackGracefully() = runBlocking {
        val result = FirebaseErrorHandler.runWithFallback(
            timeoutMs = 100L,
            fallbackValue = emptyList<String>()
        ) {
            delay(500L)
            listOf("never-returned")
        }

        assertFalse(result.syncedToCloud)
        assertTrue(result.value.isEmpty())
        assertNotNull(result.warning)
    }

    @Test
    fun reportMetadataMatchesSupabasePathAndSizeLimits() {
        val record = ReportRecord(
            reportId = "rep_001",
            ownerUid = "uid_123",
            fileName = "PolyDrugAI_LightGBM_rep_001.pdf",
            storagePath = "uid_123/rep_001.pdf",
            contentType = "application/pdf",
            fileSize = 24_576L,
            predictionId = "pred_abc"
        )
        assertEquals("${record.ownerUid}/${record.reportId}.pdf", record.storagePath)
        assertEquals("application/pdf", record.contentType)
        assertTrue(record.fileSize in 1L..(15L * 1024L * 1024L))
    }
}
