import { useEffect, useState } from 'react';
import { AlertTriangle, Scale, ArrowRight, RotateCcw } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';
import InkDropLoader from './InkDropLoader.jsx';
import WaxSealStamp from './WaxSealStamp.jsx';
import { toRoman } from '../utils/romanNumerals.js';

const VERDICT_LABELS = {
  open: 'Open Tension',
  empirical_refutation: 'Empirical Refutation',
  scope_boundary: 'Scope Boundary',
  resolved: 'Resolved'
};

export default function ContradictionsView() {
  const { user, openDocument } = useMarginaliaStore();

  const [contradictions, setContradictions] = useState([]);
  const [totalPapers, setTotalPapers] = useState(0);
  const [filter, setFilter] = useState('all'); // 'all' | 'open' | 'adjudicated'
  const [loading, setLoading] = useState(true);

  const loadContradictions = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/contradictions');
      setContradictions(data.contradictions || []);
      setTotalPapers(data.total_papers || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContradictions();
  }, []);

  const canAdjudicate = user && (user.role === 'owner' || user.role === 'reviewer');

  const handleAdjudicate = async (key, status) => {
    await apiRequest(`/contradictions/${encodeURIComponent(key)}/adjudicate`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    await loadContradictions();
  };

  if (loading) {
    return <InkDropLoader label="Scanning codices for scholarly tensions…" />;
  }

  const openCount = contradictions.filter((c) => c.adjudication_status === 'open').length;
  const adjudicatedCount = contradictions.length - openCount;

  const filtered = contradictions.filter((c) => {
    if (filter === 'open') return c.adjudication_status === 'open';
    if (filter === 'adjudicated') return c.adjudication_status !== 'open';
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header & Medieval Ledger Summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#7A6A55]/30 pb-5">
        <div>
          <p className="running-header text-xs">Disputation Ledger</p>
          <h2 className="font-display text-3xl font-semibold text-[#2B2118] flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-[#9E3B2E]" />
            <span>Contradictions &amp; Epistemic Tensions</span>
          </h2>
          <p className="text-sm text-[#7A6A55] mt-1">
            Cross-paper claims and counter-evidence surfaced from explicit citation edges and
            shared domain terminology.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 vellum-card px-4 py-2.5 border border-[#7A6A55]/35 rounded-sm text-xs font-display">
          <div>
            <span className="text-[#7A6A55]">Open Tensions: </span>
            <strong className="text-[#9E3B2E] text-sm">{openCount}</strong>
          </div>
          <span className="opacity-35">|</span>
          <div>
            <span className="text-[#7A6A55]">Adjudicated: </span>
            <strong className="text-[#2F5D46] text-sm">{adjudicatedCount}</strong>
          </div>
          <span className="opacity-35">|</span>
          <div>
            <span className="text-[#7A6A55]">Codices Checked: </span>
            <strong className="text-[#2B2118] text-sm">{totalPapers}</strong>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 bg-[#F7F0DE] p-1 rounded-sm border border-[#7A6A55]/30 w-fit">
        {[
          { id: 'all', label: `All (${contradictions.length})` },
          { id: 'open', label: `Open (${openCount})` },
          { id: 'adjudicated', label: `Adjudicated (${adjudicatedCount})` }
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1 text-xs font-display rounded-xs cursor-pointer transition-colors ${
              filter === f.id ? 'bg-[#2B2118] text-[#F7F0DE]' : 'text-[#7A6A55] hover:text-[#2B2118]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Disputation Cards */}
      {filtered.length === 0 ? (
        <div className="vellum-card double-rule-border p-8 text-center text-[#7A6A55] font-display italic">
          No contradictions match the current filter.
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map((item) => {
            const isAdjudicated = item.adjudication_status !== 'open';
            return (
              <div
                key={item.key}
                className="vellum-card double-rule-border p-5 sm:p-6 space-y-5 relative"
              >
                {/* Top Status Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#7A6A55]/25 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[11px] font-display font-semibold px-2.5 py-0.5 rounded-xs border ${
                        isAdjudicated
                          ? 'bg-[#2F5D46]/12 text-[#2F5D46] border-[#2F5D46]/40'
                          : 'bg-[#9E3B2E]/12 text-[#9E3B2E] border-[#9E3B2E]/40'
                      }`}
                    >
                      {VERDICT_LABELS[item.adjudication_status] || 'Open Tension'}
                    </span>
                    <span className="running-header text-[10px]">
                      {item.source === 'explicit_citation'
                        ? 'Explicit Contradiction Edge'
                        : 'Lexical Overlap Detection'}{' '}
                      • {item.confidence}% confidence
                    </span>
                  </div>

                  {isAdjudicated && (
                    <div className="flex items-center gap-2">
                      <WaxSealStamp
                        resolvedByName={item.adjudicator_name}
                        disabled={!canAdjudicate}
                        onToggle={() => handleAdjudicate(item.key, 'open')}
                      />
                    </div>
                  )}
                </div>

                {/* Side-by-Side Disputation */}
                <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 items-stretch">
                  {/* Left: Claim */}
                  <div className="lg:col-span-5 p-4 bg-[#EFE4CC]/65 border border-[#C9A227]/45 rounded-sm flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-display uppercase tracking-wider px-2 py-0.5 bg-[#C9A227]/20 text-[#8B6914] border border-[#C9A227]/50 rounded-xs font-semibold">
                          Claim • Folio {toRoman(item.claim.page_number)}
                        </span>
                        <span className="text-[11px] text-[#7A6A55] font-display">
                          {item.claim.authors} ({item.claim.year})
                        </span>
                      </div>
                      <h4 className="font-display font-semibold text-base text-[#2B2118]">
                        {item.claim.document_title}
                      </h4>
                      <blockquote className="text-sm italic text-[#2B2118]/90 border-l-2 border-[#C9A227] pl-3">
                        “{item.claim.quote_text}”
                      </blockquote>
                      <p className="font-gloss text-[18px] text-[#2B2118] leading-snug">
                        {item.claim.note_body}
                      </p>
                    </div>

                    <button
                      onClick={() => openDocument(item.claim.document_id, item.claim.page_number)}
                      className="self-start inline-flex items-center gap-1 text-xs font-display font-semibold text-[#2A4D9B] hover:underline cursor-pointer"
                    >
                      <span>Jump to Folio</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Center Divider */}
                  <div className="lg:col-span-1 flex flex-col items-center justify-center text-center py-2">
                    <div className="w-10 h-10 rounded-full bg-[#9E3B2E] text-[#F7F0DE] border-2 border-[#C9A227] flex items-center justify-center shadow-sm">
                      <Scale className="w-4 h-4" />
                    </div>
                    <span className="font-display italic text-xs text-[#9E3B2E] mt-1">vs.</span>
                  </div>

                  {/* Right: Counter-evidence */}
                  <div className="lg:col-span-5 p-4 bg-[#EFE4CC]/65 border border-[#9E3B2E]/40 rounded-sm flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-display uppercase tracking-wider px-2 py-0.5 bg-[#9E3B2E]/15 text-[#9E3B2E] border border-[#9E3B2E]/45 rounded-xs font-semibold">
                          Counter-evidence • Folio {toRoman(item.counter.page_number)}
                        </span>
                        <span className="text-[11px] text-[#7A6A55] font-display">
                          {item.counter.authors} ({item.counter.year})
                        </span>
                      </div>
                      <h4 className="font-display font-semibold text-base text-[#2B2118]">
                        {item.counter.document_title}
                      </h4>
                      <blockquote className="text-sm italic text-[#2B2118]/90 border-l-2 border-[#9E3B2E] pl-3">
                        “{item.counter.quote_text}”
                      </blockquote>
                      <p className="font-gloss text-[18px] text-[#2B2118] leading-snug">
                        {item.counter.note_body}
                      </p>
                    </div>

                    <button
                      onClick={() => openDocument(item.counter.document_id, item.counter.page_number)}
                      className="self-start inline-flex items-center gap-1 text-xs font-display font-semibold text-[#9E3B2E] hover:underline cursor-pointer"
                    >
                      <span>Jump to Folio</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Conflict Summary & Adjudication Controls */}
                <div className="pt-3 border-t border-[#7A6A55]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-[#7A6A55] italic max-w-2xl">{item.summary}</p>

                  {canAdjudicate ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="running-header text-[10px] mr-1">Adjudicate:</span>
                      {[
                        { id: 'empirical_refutation', label: 'Empirical Refutation' },
                        { id: 'scope_boundary', label: 'Scope Boundary' },
                        { id: 'resolved', label: 'Resolved' }
                      ].map((v) => (
                        <button
                          key={v.id}
                          onClick={() => handleAdjudicate(item.key, v.id)}
                          className={`px-2.5 py-1 text-xs font-display rounded-sm border cursor-pointer transition-colors ${
                            item.adjudication_status === v.id
                              ? 'bg-[#2B2118] text-[#F7F0DE] border-[#C9A227]'
                              : 'bg-[#EFE4CC] text-[#2B2118] border-[#7A6A55]/35 hover:border-[#9E3B2E]'
                          }`}
                        >
                          {v.label}
                        </button>
                      ))}
                      {isAdjudicated && (
                        <button
                          onClick={() => handleAdjudicate(item.key, 'open')}
                          title="Reopen tension"
                          className="p-1 text-[#7A6A55] hover:text-[#9E3B2E] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] italic text-[#7A6A55]">
                      Switch to Owner or Reviewer to adjudicate
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
