package com.polydrugai.app.data.remote

import com.polydrugai.app.BuildConfig
import com.polydrugai.app.data.model.AccessQuotaResponse
import com.polydrugai.app.data.model.CompareRequest
import com.polydrugai.app.data.model.CompareResponse
import com.polydrugai.app.data.model.HealthResponse
import com.polydrugai.app.data.model.ModelsResponse
import com.polydrugai.app.data.model.PredictRequest
import com.polydrugai.app.data.model.PredictResponse
import com.polydrugai.app.data.model.ReferenceDatasetsResponse
import com.polydrugai.app.data.model.ReportDeleteResponse
import com.polydrugai.app.data.model.ReportListResponse
import com.polydrugai.app.data.model.ReportUploadResponse
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.RequestBody
import okhttp3.ResponseBody
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.Multipart
import retrofit2.http.POST
import retrofit2.http.Part
import retrofit2.http.Path
import retrofit2.http.Streaming
import java.util.concurrent.TimeUnit

interface PolyDrugApiService {
    @GET("/api/health")
    suspend fun getHealth(): HealthResponse

    @GET("/api/models")
    suspend fun getModels(): ModelsResponse

    @GET("/api/reference/datasets")
    suspend fun getReferenceDatasets(): ReferenceDatasetsResponse

    @GET("/api/access/quota")
    suspend fun getAccessQuota(
        @Header("Authorization") authHeader: String? = null,
        @Header("X-Guest-Token") guestToken: String? = null
    ): AccessQuotaResponse

    @POST("/api/predict")
    suspend fun predict(
        @Body request: PredictRequest,
        @Header("Authorization") authHeader: String? = null,
        @Header("X-Guest-Token") guestToken: String? = null
    ): PredictResponse

    @POST("/api/compare")
    suspend fun compare(
        @Body request: CompareRequest,
        @Header("Authorization") authHeader: String? = null,
        @Header("X-Guest-Token") guestToken: String? = null
    ): CompareResponse

    @GET("/api/reports")
    suspend fun listReports(
        @Header("Authorization") authHeader: String
    ): ReportListResponse

    @Multipart
    @POST("/api/reports/upload")
    suspend fun uploadReport(
        @Header("Authorization") authHeader: String,
        @Part file: MultipartBody.Part,
        @Part("reportId") reportId: RequestBody,
        @Part("predictionId") predictionId: RequestBody
    ): ReportUploadResponse

    @Streaming
    @GET("/api/reports/{reportId}/download")
    suspend fun downloadReport(
        @Header("Authorization") authHeader: String,
        @Path("reportId") reportId: String
    ): ResponseBody

    @DELETE("/api/reports/{reportId}")
    suspend fun deleteReport(
        @Header("Authorization") authHeader: String,
        @Path("reportId") reportId: String
    ): ReportDeleteResponse
}

object RetrofitClient {
    fun normalizeBaseUrl(rawUrl: String): String {
        val trimmed = rawUrl.trim().ifBlank { BuildConfig.DEFAULT_API_BASE_URL }
        return if (trimmed.endsWith("/")) trimmed else "$trimmed/"
    }

    @Volatile
    private var currentBaseUrl: String = normalizeBaseUrl(BuildConfig.DEFAULT_API_BASE_URL)

    @Volatile
    private var service: PolyDrugApiService = buildService(currentBaseUrl)

    private fun buildService(normalizedUrl: String): PolyDrugApiService {
        val clientBuilder = OkHttpClient.Builder()
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            .writeTimeout(45, TimeUnit.SECONDS)

        if (BuildConfig.DEBUG) {
            val logging = HttpLoggingInterceptor().apply {
                level = HttpLoggingInterceptor.Level.BASIC
            }
            clientBuilder.addInterceptor(logging)
        }

        return Retrofit.Builder()
            .baseUrl(normalizedUrl)
            .client(clientBuilder.build())
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(PolyDrugApiService::class.java)
    }

    fun getService(baseUrl: String = currentBaseUrl): PolyDrugApiService {
        val normalized = normalizeBaseUrl(baseUrl)
        if (normalized != currentBaseUrl) {
            synchronized(this) {
                if (normalized != currentBaseUrl) {
                    currentBaseUrl = normalized
                    service = buildService(normalized)
                }
            }
        }
        return service
    }
}
