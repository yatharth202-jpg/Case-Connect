import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Copy, Check, Trash2, X } from 'lucide-react';
import { casesApi, reportsApi, exportApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCaseFlow } from '../context/CaseFlowContext';
import Header from '../components/shell/Header';
import Footer from '../components/shell/Footer';

export default function Cases() {
  const navigate = useNavigate();
  const { isViewer } = useAuth();
  const { loadSampleHawalaCase, fetchRecentCases } = useCaseFlow();

  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');

  // Create Docket Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPriority, setNewPriority] = useState('medium');
  const [creating, setCreating] = useState(false);
  const [modalError, setModalError] = useState('');

  // Export & Action States
  const [exportingId, setExportingId] = useState(null);
  const [exportingExcelId, setExportingExcelId] = useState(null);
  const [statusBanner, setStatusBanner] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [seedingDemo, setSeedingDemo] = useState(false);

  const loadCases = useCallback(async () => {
    setLoading(true);
    try {
      const data = await casesApi.list(search, priorityFilter);
      const list = data.cases || data || [];
      setCases(Array.isArray(list) ? list : []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to retrieve saved case archive.');
    } finally {
      setLoading(false);
    }
  }, [search, priorityFilter]);

  useEffect(() => {
    document.title = 'Saved Cases — Case Connect AI';
  }, []);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isModalOpen) {
        setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen]);

  const handleCreateCase = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setModalError('Case docket title is required.');
      return;
    }

    setCreating(true);
    setModalError('');
    try {
      const created = await casesApi.create({
        title: newTitle.trim(),
        description: newDesc.trim(),
        priority: newPriority,
      });
      setIsModalOpen(false);
      setNewTitle('');
      setNewDesc('');
      setNewPriority('medium');
      await Promise.all([loadCases(), fetchRecentCases()]);
      if (created?.id) {
        navigate(`/cases/${created.id}`);
      }
    } catch (err) {
      setModalError(err.response?.data?.detail || 'Failed to create case docket.');
    } finally {
      setCreating(false);
    }
  };

  const handleExportPdf = async (caseId, caseTitle) => {
    setExportingId(caseId);
    setStatusBanner(null);
    try {
      const cleanTitle = (caseTitle || 'Case_Dossier').replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${cleanTitle}_Sec63_BSA.pdf`;

      const reportRes = await reportsApi.create(caseId, {
        report_title: `Investigation Court Dossier: ${caseTitle || caseId}`,
        format: 'pdf',
        sections: {
          overview: true,
          entities: true,
          cdr: true,
          financial: true,
          documents: true,
          audit: true,
        },
        officer_remarks: 'Section 63 Bharatiya Sakshya Adhiniyam (BSA) 2023 certified court submission.',
      });

      if (reportRes?.id) {
        await reportsApi.download(reportRes.id, filename);
        setStatusBanner('Section 63 BSA PDF dossier downloaded with SHA-256 integrity seal.');
        setTimeout(() => setStatusBanner(null), 4000);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to generate Section 63 PDF dossier.');
    } finally {
      setExportingId(null);
    }
  };

  const handleExportExcel = async (caseId, caseTitle) => {
    setExportingExcelId(caseId);
    setStatusBanner(null);
    try {
      const cleanTitle = (caseTitle || 'Case').replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${cleanTitle}_Forensic_Dossier.xlsx`;
      const res = await exportApi.downloadExcel(caseId);
      const blob =
        res.data instanceof Blob
          ? res.data
          : new Blob([res.data], {
              type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setStatusBanner('Multi-sheet OpenXML forensic workbook downloaded.');
      setTimeout(() => setStatusBanner(null), 4000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to export Excel workbook.');
    } finally {
      setExportingExcelId(null);
    }
  };

  const handleDeleteCase = async (caseId) => {
    if (
      !window.confirm(
        'Confirm deletion of this case docket and associated forensic indices? This event is recorded in the cryptographic audit log.'
      )
    ) {
      return;
    }
    try {
      await casesApi.delete(caseId);
      await Promise.all([loadCases(), fetchRecentCases()]);
      setStatusBanner('Case docket deleted and audited.');
      setTimeout(() => setStatusBanner(null), 3500);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete case docket.');
    }
  };

  const handleCopyId = (id) => {
    navigator.clipboard?.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSeedDemo = async () => {
    setSeedingDemo(true);
    try {
      const cid = await loadSampleHawalaCase();
      await loadCases();
      if (cid) navigate(`/cases/${cid}`);
    } finally {
      setSeedingDemo(false);
    }
  };

  const analysedCount = cases.filter(
    (c) => (c.status || '').toLowerCase() !== 'analysis' && (c.evidence_count ?? 1) > 0
  ).length;
  const inReviewCount = Math.max(0, cases.length - analysedCount);

  return (
    <div className="min-h-screen flex flex-col relative z-10">
      <Header subtitle="SAVED CASE ARCHIVE" showBack={true} />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl flex flex-col gap-gutter-lg">
        {/* Heading + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-dark-outline pb-gutter-sm">
          <div className="flex items-baseline gap-gutter-md">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface">
              Saved Cases
            </h1>
            <span className="font-mono text-label-mono text-saffron tabular-nums">
              {cases.length} {cases.length === 1 ? 'RECORD' : 'RECORDS'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {!isViewer && (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded bg-primary text-on-primary border border-primary text-label-lg hover:bg-saffron hover:text-on-saffron hover:border-saffron transition-colors duration-state-change"
              >
                <Plus className="w-4 h-4" />
                <span>Open New Case</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary Glass Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md">
          <div className="glass-panel rounded-sm p-gutter-md">
            <span className="block font-mono text-label-mono text-dark-on-surface-variant">
              TOTAL CASES
            </span>
            <span className="font-mono text-title-md text-dark-on-surface tabular-nums">
              {cases.length}
            </span>
          </div>
          <div className="glass-panel rounded-sm p-gutter-md">
            <span className="block font-mono text-label-mono text-dark-on-surface-variant">
              ANALYSED
            </span>
            <span className="font-mono text-title-md text-dark-on-surface tabular-nums">
              {analysedCount}
            </span>
          </div>
          <div className="glass-panel rounded-sm p-gutter-md">
            <span className="block font-mono text-label-mono text-dark-on-surface-variant">
              IN REVIEW
            </span>
            <span className="font-mono text-title-md text-saffron tabular-nums">
              {inReviewCount}
            </span>
          </div>
          <div className="glass-panel rounded-sm p-gutter-md">
            <span className="block font-mono text-label-mono text-dark-on-surface-variant">
              SEC. 63 REPORTS
            </span>
            <span className="font-mono text-title-md text-dark-on-surface tabular-nums">
              {cases.length} READY
            </span>
          </div>
        </div>

        {/* Search & Priority Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search case title or ID..."
              aria-label="Search saved cases"
              className="w-full pl-9 pr-3 py-2 rounded-sm bg-dark-surface/80 border border-dark-outline font-mono text-data-mono text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-saffron"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {['all', 'high', 'medium', 'low'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriorityFilter(p)}
                className={`px-3 py-1.5 rounded-sm font-mono text-label-mono uppercase border transition-colors duration-state-change ${
                  priorityFilter === p
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-dark-surface/60 text-dark-on-surface-variant border-dark-outline hover:border-saffron hover:text-dark-on-surface'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {statusBanner && (
          <div className="px-gutter-md py-2.5 rounded-sm border border-ok bg-ok/20 font-mono text-data-mono text-dark-on-surface">
            {statusBanner}
          </div>
        )}

        {error && (
          <div role="alert" className="px-gutter-md py-2.5 rounded-sm border border-risk bg-risk/20 text-body-sm text-dark-on-surface">
            {error}
          </div>
        )}

        {/* Saved Cases Archive Table */}
        <div className="w-full overflow-x-auto glass-panel rounded-sm">
          {loading ? (
            <div className="p-gutter-xl text-center font-mono text-data-mono text-dark-on-surface-variant">
              Loading case archive...
            </div>
          ) : cases.length === 0 ? (
            <div className="p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
              <p className="font-title text-title-md text-dark-on-surface">
                No case dockets match this view
              </p>
              <p className="text-body-sm text-dark-on-surface-variant max-w-md">
                Upload FIR, CDR, or banking files to initiate a live investigation, or load the bundled demo syndicate docket.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={handleSeedDemo}
                  disabled={seedingDemo}
                  className="px-gutter-lg py-2 rounded bg-primary text-on-primary border border-primary text-label-lg hover:bg-saffron hover:text-on-saffron hover:border-saffron transition-colors"
                >
                  {seedingDemo ? 'Loading Demo...' : 'Open Demo Case'}
                </button>
                <Link
                  to="/login#upload"
                  className="px-gutter-lg py-2 rounded bg-dark-surface/60 text-dark-on-surface border border-dark-outline text-label-lg hover:border-saffron transition-colors"
                >
                  Upload Case File
                </Link>
              </div>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-dark-surface/80 border-b border-dark-outline">
                <tr>
                  <th scope="col" className="px-gutter-md py-3 font-mono text-label-mono uppercase text-dark-on-surface-variant">
                    Date
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-mono text-label-mono uppercase text-dark-on-surface-variant">
                    Case ID
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-mono text-label-mono uppercase text-dark-on-surface-variant">
                    Case Title
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-mono text-label-mono uppercase text-dark-on-surface-variant">
                    Status
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-mono text-label-mono uppercase text-dark-on-surface-variant text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-outline">
                {cases.map((c) => {
                  const cid = c.id || c.case_id;
                  const title = c.title || c.case_title || 'Untitled Docket';
                  const createdStr = c.created_at
                    ? String(c.created_at).slice(0, 10)
                    : new Date().toISOString().slice(0, 10);
                  const isInReview = (c.status || '').toLowerCase() === 'analysis';
                  return (
                    <tr key={cid} className="hover:bg-dark-surface/60 transition-colors">
                      <td className="px-gutter-md py-3 font-mono text-data-mono text-dark-on-surface-variant tabular-nums whitespace-nowrap">
                        {createdStr}
                      </td>
                      <td className="px-gutter-md py-3 font-mono text-data-mono text-dark-on-surface tabular-nums whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <span>{String(cid).slice(0, 18)}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyId(cid)}
                            title="Copy full Case ID"
                            className="text-dark-on-surface-variant hover:text-saffron transition-colors"
                          >
                            {copiedId === cid ? (
                              <Check className="w-3.5 h-3.5 text-ok" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="px-gutter-md py-3 text-body-sm text-dark-on-surface">
                        <Link to={`/cases/${cid}`} className="hover:text-saffron transition-colors">
                          {title}
                        </Link>
                      </td>
                      <td className="px-gutter-md py-3 font-mono text-label-mono text-dark-on-surface whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-sm ${
                              isInReview ? 'bg-saffron' : 'bg-ok'
                            }`}
                            aria-hidden="true"
                          />
                          {isInReview ? 'IN REVIEW' : 'ANALYSED'}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3 text-right font-mono text-label-mono whitespace-nowrap">
                        <div className="inline-flex items-center gap-4">
                          <Link
                            to={`/cases/${cid}`}
                            className="text-saffron hover:underline"
                          >
                            OPEN
                          </Link>
                          <button
                            type="button"
                            disabled={exportingExcelId === cid}
                            onClick={() => handleExportExcel(cid, title)}
                            className="text-dark-on-surface-variant hover:text-dark-on-surface hover:underline disabled:opacity-40"
                          >
                            {exportingExcelId === cid ? '...' : 'XLSX'}
                          </button>
                          <button
                            type="button"
                            disabled={exportingId === cid}
                            onClick={() => handleExportPdf(cid, title)}
                            className="text-dark-on-surface hover:underline disabled:opacity-40"
                          >
                            {exportingId === cid ? 'GENERATING...' : 'SEC. 63 PDF'}
                          </button>
                          {!isViewer && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCase(cid)}
                              title="Delete Case Docket"
                              aria-label={`Delete case ${title}`}
                              className="text-dark-on-surface-variant hover:text-risk transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* New Case Docket Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-dark-surface/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setIsModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Open new case docket"
        >
          <div
            className="w-full max-w-md glass-panel rounded-sm p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-dark-outline pb-gutter-sm">
              <h2 className="font-title text-title-md text-dark-on-surface">
                Open New Case Docket
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="text-dark-on-surface-variant hover:text-dark-on-surface p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div role="alert" className="px-3 py-2 rounded-sm border border-risk bg-risk/20 text-body-sm text-dark-on-surface">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateCase} className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="text-label-lg text-dark-on-surface">Docket Title</span>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Cyber Fraud FIR 412/2026"
                  className="w-full px-3 py-2 rounded-sm bg-dark-surface/80 border border-dark-outline text-body-sm text-dark-on-surface focus:outline-none focus:border-saffron"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="text-label-lg text-dark-on-surface">Summary / Notes</span>
                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Station jurisdiction and brief incident summary..."
                  className="w-full px-3 py-2 rounded-sm bg-dark-surface/80 border border-dark-outline text-body-sm text-dark-on-surface focus:outline-none focus:border-saffron"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="text-label-lg text-dark-on-surface">Priority</span>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  className="w-full px-3 py-2 rounded-sm bg-dark-surface/80 border border-dark-outline font-mono text-data-mono text-dark-on-surface focus:outline-none focus:border-saffron"
                >
                  <option value="high">HIGH</option>
                  <option value="medium">MEDIUM</option>
                  <option value="low">LOW</option>
                </select>
              </label>

              <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-dark-outline">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-gutter-md py-2 rounded bg-dark-surface/60 border border-dark-outline text-label-lg text-dark-on-surface hover:border-saffron"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-gutter-lg py-2 rounded bg-primary text-on-primary border border-primary text-label-lg hover:bg-saffron hover:text-on-saffron hover:border-saffron disabled:opacity-50"
                >
                  {creating ? 'Creating...' : 'Create Docket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
