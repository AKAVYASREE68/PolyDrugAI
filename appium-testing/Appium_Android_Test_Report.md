# PolyDrug AI — Native Android Appium Test Report

- **Generated:** 2026-12-14T07:27:35.525Z
- **Package / Activity:** `com.polydrugai.app` / `com.polydrugai.app.MainActivity`
- **Device / Emulator:** None connected
- **APK:** `20.37 MB` (D:\New Folder\PolyDrugAI\android\app\build\outputs\apk\debug\app-debug.apk)
- **Appium Session:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed)
- **Totals:** **15** total | **0** PASSED | **0** FAILED | **0** BLOCKED | **15** NOT EXECUTED (**Pass Rate:** N/A (NOT EXECUTED))

| Test ID | Suite | Status | Duration (ms) | Scenario | Notes |
|---|---|---|---:|---|---|
| TC-APM-AUTH-01 | Android Auth & Guest Explorer Suite | **NOT EXECUTED** | 0 | Verify PolyDrug AI MainActivity launch and package com.polydrugai.app | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-AUTH-02 | Android Auth & Guest Explorer Suite | **NOT EXECUTED** | 0 | Verify Google Sign-In, Email/Password, and Guest Explorer UI controls render | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-AUTH-03 | Android Auth & Guest Explorer Suite | **NOT EXECUTED** | 0 | Verify Sign Up toggle exposes Full Name & Institution researcher registration fields | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-NAV-01 | Android Dashboard & Bottom Navigation Suite | **NOT EXECUTED** | 0 | Verify Explore as Guest enters Dashboard showing PLGA KPI overview and 7/7 loaded ML models | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-NAV-02 | Android Dashboard & Bottom Navigation Suite | **NOT EXECUTED** | 0 | Verify bottom navigation tabs (Home, Predict, Results, History) switch routes cleanly | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-PRED-01 | Android Formulation & Validation Suite | **NOT EXECUTED** | 0 | Verify Medium (#107) and Slow (#264) presets populate valid PLGA descriptors | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-PRED-02 | Android Formulation & Validation Suite | **NOT EXECUTED** | 0 | Verify Ablation C validation rejects Time <= 1.0 day and NaN/Infinity inputs | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-RES-01 | Android Release Curve Results Suite | **NOT EXECUTED** | 0 | Verify /api/predict inference executes cleanly and renders ReleaseCurveCanvas chart | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-RES-02 | Android Release Curve Results Suite | **NOT EXECUTED** | 0 | Verify Raw vs Clipped [0, 1] fraction toggle & domain applicability warnings display | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-CMP-01 | Android Multi-Model & PLGA Ratio Suite | **NOT EXECUTED** | 0 | Verify Comparison tab & Guest vs Authenticated 7-Model access guard behave safely | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-CMP-02 | Android Multi-Model & PLGA Ratio Suite | **NOT EXECUTED** | 0 | Verify PLGA stoichiometry formatting (50:50, 75:25, 85:15) matches LA:GA descriptors | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-HIST-01 | Android Firestore History & PDF Export Suite | **NOT EXECUTED** | 0 | Verify offline/guest fallback preserves local prediction history entry | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-HIST-02 | Android Firestore History & PDF Export Suite | **NOT EXECUTED** | 0 | Verify local PDF generation and Android FileProvider URI creation alongside Supabase cloud guard | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-E2E-01 | Android Theme, Lifecycle & End-to-End Suite | **NOT EXECUTED** | 0 | Verify Dark/Light/System theme switching & background/foreground lifecycle resume | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
| TC-APM-E2E-02 | Android Theme, Lifecycle & End-to-End Suite | **NOT EXECUTED** | 0 | Verify Complete Native Android E2E Journey (Home -> Wizard -> Slow Preset -> Predict -> Results -> History) | NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723/status (fetch failed) |
