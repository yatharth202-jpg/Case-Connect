import React, { useEffect, useRef, useState, useCallback } from 'react';
import cytoscape from 'cytoscape';

export const TacticalLinkageGraph = ({
  nodes = [],
  edges = [],
  focusNodeId = null,
  heightClass = 'h-[70vh] lg:h-[520px]',
  showLegend = false,
  showZoomControls = true,
  searchPlaceholder = 'Search IP, phone, name...',
  onSelectNode = null,
  onReset = null,
}) => {
  const containerRef = useRef(null);
  const cyRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [tooltip, setTooltip] = useState({ visible: false, text: '', x: 0, y: 0 });

  const normalizeNodes = useCallback((rawNodes) => {
    return (rawNodes || []).map((n) => {
      const d = n.data || n;
      const type = d.type || d.node_type || 'Entity';
      return {
        group: 'nodes',
        data: {
          ...d,
          id: String(d.id),
          label: String(d.label || d.display_name || d.id),
          type,
          risk: Number(d.risk ?? d.score ?? d.props?.score ?? 50),
          phones: d.phones ?? d.props?.phones ?? 0,
          accounts: d.accounts ?? d.props?.accounts ?? 0,
          timeline: d.timeline || d.props?.timeline || [],
        },
      };
    });
  }, []);

  const normalizeEdges = useCallback((rawEdges, validIds) => {
    return (rawEdges || [])
      .map((e, idx) => {
        const d = e.data || e;
        return {
          group: 'edges',
          data: {
            ...d,
            id: String(d.id || `edge_${idx}_${d.source}_${d.target}`),
            source: String(d.source),
            target: String(d.target),
            label: String(d.label || d.edge_type || d.relationship_type || ''),
            weight: Number(d.weight ?? d.count ?? 2),
          },
        };
      })
      .filter((e) => validIds.has(e.data.source) && validIds.has(e.data.target));
  }, []);

  const isolateNode = useCallback(
    (node) => {
      const cy = cyRef.current;
      if (!cy || !node || !node.length) return;
      const hop2 = node.closedNeighborhood().closedNeighborhood();
      cy.elements().addClass('dimmed').removeClass('selected-node active-edge');
      hop2.removeClass('dimmed');
      hop2.edges().addClass('active-edge');
      node.addClass('selected-node');
      cy.animate({ fit: { eles: hop2, padding: 55 }, duration: 600 });

      if (onSelectNode) {
        const d = node.data();
        const neighbors = node
          .neighborhood('node')
          .map((nb) => ({ id: nb.id(), label: nb.data('label'), type: nb.data('type') }));
        onSelectNode({ ...d, neighbors });
      }
    },
    [onSelectNode]
  );

  const resetView = useCallback(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.elements().removeClass('dimmed selected-node active-edge');
    cy.animate({ fit: { eles: cy.elements(), padding: 40 }, duration: 600 });
    setSearchQuery('');
    if (onReset) onReset();
  }, [onReset]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const preparedNodes = normalizeNodes(nodes);
    const validIds = new Set(preparedNodes.map((n) => n.data.id));
    const preparedEdges = normalizeEdges(edges, validIds);

    if (cyRef.current) {
      cyRef.current.destroy();
      cyRef.current = null;
    }

    if (preparedNodes.length === 0) return;

    const cy = cytoscape({
      container,
      elements: [...preparedNodes, ...preparedEdges],
      textureOnViewport: true,
      hideEdgesOnViewport: true,
      minZoom: 0.35,
      maxZoom: 2.6,
      layout: {
        name: 'cose',
        animate: false,
        nodeRepulsion: 6500,
        idealEdgeLength: 95,
        padding: 40,
      },
      style: [
        {
          selector: 'node',
          style: {
            'background-color': (ele) => {
              const t = String(ele.data('type') || '').toLowerCase();
              if (t.includes('person')) return '#4F7CAC';
              if (t.includes('phone') || t === 'ip' || t.includes('device')) return '#6E94BC';
              if (t.includes('account') || t.includes('bank')) return '#3C6591';
              return '#4F7CAC';
            },
            shape: (ele) => {
              const t = String(ele.data('type') || '').toLowerCase();
              if (t.includes('person')) return 'ellipse';
              if (t.includes('phone')) return 'round-rectangle';
              if (t.includes('account') || t.includes('bank')) return 'diamond';
              if (t.includes('loc') || t.includes('tower')) return 'triangle';
              return 'hexagon';
            },
            width: (ele) => (String(ele.data('type') || '').toLowerCase().includes('person') ? 36 : 24),
            height: (ele) => (String(ele.data('type') || '').toLowerCase().includes('person') ? 36 : 24),
            label: 'data(label)',
            color: '#F3F5F7',
            'font-family': 'IBM Plex Mono, monospace',
            'font-size': 10,
            'text-valign': 'bottom',
            'text-margin-y': 6,
            'border-width': 1,
            'border-color': '#1E3550',
            'transition-property': 'opacity, border-color, border-width',
            'transition-duration': '400ms',
          },
        },
        {
          selector: 'edge',
          style: {
            width: (ele) => Math.max(1, Math.min(4, (ele.data('weight') || 1) * 0.55)),
            'line-color': '#27415C',
            'target-arrow-color': '#27415C',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.7,
            'curve-style': 'bezier',
            label: 'data(label)',
            'font-family': 'IBM Plex Mono, monospace',
            'font-size': 9,
            color: '#9FB0C2',
            'text-rotation': 'autorotate',
            'text-opacity': 0,
            'transition-property': 'opacity, line-color',
            'transition-duration': '400ms',
          },
        },
        {
          selector: 'node.selected-node',
          style: {
            'border-width': 2.5,
            'border-color': '#D9962B',
          },
        },
        {
          selector: '.dimmed',
          style: {
            opacity: 0.2,
            'text-opacity': 0,
          },
        },
        {
          selector: '.active-edge',
          style: {
            'line-color': '#4F7CAC',
            'target-arrow-color': '#4F7CAC',
            'text-opacity': 1,
          },
        },
      ],
    });

    cyRef.current = cy;

    cy.on('tap', 'node', (evt) => isolateNode(evt.target));
    cy.on('tap', (evt) => {
      if (evt.target === cy) resetView();
    });
    cy.on('zoom', () => {
      const z = cy.zoom();
      cy.nodes().style('text-opacity', z < 0.65 ? 0 : 1);
      cy.edges(':not(.active-edge)').style('text-opacity', z > 1.25 ? 0.85 : 0);
    });
    cy.on('mouseover', 'node', (evt) => {
      const pos = evt.renderedPosition;
      setTooltip({
        visible: true,
        text: `${evt.target.data('label')} (${evt.target.data('type')})`,
        x: pos.x + 12,
        y: pos.y - 12,
      });
    });
    cy.on('mouseout', 'node', () => {
      setTooltip((prev) => ({ ...prev, visible: false }));
    });

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [nodes, edges, normalizeNodes, normalizeEdges, isolateNode, resetView]);

  // Escape key resets graph isolation
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') resetView();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetView]);

  // External node jump (e.g. clicking secondary lead card)
  useEffect(() => {
    if (!focusNodeId || !cyRef.current) return;
    const cy = cyRef.current;
    let target = cy.getElementById(String(focusNodeId));
    if (!target || !target.length) {
      target = cy
        .nodes()
        .filter((n) =>
          (n.data('label') || '').toLowerCase().includes(String(focusNodeId).toLowerCase())
        )
        .first();
    }
    if (target && target.length) {
      isolateNode(target);
    }
  }, [focusNodeId, isolateNode]);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    const cy = cyRef.current;
    if (!cy) return;
    const q = val.trim().toLowerCase();
    if (!q) {
      resetView();
      return;
    }
    const matches = cy
      .nodes()
      .filter((n) => (n.data('label') || '').toLowerCase().includes(q));
    if (matches.length > 0) {
      isolateNode(matches[0]);
    }
  };

  return (
    <div className={`relative w-full ${heightClass} bg-dark-surface/90 overflow-hidden`}>
      {/* Top-Left Search + Optional Legend */}
      <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 max-w-[260px]">
        <input
          type="search"
          value={searchQuery}
          onChange={handleSearchChange}
          aria-label="Search graph nodes"
          placeholder={searchPlaceholder}
          className="w-full pl-3 pr-3 py-1.5 rounded-sm bg-dark-surface-container/90 border border-dark-outline font-mono text-data-mono text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-saffron focus-visible:ring-2 focus-visible:ring-saffron"
        />
        {showLegend && (
          <div className="glass-panel rounded-sm px-2.5 py-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-dark-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[5px] bg-node inline-block" />
              Person
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-node-secondary inline-block" />
              Phone
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rotate-45 bg-node-tertiary inline-block" />
              Account
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[9px] border-b-node inline-block" />
              Location
            </span>
          </div>
        )}
      </div>

      {/* Top-Right Controls */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1">
        {showZoomControls && (
          <>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => cyRef.current && cyRef.current.zoom(cyRef.current.zoom() * 1.2)}
              className="w-8 h-8 rounded-sm glass-panel text-dark-on-surface font-mono text-label-lg hover:border-saffron transition-colors"
            >
              +
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => cyRef.current && cyRef.current.zoom(cyRef.current.zoom() * 0.8)}
              className="w-8 h-8 rounded-sm glass-panel text-dark-on-surface font-mono text-label-lg hover:border-saffron transition-colors"
            >
              −
            </button>
          </>
        )}
        <button
          type="button"
          onClick={resetView}
          className="px-2.5 h-8 rounded-sm glass-panel text-dark-on-surface font-mono text-label-mono uppercase hover:border-saffron transition-colors"
        >
          Reset
        </button>
      </div>

      {/* Hover Tooltip */}
      {tooltip.visible && (
        <div
          className="absolute z-30 pointer-events-none px-2.5 py-1.5 rounded-sm glass-panel font-mono text-data-mono text-dark-on-surface"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          {tooltip.text}
        </div>
      )}

      {nodes.length === 0 ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center font-mono text-data-mono text-dark-on-surface-variant">
          No graph topology staged for this docket yet.
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-full" />
      )}
    </div>
  );
};

export default TacticalLinkageGraph;
