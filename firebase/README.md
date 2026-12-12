# Firebase Configuration Guide – PolyDrug AI

## 1. Security Model
- **Client SDKs only:** Web (`web/`) and Android (`android/`) use Firebase Web/Android client SDKs exclusively. **Never** place Firebase Admin SDK service-account JSON keys in frontend or mobile repositories.
- **Role-Based Access Control (RBAC):**
  - New registrations are forced by `firestore.rules` to `role: "researcher"`.
  - Researchers can read shared reference/catalog collections (`drugs`, `polymers`) and create/read/update/delete only their own `formulations`, `predictions`, `reports`, and `users/{uid}` profile (without modifying `role`).
  - Administrators (`role: "admin"`) have read/moderation access across users, predictions, and reports.

## 2. Firebase Console Setup
1. Create a Firebase project at https://console.firebase.google.com/.
2. Enable **Authentication** -> **Sign-in method** -> **Email/Password**.
3. Create **Cloud Firestore** in Production Mode and deploy `firestore.rules` + `firestore.indexes.json`:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
4. Enable **Firebase Storage** and deploy `storage.rules`:
   ```bash
   firebase deploy --only storage
   ```
5. **Web App Configuration:** Register a Web App in Firebase Console and copy keys into `PolyDrugAI/web/.env` (using `web/.env.example` as template).
6. **Android App Configuration:** Register an Android App (`applicationId`: `com.polydrugai.app`) in Firebase Console, download `google-services.json`, and place it at `PolyDrugAI/android/app/google-services.json`.

## 3. Promoting the First Admin Account
1. Register a researcher account normally via the Web or Android registration screen.
2. In Firebase Console -> **Firestore Database** -> `users/{uid}`, update the `role` field from `"researcher"` to `"admin"`.
