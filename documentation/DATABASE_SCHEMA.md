# PolyDrug AI — Database & Storage Schema

**Primary Database:** Cloud Firestore (`polydrugai` project, `(default)` database)
**Binary File Storage:** Supabase Storage (`polydrug-reports` private bucket)

---

## 1. Firestore Collections

### `users/{uid}`
- **Access:** Owner read/create (`role == 'researcher'`), owner update (`role` & `uid` immutable), Admin read/update/delete.
- **Fields:**
  - `uid` (`string`)
  - `email` (`string`)
  - `displayName` (`string`)
  - `institution` (`string`)
  - `specialization` (`string`, optional)
  - `role` (`"researcher"` | `"admin"`)
  - `tier` (`"free"` | `"pro"`, defaults to `"free"`)
  - `createdAt` (`Timestamp`)
  - `lastLoginAt` (`Timestamp`)

### `predictions/{predictionId}`
- **Access:** Strictly `ownerUid == request.auth.uid` or Admin (`ownerUid` immutable on update).
- **Composite Index (`firestore.indexes.json`):** `(ownerUid ASC, createdAt DESC)`.
- **Fields:** `ownerUid`, `title`, `modelName`, `formulation` (map, Web), `timePoints` (array, Web), `response` / `predictions` (array/map), `warnings` (array), `createdAt` (`Timestamp`), `createdAtIso` (`string`).

### `drugs/{drugId}` & `polymers/{polymerId}`
- **Access:** Shared read for authenticated users (`isSignedIn()`); create requires `ownerUid == request.auth.uid`; update/delete require owner or Admin with **immutable `ownerUid`**.
- **Drug Fields:** `ownerUid`, `label`, `Drug_MW`, `Drug_TPSA`, `Number_of_Heteroatoms`, `Drug_LogP`, `createdAt`.
- **Polymer Fields:** `ownerUid`, `label`, `Polymer_MW`, `LA_GA`, `createdAt`.

### `formulations/{formulationId}`
- **Access:** Strictly `ownerUid == request.auth.uid` or Admin (`ownerUid` immutable on update).
- **Composite Index (`firestore.indexes.json`):** `(ownerUid ASC, createdAt DESC)`.

### `reports/{reportId}`
- **Access:** Owner/Admin read & delete; `create` and `update` enforce matching `reportId == docId`, regex `^[A-Za-z0-9_-]{4,64}$`, `storagePath == ownerUid + '/' + reportId + '.pdf'`, `contentType == 'application/pdf'`, `0 < fileSize <= 15728640`, and immutable `ownerUid`.
- **Composite Index (`firestore.indexes.json`):** `(ownerUid ASC, createdAt DESC)`.
- **Fields:** `reportId`, `ownerUid`, `fileName`, `storagePath`, `contentType`, `fileSize`, `predictionId`, `predictionTitle`, `modelName`, `createdAt`, `createdAtIso`.

---

## 2. Supabase Private Storage (`polydrug-reports`)

- **Bucket Configuration (`firebase/supabase_storage_policies.sql`):**
  - `public = false`
  - `file_size_limit = 15728640` (15 MB)
  - `allowed_mime_types = ['application/pdf']`
  - Public/anon RLS policies dropped; Flask acts as authenticated proxy using server-only `SUPABASE_SECRET_KEY`.
- **Object Key Format:** `{uid}/{reportId}.pdf`
