package com.polydrugai.app.data.firebase

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseNetworkException
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseAuthException
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.UserProfileChangeRequest
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.polydrugai.app.data.model.HistoryRecord
import com.polydrugai.app.data.model.PredictResponse
import com.polydrugai.app.data.model.ReleasePointDto
import com.polydrugai.app.data.model.ReportRecord
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeout
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class ResearcherProfile(
    val uid: String,
    val email: String,
    val displayName: String,
    val institution: String,
    val role: String,
    val tier: String = "free",
    val cloudSynced: Boolean = true
)

data class CloudSaveResult<T>(
    val value: T,
    val syncedToCloud: Boolean,
    val warning: String? = null
)

object FirebaseErrorHandler {
    suspend fun <T> runWithFallback(
        timeoutMs: Long = 8_000L,
        fallbackValue: T,
        block: suspend () -> T
    ): CloudSaveResult<T> {
        return try {
            val result = withTimeout(timeoutMs) { block() }
            CloudSaveResult(value = result, syncedToCloud = true)
        } catch (e: Exception) {
            CloudSaveResult(
                value = fallbackValue,
                syncedToCloud = false,
                warning = e.localizedMessage ?: "Cloud Firestore unavailable; using local session."
            )
        }
    }

    fun buildLocalHistoryRecord(
        title: String,
        response: PredictResponse,
        idPrefix: String = "local"
    ): HistoryRecord {
        val nowIso = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(Date())
        return HistoryRecord(
            id = "$idPrefix-${System.currentTimeMillis()}",
            title = title,
            modelName = response.modelInfo.name,
            predictions = response.predictions,
            warnings = response.warnings,
            createdAtLabel = nowIso
        )
    }

    fun isValidGoogleWebClientId(clientId: String?): Boolean {
        val cleaned = clientId?.trim().orEmpty()
        return cleaned.isNotBlank() && cleaned.endsWith(".apps.googleusercontent.com")
    }

    fun formatAuthError(exc: Throwable): String = when (exc) {
        is FirebaseNetworkException -> "Network connection error while contacting Firebase Authentication."
        is FirebaseAuthException -> when (exc.errorCode) {
            "ERROR_INVALID_CREDENTIAL" -> "Invalid or expired Google/Firebase authentication credential."
            "ERROR_ACCOUNT_EXISTS_WITH_DIFFERENT_CREDENTIAL" -> "An account with this email already exists using a different sign-in provider."
            "ERROR_OPERATION_NOT_ALLOWED" -> "Google Sign-In provider is disabled in Firebase Authentication Console."
            else -> exc.localizedMessage ?: "Firebase Authentication failed (${exc.errorCode})."
        }
        else -> exc.localizedMessage ?: "Authentication failed."
    }
}

class FirebaseRepository(context: Context) {
    val isConfigured: Boolean =
        FirebaseApp.getApps(context).isNotEmpty() ||
            (FirebaseApp.initializeApp(context) != null)

    private val auth: FirebaseAuth?
        get() = if (isConfigured) FirebaseAuth.getInstance() else null

    private val firestore: FirebaseFirestore?
        get() = if (isConfigured) FirebaseFirestore.getInstance() else null

    fun currentUserEmail(): String? = auth?.currentUser?.email

    fun currentUserUid(): String? = auth?.currentUser?.uid

    fun currentUserDisplayName(): String? = auth?.currentUser?.displayName

    suspend fun getIdToken(): String? {
        val user = auth?.currentUser ?: return null
        return runCatching { user.getIdToken(false).await()?.token }.getOrNull()
    }

    suspend fun signIn(email: String, password: String): ResearcherProfile {
        val fbAuth = auth ?: error("Firebase google-services.json not configured.")
        val result = fbAuth.signInWithEmailAndPassword(email, password).await()
        val uid = result.user?.uid ?: error("Authentication returned empty UID.")
        val fallback = ResearcherProfile(
            uid = uid,
            email = email,
            displayName = result.user?.displayName?.takeIf { it.isNotBlank() } ?: "Researcher",
            institution = "PLGA Lab",
            role = "researcher",
            tier = "free",
            cloudSynced = false
        )
        return FirebaseErrorHandler.runWithFallback(fallbackValue = fallback) {
            fetchProfile(uid) ?: fallback
        }.value
    }

    suspend fun signInWithGoogleIdToken(googleIdToken: String): CloudSaveResult<ResearcherProfile> {
        val fbAuth = auth ?: error("Firebase google-services.json not configured.")
        val credential = GoogleAuthProvider.getCredential(googleIdToken, null)
        val result = fbAuth.signInWithCredential(credential).await()
        val user = result.user ?: error("Google authentication returned empty user.")
        val uid = user.uid
        val displayName = user.displayName?.takeIf { it.isNotBlank() } ?: "Researcher"
        val email = user.email ?: ""

        val existing = runCatching { fetchProfile(uid) }.getOrNull()
        if (existing != null) {
            runCatching {
                firestore?.collection("users")?.document(uid)
                    ?.update("lastLoginAt", com.google.firebase.Timestamp.now())
                    ?.await()
            }
            return CloudSaveResult(value = existing, syncedToCloud = true)
        }

        val fallback = ResearcherProfile(
            uid = uid,
            email = email,
            displayName = displayName,
            institution = "Independent Lab",
            role = "researcher",
            tier = "free",
            cloudSynced = false
        )
        val db = firestore ?: return CloudSaveResult(
            value = fallback,
            syncedToCloud = false,
            warning = "Signed in with Google; Firestore offline."
        )
        val profileMap = hashMapOf(
            "uid" to uid,
            "email" to email,
            "displayName" to displayName,
            "institution" to "Independent Lab",
            "role" to "researcher",
            "tier" to "free",
            "createdAt" to com.google.firebase.Timestamp.now(),
            "lastLoginAt" to com.google.firebase.Timestamp.now()
        )
        return FirebaseErrorHandler.runWithFallback(fallbackValue = fallback) {
            db.collection("users").document(uid).set(profileMap).await()
            fallback.copy(cloudSynced = true)
        }
    }

    suspend fun sendPasswordReset(email: String) {
        val fbAuth = auth ?: error("Firebase google-services.json not configured.")
        fbAuth.sendPasswordResetEmail(email.trim()).await()
    }

    suspend fun register(
        email: String,
        password: String,
        displayName: String,
        institution: String
    ): CloudSaveResult<ResearcherProfile> {
        val fbAuth = auth ?: error("Firebase google-services.json not configured.")
        val result = fbAuth.createUserWithEmailAndPassword(email, password).await()
        val user = result.user ?: error("Registration returned empty user.")
        val uid = user.uid

        runCatching {
            user.updateProfile(
                UserProfileChangeRequest.Builder().setDisplayName(displayName).build()
            ).await()
        }

        val fallback = ResearcherProfile(
            uid = uid,
            email = email,
            displayName = displayName,
            institution = institution,
            role = "researcher",
            tier = "free",
            cloudSynced = false
        )

        val db = firestore ?: return CloudSaveResult(
            value = fallback,
            syncedToCloud = false,
            warning = "Cloud Firestore unavailable; profile kept in Auth session."
        )

        val profileMap = hashMapOf(
            "uid" to uid,
            "email" to email,
            "displayName" to displayName,
            "institution" to institution,
            "role" to "researcher",
            "tier" to "free",
            "createdAt" to com.google.firebase.Timestamp.now()
        )

        return FirebaseErrorHandler.runWithFallback(fallbackValue = fallback) {
            db.collection("users").document(uid).set(profileMap).await()
            fallback.copy(cloudSynced = true)
        }
    }

    suspend fun fetchProfile(uid: String): ResearcherProfile? {
        val db = firestore ?: return null
        val snap = withTimeout(8_000L) {
            db.collection("users").document(uid).get().await()
        }
        if (!snap.exists()) return null
        return ResearcherProfile(
            uid = uid,
            email = snap.getString("email") ?: "",
            displayName = snap.getString("displayName") ?: "Researcher",
            institution = snap.getString("institution") ?: "",
            role = snap.getString("role") ?: "researcher",
            tier = snap.getString("tier") ?: "free",
            cloudSynced = true
        )
    }

    fun signOut() {
        auth?.signOut()
    }

    suspend fun savePrediction(title: String, response: PredictResponse): CloudSaveResult<HistoryRecord> {
        val localRecord = FirebaseErrorHandler.buildLocalHistoryRecord(title, response)
        val uid = currentUserUid()
        val db = firestore
        if (db == null || uid == null) {
            return CloudSaveResult(
                value = localRecord,
                syncedToCloud = false,
                warning = if (uid == null) "Not signed in; saved to local session only." else "Firestore unavailable."
            )
        }

        val payload = hashMapOf(
            "ownerUid" to uid,
            "title" to title,
            "modelName" to response.modelInfo.name,
            "createdAt" to com.google.firebase.Timestamp.now(),
            "createdAtIso" to localRecord.createdAtLabel,
            "warnings" to response.warnings,
            "predictions" to response.predictions.map {
                mapOf(
                    "time_days" to it.timeDays,
                    "release_fraction_raw" to it.releaseFractionRaw,
                    "release_fraction_clipped" to it.releaseFractionClipped,
                    "release_percent" to it.releasePercent
                )
            }
        )

        return FirebaseErrorHandler.runWithFallback(fallbackValue = localRecord) {
            val ref = db.collection("predictions").add(payload).await()
            localRecord.copy(id = ref.id)
        }
    }

    suspend fun deletePrediction(predictionId: String) {
        val db = firestore ?: return
        if (predictionId.startsWith("local-")) return
        withTimeout(6_000L) {
            db.collection("predictions").document(predictionId).delete().await()
        }
    }

    suspend fun loadHistory(): CloudSaveResult<List<HistoryRecord>> {
        val uid = currentUserUid() ?: return CloudSaveResult(emptyList(), syncedToCloud = false)
        val db = firestore ?: return CloudSaveResult(emptyList(), syncedToCloud = false)

        return FirebaseErrorHandler.runWithFallback(fallbackValue = emptyList()) {
            val snaps = try {
                db.collection("predictions")
                    .whereEqualTo("ownerUid", uid)
                    .orderBy("createdAt", Query.Direction.DESCENDING)
                    .limit(30)
                    .get()
                    .await()
            } catch (_: Exception) {
                db.collection("predictions")
                    .whereEqualTo("ownerUid", uid)
                    .limit(30)
                    .get()
                    .await()
            }

            snaps.documents.map { doc ->
                @Suppress("UNCHECKED_CAST")
                val rawPoints = doc.get("predictions") as? List<Map<String, Any>> ?: emptyList()
                val pts = rawPoints.map { m ->
                    ReleasePointDto(
                        timeDays = (m["time_days"] as? Number)?.toDouble() ?: 0.0,
                        releaseFractionRaw = (m["release_fraction_raw"] as? Number)?.toDouble() ?: 0.0,
                        releaseFractionClipped = (m["release_fraction_clipped"] as? Number)?.toDouble() ?: 0.0,
                        releasePercent = (m["release_percent"] as? Number)?.toDouble() ?: 0.0
                    )
                }.sortedBy { it.timeDays }
                @Suppress("UNCHECKED_CAST")
                val warns = doc.get("warnings") as? List<String> ?: emptyList()
                HistoryRecord(
                    id = doc.id,
                    title = doc.getString("title") ?: "Prediction Run",
                    modelName = doc.getString("modelName") ?: "LightGBM",
                    predictions = pts,
                    warnings = warns,
                    createdAtLabel = doc.getString("createdAtIso") ?: ""
                )
            }.sortedByDescending { it.createdAtLabel }
        }
    }

    suspend fun saveReportMetadataStrict(record: ReportRecord) {
        val uid = currentUserUid() ?: error("Authentication required.")
        val db = firestore ?: error("Cloud Firestore unavailable.")
        val payload = hashMapOf(
            "reportId" to record.reportId,
            "ownerUid" to uid,
            "fileName" to record.fileName,
            "storagePath" to record.storagePath,
            "contentType" to record.contentType,
            "fileSize" to record.fileSize,
            "predictionId" to record.predictionId,
            "predictionTitle" to record.predictionTitle,
            "modelName" to record.modelName,
            "createdAt" to com.google.firebase.Timestamp.now(),
            "createdAtIso" to record.createdAtLabel
        )
        withTimeout(6_000L) {
            db.collection("reports").document(record.reportId).set(payload).await()
        }
    }

    suspend fun deleteReportMetadata(reportId: String) {
        val db = firestore ?: return
        withTimeout(6_000L) {
            db.collection("reports").document(reportId).delete().await()
        }
    }
}
