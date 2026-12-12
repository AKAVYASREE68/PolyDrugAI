package com.polydrugai.app.ui.screens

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
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.polydrugai.app.ui.components.DomainNoticeCard
import com.polydrugai.app.ui.components.GlassCard
import com.polydrugai.app.ui.components.GradientButton
import com.polydrugai.app.ui.components.PolyDrugLogoMark
import com.polydrugai.app.ui.theme.BorderCyan
import com.polydrugai.app.ui.theme.BorderSubtle
import com.polydrugai.app.ui.theme.CyanAccent
import com.polydrugai.app.ui.theme.MutedText
import com.polydrugai.app.ui.theme.NavyInput
import com.polydrugai.app.ui.theme.RoseDanger
import com.polydrugai.app.ui.theme.WhiteText
import com.polydrugai.app.ui.viewmodel.MainViewModel

@Composable
fun AuthScreen(
    viewModel: MainViewModel,
    onAuthenticated: () -> Unit
) {
    var isRegister by remember { mutableStateOf(false) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("") }
    var institution by remember { mutableStateOf("") }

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
            .padding(20.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        PolyDrugLogoMark(size = 76.dp)
        Spacer(Modifier.height(10.dp))
        Text("PolyDrug AI", color = WhiteText, fontSize = 28.sp, fontWeight = FontWeight.Bold)
        Text(
            "Predict • Analyze • Design",
            color = CyanAccent,
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium
        )
        Spacer(Modifier.height(20.dp))

        if (!viewModel.isFirebaseConfigured) {
            DomainNoticeCard(
                title = "Firebase Config Pending",
                messages = listOf(
                    "Add android/app/google-services.json to enable cloud Auth & Firestore.",
                    "You can continue directly to test live Flask ML predictions."
                )
            )
            Spacer(Modifier.height(10.dp))
            OutlinedButton(
                onClick = onAuthenticated,
                border = BorderStroke(1.dp, BorderCyan),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().height(46.dp)
            ) {
                Text("Continue to ML Workspace", color = CyanAccent, fontWeight = FontWeight.SemiBold)
            }
            Spacer(Modifier.height(14.dp))
        }

        GlassCard(borderColor = BorderCyan) {
            Text(
                if (isRegister) "Create Researcher Account" else "Welcome Back",
                color = WhiteText,
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold
            )
            Text(
                if (isRegister) "Join the PLGA release workspace" else "Sign in to your research workspace",
                color = MutedText,
                fontSize = 12.sp
            )

            if (isRegister) {
                OutlinedTextField(
                    value = displayName,
                    onValueChange = { displayName = it },
                    label = { Text("Full Name") },
                    colors = fieldColors,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = institution,
                    onValueChange = { institution = it },
                    label = { Text("Institution / Lab") },
                    colors = fieldColors,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
            }

            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text("Email address") },
                leadingIcon = { Icon(Icons.Default.Email, contentDescription = null, tint = CyanAccent) },
                colors = fieldColors,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            )
            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                label = { Text("Password") },
                leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null, tint = CyanAccent) },
                visualTransformation = PasswordVisualTransformation(),
                colors = fieldColors,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            )

            viewModel.authError?.let {
                Text(it, color = RoseDanger, fontSize = 12.sp)
            }

            GradientButton(
                text = if (isRegister) "Create Account" else "Sign In",
                enabled = !viewModel.isBusy,
                onClick = {
                    if (isRegister) {
                        viewModel.register(email, password, displayName, institution, onAuthenticated)
                    } else {
                        viewModel.signIn(email, password, onAuthenticated)
                    }
                }
            )

            TextButton(
                onClick = { isRegister = !isRegister },
                modifier = Modifier.align(Alignment.CenterHorizontally)
            ) {
                Text(
                    if (isRegister) "Already have an account? Sign In" else "Don't have an account? Create Account",
                    color = CyanAccent,
                    fontSize = 12.sp
                )
            }
        }
    }
}
