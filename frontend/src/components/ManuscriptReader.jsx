import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Feather,
  Keyboard,
  X
} from 'lucide-react';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';
import { toRoman, getCatchword } from '../utils/romanNumerals.js';
import PassageHighlighter from './PassageHighlighter.jsx';
import MarginNoteCard from './MarginNoteCard.jsx';
import MarginComposer from './MarginComposer.jsx';
import InkConnectors from './InkConnectors.jsx';
import InkDropLoader from './InkDropLoader.jsx';
import ReadingCircleBar from './ReadingCircleBar.jsx';
import AccessibilityPopover from './AccessibilityPopover.jsx';

export default function ManuscriptReader() {
  const {
    user,
    selectedDoc,
    selectedPassages,
    selectedAnnotations,
    activeAnnotationId,
    setActiveAnnotationId,
    loadingReader,
    setActiveTab,
    updateDocumentProgress,
    documents,
    openDocument,
    reducedMotion,
    marginWidth
  } = useMarginaliaStore();

  const [activePageIdx, setActivePageIdx] = useState(0);
  const [pageDirection, setPageDirection] = useState(1);
  const [selection, setSelection] = useState(null);
  const [composerSide, setComposerSide] = useState('right');
  const [tabletMargin, setTabletMargin] = useState('right'); // 'left' | 'right'
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [hoveredAnnotationId, setHoveredAnnotationId] = useState(null);
  const [layoutTick, setLayoutTick] = useState(0);
  const [circleParticipants, setCircleParticipants] = useState([]);

  const gridRef = useRef(null);

  const bumpLayout = useCallback(() => {
    setTimeout(() => setLayoutTick((t) => t + 1), 60);
  }, []);

  useEffect(() => {
    if (selectedDoc && selectedPassages.length > 0) {
      const targetIdx = Math.max(
        0,
        selectedPassages.findIndex((p) => p.page_number === selectedDoc.current_page)
      );
      setActivePageIdx(targetIdx >= 0 ? targetIdx : 0);
      setSelection(null);
      setActiveAnnotationId(null);
      setHoveredAnnotationId(null);
      bumpLayout();
    }
  }, [selectedDoc?.id]);

  const goToPage = useCallback(
    (idx) => {
      if (!selectedDoc || idx < 0 || idx >= selectedPassages.length) return;
      setPageDirection(idx >= activePageIdx ? 1 : -1);
      setActivePageIdx(idx);
      setSelection(null);
      setActiveAnnotationId(null);
      setHoveredAnnotationId(null);
      const nextP = selectedPassages[idx];
      const pct = Math.round(((idx + 1) / selectedPassages.length) * 100);
      updateDocumentProgress(selectedDoc.id, {
        current_page: nextP.page_number,
        reading_progress_pct: Math.max(selectedDoc.reading_progress_pct, pct)
      });
      bumpLayout();
    },
    [selectedDoc, selectedPassages, activePageIdx, updateDocumentProgress, setActiveAnnotationId, bumpLayout]
  );

  // Global Reader Keyboard Shortcuts (ArrowLeft / ArrowRight / Escape)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const inInput = tag === 'TEXTAREA' || tag === 'INPUT';
      if (e.key === 'Escape') {
        setSelection(null);
        setActiveAnnotationId(null);
        setMobileSheetOpen(false);
        return;
      }
      if (inInput) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToPage(activePageIdx - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToPage(activePageIdx + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePageIdx, goToPage, setActiveAnnotationId]);

  const handleSyncNavigate = useCallback(
    (targetPageNum, scrollRatio = 0) => {
      const idx = selectedPassages.findIndex((p) => p.page_number === Number(targetPageNum));
      if (idx >= 0 && idx !== activePageIdx) {
        goToPage(idx);
      }
      if (scrollRatio > 0) {
        window.scrollTo({
          top: Math.round(document.documentElement.scrollHeight * scrollRatio),
          behavior: reducedMotion ? 'auto' : 'smooth'
        });
      }
    },
    [selectedPassages, activePageIdx, goToPage, reducedMotion]
  );

  if (loadingReader) {
    return <InkDropLoader label="Unrolling illuminated folio…" />;
  }

  if (!selectedDoc) {
    return (
      <div className="max-w-3xl mx-auto my-12 p-8 vellum-card double-rule-border text-center space-y-4">
        <h2 className="font-display text-3xl text-[#2B2118]">Select a Manuscript to Read</h2>
        <p className="text-sm text-[#7A6A55]">
          Choose any volume from the Scriptorium oak shelf or pick one below to enter the
          3-column manuscript reader.
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          {documents.map((doc) => (
            <button
              key={doc.id}
              onClick={() => openDocument(doc.id)}
              className="px-4 py-2 bg-[#EFE4CC] hover:bg-[#2B2118] hover:text-[#F7F0DE] border border-[#7A6A55]/40 rounded-sm text-sm font-display transition-colors cursor-pointer"
            >
              {doc.title}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const passage = selectedPassages[activePageIdx] || selectedPassages[0];
  const nextPassage = selectedPassages[activePageIdx + 1] || null;
  const catchword = getCatchword(nextPassage);

  const pageAnnotations = passage
    ? selectedAnnotations.filter((a) => a.passage_id === passage.id)
    : [];

  const leftAnnotations = pageAnnotations.filter(
    (a) => a.side === 'left' && (!user || a.author_id === user.id)
  );
  const rightAnnotations = pageAnnotations.filter((a) => a.side === 'right');

  const handleTextSelection = (sel) => {
    setSelection(sel);
    setMobileSheetOpen(true);
    bumpLayout();
  };

  const handleSelectHighlight = (ann) => {
    setActiveAnnotationId(ann.id);
    if (ann.side === 'left') setTabletMargin('left');
    else setTabletMargin('right');
    setMobileSheetOpen(true);
  };

  const activeMobileAnnotation =
    pageAnnotations.find((a) => a.id === activeAnnotationId) || pageAnnotations[0] || null;

  const marginColClass =
    marginWidth === 'compact'
      ? 'lg:col-span-2'
      : marginWidth === 'wide'
      ? 'lg:col-span-4'
      : 'lg:col-span-3';

  const centerColClass =
    marginWidth === 'compact'
      ? 'lg:col-span-8'
      : marginWidth === 'wide'
      ? 'lg:col-span-4'
      : 'lg:col-span-6';

  const peerReadersOnPassage = circleParticipants.filter(
    (p) => p.userId !== user?.id && (p.focusPassageId === passage?.id || p.currentPage === passage?.page_number)
  );

  return (
    <div className={`max-w-[1440px] mx-auto px-3 sm:px-6 py-6 space-y-5 ${reducedMotion ? 'reduced-motion' : ''}`}>
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => setActiveTab('scriptorium')}
          className="inline-flex items-center gap-1.5 text-sm font-display text-[#7A6A55] hover:text-[#9E3B2E] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Scriptorium</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 text-xs font-display text-[#7A6A55]">
          <ReadingCircleBar
            documentId={selectedDoc.id}
            currentPage={passage?.page_number || 1}
            currentPassageId={passage?.id}
            totalPages={selectedPassages.length}
            onSyncNavigate={handleSyncNavigate}
            onPeerPresenceChange={setCircleParticipants}
          />
          <AccessibilityPopover onLayoutChange={bumpLayout} />
          <span
            title="Note types: Q (Question), C (Claim), E (Counter-evidence), M (Method) — or Alt+key while typing. Arrow keys turn folios."
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#EFE4CC]/90 border border-[#7A6A55]/30 rounded-sm"
          >
            <Keyboard className="w-3.5 h-3.5 text-[#2A4D9B]" />
            <span>Q · C · E · M</span>
            <span className="opacity-45">|</span>
            <span>← / → Folio</span>
          </span>
          <span className="px-2.5 py-1 bg-[#EFE4CC] border border-[#7A6A55]/30 rounded-sm">
            <strong className="text-[#2B2118]">{selectedDoc.reading_progress_pct}%</strong>
          </span>
        </div>
      </div>

      {/* Top "Table of Contents Ribbon" Bookmark */}
      <div className="vellum-card border border-[#7A6A55]/35 rounded-sm px-3 py-2 flex items-center gap-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0 pr-2 border-r border-[#7A6A55]/30 text-xs running-header">
          <Bookmark className="w-3.5 h-3.5 text-[#C9A227] fill-[#C9A227]/40" />
          <span>Folios</span>
        </div>
        <div className="flex items-center gap-1.5">
          {selectedPassages.map((p, idx) => {
            const isCurrent = idx === activePageIdx;
            const countOnPage = selectedAnnotations.filter((a) => a.passage_id === p.id).length;
            return (
              <button
                key={p.id}
                onClick={() => goToPage(idx)}
                className={`shrink-0 px-3 py-1 rounded-xs text-xs font-display transition-all flex items-center gap-1.5 cursor-pointer ${
                  isCurrent
                    ? 'bg-[#9E3B2E] text-[#F7F0DE] border border-[#C9A227] shadow-xs'
                    : 'bg-[#EFE4CC]/70 text-[#2B2118] hover:bg-[#EFE4CC] border border-[#7A6A55]/25'
                }`}
              >
                <span className="font-semibold">{toRoman(p.page_number)}.</span>
                <span className="max-w-[170px] truncate">
                  {p.section_title || `Page ${p.page_number}`}
                </span>
                {countOnPage > 0 && (
                  <span
                    className={`text-[10px] px-1 rounded-full ${
                      isCurrent ? 'bg-[#C9A227] text-[#2B2118]' : 'bg-[#2B2118]/10 text-[#7A6A55]'
                    }`}
                  >
                    {countOnPage}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tablet Margin Toggle (md only) */}
      <div className="hidden md:flex lg:hidden items-center justify-end gap-2">
        <span className="running-header text-[11px]">Active Margin:</span>
        <div className="inline-flex bg-[#EFE4CC] p-0.5 rounded-sm border border-[#7A6A55]/35">
          <button
            onClick={() => setTabletMargin('left')}
            className={`px-3 py-1 text-xs font-display rounded-xs cursor-pointer ${
              tabletMargin === 'left' ? 'bg-[#2B2118] text-[#F7F0DE]' : 'text-[#7A6A55]'
            }`}
          >
            Personal Glosses ({leftAnnotations.length})
          </button>
          <button
            onClick={() => setTabletMargin('right')}
            className={`px-3 py-1 text-xs font-display rounded-xs cursor-pointer ${
              tabletMargin === 'right' ? 'bg-[#2B2118] text-[#F7F0DE]' : 'text-[#7A6A55]'
            }`}
          >
            Circle Glosses ({rightAnnotations.length})
          </button>
        </div>
      </div>

      {/* 3-Column Illuminated Manuscript Grid + Live SVG Bezier Ink Connectors */}
      <div ref={gridRef} className="relative grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        <InkConnectors
          containerRef={gridRef}
          annotations={pageAnnotations}
          activeId={activeAnnotationId}
          hoveredId={hoveredAnnotationId}
          layoutTick={layoutTick}
        />

        {/* LEFT MARGIN: Personal Glosses */}
        <aside
          className={`${
            tabletMargin === 'left' ? 'md:block md:col-span-4' : 'md:hidden'
          } hidden lg:block ${marginColClass} space-y-3 relative z-20`}
        >
          <div className="border-b border-[#7A6A55]/30 pb-1.5 flex items-center justify-between">
            <h3 className="running-header text-xs">Personal Glosses</h3>
            <span className="text-[11px] font-display text-[#7A6A55]">
              {leftAnnotations.length} {leftAnnotations.length === 1 ? 'note' : 'notes'}
            </span>
          </div>

          {selection && composerSide === 'left' && (
            <MarginComposer
              documentId={selectedDoc.id}
              selection={selection}
              side={composerSide}
              onChangeSide={(s) => {
                setComposerSide(s);
                bumpLayout();
              }}
              onCancel={() => {
                setSelection(null);
                bumpLayout();
              }}
            />
          )}

          {leftAnnotations.length === 0 && !(selection && composerSide === 'left') ? (
            <p className="text-xs italic text-[#7A6A55] font-display py-4 px-2 border border-dashed border-[#7A6A55]/25 rounded-sm text-center">
              Your personal left-margin notes for this folio will appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {leftAnnotations.map((ann) => (
                <MarginNoteCard
                  key={ann.id}
                  annotation={ann}
                  isActive={ann.id === activeAnnotationId}
                  isHovered={ann.id === hoveredAnnotationId}
                  onHover={setHoveredAnnotationId}
                  onSelect={(a) => setActiveAnnotationId(a.id)}
                  onLayoutChange={bumpLayout}
                />
              ))}
            </div>
          )}
        </aside>

        {/* CENTER FOLIO: Vellum Manuscript Text with Soft Page-Turn Transition */}
        <main className={`md:col-span-8 ${centerColClass} vellum-card double-rule-border p-6 sm:p-10 space-y-6 relative z-20 overflow-hidden`}>
          {/* Small-Caps Running Head */}
          <div className="flex items-center justify-between gap-4 border-b border-[#7A6A55]/30 pb-2.5">
            <span className="running-header text-[11px] truncate max-w-[70%]">
              {selectedDoc.title}
            </span>
            <span className="running-header text-[11px] shrink-0">
              Folio {toRoman(passage?.page_number || 1)} of {toRoman(selectedPassages.length)}
            </span>
          </div>

          <AnimatePresence mode="wait" onExitComplete={bumpLayout}>
            <motion.div
              key={passage?.id || activePageIdx}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: pageDirection * 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reducedMotion ? { opacity: 1 } : { opacity: 0, x: pageDirection * -18 }}
              transition={{ duration: reducedMotion ? 0 : 0.22, ease: 'easeOut' }}
              onAnimationComplete={bumpLayout}
              className="space-y-6"
            >
              {/* Title Header on First Folio */}
              {activePageIdx === 0 && (
                <header className="text-center space-y-1.5 pb-4 border-b border-[#7A6A55]/20">
                  <p className="running-header text-[10px]">
                    {selectedDoc.venue} • {selectedDoc.year}
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#2B2118] leading-tight">
                    {selectedDoc.title}
                  </h1>
                  <p className="font-display italic text-sm text-[#7A6A55]">{selectedDoc.authors}</p>
                </header>
              )}

              {/* Passage Body */}
              {passage ? (
                <div className="space-y-4">
                  {passage.section_title && (
                    <h2 className="font-display text-xl font-semibold text-[#9E3B2E]">
                      {passage.section_title}
                    </h2>
                  )}
                  <PassageHighlighter
                    passage={passage}
                    annotations={pageAnnotations}
                    activeAnnotationId={activeAnnotationId}
                    hoveredAnnotationId={hoveredAnnotationId}
                    onHoverAnnotation={setHoveredAnnotationId}
                    onSelectHighlight={handleSelectHighlight}
                    onTextSelection={handleTextSelection}
                    isFirstPassage={true}
                    peerReaders={peerReadersOnPassage}
                  />
                </div>
              ) : (
                <p className="text-[#7A6A55] italic">No passages recorded for this manuscript.</p>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Catchword & Page-Turn Footer */}
          <footer className="pt-5 border-t border-[#7A6A55]/30 space-y-3">
            <div className="flex justify-end">
              <span className="font-display italic text-sm text-[#7A6A55] tracking-wide">
                {catchword}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <button
                onClick={() => goToPage(activePageIdx - 1)}
                disabled={activePageIdx === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#7A6A55]/40 rounded-sm text-sm font-display text-[#2B2118] hover:bg-[#EFE4CC] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous Folio</span>
              </button>

              <span className="running-header text-[11px]">
                {toRoman(activePageIdx + 1)} / {toRoman(selectedPassages.length)}
              </span>

              <button
                onClick={() => goToPage(activePageIdx + 1)}
                disabled={activePageIdx >= selectedPassages.length - 1}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#7A6A55]/40 rounded-sm text-sm font-display text-[#2B2118] hover:bg-[#EFE4CC] disabled:opacity-40 cursor-pointer"
              >
                <span>Next Folio</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </footer>
        </main>

        {/* RIGHT MARGIN: Circle Glosses */}
        <aside
          className={`${
            tabletMargin === 'right' ? 'md:block md:col-span-4' : 'md:hidden'
          } hidden lg:block ${marginColClass} space-y-3 relative z-20`}
        >
          <div className="border-b border-[#7A6A55]/30 pb-1.5 flex items-center justify-between">
            <h3 className="running-header text-xs">Circle Glosses</h3>
            <span className="text-[11px] font-display text-[#7A6A55]">
              {rightAnnotations.length} {rightAnnotations.length === 1 ? 'note' : 'notes'}
            </span>
          </div>

          {selection && composerSide === 'right' && (
            <MarginComposer
              documentId={selectedDoc.id}
              selection={selection}
              side={composerSide}
              onChangeSide={(s) => {
                setComposerSide(s);
                bumpLayout();
              }}
              onCancel={() => {
                setSelection(null);
                bumpLayout();
              }}
            />
          )}

          {rightAnnotations.length === 0 && !(selection && composerSide === 'right') ? (
            <p className="text-xs italic text-[#7A6A55] font-display py-4 px-2 border border-dashed border-[#7A6A55]/25 rounded-sm text-center">
              Select text in the folio to add a shared circle gloss.
            </p>
          ) : (
            <div className="space-y-3">
              {rightAnnotations.map((ann) => (
                <MarginNoteCard
                  key={ann.id}
                  annotation={ann}
                  isActive={ann.id === activeAnnotationId}
                  isHovered={ann.id === hoveredAnnotationId}
                  onHover={setHoveredAnnotationId}
                  onSelect={(a) => setActiveAnnotationId(a.id)}
                  onLayoutChange={bumpLayout}
                />
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* MOBILE BOTTOM SHEET (< md) */}
      {mobileSheetOpen && (selection || activeMobileAnnotation) && (
        <div className="fixed inset-0 z-50 bg-[#2B2118]/50 flex items-end md:hidden">
          <div className="w-full max-h-[82vh] overflow-y-auto vellum-card border-t-2 border-[#C9A227] rounded-t-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#7A6A55]/30 pb-2">
              <span className="running-header text-xs">
                {selection ? 'Inscribe Margin Gloss' : 'Margin Gloss Thread'}
              </span>
              <button
                onClick={() => {
                  setMobileSheetOpen(false);
                  setSelection(null);
                }}
                className="p-1 text-[#7A6A55] hover:text-[#2B2118]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selection ? (
              <MarginComposer
                documentId={selectedDoc.id}
                selection={selection}
                side={composerSide}
                onChangeSide={setComposerSide}
                onCancel={() => {
                  setSelection(null);
                  setMobileSheetOpen(false);
                }}
              />
            ) : (
              activeMobileAnnotation && (
                <MarginNoteCard
                  annotation={activeMobileAnnotation}
                  isActive={true}
                  onSelect={() => {}}
                />
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
