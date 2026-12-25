import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useScroll } from '../components/shell/ScrollProvider';
import { useCaseFlow } from '../context/CaseFlowContext';
import { getSynthesizedHawalaCase, formatInr } from '../api/clientForensics';
import Header from '../components/shell/Header';
import Footer from '../components/shell/Footer';
import { BrandShieldIcon, EntitySilhouette } from '../components/shell/BrandMark';
import TacticalLinkageGraph from '../components/graph/TacticalLinkageGraph';

gsap.registerPlugin(ScrollTrigger);

export default function LandingPage() {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const { lenis } = useScroll();
  const { activeCaseData, loadSampleHawalaCase } = useCaseFlow();
  const [selectedNode, setSelectedNode] = useState(null);
  const [openingDemo, setOpeningDemo] = useState(false);

  useEffect(() => {
    document.title = 'Case Connect AI — Forensic Network Analysis';
  }, []);

  // Use active case only if it has a rich lead hierarchy; otherwise hydrate preview cleanly from forensic engine
  const previewDocket = useMemo(() => {
    if (
      activeCaseData?.graph?.nodes?.length >= 4 &&
      activeCaseData?.top_lead &&
      activeCaseData?.other_leads?.length >= 4
    ) {
      return activeCaseData;
    }
    return getSynthesizedHawalaCase();
  }, [activeCaseData]);

  const topLead = previewDocket.top_lead || {
    name: 'Primary Lead',
    score: 96,
    phones_count: '6 MSISDNs',
    accounts_count: '4 Accounts',
    volume_routed: '₹ 1.84 Cr',
  };

  const secondaryLeads = (previewDocket.other_leads || []).slice(0, 4);
  const nodes = previewDocket.cytoscape?.nodes || previewDocket.graph?.nodes || [];
  const edges = previewDocket.cytoscape?.edges || previewDocket.graph?.edges || [];
  const overview = previewDocket.overview || {};
  const charts = previewDocket.charts || {};

  const primaryPhoneNode = nodes.find((n) => (n.data?.type || n.type) === 'Phone');
  const displayIdentifier =
    topLead.phone ||
    primaryPhoneNode?.data?.label ||
    topLead.phones_count ||
    'Verified Entity ID';

  const topScore = Math.min(100, Math.max(0, Math.round(Number(topLead.score || topLead.risk_score || 96))));
  const volumeText = formatInr(overview.total_money_volume_rs || previewDocket.metrics?.money_volume || 18450000);
  const totalCalls = overview.total_calls || 1842;

  const pinnedEntity = selectedNode || {
    label: topLead.name,
    type: 'Person',
    risk: topScore,
    phones: 3,
    accounts: 2,
    tags: [
      `· ${topLead.phones_count || '3 LINKED PHONES'}`,
      `· ${topLead.accounts_count || '2 BANK ACCOUNTS'}`,
      `· ${totalCalls} LOGGED EVENTS`,
    ],
  };

  const handleOpenDemoCase = async () => {
    if (openingDemo) return;
    setOpeningDemo(true);
    try {
      const caseId = await loadSampleHawalaCase();
      navigate(`/cases/${caseId || 'hawala_redsand_case'}`);
    } finally {
      setOpeningDemo(false);
    }
  };

  // GSAP + ScrollTrigger Pinned Story & Scroll Reveals
  useEffect(() => {
    const reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return undefined;

    if (lenis) {
      lenis.on('scroll', ScrollTrigger.update);
    }

    const ctx = gsap.context(() => {
      const isDesktop = window.innerWidth >= 1024;

      // 1. Top Scroll Progress Bar
      gsap.to('#scroll-progress', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: document.documentElement,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.3,
        },
      });

      // 2. Hero Entrance Stagger (visible on frame 0)
      gsap.from(['#hero-copy', '#hero-lead-card', '#hero-stats > div'], {
        y: 14,
        duration: 0.6,
        stagger: 0.06,
        ease: 'power2.out',
        clearProps: 'transform',
      });

      // 3. Pinned Scroll-Scrubbed Story (Desktop)
      if (isDesktop) {
        const stage = document.getElementById('pinned-story');
        const arcSection = document.getElementById('section-rank-arc');
        const heroCopy = document.getElementById('hero-copy');
        const heroStats = document.getElementById('hero-stats');
        const leadCard = document.getElementById('hero-lead-card');
        const arcCards = document.querySelectorAll('.arc-card');
        const arcLines = document.querySelectorAll('.arc-line');

        if (stage && arcSection && heroCopy && heroStats && leadCard) {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: stage,
              start: 'top top+=64',
              end: '+=1100',
              scrub: 1,
              pin: true,
              invalidateOnRefresh: true,
            },
          });

          tl.to([heroCopy, heroStats], { opacity: 0, y: -28, duration: 0.25, ease: 'power2.inOut' }, 0)
            .to(leadCard, { x: -340, y: 120, scale: 1.18, duration: 0.3, ease: 'power2.inOut' }, 0)
            .to(arcSection, { autoAlpha: 1, duration: 0.2, ease: 'power2.inOut' }, 0.12)
            .from(arcCards, { scale: 0.92, opacity: 0, stagger: 0.04, duration: 0.22, ease: 'power2.out' }, 0.14)
            .to(arcLines, { strokeDashoffset: 0, stagger: 0.03, duration: 0.25, ease: 'power2.inOut' }, 0.16)
            .to(arcSection, { autoAlpha: 0, duration: 0.22, ease: 'power2.inOut' }, 0.48)
            .to(leadCard, { opacity: 0, x: -640, scale: 0.9, duration: 0.28, ease: 'power2.inOut' }, 0.52);
        }
      }

      // 4. Linkage Graph Entrance Reveal
      gsap.from('#network-graph .glass-panel', {
        y: 18,
        duration: 0.65,
        ease: 'power2.out',
        clearProps: 'transform',
        scrollTrigger: { trigger: '#network-graph', start: 'top 85%', once: true },
      });

      // 5. Charts Stagger + Bars + Polyline Draw + Risk Fills
      gsap.from('#section-charts .chart-card', {
        y: 24,
        opacity: 0,
        duration: 0.65,
        stagger: 0.12,
        ease: 'power2.out',
        scrollTrigger: { trigger: '#section-charts', start: 'top 82%', once: true },
      });
      gsap.from('.money-bar', {
        scaleY: 0,
        transformOrigin: 'center 105px',
        duration: 0.7,
        stagger: 0.08,
        ease: 'power2.out',
        scrollTrigger: { trigger: '#section-charts', start: 'top 78%', once: true },
      });
      gsap.from('.call-poly', {
        strokeDashoffset: 320,
        duration: 0.9,
        ease: 'power2.inOut',
        scrollTrigger: { trigger: '#section-charts', start: 'top 78%', once: true },
      });
      gsap.from('.risk-fill', {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.75,
        stagger: 0.08,
        ease: 'power2.out',
        scrollTrigger: { trigger: '#section-charts', start: 'top 78%', once: true },
      });

      // 6. About UNITx Reveal
      gsap.from('#about span, #about p', {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.1,
        ease: 'power2.out',
        scrollTrigger: { trigger: '#about', start: 'top 85%', once: true },
      });
    }, rootRef);

    return () => {
      if (lenis) {
        lenis.off('scroll', ScrollTrigger.update);
      }
      ctx.revert();
    };
  }, [lenis]);

  // Dynamic Chart Metrics derived from previewDocket
  const moneyFlow = (charts.financial_flow || []).slice(0, 4);
  const maxMoney = Math.max(...moneyFlow.map((m) => Number(m.amount) || 1), 1);
  const riskEntries = [topLead, ...secondaryLeads].slice(0, 4);

  const timelineItems = selectedNode?.timeline?.length
    ? selectedNode.timeline
    : selectedNode?.neighbors?.slice(0, 3).map((nb) => `${nb.type}: ${nb.label}`) || [
        'Tower co-location burst recorded',
        'Multi-hop IMPS layering event',
      ];

  return (
    <div ref={rootRef} className="min-h-screen flex flex-col relative z-10">
      <Header isLanding={true} showBack={false} onOpenDemo={handleOpenDemoCase} />

      <main id="overview" className="flex-1">
        {/* PINNED SCROLL-SCRUBBED TIMELINE (SECTIONS A -> B) */}
        <div
          id="pinned-story"
          className="story-stage relative w-full lg:min-h-[calc(100vh-64px)] overflow-hidden"
        >
          {/* Section A: Hero 1 ("Predict" Hero — Dark Glass, No Blank Voids) */}
          <section
            id="section-hero-1"
            className="relative z-20 max-w-[1360px] mx-auto px-gutter-md md:px-gutter-xl pt-10 pb-12 lg:min-h-[calc(100vh-64px)] flex flex-col justify-between gap-gutter-lg"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
              {/* Left Copy Glass Panel (8 cols) */}
              <div
                id="hero-copy"
                className="lg:col-span-8 glass-panel rounded-sm p-gutter-lg md:p-gutter-xl flex flex-col justify-between gap-gutter-lg"
              >
                <div className="flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-gutter-sm border-b border-dark-outline pb-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <BrandShieldIcon className="w-5 h-5 text-saffron" />
                      <span className="font-mono text-label-mono uppercase text-saffron tabular-nums">
                        {(previewDocket.case_id || 'CASE-2026-409').toUpperCase().slice(0, 18)} · ACTIVE INQUIRY
                      </span>
                    </div>
                    <span className="font-mono text-label-mono text-dark-on-surface-variant hidden sm:inline">
                      UNITx INTELLIGENCE
                    </span>
                  </div>

                  <h1 className="font-display text-display-lg-mobile md:text-display-lg text-dark-on-surface text-balance">
                    Find the primary lead before the trail goes cold.
                  </h1>

                  <p className="font-body text-body-md text-dark-on-surface-variant max-w-xl text-pretty">
                    Upload FIR, call records and bank data. Get a ranked entity list with evidence.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-md border-t border-dark-outline">
                  <div className="flex flex-wrap items-center gap-gutter-md">
                    <button
                      type="button"
                      onClick={handleOpenDemoCase}
                      disabled={openingDemo}
                      className="inline-flex items-center justify-center gap-2 px-gutter-lg py-2.5 rounded bg-primary text-on-primary border border-primary text-label-lg transition-colors duration-state-change ease-state-change hover:bg-saffron hover:text-on-saffron hover:border-saffron focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron disabled:opacity-60"
                    >
                      {openingDemo && (
                        <span className="w-3.5 h-3.5 border-2 border-on-primary border-t-transparent rounded-sm animate-spin" />
                      )}
                      <span>{openingDemo ? 'Opening Demo...' : 'Open Demo Case'}</span>
                    </button>
                    <Link
                      to="/login#upload"
                      className="inline-flex items-center justify-center px-gutter-lg py-2.5 rounded bg-dark-surface/60 text-dark-on-surface border border-dark-outline text-label-lg transition-colors duration-state-change ease-state-change hover:border-saffron focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron"
                    >
                      <span>Upload Case File</span>
                    </Link>
                  </div>
                  <a
                    href="#network-graph"
                    className="font-mono text-label-mono text-dark-on-surface-variant hover:text-saffron transition-colors tabular-nums"
                  >
                    SCROLL TO TRACE NETWORK ↓
                  </a>
                </div>
              </div>

              {/* Right Column: Top Lead Glass Card + Live Telemetry Glass Panel (4 cols) */}
              <div className="lg:col-span-4 flex flex-col gap-gutter-md justify-between">
                <article
                  id="hero-lead-card"
                  className="glass-panel rounded-sm p-gutter-md flex items-center gap-gutter-md"
                >
                  <div className="w-24 h-28 shrink-0 bg-dark-surface border border-dark-outline flex items-center justify-center overflow-hidden">
                    <EntitySilhouette className="w-12 h-12 text-dark-on-surface-variant" />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                    <span className="inline-block self-start px-1.5 py-0.5 rounded-sm bg-risk font-mono text-label-mono uppercase text-on-risk tabular-nums">
                      TOP LEAD · {topScore}%
                    </span>
                    <h2 className="font-title text-title-md text-dark-on-surface truncate">
                      {topLead.name}
                    </h2>
                    <span className="font-mono text-data-mono text-dark-on-surface-variant tabular-nums truncate">
                      {displayIdentifier}
                    </span>
                    <div className="w-full h-1.5 bg-dark-surface overflow-hidden mt-1" aria-hidden="true">
                      <div className="h-full bg-risk" style={{ width: `${topScore}%` }} />
                    </div>
                  </div>
                </article>

                {/* Secondary Glass Telemetry Card */}
                <div className="glass-panel rounded-sm p-gutter-md flex flex-col gap-gutter-sm flex-1 justify-between">
                  <div className="flex items-center justify-between border-b border-dark-outline pb-gutter-xs">
                    <span className="font-mono text-label-mono uppercase text-dark-on-surface-variant">
                      CASE SNAPSHOT
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-label-mono text-dark-on-surface">
                      <span className="w-1.5 h-1.5 rounded-sm bg-ok" aria-hidden="true" />
                      LIVE DEMO
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-gutter-sm font-mono text-data-mono">
                    <div className="p-2.5 bg-dark-surface/70 border border-dark-outline rounded-sm">
                      <span className="block text-[11px] text-dark-on-surface-variant">ENTITIES</span>
                      <span className="text-dark-on-surface tabular-nums">
                        {nodes.length || overview.total_entities || 26} NODES
                      </span>
                    </div>
                    <div className="p-2.5 bg-dark-surface/70 border border-dark-outline rounded-sm">
                      <span className="block text-[11px] text-dark-on-surface-variant">CDR LOGS</span>
                      <span className="text-dark-on-surface tabular-nums">
                        {totalCalls} CALLS
                      </span>
                    </div>
                    <div className="p-2.5 bg-dark-surface/70 border border-dark-outline rounded-sm">
                      <span className="block text-[11px] text-dark-on-surface-variant">IMPS TRAIL</span>
                      <span className="text-dark-on-surface tabular-nums">{volumeText}</span>
                    </div>
                    <div className="p-2.5 bg-dark-surface/70 border border-dark-outline rounded-sm">
                      <span className="block text-[11px] text-dark-on-surface-variant">EVIDENCE</span>
                      <span className="text-saffron tabular-nums">
                        {(previewDocket.evidence_records || []).length || 7} FILES
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Under the fold: 3 Glass Stat Tiles */}
            <div id="hero-stats" className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="glass-panel rounded-sm p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-mono text-label-mono uppercase text-dark-on-surface-variant">
                  DATA INGESTION
                </span>
                <span className="font-mono text-data-mono text-dark-on-surface tabular-nums">
                  14 EVIDENCE TABLES (FIR · CDR · BANK)
                </span>
              </div>
              <div className="glass-panel rounded-sm p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-mono text-label-mono uppercase text-dark-on-surface-variant">
                  INTELLIGENCE OUTPUT
                </span>
                <span className="font-mono text-data-mono text-dark-on-surface tabular-nums">
                  7-SECTION CASE DOSSIER
                </span>
              </div>
              <div className="glass-panel rounded-sm p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-mono text-label-mono uppercase text-dark-on-surface-variant">
                  COURT ADMISSIBILITY
                </span>
                <span className="font-mono text-data-mono text-dark-on-surface tabular-nums">
                  SECTION 63 BSA PDF REPORT
                </span>
              </div>
            </div>
          </section>

          {/* Section B: Ranked Entity Arc (Scroll 0-30% on Desktop) */}
          <section
            id="section-rank-arc"
            className="hidden lg:flex absolute inset-0 z-10 pointer-events-none items-center justify-center invisible opacity-0"
          >
            <div className="relative w-[920px] h-[560px] flex items-center justify-center">
              <svg
                id="arc-lines"
                className="absolute inset-0 w-full h-full"
                viewBox="0 0 920 560"
                fill="none"
                aria-hidden="true"
              >
                <line className="arc-line" x1="460" y1="280" x2="150" y2="150" stroke="#6E94BC" strokeWidth="1" strokeDasharray="360" strokeDashoffset="360" />
                <line className="arc-line" x1="460" y1="280" x2="770" y2="150" stroke="#6E94BC" strokeWidth="1" strokeDasharray="360" strokeDashoffset="360" />
                <line className="arc-line" x1="460" y1="280" x2="170" y2="410" stroke="#4F7CAC" strokeWidth="1" strokeDasharray="360" strokeDashoffset="360" />
                <line className="arc-line" x1="460" y1="280" x2="750" y2="410" stroke="#3C6591" strokeWidth="1" strokeDasharray="360" strokeDashoffset="360" />
              </svg>

              {secondaryLeads.map((ld, i) => {
                const posClasses = [
                  'top-20 left-8',
                  'top-20 right-8',
                  'bottom-20 left-12',
                  'bottom-20 right-12',
                ];
                return (
                  <div
                    key={ld.id || i}
                    className={`arc-card absolute ${posClasses[i] || 'top-20 left-8'} w-52 glass-panel rounded-sm p-3 text-dark-on-surface`}
                  >
                    <span
                      className={`font-mono text-label-mono tabular-nums ${
                        i === 0 ? 'text-saffron' : 'text-dark-on-surface-variant'
                      }`}
                    >
                      RISK {Math.round(ld.score || 60)}%
                    </span>
                    <p className="font-body text-label-lg mt-1 truncate">{ld.name}</p>
                    <p className="font-mono text-data-mono text-dark-on-surface-variant mt-0.5 truncate">
                      {ld.role || 'Corroborated Entity'}
                    </p>
                  </div>
                );
              })}

              <div className="absolute bottom-2 inset-x-0 text-center">
                <span className="font-mono text-label-mono uppercase text-dark-on-surface-variant">
                  Ranked by evidence strength.
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Section D: Entity Linkage Graph */}
        <section id="network-graph" className="relative z-20 w-full border-t border-dark-outline py-gutter-xl">
          <div className="max-w-[1360px] mx-auto px-gutter-md md:px-gutter-xl">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm mb-gutter-md">
              <div>
                <span className="font-mono text-label-mono uppercase text-saffron">
                  NETWORK TOPOLOGY · {(previewDocket.title || 'SYNDICATE DOSSIER').toUpperCase()}
                </span>
                <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface">
                  Entity Linkage Graph
                </h2>
              </div>
              <span className="font-mono text-data-mono text-dark-on-surface-variant tabular-nums">
                CLICK NODE TO ISOLATE 2-HOP NEIGHBOURHOOD · ESC TO RESET
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 glass-panel rounded-sm overflow-hidden">
              {/* Left Pinned Focus Subject Glass Card */}
              <aside
                id="pinned-left-card"
                className="hidden lg:flex lg:col-span-2 border-r border-dark-outline bg-dark-surface/60 p-gutter-md flex-col justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-sm">
                  <span className="font-mono text-label-mono uppercase text-dark-on-surface-variant">
                    FOCUS SUBJECT
                  </span>
                  <div className="w-full aspect-[4/5] bg-dark-surface border border-dark-outline flex items-center justify-center">
                    <EntitySilhouette className="w-12 h-12 text-dark-on-surface-variant" />
                  </div>
                  <span className="inline-block self-start px-1.5 py-0.5 rounded-sm bg-risk font-mono text-label-mono text-on-risk tabular-nums">
                    RISK {Math.round(pinnedEntity.risk || 85)}%
                  </span>
                  <h3 className="font-title text-title-md text-dark-on-surface leading-snug break-words">
                    {pinnedEntity.label}
                  </h3>
                  <ul className="flex flex-col gap-1 font-mono text-data-mono text-dark-on-surface-variant">
                    {(pinnedEntity.tags || [
                      `· ${pinnedEntity.phones || 0} LINKED PHONES`,
                      `· ${pinnedEntity.accounts || 0} ACCOUNTS`,
                      `· ${(pinnedEntity.neighbors || []).length || 3} DIRECT LINKS`,
                    ]).map((t, idx) => (
                      <li key={idx} className="truncate">{t}</li>
                    ))}
                  </ul>
                </div>
                <span className="font-mono text-label-mono text-dark-on-surface-variant opacity-75">
                  PINNED DOSSIER
                </span>
              </aside>

              {/* Center Cytoscape Graph Canvas */}
              <div className="lg:col-span-7">
                <TacticalLinkageGraph
                  nodes={nodes}
                  edges={edges}
                  heightClass="h-[70vh] lg:h-[620px]"
                  showLegend={true}
                  showZoomControls={true}
                  searchPlaceholder="Search phone, IP, name..."
                  onSelectNode={(nd) => setSelectedNode(nd)}
                  onReset={() => setSelectedNode(null)}
                />
              </div>

              {/* Right Panel: Selected Node Details */}
              <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-dark-outline bg-dark-surface/60 p-gutter-lg flex flex-col justify-between gap-gutter-md">
                {!selectedNode ? (
                  <div className="flex flex-col gap-gutter-sm">
                    <span className="font-mono text-label-mono uppercase text-saffron">SELECTED NODE</span>
                    <p className="font-body text-body-md text-dark-on-surface">Click any node</p>
                    <p className="font-body text-body-sm text-dark-on-surface-variant">
                      Isolates 1st and 2nd degree connections and displays linked phones, accounts, and timeline.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-gutter-md">
                    <div className="border-b border-dark-outline pb-gutter-sm">
                      <span className="font-mono text-label-mono uppercase text-saffron">
                        {(selectedNode.type || 'ENTITY').toUpperCase()}
                      </span>
                      <h3 className="font-title text-title-md text-dark-on-surface mt-1 break-words">
                        {selectedNode.label}
                      </h3>
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded-sm bg-risk font-mono text-data-mono text-on-risk tabular-nums">
                        RISK {Math.round(selectedNode.risk || 50)}%
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-gutter-sm font-mono text-data-mono">
                      <div className="p-2 border border-dark-outline rounded-sm bg-dark-surface/60">
                        <span className="block text-[11px] text-dark-on-surface-variant">NEIGHBOURS</span>
                        <span className="text-dark-on-surface tabular-nums">
                          {selectedNode.neighbors?.length ?? 0}
                        </span>
                      </div>
                      <div className="p-2 border border-dark-outline rounded-sm bg-dark-surface/60">
                        <span className="block text-[11px] text-dark-on-surface-variant">LOCATION</span>
                        <span className="text-dark-on-surface truncate block">
                          {selectedNode.city || 'Verified'}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-mono text-label-mono uppercase text-dark-on-surface-variant">
                        CONNECTED VECTORS
                      </span>
                      <ul className="flex flex-col gap-1.5 font-mono text-[12px] text-dark-on-surface-variant border-l border-dark-outline pl-3">
                        {timelineItems.slice(0, 4).map((item, idx) => (
                          <li key={idx} className="truncate">{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                <div className="pt-gutter-sm border-t border-dark-outline">
                  <button
                    type="button"
                    onClick={handleOpenDemoCase}
                    className="font-mono text-label-mono uppercase text-saffron hover:underline"
                  >
                    Open Full Dossier →
                  </button>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* Section E: 3 Compact Supporting Glass Charts */}
        <section id="section-charts" className="border-t border-dark-outline py-section relative z-20">
          <div className="max-w-[1360px] mx-auto px-gutter-md md:px-gutter-xl">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm mb-gutter-lg">
              <div>
                <span className="font-mono text-label-mono uppercase text-saffron">
                  QUANTITATIVE SIGNALS
                </span>
                <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface mt-1">
                  Evidence Breakdown
                </h2>
              </div>
              <span className="font-mono text-label-mono text-dark-on-surface-variant tabular-nums">
                3 CORROBORATED STREAMS
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
              {/* Chart 1: Money Trail */}
              <article className="chart-card glass-panel rounded-sm p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-baseline justify-between">
                  <h3 className="font-title text-title-md text-dark-on-surface">Money Trail (INR)</h3>
                  <span className="font-mono text-label-mono text-saffron tabular-nums">
                    TOTAL {volumeText}
                  </span>
                </div>
                <svg viewBox="0 0 280 130" className="w-full h-36" role="img" aria-label="Money trail bar chart">
                  <line x1="32" y1="10" x2="32" y2="105" stroke="#1E3550" strokeWidth="1" />
                  <line x1="32" y1="105" x2="270" y2="105" stroke="#1E3550" strokeWidth="1" />
                  {(moneyFlow.length ? moneyFlow : [{ amount: 85 }, { amount: 53 }, { amount: 31 }, { amount: 17 }]).map((item, idx) => {
                    const barHeight = Math.max(14, Math.round(((Number(item.amount) || 1) / maxMoney) * 80));
                    const fills = ['#4F7CAC', '#6E94BC', '#3C6591', '#D9962B'];
                    const x = 52 + idx * 58;
                    const y = 105 - barHeight;
                    return (
                      <g key={idx}>
                        <rect
                          className="money-bar"
                          x={x}
                          y={y}
                          width={idx === 3 ? 24 : 36}
                          height={barHeight}
                          fill={fills[idx % fills.length]}
                        />
                        <text
                          x={x + (idx === 3 ? 12 : 18)}
                          y="120"
                          textAnchor="middle"
                          fill="#9FB0C2"
                          fontFamily="IBM Plex Mono"
                          fontSize="10"
                        >
                          {`L-${idx + 1}`}
                        </text>
                      </g>
                    );
                  })}
                </svg>
                <p className="text-body-sm text-dark-on-surface-variant">
                  Post-incident layering across staged accounts within rapid pass-through windows.
                </p>
              </article>

              {/* Chart 2: Call-Frequency Timeline */}
              <article className="chart-card glass-panel rounded-sm p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-baseline justify-between">
                  <h3 className="font-title text-title-md text-dark-on-surface">Call-Frequency Timeline</h3>
                  <span className="font-mono text-label-mono text-dark-on-surface-variant tabular-nums">
                    00:00–06:00
                  </span>
                </div>
                <svg viewBox="0 0 280 130" className="w-full h-36" role="img" aria-label="Call frequency line chart">
                  <line x1="20" y1="105" x2="270" y2="105" stroke="#1E3550" strokeWidth="1" />
                  <polyline
                    className="call-poly"
                    fill="none"
                    stroke="#6E94BC"
                    strokeWidth="2"
                    strokeDasharray="320"
                    points="25,95 65,88 105,65 145,22 185,34 225,78 265,92"
                  />
                  <circle cx="145" cy="22" r="3.5" fill="#D9962B" />
                  <text x="25" y="120" fill="#9FB0C2" fontFamily="IBM Plex Mono" fontSize="10">00h</text>
                  <text x="145" y="120" textAnchor="middle" fill="#F3F5F7" fontFamily="IBM Plex Mono" fontSize="10">
                    PEAK BURST
                  </text>
                  <text x="265" y="120" textAnchor="end" fill="#9FB0C2" fontFamily="IBM Plex Mono" fontSize="10">06h</text>
                </svg>
                <p className="text-body-sm text-dark-on-surface-variant">
                  Nocturnal CDR bursts detected across co-located cell tower sectors.
                </p>
              </article>

              {/* Chart 3: Entity Risk Index */}
              <article className="chart-card glass-panel rounded-sm p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-baseline justify-between">
                  <h3 className="font-title text-title-md text-dark-on-surface">Entity Risk Index</h3>
                  <span className="inline-block px-1.5 py-0.5 rounded-sm bg-risk font-mono text-label-mono text-on-risk tabular-nums">
                    TOP {topScore}%
                  </span>
                </div>
                <div className="flex flex-col gap-3 py-2 font-mono text-data-mono text-dark-on-surface">
                  {riskEntries.map((ent, idx) => {
                    const barColors = ['bg-risk', 'bg-primary', 'bg-node', 'bg-node-secondary'];
                    const score = Math.min(100, Math.max(5, Math.round(Number(ent.score || 40))));
                    return (
                      <div key={ent.id || idx} className="flex flex-col gap-1">
                        <div className="flex justify-between gap-2">
                          <span className="truncate">{ent.name}</span>
                          <span className="tabular-nums shrink-0">{score}%</span>
                        </div>
                        <div className="h-2 bg-dark-surface">
                          <div
                            className={`risk-fill h-full ${barColors[idx % barColors.length]}`}
                            style={{ width: `${score}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-body-sm text-dark-on-surface-variant">
                  Composite score weighted by CDR co-location, IMPS trails and shared IMEIs.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Section F: About */}
        <section id="about" className="border-t border-dark-outline py-section relative z-20">
          <div className="max-w-[1360px] mx-auto px-gutter-md md:px-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <span className="font-display text-display-lg-mobile md:text-display-lg tracking-tight text-dark-on-surface">
              UNITx
            </span>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Team behind Case Connect AI
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
