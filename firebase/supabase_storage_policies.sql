-- Supabase Storage Bucket Security Reference for PolyDrug AI
-- Project: PolyDrugAI-Storage (https://oiswayqphopjvybxfhry.supabase.co)
-- Bucket:  polydrug-reports

-- 1. Bucket Configuration (Private, 15 MB max, PDF only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'polydrug-reports',
  'polydrug-reports',
  false,
  15728640,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 15728640,
  allowed_mime_types = ARRAY['application/pdf'];

-- 2. Restrictive Access Control
-- Because PolyDrug AI uses Firebase Authentication (not Supabase Auth) and performs
-- all uploads, listings, downloads, and deletions exclusively server-side through
-- Flask using SUPABASE_SECRET_KEY after verifying the Firebase ID token:
--   * Keep public = false on 'polydrug-reports'.
--   * Do NOT create any permissive anon/public policies on storage.objects for 'polydrug-reports'.
--   * Ensure Row-Level Security remains enabled on storage.objects so unauthenticated
--     direct browser/mobile requests to Supabase Storage are denied by default.
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Explicitly drop any accidental public policies on polydrug-reports if present:
DROP POLICY IF EXISTS "Public read polydrug-reports" ON storage.objects;
DROP POLICY IF EXISTS "Anon upload polydrug-reports" ON storage.objects;
