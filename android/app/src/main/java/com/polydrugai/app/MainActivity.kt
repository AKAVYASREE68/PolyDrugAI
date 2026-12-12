package com.polydrugai.app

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
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.polydrugai.app.ui.screens.AuthScreen
import com.polydrugai.app.ui.screens.CatalogAndHistoryScreen
import com.polydrugai.app.ui.screens.DashboardScreen
import com.polydrugai.app.ui.screens.PredictionScreen
import com.polydrugai.app.ui.screens.ResultsAndComparisonScreen
import com.polydrugai.app.ui.theme.CyanAccent
import com.polydrugai.app.ui.theme.MutedText
import com.polydrugai.app.ui.theme.NavyBackground
import com.polydrugai.app.ui.theme.NavySidebar
import com.polydrugai.app.ui.theme.NavySurface
import com.polydrugai.app.ui.theme.PolyDrugAITheme
import com.polydrugai.app.ui.viewmodel.MainViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            PolyDrugAITheme {
                PolyDrugAppRoot()
            }
        }
    }
}

@Composable
private fun PolyDrugAppRoot(viewModel: MainViewModel = viewModel()) {
    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route ?: "auth"

    val tabs = listOf(
        Triple("dashboard", "Home", Icons.Default.Dashboard),
        Triple("predict", "Predict", Icons.Default.Science),
        Triple("results", "Results", Icons.Default.Analytics),
        Triple("history", "History", Icons.Default.History)
    )

    Scaffold(
        containerColor = NavyBackground,
        bottomBar = {
            if (currentRoute != "auth") {
                NavigationBar(containerColor = NavySidebar) {
                    tabs.forEach { (route, label, icon) ->
                        NavigationBarItem(
                            selected = currentRoute == route,
                            onClick = {
                                navController.navigate(route) {
                                    launchSingleTop = true
                                }
                            },
                            icon = { Icon(icon, contentDescription = label) },
                            label = { Text(label) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = CyanAccent,
                                selectedTextColor = CyanAccent,
                                indicatorColor = NavySurface,
                                unselectedIconColor = MutedText,
                                unselectedTextColor = MutedText
                            )
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = "auth",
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
                    }
                )
            }
            composable("predict") {
                PredictionScreen(viewModel = viewModel) {
                    navController.navigate("results")
                }
            }
            composable("results") {
                ResultsAndComparisonScreen(viewModel = viewModel)
            }
            composable("history") {
                CatalogAndHistoryScreen(viewModel = viewModel) {
                    navController.navigate("auth") {
                        popUpTo("dashboard") { inclusive = true }
                    }
                }
            }
        }
    }
}
