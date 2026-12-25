import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  dynamicAnalysisApi,
  casesApi,
  analyticsApi,
  leadsApi,
  graphApi,
  evidenceApi,
  moneyApi,
} from '../api/client';
import { getSynthesizedHawalaCase } from '../api/clientForensics';

const CaseFlowContext = createContext(null);

export const useCaseFlow = () => {
  const context = useContext(CaseFlowContext);
  if (!context) {
    throw new Error('useCaseFlow must be used within a CaseFlowProvider');
  }
  return context;
};

// Helper: Auto-detect evidence type from filename and extension
export const detectEvidenceType = (filename = '') => {
  const name = filename.toLowerCase();
  if (name.includes('cdr') || name.includes('call') || name.includes('tower')) return 'CDR';
  if (
    name.includes('bank') ||
    name.includes('stmt') ||
    name.includes('txn') ||
    name.includes('statement') ||
    name.includes('axis') ||
    name.includes('hdfc') ||
    name.includes('sbi')
  ) {
    return 'BANK';
  }
  if (name.includes('fir') || name.includes('complaint') || name.includes('police')) return 'FIR';
  if (name.includes('ip') || name.includes('log') || name.includes('access') || name.includes('pcap')) return 'IP';
  if (name.includes('sdr') || name.includes('caf') || name.includes('subscriber')) return 'SDR';
  if (name.endsWith('.pdf')) return 'DOC';
  if (name.endsWith('.csv') || name.endsWith('.xlsx') || name.endsWith('.xls')) return 'DATA';
  return 'RAW';
};

export const CaseFlowProvider = ({ children }) => {
  const [phase, setPhase] = useState('upload'); // 'upload' | 'loading' | 'case'
  const [activeCaseId, setActiveCaseId] = useState(null);
  const [activeCaseData, setActiveCaseData] = useState(null);
  const [recentCases, setRecentCases] = useState([]);
  const [fileQueue, setFileQueue] = useState([]);
  const [caseTitle, setCaseTitle] = useState('');
  const [caseRefNumber, setCaseRefNumber] = useState('');
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingStepText, setLoadingStepText] = useState('Reading documents...');
  const [error, setError] = useState(null);

  const fetchRecentCases = useCallback(async () => {
    try {
      const res = await casesApi.list(null, 'all');
      const list = res.cases || res || [];
      setRecentCases(Array.isArray(list) ? list : []);
    } catch (err) {
      console.warn('[CASE FLOW] Could not fetch recent cases:', err.message);
    }
  }, []);

  useEffect(() => {
    fetchRecentCases();
  }, [fetchRecentCases]);

  const addFiles = (newFiles) => {
    const mapped = Array.from(newFiles).map((file) => ({
      file,
      name: file.name,
      size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      type: detectEvidenceType(file.name),
      rawSize: file.size,
    }));
    setFileQueue((prev) => [...prev, ...mapped]);
    if (!caseTitle && mapped.length > 0) {
      setCaseTitle(`Investigation: ${mapped[0].name.replace(/\.[^/.]+$/, '')}`);
    }
  };

  const removeFile = (index) => {
    setFileQueue((prev) => prev.filter((_, i) => i !== index));
  };

  const clearQueue = () => {
    setFileQueue([]);
    setCaseTitle('');
    setCaseRefNumber('');
    setError(null);
  };

  // 1. Dynamic Runtime Analysis of Uploaded Files (Zero Pre-baked Mocks)
  const startDynamicAnalysis = async () => {
    if (fileQueue.length === 0) {
      setError('Please select at least one evidence file for ingestion.');
      return null;
    }

    setError(null);
    setPhase('loading');
    setLoadingProgress(18);
    setLoadingStepText('Reading documents...');

    const steps = [
      'Reading documents...',
      'Extracting entities...',
      'Linking people and numbers...',
      'Scoring priority leads...',
    ];

    let simProgress = 22;
    const progressTimer = setInterval(() => {
      simProgress = Math.min(simProgress + 12, 88);
      setLoadingProgress(simProgress);
      const stepIdx = Math.min(Math.floor((simProgress / 100) * steps.length), steps.length - 1);
      setLoadingStepText(steps[stepIdx]);
    }, 450);

    try {
      let currentCaseId = null;
      let finalResult = null;

      for (let i = 0; i < fileQueue.length; i++) {
        const item = fileQueue[i];
        const res = await dynamicAnalysisApi.analyseFile(item.file, null, currentCaseId);
        finalResult = res;
        if (res?.case_id) {
          currentCaseId = res.case_id;
        }
      }

      clearInterval(progressTimer);
      setLoadingProgress(100);
      setLoadingStepText('Analysis ready. Opening dossier...');

      if (currentCaseId && finalResult) {
        try {
          sessionStorage.setItem(`case_connect_case_${currentCaseId}`, JSON.stringify(finalResult));
        } catch {}
      }

      setActiveCaseId(currentCaseId);
      setActiveCaseData(finalResult);
      await fetchRecentCases();

      setPhase('case');
      return currentCaseId;
    } catch (err) {
      clearInterval(progressTimer);
      console.error('[DYNAMIC ANALYSIS ERROR]', err);
      setError(err.response?.data?.detail || err.message || 'Evidence file analysis failed.');
      setPhase('upload');
      return null;
    }
  };

  // 2. Load Bundled Demo Case Dynamically through API Pipeline
  const loadSampleHawalaCase = async () => {
    setError(null);
    setPhase('loading');
    setLoadingProgress(24);
    setLoadingStepText('Reading documents...');

    const steps = [
      'Reading documents...',
      'Extracting entities...',
      'Linking people and numbers...',
      'Scoring priority leads...',
    ];

    let simProgress = 25;
    const timer = setInterval(() => {
      simProgress = Math.min(simProgress + 15, 88);
      setLoadingProgress(simProgress);
      const stepIdx = Math.min(Math.floor((simProgress / 100) * steps.length), steps.length - 1);
      setLoadingStepText(steps[stepIdx]);
    }, 400);

    try {
      const res = await casesApi.seedHawala();
      clearInterval(timer);

      setLoadingProgress(100);
      setLoadingStepText('Dossier synchronized. Opening workspace...');

      const caseId = res?.case?.id || res?.id || res?.case_id || 'hawala_redsand_case';
      const normalized = { ...res, case_id: caseId, id: caseId };

      try {
        sessionStorage.setItem(`case_connect_case_${caseId}`, JSON.stringify(normalized));
      } catch {}

      setActiveCaseId(caseId);
      setActiveCaseData(normalized);
      await fetchRecentCases();

      setPhase('case');
      return caseId;
    } catch (err) {
      clearInterval(timer);
      console.error('[SEED DEMO ERROR]', err);
      const fallback = getSynthesizedHawalaCase();
      const caseId = fallback.case_id;
      setActiveCaseId(caseId);
      setActiveCaseData(fallback);
      setPhase('case');
      return caseId;
    }
  };

  // 3. Load Full Investigation Dossier by ID (supports direct URLs, Browser Back/Forward, and refresh)
  const loadCaseById = useCallback(async (caseId) => {
    if (!caseId) return null;
    setError(null);

    let cached = null;
    try {
      const raw = sessionStorage.getItem(`case_connect_case_${caseId}`);
      if (raw) cached = JSON.parse(raw);
    } catch {}

    // If cached matches and has rich graph + leads already, hydrate immediately while refreshing in background
    if (cached && (cached.graph || cached.cytoscape)) {
      setActiveCaseId(caseId);
      setActiveCaseData(cached);
    }

    try {
      const [
        caseRes,
        overviewRes,
        topLeadsRes,
        leadsAdvisorRes,
        graphNodesRes,
        evidenceRes,
        callsDayRes,
        txnsDayRes,
        moneyTrailRes,
        timelineRes,
      ] = await Promise.allSettled([
        casesApi.get(caseId),
        analyticsApi.getOverview(caseId),
        leadsApi.getTopLeads(caseId, 8, false),
        analyticsApi.getLeads(caseId, { limit: 10 }),
        graphApi.getNodes(caseId, { limit: 250 }),
        evidenceApi.list(caseId),
        analyticsApi.getCallsPerDay(caseId),
        analyticsApi.getTxnsPerDay(caseId),
        moneyApi.listTransactions(caseId, { limit: 100 }),
        analyticsApi.getTimeline(caseId, { limit: 100 }),
      ]);

      const baseCase = caseRes.status === 'fulfilled' ? caseRes.value : cached;
      if (!baseCase && !cached) {
        if (caseId === 'hawala_redsand_case') {
          const fallback = getSynthesizedHawalaCase();
          setActiveCaseId(caseId);
          setActiveCaseData(fallback);
          setPhase('case');
          return fallback;
        }
        throw new Error('Case docket could not be retrieved.');
      }

      const overview = overviewRes.status === 'fulfilled' ? overviewRes.value : cached?.overview;
      const topLeadsList =
        topLeadsRes.status === 'fulfilled' && Array.isArray(topLeadsRes.value?.leads)
          ? topLeadsRes.value.leads
          : [];
      const advisorLeads =
        leadsAdvisorRes.status === 'fulfilled' && Array.isArray(leadsAdvisorRes.value?.leads)
          ? leadsAdvisorRes.value.leads
          : [];
      const rawLeads = topLeadsList.length > 0 ? topLeadsList : advisorLeads;

      const mappedLeads = rawLeads.map((ld, idx) => ({
        id: ld.entity_id || ld.canonical_id || ld.id || `lead_${idx}`,
        canonical_id: ld.entity_id || ld.canonical_id || ld.id,
        name: ld.display_name || ld.name || ld.entity_id || `Lead ${idx + 1}`,
        role: ld.role || ld.entity_type || ld.level || 'Attributed Entity',
        type: ld.entity_type || ld.type || 'Person',
        score: Math.round(Number(ld.score ?? ld.priority ?? ld.composite_score ?? 0)),
        reasons: Array.isArray(ld.reasons)
          ? ld.reasons
          : ld.narrative
          ? [ld.narrative]
          : ld.factors?.map((f) => `${f.name}: ${f.desc}`) || [],
        factors: ld.factors || [],
        rank: ld.rank || idx + 1,
        city: ld.city || '',
      }));

      // Graph nodes/edges
      let graphNodes = cached?.graph?.nodes || cached?.cytoscape?.nodes || [];
      let graphEdges = cached?.graph?.edges || cached?.cytoscape?.edges || [];

      if (graphNodesRes.status === 'fulfilled' && Array.isArray(graphNodesRes.value?.elements)) {
        const els = graphNodesRes.value.elements;
        const apiNodes = els.filter((e) => e.group === 'nodes');
        const apiEdges = els.filter((e) => e.group === 'edges');
        if (apiNodes.length > 0) {
          graphNodes = apiNodes;
          graphEdges = apiEdges;
        }
      }

      // Evidence records
      let evidenceRecords = cached?.evidence_records || cached?.all_evidence_files || [];
      if (evidenceRes.status === 'fulfilled' && Array.isArray(evidenceRes.value) && evidenceRes.value.length > 0) {
        evidenceRecords = evidenceRes.value.map((ev, i) => ({
          id: ev.id || `EV-${101 + i}`,
          time: ev.created_at ? new Date(ev.created_at).toISOString().replace('T', ' ').slice(0, 19) : 'Verified',
          phone: ev.sha256 ? ev.sha256.slice(0, 14) + '...' : ev.id,
          person: ev.detected_type ? ev.detected_type.toUpperCase() : 'FILE',
          source: (ev.detected_type || 'DOC').toUpperCase(),
          typeBadge: (ev.detected_type || 'DOC').toUpperCase(),
          observation: `${ev.original_name} (${Math.max(1, Math.round((ev.file_size || 0) / 1024))} KB)`,
          original_name: ev.original_name,
          hash: ev.sha256,
          status: ev.status || 'ingested',
        }));
      }

      // Timeline events
      let timelineEvents = [];
      if (timelineRes.status === 'fulfilled' && Array.isArray(timelineRes.value?.events)) {
        timelineEvents = timelineRes.value.events;
      }

      // Transactions & Calls per day
      const callsPerDay =
        callsDayRes.status === 'fulfilled' && Array.isArray(callsDayRes.value?.series)
          ? callsDayRes.value.series
          : cached?.charts?.calls_per_day || [];
      const txnsPerDay =
        txnsDayRes.status === 'fulfilled' && Array.isArray(txnsDayRes.value?.series)
          ? txnsDayRes.value.series
          : cached?.charts?.txns_per_day || [];
      const transactions =
        moneyTrailRes.status === 'fulfilled' && Array.isArray(moneyTrailRes.value?.transactions)
          ? moneyTrailRes.value.transactions
          : cached?.transactions || [];

      const merged = {
        ...(cached || {}),
        ...(baseCase || {}),
        case_id: caseId,
        id: caseId,
        title: baseCase?.title || baseCase?.case_title || cached?.title || `Case ${caseId}`,
        overview: overview || cached?.overview || {},
        top_lead: mappedLeads[0] || cached?.top_lead || null,
        other_leads: mappedLeads.length > 1 ? mappedLeads.slice(1) : cached?.other_leads || [],
        leads: mappedLeads.length > 0 ? mappedLeads : cached?.leads || [],
        graph: { nodes: graphNodes, edges: graphEdges },
        cytoscape: { nodes: graphNodes, edges: graphEdges },
        evidence_records: evidenceRecords,
        timeline_events: timelineEvents,
        transactions,
        charts: {
          ...(cached?.charts || {}),
          calls_per_day: callsPerDay,
          txns_per_day: txnsPerDay,
        },
      };

      try {
        sessionStorage.setItem(`case_connect_case_${caseId}`, JSON.stringify(merged));
      } catch {}

      setActiveCaseId(caseId);
      setActiveCaseData(merged);
      setPhase('case');
      return merged;
    } catch (err) {
      if (cached) {
        setActiveCaseId(caseId);
        setActiveCaseData(cached);
        setPhase('case');
        return cached;
      }
      setError('Could not load case docket.');
      return null;
    }
  }, []);

  const resetToUpload = () => {
    setPhase('upload');
    setActiveCaseId(null);
    setActiveCaseData(null);
    clearQueue();
  };

  return (
    <CaseFlowContext.Provider
      value={{
        phase,
        setPhase,
        activeCaseId,
        setActiveCaseId,
        activeCaseData,
        setActiveCaseData,
        recentCases,
        fileQueue,
        caseTitle,
        setCaseTitle,
        caseRefNumber,
        setCaseRefNumber,
        loadingProgress,
        loadingStepText,
        error,
        setError,
        addFiles,
        removeFile,
        clearQueue,
        startDynamicAnalysis,
        loadSampleHawalaCase,
        loadCaseById,
        resetToUpload,
        fetchRecentCases,
      }}
    >
      {children}
    </CaseFlowContext.Provider>
  );
};

export default CaseFlowContext;
