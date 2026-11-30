import { useRef } from 'react';
import { Feather } from 'lucide-react';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';

const HIGHLIGHT_CLASSES = {
  Question: 'bg-[#2A4D9B]/16 border-b-2 border-[#2A4D9B]/65 hover:bg-[#2A4D9B]/26',
  Claim: 'bg-[#C9A227]/22 border-b-2 border-[#C9A227]/85 hover:bg-[#C9A227]/34',
  'Counter-evidence': 'bg-[#9E3B2E]/18 border-b-2 border-[#9E3B2E]/75 hover:bg-[#9E3B2E]/28',
  Method: 'bg-[#2E5A44]/16 border-b-2 border-[#2E5A44]/70 hover:bg-[#2E5A44]/26'
};

function resolveAnnotationRange(text, ann) {
  const len = text.length;
  const s = Math.max(0, Math.min(len, ann.start_offset ?? 0));
  const e = Math.max(s, Math.min(len, ann.end_offset ?? s));
  if (ann.quote_text && text.slice(s, e) === ann.quote_text) {
    return { start: s, end: e };
  }
  if (ann.quote_text) {
    const idx = text.indexOf(ann.quote_text);
    if (idx !== -1) {
      return { start: idx, end: idx + ann.quote_text.length };
    }
  }
  return { start: s, end: e };
}

function buildSegments(text, annotations) {
  const resolved = annotations
    .map((ann) => ({ ann, ...resolveAnnotationRange(text, ann) }))
    .filter((r) => r.end > r.start);

  if (resolved.length === 0) {
    return [{ start: 0, end: text.length, text, matches: [] }];
  }

  const boundaries = new Set([0, text.length]);
  for (const r of resolved) {
    boundaries.add(r.start);
    boundaries.add(r.end);
  }

  const sortedPoints = Array.from(boundaries).sort((a, b) => a - b);
  const segments = [];

  for (let i = 0; i < sortedPoints.length - 1; i += 1) {
    const start = sortedPoints[i];
    const end = sortedPoints[i + 1];
    if (end <= start) continue;
    const matches = resolved.filter((r) => r.start <= start && r.end >= end).map((r) => r.ann);
    segments.push({
      start,
      end,
      text: text.slice(start, end),
      matches
    });
  }

  return segments;
}

export default function PassageHighlighter({
  passage,
  annotations,
  activeAnnotationId,
  hoveredAnnotationId,
  onHoverAnnotation,
  onSelectHighlight,
  onTextSelection,
  isFirstPassage = false,
  peerReaders = []
}) {
  const containerRef = useRef(null);
  const dyslexiaMode = useMarginaliaStore((s) => s.dyslexiaMode);

  const handleMouseUp = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !containerRef.current) return;

    const range = selection.getRangeAt(0);
    if (!containerRef.current.contains(range.commonAncestorContainer)) return;

    const selectedText = selection.toString().trim();
    if (selectedText.length < 3) return;

    // Compute exact character offsets within passage.content_text
    const preRange = document.createRange();
    preRange.selectNodeContents(containerRef.current);
    preRange.setEnd(range.startContainer, range.startOffset);
    const rawStart = preRange.toString().length;

    const leadingTrim = selection.toString().length - selection.toString().trimStart().length;
    const startOffset = rawStart + leadingTrim;
    const endOffset = startOffset + selectedText.length;

    const exactQuote = passage.content_text.slice(startOffset, endOffset);
    const fallbackIdx = exactQuote === selectedText ? startOffset : passage.content_text.indexOf(selectedText);
    const finalStart = fallbackIdx >= 0 ? fallbackIdx : startOffset;
    const finalEnd = finalStart + selectedText.length;

    onTextSelection({
      passageId: passage.id,
      startOffset: finalStart,
      endOffset: finalEnd,
      quoteText: passage.content_text.slice(finalStart, finalEnd) || selectedText
    });
  };

  const segments = buildSegments(passage.content_text, annotations);

  return (
    <div className="relative">
      {peerReaders.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {peerReaders.map((peer) => (
            <span
              key={peer.socketId}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFE4CC] border border-[#7A6A55]/30 text-[10px] font-display text-[#2B2118]"
            >
              <Feather className="w-2.5 h-2.5" style={{ color: peer.avatarColor || '#2A4D9B' }} />
              <span>{peer.displayName.split(' ')[0]} reading here</span>
            </span>
          ))}
        </div>
      )}
      <p
        ref={containerRef}
        onMouseUp={handleMouseUp}
        className={`${isFirstPassage ? 'illuminated-drop-cap' : ''} ${
          dyslexiaMode ? 'dyslexia-body' : 'font-manuscript leading-[1.85]'
        } quill-cursor text-[16.5px] sm:text-[17px] text-[#2B2118] whitespace-pre-line selection:bg-[#C9A227]/35`}
      >
        {segments.map((seg, idx) => {
          if (seg.matches.length === 0) {
            return <span key={idx}>{seg.text}</span>;
          }
          // Prefer active or hovered annotation if present in overlapping matches
          const primary =
            seg.matches.find((m) => m.id === hoveredAnnotationId) ||
            seg.matches.find((m) => m.id === activeAnnotationId) ||
            seg.matches[0];
          const isActive = primary.id === activeAnnotationId || primary.id === hoveredAnnotationId;
          const colorCls = HIGHLIGHT_CLASSES[primary.note_type] || HIGHLIGHT_CLASSES.Claim;

          return (
            <mark
              key={idx}
              data-annotation-id={primary.id}
              onMouseEnter={() => onHoverAnnotation?.(primary.id)}
              onMouseLeave={() => onHoverAnnotation?.(null)}
              onClick={(e) => {
                e.stopPropagation();
                onSelectHighlight(primary);
              }}
              title={`${primary.note_type} by ${primary.author_name}`}
              className={`cursor-pointer rounded-xs px-0.5 text-[#2B2118] transition-all ${colorCls} ${
                isActive ? 'wet-ink-bleed ring-2 ring-[#C9A227] ring-offset-1 ring-offset-[#F7F0DE]' : ''
              }`}
            >
              {seg.text}
            </mark>
          );
        })}
      </p>

      {/* Mobile Tappable Marginal Glyphs */}
      {annotations.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 lg:hidden">
          <span className="running-header text-[10px]">Glosses:</span>
          {annotations.map((ann) => (
            <button
              key={ann.id}
              onClick={() => onSelectHighlight(ann)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-display rounded-sm border cursor-pointer ${
                ann.id === activeAnnotationId
                  ? 'bg-[#2B2118] text-[#F7F0DE] border-[#C9A227]'
                  : 'bg-[#EFE4CC] text-[#2B2118] border-[#7A6A55]/40'
              }`}
            >
              <span className="text-[#9E3B2E]">☞</span>
              <span>{ann.note_type}</span>
              <span className="opacity-70">({ann.replies?.length || 0})</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
