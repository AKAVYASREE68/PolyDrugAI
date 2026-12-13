# PolyDrug AI

**Intelligent Polymer--Drug Conjugate Analytics & Controlled Drug
Release Prediction System**

PolyDrug AI is a multi-platform research application for exploring
polymer-based drug-release formulations and generating controlled
drug-release predictions using machine-learning models.

> **Research-use notice:** PolyDrug AI is a research and educational
> tool. Its predictions are not clinical advice, are not a substitute
> for laboratory experiments, and should not be interpreted as
> clinically validated results.

## Project links

-   **Live web application:** https://polydrugai.netlify.app/
-   **Backend API:** https://polydrug-ai-backend.onrender.com
-   **GitHub repository:** https://github.com/AKAVYASREE68/PolyDrugAI

## Main capabilities

-   React and Vite web application.
-   Native Android application using Kotlin and Jetpack Compose.
-   Python Flask REST API.
-   Drug, polymer and formulation workflows.
-   Controlled-release predictions using seven available
    machine-learning models.
-   Prediction results, release-curve visualization and model
    comparison.
-   Firebase Authentication and Cloud Firestore integration.
-   Private PDF report storage using Supabase.
-   Research history and report management.

Feature availability depends on configuration, authentication status and
deployment version.

## Technology stack

  -----------------------------------------------------------------------
  Area                                Technologies
  ----------------------------------- -----------------------------------
  Web frontend                        React, Vite, Tailwind CSS, Recharts

  Android                             Kotlin, Jetpack Compose

  Backend                             Python, Flask, Gunicorn

  Machine learning                    Scikit-learn, LightGBM, CatBoost,
                                      XGBoost and other included model
                                      implementations

  Authentication                      Firebase Authentication

  Database                            Cloud Firestore

  PDF storage                         Supabase Storage

  Web hosting                         Netlify

  Backend hosting                     Render

  CI/CD                               GitHub Actions
  -----------------------------------------------------------------------

## Application workflow

1.  Open the web application or Android app.
2.  Sign in, register, or use Guest Explorer where available.
3.  Enter or select drug, polymer and formulation properties.
4.  Submit a prediction request.
5.  The backend validates the input and runs the selected supported
    model.
6.  Review the prediction, release curve and available analysis.
7.  Save research records or generate reports where the features are
    configured.

## Run locally on Windows

The commands below assume the repository is located at
`D:\New Folder\PolyDrugAI`.

### Web frontend

Dependencies should already be installed:

``` powershell
cd "D:\New Folder\PolyDrugAI\web"
npm.cmd run dev
```

Vite commonly serves the app at `http://localhost:5173`. Use the URL
printed in the terminal if it differs.

### Flask backend

This assumes the virtual environment exists at the repository root:

``` powershell
cd "D:\New Folder\PolyDrugAI"
.\.venv\Scripts\python.exe backend\app.py
```

Use the host and port printed by Flask. Configure the frontend API base
URL to point to your local backend when testing locally.

### Android debug APK

Run this only when you need to compile or rebuild the Android app:

``` powershell
cd "D:\New Folder\PolyDrugAI\android"
.\gradlew.bat assembleDebug
```

Expected debug APK location:

``` text
android/app/build/outputs/apk/debug/app-debug.apk
```

The Gradle wrapper and Android SDK must be configured. This command
builds an APK; it does not publish the app to an app store.

## Tests

Backend:

``` powershell
cd "D:\New Folder\PolyDrugAI"
.\.venv\Scripts\python.exe -m pytest tests -v
```

Android unit tests (from the `android` directory):

``` powershell
.\gradlew.bat testDebugUnitTest
```

Frontend test scripts depend on the current `web/package.json`:

``` powershell
cd "D:\New Folder\PolyDrugAI\web"
npm.cmd run
```

Check the available scripts before selecting a frontend test command.

## Deployment

-   **Frontend:** https://polydrugai.netlify.app/
-   **Backend:** https://polydrug-ai-backend.onrender.com

Deployment status and deployed code version can change independently. A
successful local build does not mean production has been redeployed.

## Configuration and secrets

Do not commit credentials or private configuration files.

Typical configuration includes:

-   Web Firebase client settings through `VITE_FIREBASE_*` variables.
-   Web API base URL through `VITE_API_BASE_URL`.
-   Backend Firebase and Supabase configuration through backend
    environment variables.
-   GitHub Actions secrets for CI integrations that genuinely require
    credentials.

Set variables in the appropriate local `.env` file or hosting-provider
settings. Keep backend service credentials and Supabase secret keys on
the backend only. Never place private service credentials in React,
Android resources, Git history, screenshots or release assets.

For Android Google Sign-In, configure the correct Android app in
Firebase, register the required signing certificate fingerprints, and
verify the Web OAuth client ID. Debug and release signing fingerprints
differ. Never publish signing keys or passwords.

## Machine-learning scope and scientific limitations

The included research pipeline is based on upstream PLGA microparticle
drug-release research. Its applicability should not be assumed to extend
to every polymer, drug, formulation or release condition.

-   Respect the supported input domain and validation rules documented
    in the project.
-   Model predictions may fall outside expected physical ranges or may
    not be monotonic.
-   Do not silently clip, smooth or otherwise alter raw predictions
    without a scientifically justified and documented method.
-   Interpret model metrics in light of the original dataset, split
    strategy and validation limitations.
-   Independent experimental validation is necessary before using
    predictions to support scientific or product decisions.
-   This software is not a medical device and is not validated for
    clinical decision-making.

Consult the project's scientific limitations and model documentation
before interpreting results.

## Testing and continuous integration

GitHub Actions workflows may run automated builds, tests, security
checks and report generation.

View workflow results:

https://github.com/AKAVYASREE68/PolyDrugAI/actions

Treat a test suite as passed only when it actually executed
successfully. A missing or unavailable test report is not a passing
test. Check the workflow run for the commit being evaluated.

## Repository structure

``` text
PolyDrugAI/
├── android/          # Native Android application
├── backend/          # Flask API and ML services
├── web/              # React + Vite frontend
├── firebase/         # Firebase rules and configuration assets
├── documentation/    # Project and scientific documentation
├── tests/            # Backend and integration tests
└── .github/
    └── workflows/    # GitHub Actions CI/CD workflows
```

## Research attribution

This project builds on research material from **Pharmaceutical-ML-lab
--- Predictive Modelling of Drug Release from PLGA Microparticles Using
AI**.

Upstream repository:

https://github.com/Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI

Documented upstream revision:

`e04529edbf4b07b1780fc99185f696c25f215ff3`

Preserve upstream attribution and review the upstream repository's
licensing and usage terms before redistributing original datasets or
model artifacts. Do not assume research artifacts may be publicly
redistributed without permission.

## Contributing and issue reports

When reporting an issue, include:

-   Commit or release version.
-   Platform (web, Android or backend).
-   Steps to reproduce.
-   Expected and actual behavior.
-   Relevant error messages with credentials and personal data removed.

Contributions should preserve scientific traceability, security
boundaries and existing platform functionality.

## Releases

See the GitHub Releases page for current release information and
verification status:

https://github.com/AKAVYASREE68/PolyDrugAI/releases

A release candidate is not equivalent to a stable, production-verified
release. Review release notes and CI results before use.
