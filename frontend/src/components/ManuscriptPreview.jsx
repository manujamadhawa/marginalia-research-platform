import { useState, useEffect } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, BookmarkCheck, MessageSquare } from 'lucide-react';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';

const TYPE_STYLE = {
  Question: 'border-[#2A4D9B]/50 bg-[#2A4D9B]/8 text-[#2A4D9B]',
  Claim: 'border-[#C9A227]/60 bg-[#C9A227]/12 text-[#8B6914]',
  'Counter-evidence': 'border-[#9E3B2E]/55 bg-[#9E3B2E]/10 text-[#9E3B2E]',
  Method: 'border-[#2F5D46]/55 bg-[#2F5D46]/10 text-[#2F5D46]'
};

export default function ManuscriptPreview() {
  const {
    selectedDoc,
    selectedPassages,
    selectedAnnotations,
    loadingReader,
    setActiveTab,
    updateDocumentProgress,
    documents,
    openDocument
  } = useMarginaliaStore();

  const [activePageIdx, setActivePageIdx] = useState(0);

  useEffect(() => {
    if (selectedDoc && selectedPassages.length > 0) {
      const targetIdx = Math.max(
        0,
        selectedPassages.findIndex((p) => p.page_number === selectedDoc.current_page)
      );
      setActivePageIdx(targetIdx >= 0 ? targetIdx : 0);
    }
  }, [selectedDoc?.id]);

  if (loadingReader) {
    return (
      <div className="max-w-4xl mx-auto my-16 text-center text-[#7A6A55] font-display text-lg italic">
        Opening illuminated folio…
      </div>
    );
  }

  if (!selectedDoc) {
    return (
      <div className="max-w-3xl mx-auto my-12 p-8 vellum-card double-rule-border text-center space-y-4">
        <h2 className="font-display text-3xl text-[#2B2118]">Select a Manuscript to Read</h2>
        <p className="text-sm text-[#7A6A55]">
          Choose any volume from the Scriptorium oak shelf or pick one below to preview the
          manuscript reader.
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
  const pageAnnotations = passage
    ? selectedAnnotations.filter((a) => a.passage_id === passage.id)
    : [];

  const goToPage = (idx) => {
    if (idx < 0 || idx >= selectedPassages.length) return;
    setActivePageIdx(idx);
    const nextPassage = selectedPassages[idx];
    const pct = Math.round(((idx + 1) / selectedPassages.length) * 100);
    updateDocumentProgress(selectedDoc.id, {
      current_page: nextPassage.page_number,
      reading_progress_pct: Math.max(selectedDoc.reading_progress_pct, pct)
    });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          onClick={() => setActiveTab('scriptorium')}
          className="inline-flex items-center gap-1.5 text-sm font-display text-[#7A6A55] hover:text-[#9E3B2E] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Scriptorium</span>
        </button>

        <div className="flex items-center gap-3 text-xs font-display text-[#7A6A55]">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F7F0DE] border border-[#7A6A55]/30 rounded-sm">
            <BookmarkCheck className="w-3.5 h-3.5 text-[#C9A227]" />
            Progress: <strong className="text-[#2B2118]">{selectedDoc.reading_progress_pct}%</strong>
          </span>
          <span className="px-2.5 py-1 bg-[#EFE4CC] border border-[#7A6A55]/30 rounded-sm">
            Phase 1 Preview • Full 3-Column Margin &amp; SVG Connectors in Phase 2
          </span>
        </div>
      </div>

      {/* Manuscript Folio */}
      <article className="vellum-card double-rule-border p-8 sm:p-12 space-y-6">
        <header className="border-b border-[#7A6A55]/30 pb-5 text-center space-y-2">
          <p className="running-header text-xs">
            {selectedDoc.venue} • {selectedDoc.year} • BibTeX: {selectedDoc.bibtex_key}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#2B2118] leading-tight">
            {selectedDoc.title}
          </h2>
          <p className="font-display italic text-base text-[#7A6A55]">{selectedDoc.authors}</p>
        </header>

        {passage ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[#9E3B2E]">
                {passage.section_title || `Folio ${passage.page_number}`}
              </h3>
              <span className="running-header text-xs">
                Page {passage.page_number} of {selectedPassages.length}
              </span>
            </div>

            <p className="drop-cap font-manuscript text-[17px] leading-[1.85] text-[#2B2118] whitespace-pre-line">
              {passage.content_text}
            </p>
          </div>
        ) : (
          <p className="text-[#7A6A55] italic">No passages recorded for this manuscript.</p>
        )}

        {/* Phase 1 Margin Notes Preview Strip */}
        {pageAnnotations.length > 0 && (
          <div className="pt-6 border-t border-[#7A6A55]/25 space-y-3">
            <div className="flex items-center gap-1.5 running-header text-xs">
              <MessageSquare className="w-3.5 h-3.5 text-[#9E3B2E]" />
              <span>Margin Glosses on This Page ({pageAnnotations.length})</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pageAnnotations.map((ann) => (
                <div
                  key={ann.id}
                  className="p-3.5 bg-[#EFE4CC]/70 border border-[#7A6A55]/30 rounded-sm space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[11px] font-display px-2 py-0.5 rounded-xs border ${
                        TYPE_STYLE[ann.note_type] || TYPE_STYLE.Claim
                      }`}
                    >
                      {ann.note_type}
                    </span>
                    <span className="text-[11px] text-[#7A6A55] font-display">
                      {ann.author_name} ({ann.side} margin)
                    </span>
                  </div>
                  <p className="text-xs italic text-[#7A6A55] line-clamp-2">“{ann.quote_text}”</p>
                  <p className="font-gloss text-lg text-[#2B2118] leading-snug">{ann.body_text}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Page Navigation */}
        <footer className="pt-6 border-t border-[#7A6A55]/30 flex items-center justify-between">
          <button
            onClick={() => goToPage(activePageIdx - 1)}
            disabled={activePageIdx === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#7A6A55]/40 rounded-sm text-sm font-display text-[#2B2118] hover:bg-[#EFE4CC] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous Folio</span>
          </button>

          <span className="running-header text-xs">
            Folio {activePageIdx + 1} / {selectedPassages.length}
          </span>

          <button
            onClick={() => goToPage(activePageIdx + 1)}
            disabled={activePageIdx >= selectedPassages.length - 1}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#7A6A55]/40 rounded-sm text-sm font-display text-[#2B2118] hover:bg-[#EFE4CC] disabled:opacity-40 cursor-pointer"
          >
            <span>Next Folio</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </footer>
      </article>
    </div>
  );
}
