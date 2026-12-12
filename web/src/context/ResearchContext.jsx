import React, { createContext, useContext, useEffect, useState } from 'react';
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
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [modelsInfo, setModelsInfo] = useState(null);
  const [referenceData, setReferenceData] = useState(null);
  const [apiError, setApiError] = useState(null);

  const [activePrediction, setActivePrediction] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [customDrugs, setCustomDrugs] = useState([]);
  const [customPolymers, setCustomPolymers] = useState([]);
  const [savedReports, setSavedReports] = useState([]);
  const [draftFormulation, setDraftFormulation] = useState(null);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const [h, m, r] = await Promise.all([
          apiClient.getHealth(),
          apiClient.getModels(),
          apiClient.getReferenceDatasets(),
        ]);
        if (!mounted) return;
        setHealth(h);
        setModelsInfo(m);
        setReferenceData(r);
        setApiError(null);
      } catch (err) {
        if (!mounted) return;
        setApiError(err.message || 'Unable to connect to Flask ML backend.');
      }
    }
    bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user) return;
    async function loadUserCollections() {
      try {
        const predQ = query(
          collection(db, 'predictions'),
          where('ownerUid', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
        const [predSnap, drugSnap, polySnap, repSnap] = await Promise.all([
          getDocs(predQ),
          getDocs(collection(db, 'drugs')),
          getDocs(collection(db, 'polymers')),
          getDocs(
            query(
              collection(db, 'reports'),
              where('ownerUid', '==', user.uid),
              orderBy('createdAt', 'desc')
            )
          ),
        ]);
        setHistoryItems(predSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setCustomDrugs(drugSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setCustomPolymers(polySnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setSavedReports(repSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch {
        // Keep local session items if Firestore database/indexes are not active yet
      }
    }
    loadUserCollections();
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
      ownerUid: user?.uid || 'local-session',
    };

    if (isFirebaseConfigured && db && user) {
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
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
        ]);
        entry.id = ref.id;
      } catch {
        // Fall back to in-memory session record
      }
    }

    setActivePrediction(entry);
    setHistoryItems((prev) => [entry, ...prev]);
    return entry;
  }

  async function saveCustomDrug(drug) {
    const item = { id: `local-drug-${Date.now()}`, ...drug, ownerUid: user?.uid || 'local-session' };
    if (isFirebaseConfigured && db && user) {
      try {
        const ref = await addDoc(collection(db, 'drugs'), {
          ...drug,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
        });
        item.id = ref.id;
      } catch {
        // Non-blocking fallback
      }
    }
    setCustomDrugs((prev) => [item, ...prev]);
    return item;
  }

  async function removeCustomDrug(id) {
    if (isFirebaseConfigured && db && user && !id.startsWith('local-')) {
      await deleteDoc(doc(db, 'drugs', id)).catch(() => {});
    }
    setCustomDrugs((prev) => prev.filter((d) => d.id !== id));
  }

  async function saveCustomPolymer(polymer) {
    const item = { id: `local-poly-${Date.now()}`, ...polymer, ownerUid: user?.uid || 'local-session' };
    if (isFirebaseConfigured && db && user) {
      try {
        const ref = await addDoc(collection(db, 'polymers'), {
          ...polymer,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
        });
        item.id = ref.id;
      } catch {
        // Non-blocking fallback
      }
    }
    setCustomPolymers((prev) => [item, ...prev]);
    return item;
  }

  async function removeCustomPolymer(id) {
    if (isFirebaseConfigured && db && user && !id.startsWith('local-')) {
      await deleteDoc(doc(db, 'polymers', id)).catch(() => {});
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
      try {
        await Promise.race([
          setDoc(doc(db, 'reports', reportId), {
            ...docPayload,
            createdAt: serverTimestamp(),
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
        ]);
      } catch {
        // Non-blocking fallback when Firestore is unavailable
      }
    }
    setSavedReports((prev) => [item, ...prev.filter((r) => r.reportId !== reportId)]);
    return item;
  }

  async function removeReportRecord(reportId) {
    if (isFirebaseConfigured && db && user) {
      await Promise.race([
        deleteDoc(doc(db, 'reports', reportId)).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    }
    setSavedReports((prev) => prev.filter((r) => r.reportId !== reportId && r.id !== reportId));
  }

  return (
    <ResearchContext.Provider
      value={{
        health,
        modelsInfo,
        referenceData,
        apiError,
        activePrediction,
        setActivePrediction,
        historyItems,
        customDrugs,
        customPolymers,
        savedReports,
        setSavedReports,
        draftFormulation,
        setDraftFormulation,
        recordPrediction,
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
