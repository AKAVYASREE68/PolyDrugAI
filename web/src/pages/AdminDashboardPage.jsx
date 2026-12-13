import React, { useEffect, useState } from 'react';
import { collection, doc, getDocs, updateDoc } from 'firebase/firestore';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useResearch } from '../context/ResearchContext';
import { apiClient } from '../services/api';
import { db, isFirebaseConfigured } from '../services/firebase';
import { DomainAlert, GlassCard } from '../components/ui/PolyDrugUI';

export default function AdminDashboardPage() {
  const { user, isAdmin } = useAuth();
  const { health, modelsInfo } = useResearch();
  const [users, setUsers] = useState([]);
  const [backendAdminStatus, setBackendAdminStatus] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !isAdmin || !user) return;
    getDocs(collection(db, 'users'))
      .then((snap) => setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch((err) => setError(err.message));

    user
      .getIdToken()
      .then((idToken) => apiClient.getAdminStatus(idToken))
      .then((status) => setBackendAdminStatus(status))
      .catch(() => setBackendAdminStatus({ authorized: false }));
  }, [isAdmin, user]);

  async function toggleRole(targetUser) {
    if (!db || !isAdmin || targetUser.id === user?.uid) return;
    const nextRole = targetUser.role === 'admin' ? 'researcher' : 'admin';
    try {
      await updateDoc(doc(db, 'users', targetUser.id), { role: nextRole });
      setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? { ...u, role: nextRole } : u)));
    } catch (err) {
      setError(err.message || 'Unable to update user role.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-violet-500/15 border border-violet-400/35 flex items-center justify-center text-violet-300">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
          <p className="text-sm text-slate-400">
            Role-restricted system oversight, ML model integrity registry, and researcher governance.
          </p>
        </div>
      </div>

      {!isAdmin && (
        <DomainAlert title="Administrator Role Required">
          <p>
            Administrator privileges (verified via Firebase Auth custom claims or Firestore <code>users/&#123;uid&#125;.role === &quot;admin&quot;</code>) are required to manage user roles.
          </p>
        </DomainAlert>
      )}

      {isAdmin && backendAdminStatus && (
        <div
          className={`p-3.5 rounded-xl border text-xs ${
            backendAdminStatus.authorized
              ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-200'
              : 'bg-amber-950/45 border-amber-500/35 text-amber-200'
          }`}
        >
          {backendAdminStatus.authorized
            ? `Backend RBAC verified (${backendAdminStatus.role}, source: ${backendAdminStatus.role_source || 'token'}).`
            : 'Firestore admin active; backend API admin verification unavailable or pending sync.'}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      <GlassCard className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-white">
          Preserved ML Model Registry ({health?.models_loaded ?? 0}/{health?.total_models ?? 7} Online)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2.5 pr-4">Model</th>
                <th className="py-2.5 pr-4">Algorithm</th>
                <th className="py-2.5 pr-4">Test MAE</th>
                <th className="py-2.5 pr-4">Test RMSE</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(modelsInfo?.models || []).map((m) => (
                <tr key={m.name}>
                  <td className="py-2.5 pr-4 font-semibold text-white">
                    {m.name} {m.is_default && <span className="text-cyan-400">(Default)</span>}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-300">{m.algorithm}</td>
                  <td className="py-2.5 pr-4">{m.test_mae}</td>
                  <td className="py-2.5 pr-4">{m.test_rmse}</td>
                  <td className="py-2.5 text-emerald-400 font-semibold">
                    {m.loaded ? 'Loaded' : 'Unavailable'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {isAdmin && (
        <GlassCard className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Registered Users ({users.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Email</th>
                  <th className="py-2.5 pr-4">Institution</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-4 text-white">{u.displayName}</td>
                    <td className="py-2.5 pr-4 text-slate-300">{u.email}</td>
                    <td className="py-2.5 pr-4 text-slate-400">{u.institution}</td>
                    <td className="py-2.5 pr-4 text-cyan-300 uppercase font-semibold">{u.role}</td>
                    <td className="py-2.5">
                      <button
                        onClick={() => toggleRole(u)}
                        disabled={u.id === user?.uid}
                        title={u.id === user?.uid ? 'Cannot demote your own active admin account' : 'Toggle researcher/admin role'}
                        className="text-cyan-400 hover:underline font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {u.id === user?.uid ? 'Current Admin' : 'Toggle Role'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}
    </div>
  );
}
