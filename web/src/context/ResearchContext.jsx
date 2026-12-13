import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { apiClient } from '../services/api';
import { db, isFirebaseConfigured } from '../services/firebase';
import { useAuth } from './AuthContext';

const ResearchContext = createContext(null);

export function ResearchProvider({ children }) {
  const { user, effectiveTier } = useAuth();
  const [health, setHealth] = useState(null);
  const [modelsInfo, setModelsInfo] = useState(null);
  const [referenceData, setReferenceData] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [apiLoading, setApiLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState(null);
  const [quotaInfo, setQuotaInfo] = useState(null);

  const [activePrediction, setActivePrediction] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [customDrugs, setCustomDrugs] = useState([]);
  const [customPolymers, setCustomPolymers] = useState([]);
  const [savedReports, setSavedReports] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [draftFormulation, setDraftFormulation] = useState(null);

  const bootstrapBackend = useCallback(async () => {
    setApiLoading(true);
    try {
      const [h, m, r] = await Promise.all([
        apiClient.getHealth(),
        apiClient.getModels(),
        apiClient.getReferenceDatasets(),
      ]);
      setHealth(h);
      setModelsInfo(m);
      setReferenceData(r);
      setApiError(null);
    } catch (err) {
      setApiError(err.message || 'Unable to connect to Flask ML backend.');
    } finally {
      setApiLoading(false);
    }
  }, []);

  const refreshQuota = useCallback(async () => {
    try {
      const idToken = user ? await user.getIdToken() : null;
      const q = await apiClient.getAccessQuota({ idToken });
      setQuotaInfo(q);
      return q;
    } catch {
      return null;
    }
  }, [user]);

  useEffect(() => {
    bootstrapBackend();
  }, [bootstrapBackend]);

  useEffect(() => {
    refreshQuota();
  }, [refreshQuota, effectiveTier]);

  useEffect(() => {
    // Clear user-scoped data cleanly whenever signed-out / account changes
    if (!user) {
      setActivePrediction(null);
      setHistoryItems([]);
      setCustomDrugs([]);
      setCustomPolymers([]);
      setSavedReports([]);
      setFavorites([]);
      setDraftFormulation(null);
      setFirestoreError(null);
      return;
    }

    if (!isFirebaseConfigured || !db) return;

    let cancelled = false;
    async function loadUserCollections() {
      setFirestoreError(null);
      try {
        const predQ = query(
          collection(db, 'predictions'),
          where('ownerUid', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
        const repQ = query(
          collection(db, 'reports'),
          where('ownerUid', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
        const [predSnap, drugSnap, polySnap, repSnap] = await Promise.all([
          getDocs(predQ),
          getDocs(collection(db, 'drugs')),
          getDocs(collection(db, 'polymers')),
          getDocs(repQ),
        ]);
        if (cancelled) return;
        setHistoryItems(predSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setCustomDrugs(drugSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setCustomPolymers(polySnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setSavedReports(repSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        if (!cancelled) {
          setFirestoreError(
            err.message || 'Cloud Firestore sync failed; working with session data.'
          );
        }
      }
    }
    loadUserCollections();
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function recordPrediction({ title, formulation, timePoints, modelName, response }) {
    const entry = {
      id: `local-${Date.now()}`,
      title: title || `PLGA Prediction (${modelName})`,
      formulation,
      timePoints,
      modelName,
      response,
      createdAtIso: new Date().toISOString(),
      ownerUid: user?.uid || 'guest-session',
    };

    const maxSaved = quotaInfo?.max_saved_predictions ?? 10;
    const withinCloudLimit = historyItems.length < maxSaved;

    if (isFirebaseConfigured && db && user && withinCloudLimit) {
      try {
        const ref = await Promise.race([
          addDoc(collection(db, 'predictions'), {
            title: entry.title,
            formulation,
            timePoints,
            modelName,
            response,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            createdAtIso: entry.createdAtIso,
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000)),
        ]);
        entry.id = ref.id;
      } catch (err) {
        setFirestoreError(err.message || 'Saved locally; Firestore history sync timed out.');
      }
    }

    setActivePrediction(entry);
    if (user) {
      setHistoryItems((prev) => [entry, ...prev]);
    }
    if (response?.access) {
      setQuotaInfo((prev) => ({
        ...(prev || {}),
        ...response.access,
      }));
    } else {
      refreshQuota();
    }
    return entry;
  }

  async function removePrediction(id) {
    if (isFirebaseConfigured && db && user && !String(id).startsWith('local-')) {
      await deleteDoc(doc(db, 'predictions', id));
    }
    setHistoryItems((prev) => prev.filter((item) => item.id !== id));
    if (activePrediction?.id === id) {
      setActivePrediction(null);
    }
  }

  async function saveCustomDrug(drug) {
    if (!user) {
      throw new Error('Sign in with a Free Researcher account to save custom drugs.');
    }
    const item = { id: `local-drug-${Date.now()}`, ...drug, ownerUid: user.uid };
    if (isFirebaseConfigured && db) {
      const ref = await addDoc(collection(db, 'drugs'), {
        ...drug,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
      });
      item.id = ref.id;
    }
    setCustomDrugs((prev) => [item, ...prev]);
    return item;
  }

  async function removeCustomDrug(id) {
    if (isFirebaseConfigured && db && user && !String(id).startsWith('local-')) {
      await deleteDoc(doc(db, 'drugs', id));
    }
    setCustomDrugs((prev) => prev.filter((d) => d.id !== id));
  }

  async function saveCustomPolymer(polymer) {
    if (!user) {
      throw new Error('Sign in with a Free Researcher account to save custom polymers.');
    }
    const item = { id: `local-poly-${Date.now()}`, ...polymer, ownerUid: user.uid };
    if (isFirebaseConfigured && db) {
      const ref = await addDoc(collection(db, 'polymers'), {
        ...polymer,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
      });
      item.id = ref.id;
    }
    setCustomPolymers((prev) => [item, ...prev]);
    return item;
  }

  async function removeCustomPolymer(id) {
    if (isFirebaseConfigured && db && user && !String(id).startsWith('local-')) {
      await deleteDoc(doc(db, 'polymers', id));
    }
    setCustomPolymers((prev) => prev.filter((p) => p.id !== id));
  }

  async function recordReport(reportMeta) {
    const reportId = reportMeta.reportId || `rep_${Date.now()}`;
    const docPayload = {
      reportId,
      ownerUid: user?.uid || 'local-session',
      fileName: reportMeta.fileName,
      storagePath: reportMeta.storagePath,
      contentType: reportMeta.contentType || 'application/pdf',
      fileSize: Number(reportMeta.fileSize || 0),
      predictionId: reportMeta.predictionId || '',
      predictionTitle: reportMeta.predictionTitle || '',
      modelName: reportMeta.modelName || 'LightGBM',
      createdAtIso: new Date().toISOString(),
    };
    const item = { id: reportId, ...docPayload };

    if (isFirebaseConfigured && db && user) {
      await Promise.race([
        setDoc(doc(db, 'reports', reportId), {
          ...docPayload,
          createdAt: serverTimestamp(),
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore metadata write timed out.')), 5000)),
      ]);
    }
    setSavedReports((prev) => [item, ...prev.filter((r) => r.reportId !== reportId)]);
    return item;
  }

  async function removeReportRecord(reportId) {
    if (isFirebaseConfigured && db && user) {
      await Promise.race([
        deleteDoc(doc(db, 'reports', reportId)),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore delete timed out.')), 5000)),
      ]);
    }
    setSavedReports((prev) => prev.filter((r) => r.reportId !== reportId && r.id !== reportId));
  }

  function toggleFavorite(formulationItem) {
    const key = formulationItem.id || formulationItem.formulation_index || formulationItem.label;
    setFavorites((prev) =>
      prev.some((f) => (f.id || f.formulation_index || f.label) === key)
        ? prev.filter((f) => (f.id || f.formulation_index || f.label) !== key)
        : [formulationItem, ...prev]
    );
  }

  return (
    <ResearchContext.Provider
      value={{
        health,
        modelsInfo,
        referenceData,
        apiError,
        apiLoading,
        firestoreError,
        quotaInfo,
        retryBackend: bootstrapBackend,
        refreshQuota,
        activePrediction,
        setActivePrediction,
        historyItems,
        customDrugs,
        customPolymers,
        savedReports,
        setSavedReports,
        favorites,
        toggleFavorite,
        draftFormulation,
        setDraftFormulation,
        recordPrediction,
        removePrediction,
        saveCustomDrug,
        removeCustomDrug,
        saveCustomPolymer,
        removeCustomPolymer,
        recordReport,
        removeReportRecord,
      }}
    >
      {children}
    </ResearchContext.Provider>
  );
}

export function useResearch() {
  return useContext(ResearchContext);
}
