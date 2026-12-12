import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GlassCard, GradientButton } from '../components/ui/PolyDrugUI';

export default function ProfilePage() {
  const { user, profile, updateUserProfile, isFirebaseConfigured } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [institution, setInstitution] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setDisplayName(profile?.displayName || '');
    setInstitution(profile?.institution || '');
    setSpecialization(profile?.specialization || 'PLGA Controlled Release');
  }, [profile]);

  async function handleSave(e) {
    e.preventDefault();
    await updateUserProfile({ displayName, institution, specialization });
    setSavedMsg('Profile updated.');
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Profile &amp; Settings</h1>
        <p className="text-sm text-slate-400">Manage researcher identity and laboratory affiliation.</p>
      </div>

      <GlassCard className="p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl pd-gradient-btn flex items-center justify-center text-white">
            <User className="w-7 h-7" />
          </div>
          <div>
            <div className="font-semibold text-white text-base">
              {profile?.displayName || user?.email || 'Local Workspace Researcher'}
            </div>
            <div className="text-xs text-cyan-300 uppercase tracking-wider font-semibold mt-0.5">
              Role: {profile?.role || (isFirebaseConfigured ? 'Guest' : 'Local Evaluation')}
            </div>
          </div>
        </div>

        {savedMsg && (
          <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200">
            {savedMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Institution / Lab</label>
            <input
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#070F20] border border-slate-700/80 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Research Focus</label>
            <input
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
      </GlassCard>
    </div>
  );
}
