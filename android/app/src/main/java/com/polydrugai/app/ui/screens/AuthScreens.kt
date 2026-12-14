package com.polydrugai.app.ui.screens

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.polydrugai.app.BuildConfig
import com.polydrugai.app.data.firebase.FirebaseErrorHandler
import com.polydrugai.app.ui.components.DomainNoticeCard
import com.polydrugai.app.ui.components.GlassCard
import com.polydrugai.app.ui.components.GradientButton
import com.polydrugai.app.ui.components.PolyDrugLogoMark
import com.polydrugai.app.ui.components.ThemeSelectorBar
import com.polydrugai.app.ui.theme.LocalPolyDrugPalette
import com.polydrugai.app.ui.viewmodel.MainViewModel
import kotlinx.coroutines.launch

@Composable
fun AuthScreen(
    viewModel: MainViewModel,
    onAuthenticated: () -> Unit
) {
    val palette = LocalPolyDrugPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var isRegister by rememberSaveable { mutableStateOf(false) }
    var showReset by rememberSaveable { mutableStateOf(false) }
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var displayName by rememberSaveable { mutableStateOf("") }
    var institution by rememberSaveable { mutableStateOf("") }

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
            .padding(20.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        PolyDrugLogoMark(size = 72.dp)
        Spacer(Modifier.height(10.dp))
        Text("PolyDrug AI", color = palette.primaryText, fontSize = 26.sp, fontWeight = FontWeight.Bold)
        Text(
            "Controlled Drug Release • Native Android Studio",
            color = palette.tealAccent,
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium
        )
        Spacer(Modifier.height(12.dp))
        ThemeSelectorBar(selected = viewModel.themePreference, onSelect = { viewModel.updateTheme(it) })
        Spacer(Modifier.height(16.dp))

        if (!viewModel.isFirebaseConfigured) {
            DomainNoticeCard(
                title = "Firebase Config Pending",
                messages = listOf(
                    "Add android/app/google-services.json to enable cloud Auth & Firestore."
                ),
                modifier = Modifier.testTag("auth_firebase_notice")
            )
            Spacer(Modifier.height(10.dp))
        }

        GlassCard(borderColor = palette.borderAccent) {
            Text(
                if (isRegister) "Create Researcher Account" else "Researcher Sign In",
                color = palette.primaryText,
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold
            )
            Text(
                if (isRegister) "Unlocks 7 models, cloud history & PDFs" else "Sign in or continue as Guest Explorer",
                color = palette.mutedText,
                fontSize = 12.sp
            )

            // Native Google Sign-In via Android Credential Manager
            OutlinedButton(
                onClick = {
                    val webClientId = resolveGoogleWebClientId(context)
                    if (!FirebaseErrorHandler.isValidGoogleWebClientId(webClientId)) {
                        viewModel.authError = "Google Sign-In requires SHA-1 + Web Client ID in Firebase Console & google-services.json."
                        return@OutlinedButton
                    }
                    val activity = context.findActivity()
                    if (activity == null) {
                        viewModel.authError = "Unable to resolve hosting Activity for Google account picker."
                        return@OutlinedButton
                    }
                    scope.launch {
                        try {
                            viewModel.authError = null
                            viewModel.authMessage = null
                            val cm = CredentialManager.create(activity)
                            val option = GetGoogleIdOption.Builder()
                                .setFilterByAuthorizedAccounts(false)
                                .setAutoSelectEnabled(false)
                                .setServerClientId(webClientId)
                                .build()
                            val req = GetCredentialRequest.Builder().addCredentialOption(option).build()
                            val result = cm.getCredential(activity, req)
                            val cred = result.credential
                            if (cred is CustomCredential && cred.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                                val gCred = GoogleIdTokenCredential.createFrom(cred.data)
                                viewModel.signInWithGoogleIdToken(gCred.idToken, onAuthenticated)
                            } else {
                                viewModel.authError = "Unsupported credential type returned by Google Credential Manager."
                            }
                        } catch (_: GetCredentialCancellationException) {
                            viewModel.authError = "Google account selection was cancelled."
                        } catch (_: NoCredentialException) {
                            viewModel.authError = "No Google account available for this app on device (verify Google account & Play Services)."
                        } catch (e: GetCredentialException) {
                            viewModel.authError = "Google Credential Manager error: ${e.errorMessage ?: e.localizedMessage ?: "unknown error"}"
                        } catch (e: Exception) {
                            viewModel.authError = e.localizedMessage ?: "Google Sign-In failed."
                        }
                    }
                },
                enabled = !viewModel.isBusy && viewModel.isFirebaseConfigured,
                border = BorderStroke(1.dp, palette.borderAccent),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().height(46.dp).testTag("auth_google_btn")
            ) {
                Text("Continue with Google", color = palette.primaryText, fontWeight = FontWeight.SemiBold)
            }

            if (isRegister) {
                OutlinedTextField(
                    value = displayName,
                    onValueChange = { displayName = it },
                    label = { Text("Full Name") },
                    colors = fieldColors,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().testTag("auth_name_field")
                )
                OutlinedTextField(
                    value = institution,
                    onValueChange = { institution = it },
                    label = { Text("Institution / Lab") },
                    colors = fieldColors,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().testTag("auth_institution_field")
                )
            }

            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text("Email address") },
                leadingIcon = { Icon(Icons.Default.Email, contentDescription = null, tint = palette.tealAccent) },
                colors = fieldColors,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().testTag("auth_email_field")
            )
            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                label = { Text("Password") },
                leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null, tint = palette.tealAccent) },
                visualTransformation = PasswordVisualTransformation(),
                colors = fieldColors,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().testTag("auth_password_field")
            )

            viewModel.authError?.let { Text(it, color = palette.roseDanger, fontSize = 12.sp, modifier = Modifier.testTag("auth_error_text")) }
            viewModel.authMessage?.let { Text(it, color = palette.emeraldSuccess, fontSize = 12.sp, modifier = Modifier.testTag("auth_message_text")) }

            GradientButton(
                text = if (isRegister) "Create Account" else "Sign In",
                modifier = Modifier.testTag("auth_submit_btn"),
                enabled = !viewModel.isBusy,
                onClick = {
                    if (isRegister) {
                        viewModel.register(email, password, displayName, institution, onAuthenticated)
                    } else {
                        viewModel.signIn(email, password, onAuthenticated)
                    }
                }
            )

            if (!isRegister) {
                TextButton(
                    onClick = { showReset = !showReset },
                    modifier = Modifier.align(Alignment.End).testTag("auth_forgot_btn")
                ) {
                    Text("Forgot password?", color = palette.cyanAccent, fontSize = 12.sp)
                }
                if (showReset) {
                    OutlinedButton(
                        onClick = { viewModel.sendPasswordReset(email) },
                        border = BorderStroke(1.dp, palette.borderSubtle),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth().testTag("auth_reset_btn")
                    ) {
                        Text("Send Reset Link to Entered Email", color = palette.secondaryText, fontSize = 12.sp)
                    }
                }
            }

            OutlinedButton(
                onClick = {
                    viewModel.enterGuestMode()
                    onAuthenticated()
                },
                border = BorderStroke(1.dp, palette.emeraldSuccess.copy(alpha = 0.5f)),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().height(44.dp).testTag("auth_guest_btn")
            ) {
                Text("Explore as Guest (2 LightGBM presets/day)", color = palette.emeraldSuccess, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            }

            TextButton(
                onClick = { isRegister = !isRegister },
                modifier = Modifier.align(Alignment.CenterHorizontally).testTag("auth_toggle_mode_btn")
            ) {
                Text(
                    if (isRegister) "Already have an account? Sign In" else "Don't have an account? Sign Up Free",
                    color = palette.cyanAccent,
                    fontSize = 12.sp
                )
            }
        }
    }
}

private fun resolveGoogleWebClientId(context: Context): String {
    val resId = context.resources.getIdentifier("default_web_client_id", "string", context.packageName)
    val fromRes = if (resId != 0) context.getString(resId) else ""
    return fromRes.ifBlank { BuildConfig.GOOGLE_WEB_CLIENT_ID }.trim()
}

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}
