# PolyDrug AI — Testing Guide

---

## 1. Backend Pytest Suite (`tests/`)

Run all API, ML parity, security, scientific, and quota tests:
```powershell
& "D:\New Folder\PolyDrugAI\.venv\Scripts\python.exe" -m pytest "D:\New Folder\PolyDrugAI\tests" -v
```

### Suites Covered
- [test_api.py](file:///D:/New%20Folder/PolyDrugAI/tests/test_api.py): `/api/health`, `/api/models`, `/api/reference/datasets`, `/api/reference/formulations/<id>`, `/api/predict`, `/api/compare`, and `Time <= 1.0` / invalid input rejection.
- [test_ml_parity.py](file:///D:/New%20Folder/PolyDrugAI/tests/test_ml_parity.py): Exact 212-feature schema order + numerical parity across all 7 original `.pkl` models (`LightGBM`, `RandomForest`, `CatBoost`, `XGBoost`, `DecisionTree`, `NeuralNetwork`, `LogisticRegression_TTR`).
- [test_supabase_reports.py](file:///D:/New%20Folder/PolyDrugAI/tests/test_supabase_reports.py): Upload/list/download/signed-url/delete flows, >15 MB rejection, non-PDF rejection, missing/invalid Firebase ID tokens (`401`), cross-user rejection (`403`), timeout (`504`), and unavailable service (`502`) under mocked HTTP/Firebase doubles.
- [test_security_sprint1.py](file:///D:/New%20Folder/PolyDrugAI/tests/test_security_sprint1.py): Empty `FIREBASE_PROJECT_ID` startup error, custom claim + Firestore admin RBAC parity, researcher `403` isolation, `413` JSON & chunked stream early abort, streaming download, `429` rate limit + `Retry-After` + `OPTIONS` preflight exemption, and `firestore.rules` `ownerUid` immutability checks.
- [test_scientific_and_quotas.py](file:///D:/New%20Folder/PolyDrugAI/tests/test_scientific_and_quotas.py): `75:25` PLGA ratio labeling, unquoted error strings, non-string `model_name` `400`, `Formulation_Index: NaN`, `t_first`/`t_max` forwarding, `KP_n`/`Weibull_beta`/`*_r2`/`Surfactant_Percent` bounds, overlay warnings, Guest 2/day preset/LightGBM limits (surviving dropped `X-Guest-Token`), and Free/Pro quota policies.

---

## 2. React Web Build & Bundle Verification

```powershell
cd "D:\New Folder\PolyDrugAI\web"
npm.cmd run build
```
Verify:
- Route code-splitting succeeds without `>500 kB` warnings.
- `dist/assets/*.js` contains `https://polydrug-ai-backend.onrender.com` and Firebase project identifiers, with zero `127.0.0.1:5000` or `SUPABASE_SECRET_KEY`.

---

## 3. Native Android Unit Tests & Build

```powershell
cd "D:\New Folder\PolyDrugAI\android"
.\gradlew.bat testDebugUnitTest assembleDebug
```
Covers [PolyDrugValidationTest.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/test/java/com/polydrugai/app/PolyDrugValidationTest.kt): domain defaults, `NaN`/`Infinity` rejection, ascending time sorting & `Time > 1.0` enforcement, `PLGA` ratio formatting (`50:50`, `75:25`, `85:15`), URL normalization, Guest quota invariants, Firestore timeout/error fallback, and Supabase report schema limits.
