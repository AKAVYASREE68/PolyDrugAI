# PolyDrug AI — GitHub Actions CI Failure Root-Cause Report (Run `#1` / ID `49107704083`)

**Inspected Workflow Run:** `https://github.com/AKAVYASREE68/PolyDrugAI/actions/runs/49107704083`
**Commit:** `17b16b94845a500ecf8fe16a8e735ae9e56256d9` (`main`)
**Inspection Date:** 2026-12-13

---

## 1. Job-by-Job Outcome Summary (Actual GitHub API & Log Data)

| Job Name | GitHub Job ID | Conclusion | Failing Step | Exit Code |
|---|---|---|---|---|
| `Backend, ML Parity & Load Tests (Pytest)` | `151060039872` | **success** | — | `0` |
| `Repository Secret & Asset Hygiene Scan` | `151060039843` | **success** | — | `0` |
| `React Vitest, Production Build & Browser E2E` | `151060039538` | **failure** | Step 5 (`Install web packages and run Vitest unit/component tests`) | `1` |
| `Native Android Gradle Unit Tests & Debug APK` | `151060039889` | **failure** | Step 5 (`Verify Gradle Wrapper and run unit tests + assembleDebug`) | `1` |
| `Generate PolyDrugAI Excel, JSON & Markdown Reports` | `151061116413` | **failure** | Step 8 (`Fail if any required test suite failed`) | `1` |
| `Automatic GitHub Pre-Release (main push)` | `151061218482` | **skipped** | Blocked by failed `needs: [test-suite]` | — |

---

## 2. Exact Root Causes (Not Caused by Deprecation Warnings)

### A. Frontend Job Failure (`151060039538`)
- **Failing Command:** `npm run test:report` (`vitest run --reporter=default --reporter=json --outputFile=test-results/vitest-results.json`), exit code `1`.
- **Actual Error Trace (`gh_log_frontend.txt` lines 267–310):**
  ```text
  Error: [vitest-pool]: Failed to start forks worker for test files .../pagesAndFlows.test.jsx.
  Caused by: TypeError: Cannot read properties of undefined (reading 'bind')
   ❯ Object.<anonymous> node_modules/undici/lib/interceptor/decompress.js:78:30
  ```
- **Why It Happened:**
  1. `web/package-lock.json` was generated locally on Node `v26.15.0`, resolving `undici@8.14.1` and `w3c-xmlserializer@6.0.0` (`engines.node: "^22.22.2 || ^24.15.0 || >=26.0.0"`) plus `whatwg-url@17.3.2` (`engines.node: "^22.14.0 || >=24.0.0"`).
  2. Line 78 of `undici/lib/interceptor/decompress.js` calls `zlib.createZstdDecompress.bind(...)`, which is **only available in Node >= 22.15 / 24+**.
  3. The CI workflow specified `actions/setup-node@v4` with `node-version: "20"` (`v20.20.2`), where `createZstdDecompress` is `undefined`, crashing both Vitest worker pools before executing any tests (`Test Files: no tests, Errors: 2`).
  4. As a result, `Build React production bundle` and `Playwright Chromium E2E` were skipped.
- **Remediation:** Upgrade CI frontend runner to **Node 24 LTS** (`node-version: "24"` via `actions/setup-node@v5` or `FORCE_JAVASCRIPT_ACTIONS_TO_NODE24`) so `undici@8.14.1` and `jsdom` dependencies match the lockfile engines cleanly and eliminate Node 20 deprecation warnings.

---

### B. Android Gradle Job Failure (`151060039889`)
- **Gradle Wrapper Status:** `./gradlew --version --no-daemon` **PASSED** cleanly (`Gradle 8.4`, `Kotlin 1.9.10`, `JVM 17.0.21.1`, `gh_log_android.txt` lines 173–183). The earlier `GradleWrapperMain` issue is verified fixed on Linux CI.
- **Failing Command:** `./gradlew testDebugUnitTest assembleDebug --no-daemon`, exit code `1`.
- **Actual Error (`gh_log_android.txt` lines 188–234):**
  ```text
  A problem occurred configuring root project 'PolyDrugAI'.
  > Could not resolve all files for configuration ':classpath'.
     > Could not resolve org.jetbrains.kotlin:kotlin-reflect:1.9.10.
        > Could not GET 'https://repo.maven.apache.org/maven2/org/jetbrains/kotlin/kotlin-reflect/1.9.10/kotlin-reflect-1.9.10.pom'.
          Received status code 429 from server: Too Many Requests
  ```
- **Why It Happened:**
  1. First CI execution had an empty Gradle cache (`gradle cache is not found`, line 143).
  2. Gradle's default high-concurrency HTTP worker pool requested dozens of Maven Central (`repo.maven.apache.org`) artifacts simultaneously from a shared GitHub Actions Azure runner IP, triggering **HTTP 429 rate limiting** across `kotlin-reflect`, `kotlin-stdlib`, `kotlin-gradle-plugin:1.9.23`, `asm-commons:9.6`, and Android Gradle Plugin `8.3.2` transitive POMs.
  3. Because Gradle failed during `:classpath` configuration, `:app:testDebugUnitTest` and `:app:assembleDebug` never executed, causing `actions/upload-artifact` to emit `No files were found` for `android/app/build/test-results/...` and `app-debug.apk`.
- **Remediation:**
  1. Configure Google's official Maven Central GCS mirror (`https://maven-central.storage-download.googleapis.com/maven2`) ahead of `mavenCentral()` in [android/settings.gradle.kts](file:///D:/New%20Folder/PolyDrugAI/android/settings.gradle.kts) (verified `HTTP 200 OK` without 429 rate limits).
  2. Use `gradle/actions/setup-gradle@v4` (cached properly) alongside bounded concurrency (`--max-workers=2`) and Gradle HTTP timeout/retry flags.
  3. Update `actions/setup-java@v4` to `actions/setup-java@v5` (`java-version: "17"`, `distribution: "temurin"`).

---

### C. Report Generation Job Defect (`151061116413`)
- Step 6 succeeded (`PolyDrugAI_Test_Report.zip`, 22,164 bytes uploaded), and Step 8 correctly exited `1` (`Required test suite failed. Release blocked.`).
- **Reporting Defect Found (`gh_log_report.txt` line 225):** Even though Frontend & Android jobs failed before generating test XML/JSON counts, `generate_test_report.py` logged `overall_status=PASSED (29/29 passed)` because it only counted parsed assertions without inspecting CI job outcomes (`frontend=failure`, `android=failure`).
- **Remediation:** Pass actual CI job statuses (`--backend-status`, `--frontend-status`, `--android-status`, `--security-status`, etc.) into the report generator so crashed/blocked jobs mark the workbook `FAILED` rather than `PASSED`.
