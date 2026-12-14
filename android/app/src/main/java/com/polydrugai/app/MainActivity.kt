package com.polydrugai.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Analytics
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Science
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.testTagsAsResourceId
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.polydrugai.app.ui.screens.AuthScreen
import com.polydrugai.app.ui.screens.CatalogAndHistoryScreen
import com.polydrugai.app.ui.screens.DashboardScreen
import com.polydrugai.app.ui.screens.PredictionScreen
import com.polydrugai.app.ui.screens.ResultsAndComparisonScreen
import com.polydrugai.app.ui.theme.LocalPolyDrugPalette
import com.polydrugai.app.ui.theme.PolyDrugAITheme
import com.polydrugai.app.ui.viewmodel.MainViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val vm: MainViewModel = viewModel()
            PolyDrugAITheme(themePreference = vm.themePreference) {
                PolyDrugAppRoot(viewModel = vm)
            }
        }
    }
}

fun openPdfUri(context: Context, uri: Uri): Boolean = runCatching {
    val intent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(uri, "application/pdf")
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    context.startActivity(Intent.createChooser(intent, "Open PLGA Release PDF"))
    true
}.getOrDefault(false)

fun sharePdfUri(context: Context, uri: Uri, title: String = "PolyDrug AI Report"): Boolean = runCatching {
    val intent = Intent(Intent.ACTION_SEND).apply {
        type = "application/pdf"
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra(Intent.EXTRA_SUBJECT, title)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    context.startActivity(Intent.createChooser(intent, "Share PDF Report"))
    true
}.getOrDefault(false)

object PolyDrugRoutes {
    const val AUTH = "auth"
    const val DASHBOARD = "dashboard"
    const val PREDICT = "predict"
    const val RESULTS = "results"
    const val HISTORY = "history"

    val ALL = listOf(AUTH, DASHBOARD, PREDICT, RESULTS, HISTORY)
    val BOTTOM_TABS = listOf(DASHBOARD, PREDICT, RESULTS, HISTORY)

    fun initialRoute(isSignedIn: Boolean, guestMode: Boolean): String =
        if (isSignedIn || guestMode) DASHBOARD else AUTH
}

@OptIn(ExperimentalComposeUiApi::class)
@Composable
private fun PolyDrugAppRoot(viewModel: MainViewModel) {
    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route ?: PolyDrugRoutes.AUTH
    val palette = LocalPolyDrugPalette.current
    val context = LocalContext.current

    val initialDestination = PolyDrugRoutes.initialRoute(viewModel.isSignedIn, viewModel.guestMode)

    val tabs = listOf(
        Triple(PolyDrugRoutes.DASHBOARD, "Home", Icons.Default.Dashboard),
        Triple(PolyDrugRoutes.PREDICT, "Predict", Icons.Default.Science),
        Triple(PolyDrugRoutes.RESULTS, "Results", Icons.Default.Analytics),
        Triple(PolyDrugRoutes.HISTORY, "History", Icons.Default.History)
    )

    Scaffold(
        modifier = Modifier.semantics { testTagsAsResourceId = true },
        containerColor = palette.background,
        bottomBar = {
            if (currentRoute != "auth") {
                NavigationBar(containerColor = palette.sidebar) {
                    tabs.forEach { (route, label, icon) ->
                        NavigationBarItem(
                            modifier = Modifier.testTag("nav_$route"),
                            selected = currentRoute == route,
                            onClick = {
                                navController.navigate(route) {
                                    popUpTo(navController.graph.findStartDestination().id) {
                                        saveState = true
                                    }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            },
                            icon = { Icon(icon, contentDescription = label) },
                            label = { Text(label) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = palette.cyanAccent,
                                selectedTextColor = palette.cyanAccent,
                                indicatorColor = palette.surface,
                                unselectedIconColor = palette.mutedText,
                                unselectedTextColor = palette.mutedText
                            )
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = initialDestination,
            modifier = Modifier.padding(innerPadding)
        ) {
            composable("auth") {
                AuthScreen(viewModel = viewModel) {
                    navController.navigate("dashboard") {
                        popUpTo("auth") { inclusive = true }
                    }
                }
            }
            composable("dashboard") {
                DashboardScreen(
                    viewModel = viewModel,
                    onNavigatePredict = { navController.navigate("predict") },
                    onNavigateCompare = {
                        viewModel.runPresetComparison()
                        navController.navigate("results")
                    },
                    onOpenAuth = {
                        navController.navigate("auth")
                    }
                )
            }
            composable("predict") {
                PredictionScreen(viewModel = viewModel) {
                    navController.navigate("results")
                }
            }
            composable("results") {
                ResultsAndComparisonScreen(
                    viewModel = viewModel,
                    onOpenPdf = { uri -> openPdfUri(context, uri) },
                    onSharePdf = { uri, title -> sharePdfUri(context, uri, title) }
                )
            }
            composable("history") {
                CatalogAndHistoryScreen(
                    viewModel = viewModel,
                    onOpenResults = { navController.navigate("results") },
                    onOpenPredict = { navController.navigate("predict") },
                    onOpenPdf = { uri -> openPdfUri(context, uri) },
                    onSharePdf = { uri, title -> sharePdfUri(context, uri, title) },
                    onSignedOut = {
                        navController.navigate("auth") {
                            popUpTo(0) { inclusive = true }
                        }
                    }
                )
            }
        }
    }
}
