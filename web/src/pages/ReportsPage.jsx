import React, { useEffect, useState } from 'react';
import { CloudUpload, Download, FileText, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useResearch } from '../context/ResearchContext';
import { apiClient } from '../services/api';
import { generatePredictionPdf } from '../utils/pdfReport';
import ScientificGlassPanel from '../components/scientific/ScientificGlassPanel';
import { DomainAlert, GradientButton } from '../components/ui/PolyDrugUI';

export default function ReportsPage() {
  const { user, profile } = useAuth();
  const {
    activePrediction,
    historyItems,
    savedReports,
    setSavedReports,
    quotaInfo,
    refreshQuota,
    recordReport,
    removeReportRecord,
  } = useResearch();

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [loadingList, setLoadingList] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState(null);

  const targetPrediction = activePrediction || historyItems[0];

  async function refreshCloudReports() {
    if (!user) return;
    setLoadingList(true);
    try {
      const idToken = await user.getIdToken();
      const res = await apiClient.listReports(idToken);
      const cloudItems = res.reports || [];
      setSavedReports((prev) => {
        const byId = new Map(prev.map((r) => [r.reportId || r.id, r]));
        cloudItems.forEach((c) => {
          const existing = byId.get(c.reportId) || {};
          byId.set(c.reportId, {
            ...existing,
            ...c,
            id: existing.id || c.reportId,
          });
        });
        return Array.from(byId.values());
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Unable to list reports from Supabase.' });
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    if (user) {
      refreshCloudReports();
    }
  }, [user]);

  async function handleGenerateAndUpload(entry) {
    setNotice(null);
    setUploading(true);
    setUploadProgress(0);
    let uploaded = null;
    let idToken = null;
    try {
      const researcherName = profile?.displayName || user?.email || 'PolyDrug AI Researcher';
      const doc = generatePredictionPdf(entry, researcherName);
      const reportId = `rep_${Date.now()}`;
      const fileName = `PolyDrugAI_${entry.modelName}_${reportId}.pdf`;
      const pdfBlob = doc.output('blob');

      if (!user) {
        doc.save(fileName);
        setNotice({
          type: 'error',
          text: 'Downloaded PDF locally. Sign in with Firebase Authentication to upload reports to private Supabase Storage.',
        });
        return;
      }

      idToken = await user.getIdToken();
      uploaded = await apiClient.uploadReport({
        idToken,
        fileBlob: pdfBlob,
        fileName,
        reportId,
        predictionId: entry.id || '',
        onProgress: setUploadProgress,
      });

      // Atomic compensation: if Firestore metadata write fails, remove uploaded Supabase object
      try {
        await recordReport({
          reportId: uploaded.reportId,
          fileName: uploaded.fileName,
          storagePath: uploaded.storagePath,
          contentType: uploaded.contentType,
          fileSize: uploaded.fileSize,
          predictionId: entry.id || '',
          predictionTitle: entry.title || 'PLGA Prediction Report',
          modelName: entry.modelName || 'LightGBM',
        });
      } catch (metaErr) {
        await apiClient.deleteReport(idToken, uploaded.reportId).catch(() => {});
        throw new Error(
          `Firestore metadata sync failed (${metaErr.message}); rolled back Supabase upload cleanly.`
        );
      }

      setUploadProgress(100);
      refreshQuota();
      setNotice({
        type: 'success',
        text: `Uploaded ${uploaded.fileName} (${Math.ceil(uploaded.fileSize / 1024)} KB) to private Supabase Storage and synced Firestore metadata.`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Report upload failed.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(rep) {
    if (!user) {
      setNotice({ type: 'error', text: 'Sign in with Firebase Authentication to download private reports.' });
      return;
    }
    const reportId = rep.reportId || rep.id;
    setBusyId(reportId);
    setNotice(null);
    try {
      const idToken = await user.getIdToken();
      await apiClient.downloadReport({
        idToken,
        reportId,
        fileName: rep.fileName || `${reportId}.pdf`,
      });
      setNotice({ type: 'success', text: `Downloaded ${rep.fileName || `${reportId}.pdf`}.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Download failed.' });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(rep) {
    if (!user) return;
    const reportId = rep.reportId || rep.id;
    setBusyId(reportId);
    setNotice(null);
    try {
      const idToken = await user.getIdToken();
      try {
        await apiClient.deleteReport(idToken, reportId);
      } catch (storageErr) {
        // Still allow Firestore orphan cleanup if object was already absent (404)
        if (storageErr?.status !== 404) {
          throw storageErr;
        }
      }
      await removeReportRecord(reportId);
      setNotice({ type: 'success', text: `Deleted report ${rep.fileName || reportId}.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Delete failed.' });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Research Reports (PDF)</h1>
          <p className="text-sm text-slate-400">
            Generate scientific PLGA release PDFs (with vector curve plot) and store privately in Supabase Storage (
            {quotaInfo
              ? `${quotaInfo.daily_pdf_uploads_remaining}/${quotaInfo.daily_pdf_upload_limit} uploads left today`
              : '15 MB max'}
            ).
          </p>
        </div>
        <button
          type="button"
          onClick={refreshCloudReports}
          disabled={!user || loadingList}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B1528] border border-teal-500/35 text-cyan-300 text-xs font-semibold hover:border-teal-400 disabled:opacity-40 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
          Sync Cloud Reports
        </button>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs ${
            notice.type === 'success'
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {!user && (
        <DomainAlert title="Authentication Required for Cloud Storage">
          <p>
            Private Supabase Storage uploads verify your Firebase ID token on Flask. Sign in via Google or Email/Password to upload, list, download, and delete cloud PDF reports.
          </p>
        </DomainAlert>
      )}

      <ScientificGlassPanel className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-11 w-11 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400 font-bold text-xs">
              PDF
            </div>
            <div className="space-y-1">
              <div className="text-sm font-semibold text-white">
                {targetPrediction ? targetPrediction.title : 'No active prediction selected'}
              </div>
              <div className="text-xs text-slate-400">
                {targetPrediction
                  ? `Model: ${targetPrediction.modelName} | ${targetPrediction.response?.predictions?.length || 0} time points`
                  : 'Run a formulation prediction first to enable PDF generation.'}
              </div>
            </div>
          </div>

          <GradientButton
            disabled={!targetPrediction || uploading}
            onClick={() => handleGenerateAndUpload(targetPrediction)}
          >
            <CloudUpload className="w-4 h-4" />
            {uploading ? `Uploading (${uploadProgress}%)...` : 'Generate & Upload PDF'}
          </GradientButton>
        </div>

        {uploading && (
          <div className="w-full h-2 rounded-full bg-[#070F20] overflow-hidden border border-slate-800">
            <div
              className="h-full pd-gradient-btn transition-all duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        )}
      </ScientificGlassPanel>

      <ScientificGlassPanel className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-teal-400" />
          <h2 className="text-base font-semibold text-white">
            Stored Reports ({savedReports.length})
          </h2>
        </div>

        {savedReports.length === 0 ? (
          <p className="text-xs text-slate-400">No PDF reports stored yet.</p>
        ) : (
          <div className="space-y-2.5 text-xs">
            {savedReports.map((rep) => {
              const reportId = rep.reportId || rep.id;
              const isBusy = busyId === reportId;
              return (
                <div
                  key={reportId}
                  className="p-4 rounded-xl bg-[#070F20] border border-slate-800 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="px-2 py-1 rounded-md bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold text-[10px]">
                      PDF
                    </span>
                    <div>
                      <div className="font-semibold text-white">{rep.fileName || `${reportId}.pdf`}</div>
                      <div className="text-slate-400 tabular-nums">
                        {rep.predictionTitle ? `${rep.predictionTitle} • ` : ''}
                        {rep.fileSize ? `${Math.max(1, Math.round(rep.fileSize / 1024))} KB • ` : ''}
                        {rep.storagePath || `${rep.ownerUid}/${reportId}.pdf`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDownload(rep)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 hover:bg-cyan-500/25 font-semibold cursor-pointer disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(rep)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/35 text-rose-300 hover:bg-rose-500/25 font-semibold cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScientificGlassPanel>
    </div>
  );
}
