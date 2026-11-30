import { useEffect, useState, useRef } from 'react';
import {
  GitBranch,
  Plus,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  BookOpen,
  Trash2,
  X,
  ArrowRight
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';
import InkDropLoader from './InkDropLoader.jsx';

const RELATION_STYLES = {
  supports: { label: 'Supports', color: '#2A4D9B', dash: undefined },
  extends: { label: 'Extends', color: '#C9A227', dash: undefined },
  contradicts: { label: 'Contradicts', color: '#9E3B2E', dash: '6 4' },
  cites: { label: 'Cites', color: '#2B2118', dash: '2 3' }
};

function computeInitialPositions(nodes) {
  const cx = 420;
  const cy = 240;
  const r = Math.min(185, 110 + nodes.length * 16);
  const map = {};
  nodes.forEach((n, idx) => {
    const angle = (idx / Math.max(1, nodes.length)) * Math.PI * 2 - Math.PI / 2;
    map[n.id] = {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * (r * 0.72)
    };
  });
  return map;
}

export default function CitationGraphView() {
  const { user, openDocument } = useMarginaliaStore();

  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [positions, setPositions] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [draggingId, setDraggingId] = useState(null);

  const [linkOpen, setLinkOpen] = useState(false);
  const [sourceDocId, setSourceDocId] = useState('');
  const [targetDocId, setTargetDocId] = useState('');
  const [relationType, setRelationType] = useState('supports');
  const [linkNote, setLinkNote] = useState('');
  const [linkError, setLinkError] = useState(null);

  const svgRef = useRef(null);

  const loadGraph = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/citations/graph');
      setNodes(data.nodes || []);
      setEdges(data.edges || []);
      setPositions((prev) => {
        const init = computeInitialPositions(data.nodes || []);
        const merged = { ...init };
        for (const id of Object.keys(prev)) {
          if (merged[id]) merged[id] = prev[id];
        }
        return merged;
      });
      if (!selectedNodeId && data.nodes?.length > 0) {
        setSelectedNodeId(data.nodes[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraph();
  }, []);

  const canMutate = user && user.role !== 'guest';
  const canDeleteEdge = user && (user.role === 'owner' || user.role === 'reviewer');

  const handlePointerMove = (e) => {
    if (!draggingId || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * (840 / zoom);
    const y = ((e.clientY - rect.top) / rect.height) * (480 / zoom);
    setPositions((prev) => ({
      ...prev,
      [draggingId]: {
        x: Math.max(70, Math.min(770, x)),
        y: Math.max(55, Math.min(425, y))
      }
    }));
  };

  const handleCreateLink = async (e) => {
    e.preventDefault();
    setLinkError(null);
    try {
      await apiRequest('/citations', {
        method: 'POST',
        body: JSON.stringify({
          source_doc_id: Number(sourceDocId),
          target_doc_id: Number(targetDocId),
          relation_type: relationType,
          note: linkNote
        })
      });
      setLinkOpen(false);
      setLinkNote('');
      await loadGraph();
    } catch (err) {
      setLinkError(err.message);
    }
  };

  const handleDeleteEdge = async (edgeId) => {
    await apiRequest(`/citations/${edgeId}`, { method: 'DELETE' });
    await loadGraph();
  };

  if (loading) {
    return <InkDropLoader label="Mapping inter-manuscript citations…" />;
  }

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const incomingEdges = edges.filter((e) => e.target_doc_id === selectedNodeId);
  const outgoingEdges = edges.filter((e) => e.source_doc_id === selectedNodeId);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#7A6A55]/30 pb-4">
        <div>
          <p className="running-header text-xs">Codex Network</p>
          <h2 className="font-display text-3xl font-semibold text-[#2B2118] flex items-center gap-2">
            <GitBranch className="w-6 h-6 text-[#9E3B2E]" />
            <span>Inter-Paper Citation Graph</span>
          </h2>
          <p className="text-sm text-[#7A6A55] mt-1">
            Drag illuminated codex nodes to arrange the network. Click any volume to inspect its
            citations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-[#F7F0DE] border border-[#7A6A55]/35 rounded-sm p-0.5">
            <button
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              title="Zoom in"
              className="p-1.5 text-[#2B2118] hover:bg-[#EFE4CC] cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
              title="Zoom out"
              className="p-1.5 text-[#2B2118] hover:bg-[#EFE4CC] cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setZoom(1);
                setPositions(computeInitialPositions(nodes));
              }}
              title="Reset layout"
              className="p-1.5 text-[#2B2118] hover:bg-[#EFE4CC] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {canMutate && (
            <button
              onClick={() => {
                setSourceDocId(String(nodes[0]?.id || ''));
                setTargetDocId(String(nodes[1]?.id || ''));
                setLinkOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#9E3B2E] text-[#F7F0DE] font-display text-sm rounded-sm border border-[#C9A227]/60 hover:bg-[#822F24] cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#C9A227]" />
              <span>Link Citation</span>
            </button>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs font-display text-[#7A6A55] bg-[#F7F0DE]/80 px-4 py-2 border border-[#7A6A55]/25 rounded-sm">
        <span className="running-header text-[10px]">Relation Legend:</span>
        {Object.entries(RELATION_STYLES).map(([key, st]) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <svg width="24" height="8" aria-hidden="true">
              <line
                x1="0"
                y1="4"
                x2="24"
                y2="4"
                stroke={st.color}
                strokeWidth="2.2"
                strokeDasharray={st.dash}
              />
            </svg>
            <span className="text-[#2B2118] font-medium">{st.label}</span>
          </span>
        ))}
      </div>

      {/* Graph Canvas + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 vellum-card double-rule-border p-3 overflow-hidden">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${840 / zoom} ${480 / zoom}`}
            onPointerMove={handlePointerMove}
            onPointerUp={() => setDraggingId(null)}
            onPointerLeave={() => setDraggingId(null)}
            className="w-full h-[460px] select-none bg-[#EFE4CC]/40 rounded-sm"
          >
            <defs>
              {Object.entries(RELATION_STYLES).map(([key, st]) => (
                <marker
                  key={key}
                  id={`arrow-${key}`}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={st.color} />
                </marker>
              ))}
            </defs>

            {/* Curved Directional Edges */}
            {edges.map((edge) => {
              const p1 = positions[edge.source_doc_id];
              const p2 = positions[edge.target_doc_id];
              if (!p1 || !p2) return null;

              const st = RELATION_STYLES[edge.relation_type] || RELATION_STYLES.cites;
              const mx = (p1.x + p2.x) / 2;
              const my = (p1.y + p2.y) / 2;
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const dist = Math.hypot(dx, dy) || 1;
              // Offset perpendicular curve + trim endpoints so arrow sits outside node circle
              const cx = mx - (dy / dist) * 34;
              const cy = my + (dx / dist) * 34;
              const startX = p1.x + (dx / dist) * 44;
              const startY = p1.y + (dy / dist) * 34;
              const endX = p2.x - (dx / dist) * 48;
              const endY = p2.y - (dy / dist) * 38;

              return (
                <g key={edge.id}>
                  <path
                    d={`M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(
                      1
                    )}, ${endX.toFixed(1)} ${endY.toFixed(1)}`}
                    fill="none"
                    stroke={st.color}
                    strokeWidth="2.1"
                    strokeDasharray={st.dash}
                    markerEnd={`url(#arrow-${edge.relation_type})`}
                    opacity="0.88"
                  />
                </g>
              );
            })}

            {/* Illuminated Codex Nodes */}
            {nodes.map((node) => {
              const pos = positions[node.id];
              if (!pos) return null;
              const isSelected = node.id === selectedNodeId;
              const shortTitle =
                node.title.length > 26 ? `${node.title.slice(0, 24)}…` : node.title;

              return (
                <g
                  key={node.id}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId(node.id);
                    setDraggingId(node.id);
                  }}
                  className="cursor-grab active:cursor-grabbing"
                >
                  <rect
                    x="-76"
                    y="-34"
                    width="152"
                    height="68"
                    rx="4"
                    fill="#F7F0DE"
                    stroke={isSelected ? '#C9A227' : node.spine_color || '#2B2118'}
                    strokeWidth={isSelected ? 3 : 1.8}
                  />
                  {/* Spine Accent Bar */}
                  <rect
                    x="-76"
                    y="-34"
                    width="10"
                    height="68"
                    rx="2"
                    fill={node.spine_color || '#9E3B2E'}
                  />
                  <text
                    x="-58"
                    y="-10"
                    fontSize="11.5"
                    fontWeight="600"
                    fill="#2B2118"
                    fontFamily="EB Garamond, serif"
                  >
                    {shortTitle}
                  </text>
                  <text
                    x="-58"
                    y="9"
                    fontSize="9.5"
                    fill="#7A6A55"
                    fontFamily="Source Serif 4, serif"
                  >
                    {node.authors.split(',')[0]} • {node.year}
                  </text>
                  <text
                    x="-58"
                    y="24"
                    fontSize="9.5"
                    fill="#9E3B2E"
                    fontFamily="EB Garamond, serif"
                  >
                    {node.annotation_count} glosses • {node.reading_progress_pct}%
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Vellum Inspector Panel */}
        <aside className="lg:col-span-4 vellum-card double-rule-border p-5 space-y-4">
          {selectedNode ? (
            <>
              <div className="border-b border-[#7A6A55]/30 pb-3 space-y-1">
                <span className="running-header text-[10px]">Selected Volume</span>
                <h3 className="font-display text-xl font-semibold text-[#2B2118] leading-snug">
                  {selectedNode.title}
                </h3>
                <p className="text-xs italic text-[#7A6A55]">
                  {selectedNode.authors} ({selectedNode.year})
                </p>
              </div>

              <button
                onClick={() => openDocument(selectedNode.id)}
                className="w-full py-2 px-3 bg-[#2B2118] text-[#F7F0DE] font-display text-sm rounded-sm hover:bg-[#9E3B2E] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-[#C9A227]" />
                <span>Open in Reader</span>
              </button>

              <div className="space-y-2">
                <p className="running-header text-[10px]">
                  Outgoing Citations ({outgoingEdges.length})
                </p>
                {outgoingEdges.length === 0 ? (
                  <p className="text-xs italic text-[#7A6A55]">None recorded.</p>
                ) : (
                  outgoingEdges.map((edge) => (
                    <div
                      key={edge.id}
                      className="p-2.5 bg-[#EFE4CC]/70 border border-[#7A6A55]/25 rounded-sm text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-display font-semibold uppercase text-[10px]"
                          style={{ color: RELATION_STYLES[edge.relation_type]?.color }}
                        >
                          {edge.relation_type} <ArrowRight className="w-3 h-3 inline" />
                        </span>
                        {canDeleteEdge && (
                          <button
                            onClick={() => handleDeleteEdge(edge.id)}
                            className="text-[#7A6A55] hover:text-[#9E3B2E] cursor-pointer"
                            title="Remove citation"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <p className="font-display font-medium text-[#2B2118]">{edge.target_title}</p>
                      {edge.note && <p className="text-[11px] text-[#7A6A55] italic">{edge.note}</p>}
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <p className="running-header text-[10px]">
                  Incoming Citations ({incomingEdges.length})
                </p>
                {incomingEdges.length === 0 ? (
                  <p className="text-xs italic text-[#7A6A55]">None recorded.</p>
                ) : (
                  incomingEdges.map((edge) => (
                    <div
                      key={edge.id}
                      className="p-2.5 bg-[#EFE4CC]/70 border border-[#7A6A55]/25 rounded-sm text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-display font-semibold uppercase text-[10px]"
                          style={{ color: RELATION_STYLES[edge.relation_type]?.color }}
                        >
                          ← {edge.relation_type}
                        </span>
                        {canDeleteEdge && (
                          <button
                            onClick={() => handleDeleteEdge(edge.id)}
                            className="text-[#7A6A55] hover:text-[#9E3B2E] cursor-pointer"
                            title="Remove citation"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <p className="font-display font-medium text-[#2B2118]">{edge.source_title}</p>
                      {edge.note && <p className="text-[11px] text-[#7A6A55] italic">{edge.note}</p>}
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-[#7A6A55] italic">Select a node on the canvas.</p>
          )}
        </aside>
      </div>

      {/* Link Citation Modal */}
      {linkOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B2118]/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateLink}
            className="w-full max-w-md vellum-card double-rule-border p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#7A6A55]/25 pb-2">
              <h3 className="font-display text-xl font-semibold text-[#2B2118]">
                Link Inter-Paper Citation
              </h3>
              <button
                type="button"
                onClick={() => setLinkOpen(false)}
                className="text-[#7A6A55] hover:text-[#2B2118] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block running-header text-[10px] mb-1">Source Manuscript</label>
              <select
                value={sourceDocId}
                onChange={(e) => setSourceDocId(e.target.value)}
                className="w-full px-3 py-2 bg-[#EFE4CC] border border-[#7A6A55]/40 rounded-sm text-sm"
              >
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block running-header text-[10px] mb-1">Relation Type</label>
              <select
                value={relationType}
                onChange={(e) => setRelationType(e.target.value)}
                className="w-full px-3 py-2 bg-[#EFE4CC] border border-[#7A6A55]/40 rounded-sm text-sm"
              >
                <option value="supports">Supports</option>
                <option value="extends">Extends</option>
                <option value="contradicts">Contradicts</option>
                <option value="cites">Cites</option>
              </select>
            </div>

            <div>
              <label className="block running-header text-[10px] mb-1">Target Manuscript</label>
              <select
                value={targetDocId}
                onChange={(e) => setTargetDocId(e.target.value)}
                className="w-full px-3 py-2 bg-[#EFE4CC] border border-[#7A6A55]/40 rounded-sm text-sm"
              >
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block running-header text-[10px] mb-1">Provenance Note</label>
              <textarea
                rows={3}
                value={linkNote}
                onChange={(e) => setLinkNote(e.target.value)}
                placeholder="Explain how these manuscripts relate…"
                className="w-full p-2.5 bg-[#EFE4CC] border border-[#7A6A55]/40 rounded-sm text-sm"
              />
            </div>

            {linkError && <p className="text-xs text-[#9E3B2E]">{linkError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLinkOpen(false)}
                className="px-4 py-1.5 text-sm font-display text-[#7A6A55] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-[#9E3B2E] text-[#F7F0DE] text-sm font-display rounded-sm border border-[#C9A227]/60 cursor-pointer"
              >
                Inscribe Edge
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
