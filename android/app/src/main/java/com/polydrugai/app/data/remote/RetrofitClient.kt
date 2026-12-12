package com.polydrugai.app.data.remote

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

    @POST("/api/predict")
    suspend fun predict(@Body request: PredictRequest): PredictResponse

    @POST("/api/compare")
    suspend fun compare(@Body request: CompareRequest): CompareResponse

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
    @Volatile
    private var currentBaseUrl: String = "http://10.0.2.2:5000/"

    @Volatile
    private var service: PolyDrugApiService = buildService(currentBaseUrl)

    private fun buildService(baseUrl: String): PolyDrugApiService {
        val normalized = if (baseUrl.endsWith("/")) baseUrl else "$baseUrl/"
        val logging = HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BASIC
        }
        val client = OkHttpClient.Builder()
            .addInterceptor(logging)
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .build()

        return Retrofit.Builder()
            .baseUrl(normalized)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(PolyDrugApiService::class.java)
    }

    fun getService(baseUrl: String = currentBaseUrl): PolyDrugApiService {
        if (baseUrl != currentBaseUrl) {
            synchronized(this) {
                if (baseUrl != currentBaseUrl) {
                    currentBaseUrl = baseUrl
                    service = buildService(baseUrl)
                }
            }
        }
        return service
    }
}
