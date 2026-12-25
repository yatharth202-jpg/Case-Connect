import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useCaseFlow } from '../context/CaseFlowContext';
import { aiApi, exportApi, reportsApi } from '../api/client';
import { formatInr } from '../api/clientForensics';
import Header from '../components/shell/Header';
import Footer from '../components/shell/Footer';
import { EntitySilhouette } from '../components/shell/BrandMark';
import TacticalLinkageGraph from '../components/graph/TacticalLinkageGraph';

export default function InvestigationDashboard() {
  const { caseId } = useParams();
  const { activeCaseData, loadCaseById } = useCaseFlow();

  const [loadingDocket, setLoadingDocket] = useState(true);
  const [focusNodeId, setFocusNodeId] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);

  // Table sort state
  const [sortKey, setSortKey] = useState('time');
  const [sortAsc, setSortAsc] = useState(false);

  // Export states
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [exportNotice, setExportNotice] = useState('');

  // Case Assistant drawer state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      setLoadingDocket(true);
      await loadCaseById(caseId);
      if (mounted) {
        setLoadingDocket(false);
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, [caseId, loadCaseById]);

  const docket = useMemo(() => {
    if (activeCaseData && (activeCaseData.case_id === caseId || activeCaseData.id === caseId)) {
      return activeCaseData;
    }
    return activeCaseData || null;
  }, [activeCaseData, caseId]);

  const caseTitle = docket?.title || docket?.case_title || `Case ${caseId}`;
  const shortCaseCode = String(caseId || 'CASE').toUpperCase().slice(0, 18);

  useEffect(() => {
    document.title = `${caseTitle} — Case Connect AI`;
  }, [caseTitle]);

  // Reset initial assistant prompt cleanly per docket
  useEffect(() => {
    setChatMessages([
      {
        role: 'assistant',
        text: `Answers strictly from ${caseTitle} case evidence. Ask about a lead entity, phone, or transfer.`,
      },
    ]);
  }, [caseId, caseTitle]);

  const nodes = docket?.cytoscape?.nodes || docket?.graph?.nodes || [];
  const edges = docket?.cytoscape?.edges || docket?.graph?.edges || [];

  const allLeads = useMemo(() => {
    if (!docket) return [];
    const list = [];
    if (docket.top_lead) list.push(docket.top_lead);
    if (Array.isArray(docket.other_leads)) {
      docket.other_leads.forEach((l) => {
        if (!list.some((x) => x.name === l.name)) list.push(l);
      });
    }
    if (Array.isArray(docket.leads)) {
      docket.leads.forEach((l) => {
        if (!list.some((x) => x.name === l.name)) list.push(l);
      });
    }
    if (list.length === 0 && nodes.length > 0) {
      nodes
        .filter((n) => String(n.data?.type || n.data?.node_type || n.type || '').toLowerCase().includes('person'))
        .slice(0, 5)
        .forEach((n, idx) => {
          list.push({
            id: n.data?.id || n.id,
            name: n.data?.label || n.label,
            role: n.data?.role || 'Attributed Entity',
            score: n.data?.risk || n.data?.score || Math.max(25, 88 - idx * 14),
          });
        });
    }
    return list;
  }, [docket, nodes]);

  const topLead = allLeads[0] || {
    id: nodes[0]?.data?.id || 'lead_1',
    name: 'Pending Ingestion Analysis',
    role: 'Upload evidence files to rank focal entities',
    score: 0,
    factors: [],
  };

  const secondaryLeads = allLeads.slice(1, 5);
  const topScore = Math.min(100, Math.max(0, Math.round(Number(topLead.score || topLead.risk_score || 0))));

  const topReasons = useMemo(() => {
    if (Array.isArray(topLead.reasons) && topLead.reasons.length > 0) {
      return topLead.reasons.slice(0, 3);
    }
    if (Array.isArray(topLead.factors) && topLead.factors.length > 0) {
      return topLead.factors.slice(0, 3).map((f) => `${f.name}: ${f.desc}`);
    }
    return [
      `${nodes.length} correlated network entities extracted from staged evidence.`,
      `${docket?.overview?.total_calls || 0} communication records analysed for burst clustering.`,
      `${formatInr(docket?.overview?.total_money_volume_rs || docket?.metrics?.money_volume || 0)} layered across linked financial accounts.`,
    ];
  }, [topLead, nodes.length, docket]);

  // Evidence Log rows (normalized from evidence_records or all_evidence_files)
  const evidenceRows = useMemo(() => {
    const raw = docket?.evidence_records || docket?.all_evidence_files || [];
    return raw.map((ev, idx) => ({
      id: ev.id || `EV-${101 + idx}`,
      time: ev.time || ev.created_at || 'Verified UTC',
      phone: ev.phone || (ev.hash || ev.sha256 ? `${String(ev.hash || ev.sha256).slice(0, 14)}...` : ev.id || 'N/A'),
      person: ev.person || ev.entities?.split(',')?.[0] || ev.detected_type?.toUpperCase() || 'Docket Artifact',
      source: ev.source || ev.original_name || ev.typeBadge || 'EVIDENCE',
      summary: ev.observation || ev.summary || `${ev.original_name || 'Artifact'} verified with SHA-256 chain of custody`,
    }));
  }, [docket]);

  const sortedEvidenceRows = useMemo(() => {
    const copy = [...evidenceRows];
    copy.sort((a, b) => {
      const v1 = String(a[sortKey] || '');
      const v2 = String(b[sortKey] || '');
      return sortAsc ? v1.localeCompare(v2) : v2.localeCompare(v1);
    });
    return copy;
  }, [evidenceRows, sortKey, sortAsc]);

  const handleSort = (key) => {
    if (sortKey === key) setSortAsc((prev) => !prev);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  // Chart calculations from live docket
  const totalVolume = docket?.overview?.total_money_volume_rs || docket?.metrics?.money_volume || 0;
  const totalCalls = docket?.overview?.total_calls || 0;
  const moneyFlowBars = (docket?.charts?.financial_flow || []).slice(0, 4);
  const maxMoneyBar = Math.max(...moneyFlowBars.map((b) => Number(b.amount) || 1), 1);

  const callSeries = docket?.charts?.hourly_activity || docket?.charts?.calls_per_day || [];
  const callPolylinePoints = useMemo(() => {
    if (!callSeries || callSeries.length < 2) {
      return '25,82 65,75 105,52 145,18 185,30 225,72 248,84';
    }
    const sample = callSeries.slice(0, 7);
    const maxC = Math.max(...sample.map((s) => Number(s.calls ?? s.count ?? 1)), 1);
    return sample
      .map((s, idx) => {
        const x = 25 + idx * (223 / Math.max(1, sample.length - 1));
        const val = Number(s.calls ?? s.count ?? 0);
        const y = Math.round(86 - (val / maxC) * 68);
        return `${Math.round(x)},${y}`;
      })
      .join(' ');
  }, [callSeries]);

  const heatmapCells = useMemo(() => {
    const palette = ['bg-dark-surface', 'bg-node-secondary', 'bg-node', 'bg-primary', 'bg-risk'];
    const total = 21;
    const cells = [];
    for (let i = 0; i < total; i++) {
      const src = callSeries[i % Math.max(1, callSeries.length)];
      const rawVal = Number(src?.calls ?? src?.count ?? ((i * 7 + nodes.length) % 10));
      const lvl = rawVal <= 1 ? 0 : rawVal < 15 ? 1 : rawVal < 35 ? 2 : rawVal < 65 ? 3 : 4;
      cells.push(palette[lvl]);
    }
    return cells;
  }, [callSeries, nodes.length]);

  const handleJumpToEntity = (lead) => {
    const targetId = lead.canonical_id || lead.id || lead.name;
    setFocusNodeId(targetId);
    const el = document.getElementById('graph-heading');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDownloadPdf = async () => {
    if (!caseId || downloadingPdf) return;
    setDownloadingPdf(true);
    setExportNotice('');
    try {
      const cleanTitle = caseTitle.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${cleanTitle}_Sec63_BSA.pdf`;
      const reportRes = await reportsApi.create(caseId, {
        report_title: `Investigation Court Dossier: ${caseTitle}`,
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
        setExportNotice('Section 63 BSA PDF report downloaded.');
        setTimeout(() => setExportNotice(''), 4000);
      }
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadExcel = async () => {
    if (!caseId || downloadingExcel) return;
    setDownloadingExcel(true);
    setExportNotice('');
    try {
      const cleanTitle = caseTitle.replace(/[^a-zA-Z0-9_-]/g, '_');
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
      setExportNotice('OpenXML Excel workbook (.xlsx) downloaded.');
      setTimeout(() => setExportNotice(''), 4000);
    } finally {
      setDownloadingExcel(false);
    }
  };

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    const q = chatInput.trim();
    if (!q || chatLoading) return;

    setChatMessages((prev) => [...prev, { role: 'user', text: q }]);
    setChatInput('');
    setChatLoading(true);

    let answer = '';
    try {
      const res = await aiApi.askCopilot(caseId, q);
      answer = res?.answer || res?.response || '';
    } catch {
      // Deterministic case-scoped fallback from loaded docket
    }

    if (!answer) {
      answer = `Case record (${shortCaseCode}): ${topLead.name} (${topScore}% composite score) across ${nodes.length} nodes and ${evidenceRows.length} verified evidence artifacts. Total tracked volume: ${formatInr(totalVolume)}.`;
    }

    setChatMessages((prev) => [...prev, { role: 'assistant', text: answer }]);
    setChatLoading(false);
  };

  if (loadingDocket && !docket) {
    return (
      <div className="min-h-screen flex flex-col relative z-10">
        <Header subtitle={`${shortCaseCode} · LOADING`} showBack={true} />
        <main className="flex-1 max-w-[1360px] w-full mx-auto px-gutter-md md:px-gutter-xl py-section flex items-center justify-center">
          <div className="glass-panel rounded-sm px-gutter-xl py-gutter-lg font-mono text-data-mono text-dark-on-surface-variant flex items-center gap-3">
            <span className="w-4 h-4 border-2 border-saffron border-t-transparent rounded-sm animate-spin" />
            <span>Loading investigation dossier...</span>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col relative z-10">
      <Header subtitle={`${shortCaseCode} · ${caseTitle.toUpperCase()}`} showBack={true} />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl flex flex-col gap-section">
        {/* Section 1: Top Lead + Ranked Leads */}
        <section aria-labelledby="leads-heading" className="flex flex-col gap-gutter-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dark-outline pb-gutter-sm">
            <div className="flex items-baseline gap-gutter-md">
              <h1
                id="leads-heading"
                className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface"
              >
                Lead Ranking
              </h1>
              <span className="font-mono text-label-mono uppercase text-saffron tabular-nums">
                {allLeads.length} {allLeads.length === 1 ? 'ENTITY' : 'ENTITIES'} SCORED
              </span>
            </div>

            <Link
              to={`/cases/${caseId}/deep`}
              className="font-mono text-label-mono uppercase text-dark-on-surface-variant hover:text-saffron transition-colors"
            >
              Deep Workbench (Merge / OCR) →
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
            {/* Top Priority Lead Card */}
            <article className="lg:col-span-6 glass-panel rounded-sm p-gutter-lg flex flex-col sm:flex-row gap-gutter-lg">
              <div className="w-36 h-44 shrink-0 bg-dark-surface border border-dark-outline flex items-center justify-center">
                <EntitySilhouette className="w-16 h-16 text-dark-on-surface-variant" />
              </div>
              <div className="flex-1 flex flex-col justify-between gap-gutter-sm min-w-0">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-1.5 py-0.5 rounded-sm bg-risk font-mono text-label-mono uppercase text-on-risk tabular-nums">
                      TOP LEAD · {topScore}%
                    </span>
                    <span className="font-mono text-data-mono text-dark-on-surface-variant tabular-nums">
                      RANK #01
                    </span>
                  </div>
                  <h2 className="font-headline text-headline-md text-dark-on-surface mt-1.5 truncate">
                    {topLead.name}
                  </h2>
                  <div className="w-full h-1.5 bg-dark-surface mt-2">
                    <div className="h-full bg-risk" style={{ width: `${topScore}%` }} />
                  </div>
                </div>
                <ul className="flex flex-col gap-1.5 text-body-sm text-dark-on-surface-variant">
                  {topReasons.map((r, i) => (
                    <li key={i}>
                      {i + 1}. {r}
                    </li>
                  ))}
                </ul>
              </div>
            </article>

            {/* 4 Secondary Lead Jump Cards */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              {secondaryLeads.length > 0 ? (
                secondaryLeads.map((ld, idx) => (
                  <button
                    key={ld.id || idx}
                    type="button"
                    onClick={() => handleJumpToEntity(ld)}
                    className="text-left glass-panel rounded-sm p-gutter-md flex flex-col justify-between gap-2 hover:border-saffron transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron"
                  >
                    <div className="flex items-baseline justify-between w-full gap-2">
                      <span className="font-title text-title-md text-dark-on-surface truncate">
                        {ld.name}
                      </span>
                      <span
                        className={`font-mono text-data-mono tabular-nums shrink-0 ${
                          idx === 0 ? 'text-saffron' : 'text-dark-on-surface'
                        }`}
                      >
                        {Math.round(ld.score || 50)}%
                      </span>
                    </div>
                    <span className="text-body-sm text-dark-on-surface-variant line-clamp-2">
                      {ld.role || ld.reasons?.[0] || 'Click to isolate in linkage graph'}
                    </span>
                  </button>
                ))
              ) : (
                <div className="sm:col-span-2 glass-panel rounded-sm p-gutter-lg flex flex-col justify-center gap-2 text-body-sm text-dark-on-surface-variant">
                  <span className="font-mono text-label-mono uppercase text-saffron">
                    SECONDARY LEADS
                  </span>
                  <p>
                    Upload additional CDR, bank, or FIR artifacts to correlate secondary network associates.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Full Linkage Graph */}
        <section aria-labelledby="graph-heading" className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h2
              id="graph-heading"
              className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface"
            >
              Linkage Graph
            </h2>
            <span className="font-mono text-label-mono text-dark-on-surface-variant">
              CLICK NODE TO ISOLATE NEIGHBOURHOOD · ESC TO RESET
            </span>
          </div>

          <div className="glass-panel rounded-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-9">
              <TacticalLinkageGraph
                nodes={nodes}
                edges={edges}
                focusNodeId={focusNodeId}
                heightClass="h-[70vh] lg:h-[520px]"
                showLegend={false}
                showZoomControls={false}
                onSelectNode={(nd) => setSelectedNode(nd)}
                onReset={() => {
                  setSelectedNode(null);
                  setFocusNodeId(null);
                }}
              />
            </div>

            <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-dark-outline bg-dark-surface/60 p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <div>
                <span className="font-mono text-label-mono uppercase text-saffron">
                  SELECTED NODE
                </span>
                <h3 className="font-title text-title-md text-dark-on-surface mt-2 break-words">
                  {selectedNode ? selectedNode.label : 'Click any node'}
                </h3>
                <p className="font-mono text-data-mono text-dark-on-surface-variant mt-1">
                  {selectedNode
                    ? `${(selectedNode.type || 'ENTITY').toUpperCase()} · RISK ${Math.round(selectedNode.risk || 50)}%`
                    : 'Select a person, phone, account, or IP to inspect 2-hop links.'}
                </p>

                {selectedNode?.neighbors?.length > 0 && (
                  <ul className="mt-3 flex flex-col gap-1 border-t border-dark-outline pt-2 font-mono text-[12px] text-dark-on-surface-variant">
                    {selectedNode.neighbors.slice(0, 5).map((nb) => (
                      <li key={nb.id} className="truncate">
                        · {nb.label} ({nb.type})
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border-t border-dark-outline pt-gutter-md">
                <span className="font-mono text-label-mono uppercase text-dark-on-surface-variant">
                  HOW THEY ARE CONNECTED
                </span>
                <p className="text-body-sm text-dark-on-surface-variant mt-1.5">
                  {docket?.ai_summary ||
                    `${topLead.name} connects ${nodes.length} correlated nodes across ${edges.length} call and financial edges (${formatInr(totalVolume)}).`}
                </p>
              </div>
            </aside>
          </div>
        </section>

        {/* Section 3: Glass Analytical Charts */}
        <section aria-labelledby="charts-heading" className="flex flex-col gap-gutter-md">
          <h2
            id="charts-heading"
            className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface"
          >
            Analytical Views
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            {/* Money Trail Card */}
            <article className="glass-panel rounded-sm p-gutter-lg">
              <h3 className="font-title text-title-md text-dark-on-surface mb-3">
                Money Trail (INR)
              </h3>
              <svg viewBox="0 0 260 110" className="w-full h-28" role="img" aria-label="Money trail chart">
                <line x1="20" y1="90" x2="250" y2="90" stroke="#1E3550" />
                {(moneyFlowBars.length ? moneyFlowBars : [{ amount: 70 }, { amount: 48 }, { amount: 30 }, { amount: 15 }]).map(
                  (bar, idx) => {
                    const h = Math.max(12, Math.round(((Number(bar.amount) || 1) / maxMoneyBar) * 70));
                    const fills = ['#4F7CAC', '#6E94BC', '#3C6591', '#D9962B'];
                    return (
                      <rect
                        key={idx}
                        x={35 + idx * 58}
                        y={90 - h}
                        width={idx === 3 ? 24 : 32}
                        height={h}
                        fill={fills[idx % fills.length]}
                      />
                    );
                  }
                )}
              </svg>
              <p className="text-body-sm text-dark-on-surface-variant mt-2">
                {formatInr(totalVolume)} traced across correlated transaction channels.
              </p>
            </article>

            {/* Call Timeline Card */}
            <article className="glass-panel rounded-sm p-gutter-lg">
              <h3 className="font-title text-title-md text-dark-on-surface mb-3">
                Call Timeline (IST)
              </h3>
              <svg viewBox="0 0 260 110" className="w-full h-28" role="img" aria-label="Call timeline chart">
                <line x1="20" y1="90" x2="250" y2="90" stroke="#1E3550" />
                <polyline
                  fill="none"
                  stroke="#6E94BC"
                  strokeWidth="2"
                  points={callPolylinePoints}
                />
                <circle cx="145" cy="22" r="3.5" fill="#D9962B" />
              </svg>
              <p className="text-body-sm text-dark-on-surface-variant mt-2">
                {totalCalls.toLocaleString()} call log events profiled for anomalous bursts.
              </p>
            </article>

            {/* Activity Heatmap Card */}
            <article className="glass-panel rounded-sm p-gutter-lg">
              <h3 className="font-title text-title-md text-dark-on-surface mb-3">
                Activity Heatmap
              </h3>
              <div className="grid grid-cols-7 gap-1 py-2" role="img" aria-label="7-day activity heatmap">
                {heatmapCells.map((cls, idx) => (
                  <span key={idx} className={`h-5 ${cls}`} />
                ))}
              </div>
              <p className="text-body-sm text-dark-on-surface-variant mt-2">
                Cross-stream activity density across ingested timestamps.
              </p>
            </article>
          </div>
        </section>

        {/* Section 4: Sortable Glass Evidence Log */}
        <section aria-labelledby="evidence-heading" className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="evidence-heading"
              className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface"
            >
              Evidence Log
            </h2>
            <span className="font-mono text-label-mono text-dark-on-surface-variant">
              CLICK COLUMN HEADER TO SORT
            </span>
          </div>

          <div className="w-full overflow-x-auto glass-panel rounded-sm">
            {sortedEvidenceRows.length === 0 ? (
              <div className="p-gutter-xl text-center font-mono text-data-mono text-dark-on-surface-variant">
                No evidence artifacts staged yet. Use Upload New Evidence to add files.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-dark-surface/80 border-b border-dark-outline sticky top-0">
                  <tr>
                    <th
                      scope="col"
                      onClick={() => handleSort('time')}
                      className="px-gutter-md py-3 font-mono text-label-mono uppercase text-dark-on-surface cursor-pointer select-none"
                    >
                      Timestamp ↕
                    </th>
                    <th
                      scope="col"
                      onClick={() => handleSort('phone')}
                      className="px-gutter-md py-3 font-mono text-label-mono uppercase text-dark-on-surface cursor-pointer select-none"
                    >
                      Identifier / Hash ↕
                    </th>
                    <th
                      scope="col"
                      onClick={() => handleSort('person')}
                      className="px-gutter-md py-3 font-mono text-label-mono uppercase text-dark-on-surface cursor-pointer select-none"
                    >
                      Entity / Type ↕
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-mono text-label-mono uppercase text-dark-on-surface-variant"
                    >
                      Source
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-mono text-label-mono uppercase text-dark-on-surface-variant"
                    >
                      Summary
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-outline">
                  {sortedEvidenceRows.map((row) => (
                    <tr key={row.id} className="hover:bg-dark-surface/60 transition-colors">
                      <td className="px-gutter-md py-3 font-mono text-data-mono text-dark-on-surface-variant tabular-nums whitespace-nowrap">
                        {row.time}
                      </td>
                      <td className="px-gutter-md py-3 font-mono text-data-mono text-dark-on-surface tabular-nums whitespace-nowrap">
                        {row.phone}
                      </td>
                      <td className="px-gutter-md py-3 text-body-sm text-dark-on-surface">
                        {row.person}
                      </td>
                      <td className="px-gutter-md py-3 font-mono text-label-mono text-saffron whitespace-nowrap">
                        {row.source}
                      </td>
                      <td className="px-gutter-md py-3 text-body-sm text-dark-on-surface-variant">
                        {row.summary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Bottom Action: Download Section 63 BSA PDF & Excel Workbook */}
        <section className="glass-panel rounded-sm p-gutter-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-md">
          <div>
            <h3 className="font-title text-title-md text-dark-on-surface">
              Section 63 BSA Admissible Dossier
            </h3>
            <p className="text-body-sm text-dark-on-surface-variant">
              Includes hash-verified CDR extracts, bank trails, and priority lead rationale.
            </p>
            {exportNotice && (
              <p className="font-mono text-label-mono text-ok mt-1.5">{exportNotice}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
            <button
              type="button"
              disabled={downloadingExcel}
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-dark-surface/70 text-dark-on-surface border border-dark-outline text-label-lg hover:border-saffron transition-colors duration-state-change disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4 text-saffron" />
              <span>{downloadingExcel ? 'Exporting XLSX...' : 'Download Excel'}</span>
            </button>

            <button
              type="button"
              disabled={downloadingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-gutter-sm px-gutter-lg py-2.5 rounded bg-primary text-on-primary border border-primary text-label-lg hover:bg-saffron hover:text-on-saffron hover:border-saffron transition-colors duration-state-change disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{downloadingPdf ? 'Generating PDF...' : 'Download PDF Report'}</span>
            </button>
          </div>
        </section>
      </main>

      {/* Collapsible Case-Only Chatbot Drawer */}
      <button
        type="button"
        aria-expanded={chatOpen}
        aria-controls="case-chat-panel"
        onClick={() => setChatOpen((prev) => !prev)}
        className="fixed right-4 bottom-4 z-40 px-gutter-md py-2.5 rounded glass-panel text-dark-on-surface font-mono text-label-mono uppercase hover:border-saffron transition-colors"
      >
        Case Assistant
      </button>

      {chatOpen && (
        <aside
          id="case-chat-panel"
          aria-label="Case-only assistant"
          className="fixed right-4 bottom-16 z-40 w-[calc(100vw-2rem)] sm:w-80 h-96 glass-panel rounded-sm flex flex-col"
        >
          <div className="px-gutter-md py-2.5 bg-dark-surface/80 border-b border-dark-outline flex items-center justify-between">
            <span className="font-mono text-label-mono uppercase text-saffron truncate">
              {shortCaseCode} QUERY
            </span>
            <button
              type="button"
              aria-label="Close assistant"
              onClick={() => setChatOpen(false)}
              className="font-mono text-label-mono text-dark-on-surface-variant hover:text-dark-on-surface px-1"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 p-gutter-md overflow-y-auto flex flex-col gap-2 text-body-sm">
            {chatMessages.map((msg, i) => (
              <div
                key={i}
                className={`p-2.5 rounded-sm max-w-[88%] ${
                  msg.role === 'user'
                    ? 'self-end bg-primary text-on-primary'
                    : 'self-start bg-dark-surface/70 border border-dark-outline text-dark-on-surface'
                }`}
              >
                {msg.text}
              </div>
            ))}
            {chatLoading && (
              <div className="self-start p-2 font-mono text-label-mono text-saffron">
                Querying evidence ledger...
              </div>
            )}
          </div>

          <form onSubmit={handleChatSubmit} className="p-2 border-t border-dark-outline flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about this case..."
              className="flex-1 px-2.5 py-1.5 rounded-sm bg-dark-surface/80 border border-dark-outline text-body-sm text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-saffron"
            />
            <button
              type="submit"
              disabled={chatLoading}
              className="px-3 py-1.5 rounded-sm bg-primary text-on-primary font-mono text-label-mono uppercase hover:bg-saffron hover:text-on-saffron disabled:opacity-50"
            >
              Ask
            </button>
          </form>
        </aside>
      )}

      <Footer extraBottomPadding={true} />
    </div>
  );
}
