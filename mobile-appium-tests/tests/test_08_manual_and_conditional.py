"""Suite 08: Manual-Intervention & Feature-Applicability Conditional Specs (3 cases).

These cases represent flows requiring either live external credentials/Google OAuth account selection
or features absent from the AndroidManifest (push notifications). They are NEVER fabricated as passes.
"""

from __future__ import annotations
import os
import pytest


CAT = "8. Manual & Feature N/A"


@pytest.mark.manual
def test_m01_google_oauth_interactive_account_picker(ensure_auth, case_meta):
    case_meta.set(
        "TC-MOB-MAN-01",
        CAT,
        "Interactive Google Sign-In Credential Manager account selection & Firebase token exchange",
        "Google account chooser opens, selects researcher account, and authenticates into Dashboard",
    )
    if os.getenv("POLYDRUG_LIVE_GOOGLE_ACCOUNT") != "1":
        pytest.skip(
            "MANUAL INTERVENTION REQUIRED: Requires signed-in Google account on device, Play Services, "
            "registered SHA-1 in Firebase Console, and gitignored android/app/google-services.json."
        )


@pytest.mark.manual
def test_m02_live_authenticated_firebase_and_supabase_e2e(ensure_auth, case_meta):
    case_meta.set(
        "TC-MOB-MAN-02",
        CAT,
        "Authenticated Researcher 7-model prediction, Firestore sync, and Supabase private PDF upload/delete",
        "Email/password login succeeds against live polydrugai Firebase and uploads PDF to Supabase",
    )
    if not (os.getenv("POLYDRUG_TEST_EMAIL") and os.getenv("POLYDRUG_TEST_PASSWORD")):
        pytest.skip(
            "MANUAL / CREDENTIAL GATED: Requires POLYDRUG_TEST_EMAIL, POLYDRUG_TEST_PASSWORD, "
            "android/app/google-services.json, and backend Supabase secret key."
        )


@pytest.mark.manual
def test_m03_push_notifications_feature_not_implemented(mobile_env, case_meta):
    case_meta.set(
        "TC-MOB-MAN-03",
        CAT,
        "Verify Push Notifications & POST_NOTIFICATIONS runtime permission handling",
        "Push notification delivery and notification permission dialog verified",
    )
    pytest.skip(
        "NOT APPLICABLE (Feature Absent): AndroidManifest.xml declares only android.permission.INTERNET "
        "and FileProvider; PolyDrug AI does not implement Firebase Cloud Messaging (FCM) or push notifications."
    )
