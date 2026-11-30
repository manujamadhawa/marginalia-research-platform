import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  Plus,
  Clock,
  FileText,
  MessageSquare,
  CheckCircle2,
  Bookmark,
  Sparkles,
  Lock
} from 'lucide-react';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';

const FILTERS = [
  { id: 'all', label: 'All Volumes' },
  { id: 'reading', label: 'Reading' },
  { id: 'unread', label: 'Unread' },
  { id: 'completed', label: 'Completed' }
];

const STATUS_BADGE = {
  reading: { label: 'In Progress', color: 'bg-[#2A4D9B]/15 text-[#2A4D9B] border-[#2A4D9B]/30' },
  unread: { label: 'Unopened', color: 'bg-[#9E3B2E]/15 text-[#9E3B2E] border-[#9E3B2E]/30' },
  completed: { label: 'Completed', color: 'bg-[#2F5D46]/15 text-[#2F5D46] border-[#2F5D46]/30' }
};

export default function ScriptoriumDashboard() {
  const {
    user,
    documents,
    readingDebt,
    statusFilter,
    setStatusFilter,
    openDocument,
    setIngestOpen,
    loadingDocs
  } = useMarginaliaStore();

  const [hoveredId, setHoveredId] = useState(null);

  const canIngest = user?.permissions?.includes('ingest');

  const filteredDocs = documents.filter((doc) =>
    statusFilter === 'all' ? true : doc.status === statusFilter
  );

  const activePreviewDoc =
    filteredDocs.find((d) => d.id === hoveredId) || filteredDocs[0] || null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Scriptorium Banner & Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#7A6A55]/30 pb-5">
        <div>
          <p className="running-header text-xs mb-1">
            AI &amp; Distributed Scholarship Reading Circle
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#2B2118]">
            The Scriptorium Codex
          </h2>
          <p className="text-sm text-[#7A6A55] mt-1 max-w-2xl">
            Hover over a bound volume on the oak shelf to inspect its margin glosses and silk
            bookmark, or open a manuscript to begin reading.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {canIngest ? (
            <button
              onClick={() => setIngestOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#9E3B2E] text-[#F7F0DE] font-display text-sm font-medium rounded-sm border border-[#C9A227]/60 shadow-sm hover:bg-[#822F24] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#C9A227]" />
              <span>Ingest Manuscript (PDF / Text)</span>
            </button>
          ) : (
            <div
              title="Switch to Owner or Reader role to ingest new manuscripts"
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#EFE4CC] text-[#7A6A55] font-display text-xs rounded-sm border border-[#7A6A55]/35"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Ingest restricted ({user?.role})</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Layout: Oak Bookshelf (left/center) + Reading Debt Ledger (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Oak Bookshelf & Vellum Preview */}
        <div className="lg:col-span-8 space-y-6">
          {/* Quick Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 bg-[#F7F0DE] p-1 rounded-sm border border-[#7A6A55]/30">
              {FILTERS.map((f) => {
                const active = statusFilter === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-3 py-1 text-xs font-display rounded-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2B2118] text-[#F7F0DE]'
                        : 'text-[#7A6A55] hover:text-[#2B2118]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
            <span className="text-xs text-[#7A6A55] font-display italic">
              Showing {filteredDocs.length} of {documents.length} volumes
            </span>
          </div>

          {/* Oak Bookshelf */}
          <div className="relative pt-8 pb-2 px-6 rounded-sm bg-gradient-to-b from-[#E6D7B8]/60 to-[#D8C39C]/50 border border-[#7A6A55]/35 shadow-inner">
            {loadingDocs ? (
              <div className="h-64 flex items-center justify-center text-[#7A6A55] font-display italic">
                Unrolling manuscripts from the archive…
              </div>
            ) : filteredDocs.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center text-[#7A6A55]">
                <BookOpen className="w-8 h-8 mb-2 opacity-60" />
                <p className="font-display text-lg">No volumes match this filter.</p>
              </div>
            ) : (
              <div className="flex items-end gap-4 sm:gap-6 overflow-x-auto pb-1 pt-4 min-h-[280px]">
                {filteredDocs.map((doc, index) => {
                  const isHovered = hoveredId === doc.id;
                  const heightPx = 232 + ((index % 3) * 14);
                  // Silk ribbon length: 24px (0%) to 108px (100%)
                  const ribbonPx = 22 + Math.round((doc.reading_progress_pct / 100) * 86);

                  return (
                    <motion.div
                      key={doc.id}
                      onHoverStart={() => setHoveredId(doc.id)}
                      onClick={() => openDocument(doc.id)}
                      animate={{
                        y: isHovered ? -14 : 0,
                        scale: isHovered ? 1.03 : 1
                      }}
                      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                      style={{
                        backgroundColor: doc.spine_color || '#9E3B2E',
                        height: `${heightPx}px`
                      }}
                      className="relative w-20 sm:w-24 shrink-0 rounded-t-sm cursor-pointer book-spine-texture border border-[#2B2118]/40 shadow-lg flex flex-col justify-between p-2.5 select-none group"
                    >
                      {/* Top Gilt Bands */}
                      <div className="space-y-1">
                        <div className="h-0.5 w-full bg-[#C9A227]/75" />
                        <div className="h-px w-full bg-[#C9A227]/45" />
                      </div>

                      {/* Vertical Spine Title & Author */}
                      <div className="flex-1 flex items-center justify-center overflow-hidden my-1">
                        <div
                          className="text-center text-[#F7F0DE] font-display leading-tight"
                          style={{
                            writingMode: 'vertical-rl',
                            transform: 'rotate(180deg)',
                            maxHeight: `${heightPx - 76}px`
                          }}
                        >
                          <div className="text-[12px] sm:text-[13px] font-semibold tracking-wide text-[#F7E8B5] line-clamp-2">
                            {doc.title}
                          </div>
                          <div className="text-[10px] text-[#F7F0DE]/80 mt-1">
                            {doc.authors.split(',')[0]} • {doc.year}
                          </div>
                        </div>
                      </div>

                      {/* Annotation Count Badge & Bottom Gilt Band */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-center">
                          <span
                            title={`${doc.annotation_count || 0} margin annotations`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#2B2118]/65 border border-[#C9A227]/55 text-[10px] text-[#F7E8B5] font-display"
                          >
                            <MessageSquare className="w-2.5 h-2.5 text-[#C9A227]" />
                            {doc.annotation_count || 0}
                          </span>
                        </div>
                        <div className="h-0.5 w-full bg-[#C9A227]/75" />
                      </div>

                      {/* Hanging Silk Bookmark Ribbon */}
                      <div
                        className="absolute -bottom-1 right-2.5 w-3.5 transition-all duration-300 pointer-events-none z-10"
                        style={{ height: `${ribbonPx}px` }}
                        title={`${doc.reading_progress_pct}% read`}
                      >
                        <div
                          className="w-full h-full bg-gradient-to-b from-[#C9A227] via-[#B48A1E] to-[#8C6812] shadow-md"
                          style={{
                            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 84%, 0 100%)'
                          }}
                        />
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Tactile Oak Shelf Plank */}
            <div className="oak-shelf-plank h-6 -mx-6 mt-1 rounded-b-sm relative">
              <div className="absolute inset-x-6 top-1 h-px bg-[#C9A227]/20" />
            </div>
          </div>

          {/* Vellum Hover Preview Card */}
          <AnimatePresence mode="wait">
            {activePreviewDoc && (
              <motion.div
                key={activePreviewDoc.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="vellum-card double-rule-border p-5 sm:p-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-display px-2 py-0.5 rounded-sm border ${
                          STATUS_BADGE[activePreviewDoc.status]?.color || STATUS_BADGE.unread.color
                        }`}
                      >
                        {STATUS_BADGE[activePreviewDoc.status]?.label || 'Unread'}
                      </span>
                      <span className="running-header text-[11px]">
                        {activePreviewDoc.venue} • {activePreviewDoc.year}
                      </span>
                    </div>

                    <h3 className="font-display text-2xl font-semibold text-[#2B2118] leading-snug">
                      {activePreviewDoc.title}
                    </h3>
                    <p className="text-sm text-[#7A6A55] font-display italic">
                      {activePreviewDoc.authors}
                    </p>

                    {activePreviewDoc.excerpt && (
                      <p className="text-sm text-[#2B2118]/85 leading-relaxed line-clamp-3 border-l-2 border-[#C9A227]/60 pl-3 mt-2">
                        {activePreviewDoc.excerpt}
                      </p>
                    )}

                    {/* Annotation Breakdown & Progress */}
                    <div className="flex flex-wrap items-center gap-4 pt-3 text-xs text-[#7A6A55]">
                      <span className="inline-flex items-center gap-1">
                        <Bookmark className="w-3.5 h-3.5 text-[#C9A227]" />
                        <strong className="text-[#2B2118]">
                          {activePreviewDoc.reading_progress_pct}%
                        </strong>{' '}
                        (Page {activePreviewDoc.current_page} of {activePreviewDoc.total_pages})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#9E3B2E]" />
                        ~{activePreviewDoc.estimated_minutes} min
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#2A4D9B]" />
                        <span>{activePreviewDoc.question_count || 0} Q</span>
                        <span>•</span>
                        <span>{activePreviewDoc.claim_count || 0} Claim</span>
                        <span>•</span>
                        <span>{activePreviewDoc.counter_count || 0} Counter</span>
                        <span>•</span>
                        <span>{activePreviewDoc.method_count || 0} Method</span>
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => openDocument(activePreviewDoc.id)}
                    className="shrink-0 px-4 py-2.5 bg-[#2B2118] text-[#F7F0DE] font-display text-sm rounded-sm hover:bg-[#9E3B2E] transition-colors inline-flex items-center gap-2 cursor-pointer self-start"
                  >
                    <BookOpen className="w-4 h-4 text-[#C9A227]" />
                    <span>Open Manuscript</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Reading Debt Tracker (Medieval Ledger Card) */}
        <aside className="lg:col-span-4 vellum-card double-rule-border p-6 space-y-5">
          <div className="border-b border-[#7A6A55]/30 pb-3 flex items-center justify-between">
            <div>
              <p className="running-header text-[10px]">Codex Ledger</p>
              <h3 className="font-display text-2xl font-semibold text-[#2B2118]">
                Reading Debt Tracker
              </h3>
            </div>
            <FileText className="w-5 h-5 text-[#9E3B2E]" />
          </div>

          {readingDebt ? (
            <>
              {/* Completion Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-display">
                  <span className="text-[#7A6A55]">Circle Completion Ratio</span>
                  <span className="font-semibold text-[#2B2118]">
                    {readingDebt.completion_ratio_pct}%
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[#EFE4CC] rounded-full overflow-hidden border border-[#7A6A55]/30">
                  <div
                    className="h-full bg-gradient-to-r from-[#9E3B2E] to-[#C9A227] transition-all duration-500"
                    style={{ width: `${readingDebt.completion_ratio_pct}%` }}
                  />
                </div>
              </div>

              {/* Ledger Rows */}
              <dl className="divide-y divide-[#7A6A55]/20 text-sm">
                <div className="py-2.5 flex items-center justify-between">
                  <dt className="text-[#7A6A55] font-display">Unread Pages Remaining</dt>
                  <dd className="font-semibold text-[#9E3B2E] font-display text-lg">
                    {readingDebt.unread_pages}{' '}
                    <span className="text-xs font-normal text-[#7A6A55]">
                      / {readingDebt.total_pages} pp.
                    </span>
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <dt className="text-[#7A6A55] font-display">Estimated Reading Debt</dt>
                  <dd className="font-semibold text-[#2B2118] font-display text-lg">
                    {readingDebt.estimated_hours_remaining} hrs{' '}
                    <span className="text-xs font-normal text-[#7A6A55]">
                      ({readingDebt.estimated_minutes_remaining}m)
                    </span>
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <dt className="text-[#7A6A55] font-display">Manuscripts in Progress</dt>
                  <dd className="font-semibold text-[#2A4D9B] font-display text-lg">
                    {readingDebt.papers_in_progress}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <dt className="text-[#7A6A55] font-display">Completed Volumes</dt>
                  <dd className="font-semibold text-[#2F5D46] font-display text-lg inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    {readingDebt.papers_completed}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <dt className="text-[#7A6A55] font-display">Weekly Scholarly Pace</dt>
                  <dd className="font-semibold text-[#2B2118] font-display">
                    {readingDebt.weekly_pace_pages} pp./wk
                  </dd>
                </div>
              </dl>

              <div className="p-3 bg-[#EFE4CC]/80 border border-[#7A6A55]/25 rounded-sm text-xs text-[#7A6A55] font-display italic leading-relaxed">
                “Nulla dies sine linea” — Keep your silk bookmark moving to reduce the circle’s
                shared reading debt.
              </div>
            </>
          ) : (
            <p className="text-sm text-[#7A6A55] italic">Calculating ledger…</p>
          )}
        </aside>
      </div>
    </div>
  );
}
