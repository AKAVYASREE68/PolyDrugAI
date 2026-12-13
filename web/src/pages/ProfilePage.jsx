import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useResearch } from '../context/ResearchContext';
import ThemeSelector from '../components/scientific/ThemeSelector';
import ScientificGlassPanel from '../components/scientific/ScientificGlassPanel';
import { GradientButton } from '../components/ui/PolyDrugUI';

export default function ProfilePage() {
  const { user, profile, effectiveTier, updateUserProfile, isFirebaseConfigured } = useAuth();
  const { quotaInfo } = useResearch();
  const [displayName, setDisplayName] = useState('');
  const [institution, setInstitution] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    setDisplayName(profile?.displayName || '');
    setInstitution(profile?.institution || '');
    setSpecialization(profile?.specialization || 'PLGA Controlled Release');
  }, [profile]);

  async function handleSave(e) {
    e.preventDefault();
    setNotice(null);
    try {
      await updateUserProfile({ displayName, institution, specialization });
      setNotice({ type: 'success', text: 'Profile updated in Cloud Firestore.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to update profile.' });
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Profile &amp; Preferences</h1>
          <p className="text-sm text-slate-400">
            Manage researcher identity, appearance theme, and tier entitlements.
          </p>
        </div>
        <ThemeSelector />
      </div>

      <ScientificGlassPanel className="p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl pd-gradient-btn flex items-center justify-center text-white">
              <User className="w-7 h-7" />
            </div>
            <div>
              <div className="font-semibold text-white text-base">
                {profile?.displayName || user?.email || 'Local Workspace Researcher'}
              </div>
              <div className="text-xs text-cyan-300 uppercase tracking-wider font-semibold mt-0.5">
                Role: {profile?.role || (isFirebaseConfigured ? 'Guest' : 'Local Evaluation')} · Tier:{' '}
                {effectiveTier}
              </div>
            </div>
          </div>

          {quotaInfo && (
            <div className="text-xs text-right tabular-nums text-slate-400">
              <div>
                Daily Runs:{' '}
                <span className="text-emerald-300 font-semibold">
                  {quotaInfo.daily_predictions_remaining}/{quotaInfo.daily_prediction_limit}
                </span>
              </div>
              <div>
                PDF Uploads:{' '}
                <span className="text-cyan-300 font-semibold">
                  {quotaInfo.daily_pdf_uploads_remaining}/{quotaInfo.daily_pdf_upload_limit}
                </span>
              </div>
            </div>
          )}
        </div>

        {notice && (
          <div
            className={`p-3 rounded-xl border text-xs ${
              notice.type === 'success'
                ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs text-slate-400 mb-1.5">
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="prof-inst" className="block text-xs text-slate-400 mb-1.5">
              Institution / Lab
            </label>
            <input
              id="prof-inst"
              type="text"
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="prof-spec" className="block text-xs text-slate-400 mb-1.5">
              Research Focus
            </label>
            <input
              id="prof-spec"
              type="text"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
          </div>
          <GradientButton type="submit" disabled={!user}>
            Save Profile Changes
          </GradientButton>
        </form>
      </ScientificGlassPanel>
    </div>
  );
}
