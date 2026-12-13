# PolyDrug AI — User Guide

---

## 1. Quick Start (Guest Explorer)
1. Open `https://polydrugai.netlify.app/` (or tap **Explore as Guest** on Android).
2. Inspect the `Slow (#264)`, `Medium (#107)`, and `Fast (#142)` PLGA sample presets on the Landing stage, including the **Property Radar** and **LA:GA Stoichiometry**.
3. Click **Explore as Guest** to open the Prediction Wizard pre-loaded with a verified preset and `LightGBM`, enter time points in days (`> 1.0`, e.g. `2, 7, 14, 28, 60`), and run your prediction (up to **2 runs/day**).
4. Toggle between **Percent (%)**, **Clipped [0–1]**, and **Raw Output** in the Release Curve Studio to inspect true model outputs and applicability notices.

---

## 2. Signing In & Creating a Free Researcher Account
1. Click **Sign In** / **Sign Up Free** and choose **Continue with Google** or **Email/Password**.
2. Forgot your password? Click **Forgot password?** on the Sign In page to send a Firebase reset email.
3. Choose **Dark**, **Light**, or **System** theme anytime from the header Theme Selector or Profile settings.

---

## 3. Running Custom Predictions & Comparing Models
1. Navigate to **Prediction Wizard** (`Predict` tab on Android).
2. Step through **1. Drug Properties**, **2. Polymer (PLGA) Properties**, **3. Formulation Parameters**, and **4. Release Conditions & Kinetics** (`KP`, `Weibull`, and `Time > 1.0` days).
3. On **Step 5 (Review & Predict)**, choose your Primary Model (any of the 7 models) and select optional **Overlay Models** for multi-algorithm comparison.
4. Click **Run Prediction** to view release trajectories, `MODEL_CARD.md` hold-out benchmarks, warnings, **Experimental vs Predicted Overlay**, and **Export CSV**.

---

## 4. Generating, Downloading & Deleting Private PDF Reports
1. From **Results** or **History**, open **Reports (PDF)** (or tap **Generate & Upload PDF Report** on Android Results).
2. PolyDrug AI generates a structured A4 PDF containing descriptors, a vector release plot, raw/clipped trajectories, and `Pharmaceutical-ML-lab` attribution, then uploads it securely to your private `{uid}/{reportId}.pdf` folder.
3. Download, open/share (via Android `FileProvider`), or delete your reports anytime from **Reports** / **History**.
