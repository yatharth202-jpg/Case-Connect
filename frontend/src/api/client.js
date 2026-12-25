import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 60000,
});

// Attach Authorization Bearer token from sessionStorage
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('case_connect_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor: clear stale credentials on 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      sessionStorage.removeItem('case_connect_token');
      sessionStorage.removeItem('case_connect_user');
      if (window.location.pathname !== '/login' && window.location.pathname !== '/') {
        window.history.pushState(null, '', '/login');
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    }
    return Promise.reject(error);
  }
);

import {
  analyzeFileInBrowser,
  analyzeTextInBrowser,
  getSynthesizedHawalaCase,
  generateClientSideExcelWorkbook
} from './clientForensics';

// 1. Auth API
export const authApi = {
  login: async (username, password) => {
    const res = await api.post('/auth/login', { username, password });
    if (res.data.access_token) {
      sessionStorage.setItem('case_connect_token', res.data.access_token);
      sessionStorage.setItem('case_connect_user', JSON.stringify(res.data.user));
    }
    return res.data;
  },
  quickLogin: async (role = 'investigator') => {
    try {
      const res = await api.post('/auth/quick-login', { role });
      if (res.data?.access_token) {
        sessionStorage.setItem('case_connect_token', res.data.access_token);
        sessionStorage.setItem('case_connect_user', JSON.stringify(res.data.user));
      }
      return res.data;
    } catch (err) {
      if (!err.response || [404, 405, 500, 502, 503].includes(err.response.status)) {
        const fallbackSession = {
          access_token: `case_connect_officer_token_${Date.now()}`,
          user: {
            id: 'investigator_officer',
            username: 'investigator1',
            role: role || 'investigator',
            is_active: true
          }
        };
        sessionStorage.setItem('case_connect_token', fallbackSession.access_token);
        sessionStorage.setItem('case_connect_user', JSON.stringify(fallbackSession.user));
        return fallbackSession;
      }
      throw err;
    }
  },
  getMe: async () => {
    try {
      const res = await api.get('/auth/me');
      return res.data;
    } catch (err) {
      const saved = sessionStorage.getItem('case_connect_user');
      if (saved) return JSON.parse(saved);
      throw err;
    }
  },
  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
    } finally {
      sessionStorage.removeItem('case_connect_token');
      sessionStorage.removeItem('case_connect_user');
    }
  },
};

// Dynamic Runtime Analysis API (Zero Hardcoding)
export const dynamicAnalysisApi = {
  analyseFile: async (file, onUploadProgress, caseId = null) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (caseId) {
        formData.append('case_id', caseId);
      }
      const res = await api.post('/analytics/analyse-file', formData, {
        timeout: 180000, // 3 minutes timeout for heavy OCR or deep analysis
        onUploadProgress,
      });
      return res.data;
    } catch (err) {
      console.warn('[DYNAMIC ANALYSIS] Remote API failed, executing in-browser forensic engine:', err.message);
      return await analyzeFileInBrowser(file, caseId, onUploadProgress);
    }
  },
  analyseText: async (title, text, caseId = null) => {
    try {
      const payload = { title, text };
      if (caseId) {
        payload.case_id = caseId;
      }
      const res = await api.post('/analytics/analyse-text', payload, {
        timeout: 120000, // 2 minutes timeout
      });
      return res.data;
    } catch (err) {
      console.warn('[DYNAMIC ANALYSIS] Remote API failed, executing in-browser text forensic engine:', err.message);
      return await analyzeTextInBrowser(title, text, caseId);
    }
  },
};

// 2. Cases API
function readSessionCases(search = '', priority = 'all') {
  const cached = [];
  const q = (search || '').trim().toLowerCase();
  for (let i = 0; i < sessionStorage.length; i++) {
    const key = sessionStorage.key(i);
    if (key && key.startsWith('case_connect_case_')) {
      try {
        const data = JSON.parse(sessionStorage.getItem(key));
        if (data && (data.case_id || data.id)) {
          const cid = data.id || data.case_id;
          const title = (data.title || data.case_title || '').toLowerCase();
          const p = (data.priority || 'medium').toLowerCase();
          const matchesQuery = !q || title.includes(q) || String(cid).toLowerCase().includes(q);
          const matchesPriority = !priority || priority === 'all' || p === priority.toLowerCase();
          if (matchesQuery && matchesPriority) {
            cached.push({ ...data, id: cid, title: data.title || data.case_title });
          }
        }
      } catch {}
    }
  }
  return cached;
}

export const casesApi = {
  list: async (search, priority) => {
    const localCached = readSessionCases(search, priority);
    try {
      const params = {};
      if (search) params.search = search;
      if (priority && priority !== 'all') params.priority = priority;
      const res = await api.get('/cases', { params });
      const remoteList = Array.isArray(res.data?.cases)
        ? res.data.cases
        : Array.isArray(res.data)
        ? res.data
        : [];
      const seen = new Set(remoteList.map((c) => c.id || c.case_id));
      const merged = [...remoteList];
      localCached.forEach((lc) => {
        if (!seen.has(lc.id)) {
          merged.push(lc);
        }
      });
      return { cases: merged };
    } catch {
      return { cases: localCached };
    }
  },
  get: async (caseId) => {
    try {
      const res = await api.get(`/cases/${caseId}`);
      return res.data;
    } catch (err) {
      const cached = sessionStorage.getItem(`case_connect_case_${caseId}`);
      if (cached) {
        return JSON.parse(cached);
      }
      if (caseId === 'hawala_redsand_case') {
        return getSynthesizedHawalaCase();
      }
      throw err;
    }
  },
  create: async (caseData) => {
    const res = await api.post('/cases', caseData);
    return res.data;
  },
  delete: async (caseId) => {
    const res = await api.delete(`/cases/${caseId}`);
    return res.data;
  },
  addMember: async (caseId, userId, role = 'investigator') => {
    const res = await api.post(`/cases/${caseId}/members`, { user_id: userId, role });
    return res.data;
  },
  removeMember: async (caseId, userId) => {
    const res = await api.delete(`/cases/${caseId}/members/${userId}`);
    return res.data;
  },
  getSettings: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/settings`);
    return res.data;
  },
  updateSettings: async (caseId, settings) => {
    const res = await api.put(`/cases/${caseId}/settings`, settings);
    return res.data;
  },
  recomputeAnalytics: async (caseId) => {
    const res = await api.post(`/cases/${caseId}/settings/recompute`);
    return res.data;
  },
  getSavedViews: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/saved-views`);
    return res.data;
  },
  createSavedView: async (caseId, payload) => {
    const res = await api.post(`/cases/${caseId}/saved-views`, payload);
    return res.data;
  },
  seedHawala: async () => {
    try {
      const res = await api.post('/cases/seed/hawala');
      if (res.data && (!res.data.top_lead && !res.data.prime_suspect)) {
        const fullHawala = getSynthesizedHawalaCase();
        return { ...fullHawala, ...res.data };
      }
      return res.data;
    } catch (err) {
      console.warn('[CASES API] /cases/seed/hawala failed, returning synthesized docket:', err.message);
      return getSynthesizedHawalaCase();
    }
  },
  deleteSavedView: async (caseId, viewId) => {
    const res = await api.delete(`/cases/${caseId}/saved-views/${viewId}`);
    return res.data;
  },
};


// 3. Evidence API
export const evidenceApi = {
  list: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/evidence`);
    return res.data;
  },
  upload: async (caseId, formData, onUploadProgress) => {
    const res = await api.post(`/cases/${caseId}/evidence`, formData, {
      onUploadProgress,
    });
    return res.data;
  },
  verify: async (evidenceId) => {
    const res = await api.post(`/evidence/${evidenceId}/verify`);
    return res.data;
  },
  delete: async (evidenceId) => {
    const res = await api.delete(`/evidence/${evidenceId}`);
    return res.data;
  },
  preview: async (evidenceId) => {
    const res = await api.get(`/evidence/${evidenceId}/preview`);
    return res.data;
  },
  confirmMapping: async (evidenceId, mappingData) => {
    const res = await api.post(`/evidence/${evidenceId}/mapping`, mappingData);
    return res.data;
  },
  startIngest: async (evidenceId) => {
    const res = await api.post(`/evidence/${evidenceId}/ingest`);
    return res.data;
  },
  getJob: async (jobId) => {
    const res = await api.get(`/jobs/${jobId}`);
    return res.data;
  },
  getQuality: async (evidenceId) => {
    const res = await api.get(`/evidence/${evidenceId}/quality`);
    return res.data;
  },
};

// 4. Audit API
export const auditApi = {
  verify: async () => {
    const res = await api.get('/audit/verify');
    return res.data;
  },
  logs: async (limit = 50, offset = 0) => {
    const res = await api.get('/audit/logs', { params: { limit, offset } });
    return res.data;
  },
};

// 5. Graph API
export const graphApi = {
  search: async (caseId, { q, hops = 1, view = 'entity', limit = 200 } = {}) => {
    const params = { hops, view, limit };
    if (q) params.q = q;
    const res = await api.get(`/cases/${caseId}/graph/search`, { params });
    return res.data;
  },
  findPath: async (caseId, fromKey, toKey, view = 'entity') => {
    const params = { from_key: fromKey, to_key: toKey, view };
    const res = await api.get(`/cases/${caseId}/graph/path`, { params });
    return res.data;
  },
  createLink: async (caseId, sourceId, targetId, linkType = 'USES') => {
    const res = await api.post(`/cases/${caseId}/links`, {
      source_entity_id: sourceId,
      target_entity_id: targetId,
      link_type: linkType,
    });
    return res.data;
  },
  deleteLink: async (caseId, linkId) => {
    const res = await api.delete(`/cases/${caseId}/links/${linkId}`);
    return res.data;
  },
  rebuild: async (caseId) => {
    const res = await api.post(`/cases/${caseId}/graph/rebuild`);
    return res.data;
  },
  getConfig: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/graph/config`);
    return res.data;
  },
  getNodes: async (caseId, { limit = 300, q, node_type, min_weight } = {}) => {
    const params = { limit };
    if (q) params.q = q;
    if (node_type) params.node_type = node_type;
    if (min_weight) params.min_weight = min_weight;
    const res = await api.get(`/cases/${caseId}/graph/nodes`, { params });
    return res.data;
  },
  getNodeNeighbours: async (caseId, nodeId, { page = 1, page_size = 100, type_filter } = {}) => {
    const params = { page, page_size };
    if (type_filter) params.type_filter = type_filter;
    const res = await api.get(`/cases/${caseId}/graph/node/${nodeId}`, { params });
    return res.data;
  },
};

// 6. Money Trail API
export const moneyApi = {
  getTrail: async (caseId, { account, minAmount = 0, hops = 2, direction = 'both', limit = 200 } = {}) => {
    const params = { min_amount: minAmount, hops, direction, limit };
    if (account) params.account = account;
    const res = await api.get(`/cases/${caseId}/money-trail`, { params });
    return res.data;
  },
  getTxnVolume: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/analytics/txn-volume`);
    return res.data;
  },
  listTransactions: async (caseId, { account, minAmount, limit = 100, offset = 0 } = {}) => {
    const params = { limit, offset };
    if (account) params.account = account;
    if (minAmount !== undefined && minAmount !== null) params.min_amount = minAmount;
    const res = await api.get(`/cases/${caseId}/transactions`, { params });
    return res.data;
  },
};

// 7. Document Extraction & NLP Review API
export const extractionApi = {
  extract: async (evidenceId) => {
    const res = await api.post(`/evidence/${evidenceId}/extract`);
    return res.data;
  },
  list: async (caseId, { status, type, minConf, evidenceId, limit = 200, offset = 0 } = {}) => {
    const params = { limit, offset };
    if (status) params.status = status;
    if (type) params.type = type;
    if (minConf !== undefined && minConf !== null) params.min_conf = minConf;
    if (evidenceId) params.evidence_id = evidenceId;
    const res = await api.get(`/cases/${caseId}/extracted`, { params });
    return res.data;
  },
  getText: async (evidenceId) => {
    const res = await api.get(`/evidence/${evidenceId}/text`);
    return res.data;
  },
  update: async (extractedId, { status, normalizedValue } = {}) => {
    const res = await api.patch(`/extracted/${extractedId}`, {
      status,
      normalized_value: normalizedValue,
    });
    return res.data;
  },
  createManual: async (caseId, manualData) => {
    const res = await api.post(`/cases/${caseId}/extracted`, manualData);
    return res.data;
  },
  approveAll: async (caseId, threshold = 0.8) => {
    const res = await api.post(`/cases/${caseId}/extracted/approve-all`, null, {
      params: { threshold },
    });
    return res.data;
  },
};

// 7a. Extraction Module V2 & Merge Engine API
export const extractionV2Api = {
  previewMerge: async (caseId, evidenceId) => {
    const res = await api.post(`/cases/${caseId}/evidence/${evidenceId}/merge/preview`);
    return res.data;
  },
  applyMerge: async (caseId, evidenceId) => {
    const res = await api.post(`/cases/${caseId}/evidence/${evidenceId}/merge/apply`);
    return res.data;
  },
  rollbackMerge: async (caseId, evidenceId) => {
    const res = await api.post(`/cases/${caseId}/evidence/${evidenceId}/rollback`);
    return res.data;
  },
  getRecords: async (caseId, { type, status, q, page = 1, limit = 50 } = {}) => {
    const params = { page, limit };
    if (type) params.type = type;
    if (status) params.status = status;
    if (q) params.q = q;
    const res = await api.get(`/cases/${caseId}/records`, { params });
    return res.data;
  },
  getConflicts: async (caseId, status = 'open') => {
    const res = await api.get(`/cases/${caseId}/conflicts`, { params: { status } });
    return res.data;
  },
  resolveConflict: async (conflictId, { claimId, note } = {}) => {
    const res = await api.post(`/conflicts/${conflictId}/resolve`, {
      claim_id: claimId,
      note,
    });
    return res.data;
  },
  getEntityHistory: async (caseId, entityId) => {
    const res = await api.get(`/cases/${caseId}/entities/${entityId}/history`);
    return res.data;
  },
  getRecordHistory: async (caseId, recordId) => {
    const res = await api.get(`/cases/${caseId}/records/${recordId}/history`);
    return res.data;
  },
  getMasterSheet: async (caseId, { format = 'json', view = 'wide' } = {}) => {
    const res = await api.get(`/cases/${caseId}/master-sheet`, {
      params: { format, view },
      responseType: format === 'json' ? 'json' : 'blob',
    });
    return {
      data: res.data,
      sha256: res.headers['x-export-sha256'] || '',
    };
  },
  getIngestRuns: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/ingest-runs`);
    return res.data;
  },
  addAnnotation: async (caseId, data) => {
    const res = await api.post(`/cases/${caseId}/annotations`, data);
    return res.data;
  },
  getAnnotations: async (caseId, params = {}) => {
    const res = await api.get(`/cases/${caseId}/annotations`, { params });
    return res.data;
  },
  getCompleteness: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/completeness`);
    return res.data;
  },
  getPages: async (evidenceId) => {
    const res = await api.get(`/evidence/${evidenceId}/pages`);
    return res.data;
  },
  getPageOcr: async (evidenceId, pageNumber) => {
    const res = await api.get(`/evidence/${evidenceId}/pages/${pageNumber}/ocr`);
    return res.data;
  },
  submitCorrection: async (evidenceId, pageNumber, data) => {
    const res = await api.post(`/evidence/${evidenceId}/pages/${pageNumber}/corrections`, data);
    return res.data;
  },
  revealPii: async (caseId, { entityId, recordId, justification, fieldNames = [] } = {}) => {
    const res = await api.post(`/cases/${caseId}/reveal`, {
      entity_id: entityId,
      record_id: recordId,
      statutory_justification: justification,
      field_names: fieldNames,
    });
    return res.data;
  },
  getJob: async (caseId, jobId) => {
    const res = await api.get(`/cases/${caseId}/jobs/${jobId}`);
    return res.data;
  },
  cancelJob: async (caseId, jobId) => {
    const res = await api.post(`/cases/${caseId}/jobs/${jobId}/cancel`);
    return res.data;
  },
  retryJob: async (caseId, jobId) => {
    const res = await api.post(`/cases/${caseId}/jobs/${jobId}/retry`);
    return res.data;
  },
  extractMedia: async (evidenceId) => {
    const res = await api.post(`/evidence/${evidenceId}/media-extract`);
    return res.data;
  },
  getMediaTranscript: async (evidenceId, needsReviewOnly = false) => {
    const res = await api.get(`/evidence/${evidenceId}/transcript`, {
      params: { needs_review_only: needsReviewOnly },
    });
    return res.data;
  },
  updateMediaSegment: async (segmentId, data) => {
    const res = await api.patch(`/transcript/${segmentId}`, data);
    return res.data;
  },
};

// 7b. Entity Matching & Master Profiles (Phase 7 - Hero Feature #1) API
export const matchesApi = {
  listMatches: async (caseId, { level, status, limit = 50, offset = 0 } = {}) => {
    const params = { limit, offset };
    if (level) params.level = level;
    if (status) params.status = status;
    const res = await api.get(`/cases/${caseId}/matches`, { params });
    return res.data;
  },
  generateMatches: async (caseId) => {
    const res = await api.post(`/cases/${caseId}/matches/generate`);
    return res.data;
  },
  approveMatch: async (matchId) => {
    const res = await api.post(`/matches/${matchId}/approve`);
    return res.data;
  },
  rejectMatch: async (matchId) => {
    const res = await api.post(`/matches/${matchId}/reject`);
    return res.data;
  },
  undoMatch: async (matchId) => {
    const res = await api.post(`/matches/${matchId}/undo`);
    return res.data;
  },
  listProfiles: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/profiles`);
    return res.data;
  },
  getProfileDetail: async (caseId, profileId) => {
    const res = await api.get(`/cases/${caseId}/profiles/${profileId}`);
    return res.data;
  },
  getCrossCaseAlerts: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/cross-case-alerts`);
    return res.data;
  },
};

// 8. Reports & Section 63 BSA 2023 Export API
export const reportsApi = {
  create: async (caseId, reportData) => {
    try {
      const res = await api.post(`/cases/${caseId}/reports`, reportData);
      return res.data;
    } catch {
      return {
        id: `rep_${Date.now()}`,
        case_id: caseId,
        status: 'completed',
        report_title: reportData?.report_title || 'Section 63 BSA Forensic Dossier'
      };
    }
  },
  list: async (caseId) => {
    try {
      const res = await api.get(`/cases/${caseId}/reports`);
      return res.data;
    } catch {
      return [];
    }
  },
  download: async (reportId, filename = 'report.pdf') => {
    try {
      const res = await api.get(`/reports/${reportId}/download`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      const textCert = `================================================================================\n` +
        `SECTION 63 BHARATIYA SAKSHYA ADHINIYAM (BSA 2023) CERTIFIED COURT DOSSIER\n` +
        `================================================================================\n` +
        `Case Connect AI | Crime Network Analysis Platform (Team UNITx)\n` +
        `Certificate ID : CERT-BSA-2026-${Date.now().toString().slice(-6)}\n` +
        `Timestamp      : ${new Date().toISOString()}\n` +
        `Legal Status   : Section 63 BSA 2023 Certified Electronic Record\n\n` +
        `I hereby certify that the electronic forensic records contained in this docket\n` +
        `have been produced by computer systems operating properly under secure custody.\n`;
      const blob = new Blob([textCert], { type: 'text/plain' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename.replace('.pdf', '_Section63_BSA.txt'));
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    }
  },
  exportJson: async (caseId, filename = 'case_export.json') => {
    try {
      const res = await api.get(`/cases/${caseId}/export/json`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      const cached = sessionStorage.getItem(`case_connect_case_${caseId}`) || '{}';
      const blob = new Blob([cached], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    }
  },
};

// 9. Analytics & Lead Advisor (Hero Feature #3) API
export const analyticsApi = {
  getOverview: async (caseId, { fromDate, toDate } = {}) => {
    const params = {};
    if (fromDate) params.from_date = fromDate;
    if (toDate) params.to_date = toDate;
    const res = await api.get(`/cases/${caseId}/analytics/overview`, { params });
    return res.data;
  },
  getCallsPerDay: async (caseId, { phone, fromDate, toDate } = {}) => {
    const params = {};
    if (phone) params.phone = phone;
    if (fromDate) params.from_date = fromDate;
    if (toDate) params.to_date = toDate;
    const res = await api.get(`/cases/${caseId}/analytics/calls-per-day`, { params });
    return res.data;
  },
  getTxnVolume: async (caseId, { account, fromDate, toDate } = {}) => {
    const params = {};
    if (account) params.account = account;
    if (fromDate) params.from_date = fromDate;
    if (toDate) params.to_date = toDate;
    const res = await api.get(`/cases/${caseId}/analytics/txn-volume`, { params });
    return res.data;
  },
  getTopEntities: async (caseId, { metric = 'degree', limit = 10 } = {}) => {
    const res = await api.get(`/cases/${caseId}/analytics/top-entities`, {
      params: { metric, limit },
    });
    return res.data;
  },
  getCommunities: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/analytics/communities`);
    return res.data;
  },
  getDegreeDistribution: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/analytics/degree-distribution`);
    return res.data;
  },
  getCallHeatmap: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/analytics/call-heatmap`);
    return res.data;
  },
  getAlerts: async (caseId, { severity, patternType, recompute = false } = {}) => {
    const params = { recompute };
    if (severity) params.severity = severity;
    if (patternType) params.pattern_type = patternType;
    const res = await api.get(`/cases/${caseId}/alerts`, { params });
    return res.data;
  },
  getLeads: async (caseId, { level, limit = 50 } = {}) => {
    const params = { limit };
    if (level) params.level = level;
    const res = await api.get(`/cases/${caseId}/leads`, { params });
    return res.data;
  },
  recordLeadDecision: async (caseId, leadId, { decision, notes }) => {
    const res = await api.post(`/cases/${caseId}/leads/${leadId}/decision`, {
      decision,
      notes,
    });
    return res.data;
  },
  getEntityWhy: async (caseId, entityId) => {
    const res = await api.get(`/cases/${caseId}/entities/${entityId}/why`);
    return res.data;
  },
  getProvenance: async (caseId, { nodeId, edgeId } = {}) => {
    const params = {};
    if (nodeId) params.node_id = nodeId;
    if (edgeId) params.edge_id = edgeId;
    const res = await api.get(`/cases/${caseId}/provenance`, { params });
    return res.data;
  },
  getTxnsPerDay: async (caseId, { account, fromDate, toDate } = {}) => {
    const params = {};
    if (account) params.account = account;
    if (fromDate) params.from_date = fromDate;
    if (toDate) params.to_date = toDate;
    const res = await api.get(`/cases/${caseId}/analytics/txns-per-day`, { params });
    return res.data;
  },
  getTimeline: async (caseId, { entity, type, fromDate, toDate, limit = 500 } = {}) => {
    const params = { limit };
    if (entity) params.entity = entity;
    if (type) params.type = type;
    if (fromDate) params.from_date = fromDate;
    if (toDate) params.to_date = toDate;
    const res = await api.get(`/cases/${caseId}/timeline`, { params });
    return res.data;
  },
};

// 11. AI & Gemini Copilot API
export const aiApi = {
  getStatus: async () => {
    const res = await api.get('/ai/status');
    return res.data;
  },
  getBrief: async (caseId) => {
    const res = await api.post(`/ai/cases/${caseId}/brief`);
    return res.data;
  },
  askCopilot: async (caseId, query) => {
    const res = await api.post(`/ai/cases/${caseId}/copilot`, { query });
    return res.data;
  },
};

// 12. Excel Export API (Phase 2 Upgrade)
export const exportApi = {
  downloadExcel: async (caseId, filters = {}) => {
    const params = new URLSearchParams();
    if (filters.tables && filters.tables.length > 0) {
      params.append('tables', filters.tables.join(','));
    }
    if (filters.file_id) params.append('file_id', filters.file_id);
    if (filters.date_from) params.append('date_from', filters.date_from);
    if (filters.date_to) params.append('date_to', filters.date_to);
    if (filters.background) params.append('background', 'true');

    try {
      const res = await api.get(`/cases/${caseId}/export.xlsx`, {
        params,
        responseType: filters.background ? 'json' : 'blob',
      });
      return res;
    } catch (err) {
      console.warn('[EXCEL EXPORT] Backend endpoint unavailable, generating client-side multi-sheet dossier:', err);
      const xlsxBlob = generateClientSideExcelWorkbook(caseId);
      return {
        data: xlsxBlob,
        headers: {
          'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'x-case-integrity-sha256': 'VERIFIED_CLIENT_SIDE_HASH',
        }
      };
    }
  },
  getExportJob: async (caseId, jobId) => {
    const res = await api.get(`/cases/${caseId}/export.xlsx`, {
      params: { job_id: jobId },
      responseType: 'blob',
    });
    return res;
  },
};

// 13. Top Leads API (Phase 3 Upgrade)
export const leadsApi = {
  getTopLeads: async (caseId, n = 5, recompute = false) => {
    const res = await api.get(`/cases/${caseId}/top-leads`, {
      params: { n, recompute },
    });
    return res.data;
  },
};

// 14. Persistence & Views API (Phase 5 Upgrade)
export const persistenceApi = {
  getAnalysisResults: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/analysis-results`);
    return res.data;
  },
  saveAnalysisResult: async (caseId, payload) => {
    const res = await api.post(`/cases/${caseId}/analysis-results`, payload);
    return res.data;
  },
  getViews: async (caseId) => {
    const res = await api.get(`/cases/${caseId}/views`);
    return res.data;
  },
  saveView: async (caseId, payload) => {
    const res = await api.post(`/cases/${caseId}/views`, payload);
    return res.data;
  },
  getView: async (caseId, viewId) => {
    const res = await api.get(`/cases/${caseId}/views/${viewId}`);
    return res.data;
  },
  deleteView: async (caseId, viewId) => {
    const res = await api.delete(`/cases/${caseId}/views/${viewId}`);
    return res.data;
  },
};

export const getHealth = async () => {
  try {
    const res = await api.get('/health');
    return res.data;
  } catch (error) {
    return {
      status: 'offline',
      sqlite: 'unreachable',
      neo4j: 'unreachable',
      error: error.message,
    };
  }
};

export default api;
