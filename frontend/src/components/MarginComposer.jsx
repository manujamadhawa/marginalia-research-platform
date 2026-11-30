import { useState, useEffect } from 'react';
import { Feather, X, Lock } from 'lucide-react';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';

const NOTE_TYPES = [
  { id: 'Question', shortcut: 'Q', color: 'border-[#2A4D9B] text-[#2A4D9B] bg-[#2A4D9B]/10' },
  { id: 'Claim', shortcut: 'C', color: 'border-[#C9A227] text-[#8B6914] bg-[#C9A227]/15' },
  { id: 'Counter-evidence', shortcut: 'E', color: 'border-[#9E3B2E] text-[#9E3B2E] bg-[#9E3B2E]/10' },
  { id: 'Method', shortcut: 'M', color: 'border-[#2E5A44] text-[#2E5A44] bg-[#2E5A44]/10' }
];

export default function MarginComposer({
  documentId,
  selection,
  side,
  onChangeSide,
  onCancel
}) {
  const { user, createAnnotation } = useMarginaliaStore();
  const [noteType, setNoteType] = useState('Claim');
  const [bodyText, setBodyText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!selection) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
        return;
      }
      const tag = document.activeElement?.tagName;
      const inInput = tag === 'TEXTAREA' || tag === 'INPUT';
      if (inInput && !e.altKey) return;

      const key = e.key.toUpperCase();
      const matched = NOTE_TYPES.find((t) => t.shortcut === key);
      if (matched) {
        e.preventDefault();
        setNoteType(matched.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selection, onCancel]);

  if (!selection) return null;

  const isGuest = !user || user.role === 'guest';

  if (isGuest) {
    return (
      <div className="p-3.5 vellum-card border border-[#7A6A55]/45 rounded-sm space-y-2">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-display text-[#7A6A55]">
            <Lock className="w-3.5 h-3.5 text-[#9E3B2E]" />
            Guest mode — read-only
          </span>
          <button onClick={onCancel} className="text-[#7A6A55] hover:text-[#2B2118] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[11px] text-[#7A6A55] italic">
          Switch to Owner, Reader, or Reviewer in the top bar to inscribe margin glosses.
        </p>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!bodyText.trim()) return;
    setError(null);
    setSubmitting(true);
    try {
      await createAnnotation({
        document_id: documentId,
        passage_id: selection.passageId,
        side,
        note_type: noteType,
        start_offset: selection.startOffset,
        end_offset: selection.endOffset,
        quote_text: selection.quoteText,
        body_text: bodyText.trim()
      });
      setBodyText('');
      onCancel();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-3.5 vellum-card border-2 border-[#C9A227] rounded-sm shadow-md space-y-3"
    >
      <div className="flex items-center justify-between border-b border-[#7A6A55]/25 pb-2">
        <div className="flex items-center gap-1.5 text-xs font-display font-semibold text-[#9E3B2E]">
          <Feather className="w-3.5 h-3.5" />
          <span>Inscribe Gloss</span>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-[#7A6A55] hover:text-[#2B2118] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-[11px] italic text-[#7A6A55] border-l-2 border-[#C9A227] pl-2 line-clamp-2">
        “{selection.quoteText}”
      </p>

      {/* Margin Side Selector */}
      <div className="grid grid-cols-2 gap-1 bg-[#EFE4CC] p-0.5 rounded-sm border border-[#7A6A55]/30">
        <button
          type="button"
          onClick={() => onChangeSide('left')}
          className={`py-1 text-[11px] font-display rounded-xs cursor-pointer ${
            side === 'left' ? 'bg-[#2B2118] text-[#F7F0DE]' : 'text-[#7A6A55]'
          }`}
        >
          Left · Own Note
        </button>
        <button
          type="button"
          onClick={() => onChangeSide('right')}
          className={`py-1 text-[11px] font-display rounded-xs cursor-pointer ${
            side === 'right' ? 'bg-[#2B2118] text-[#F7F0DE]' : 'text-[#7A6A55]'
          }`}
        >
          Right · Group Note
        </button>
      </div>

      {/* Note Type Selector */}
      <div className="flex flex-wrap gap-1">
        {NOTE_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setNoteType(t.id)}
            className={`px-2 py-0.5 text-[10px] font-display rounded-xs border cursor-pointer ${
              noteType === t.id
                ? `${t.color} font-semibold ring-1 ring-[#2B2118]/30`
                : 'border-[#7A6A55]/30 text-[#7A6A55] bg-[#EFE4CC]/40'
            }`}
          >
            {t.id}
            <span className="ml-1 opacity-55 text-[9px]">[{t.shortcut}]</span>
          </button>
        ))}
      </div>

      <textarea
        rows={3}
        autoFocus
        value={bodyText}
        onChange={(e) => setBodyText(e.target.value)}
        placeholder="Write your margin annotation…"
        className="w-full p-2 bg-[#EFE4CC]/60 border border-[#7A6A55]/40 rounded-sm font-gloss text-[18px] leading-snug focus:outline-none focus:border-[#9E3B2E]"
      />

      {error && <p className="text-[11px] text-[#9E3B2E]">{error}</p>}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-2.5 py-1 text-xs font-display text-[#7A6A55] hover:text-[#2B2118] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting || !bodyText.trim()}
          className="px-3 py-1 bg-[#9E3B2E] text-[#F7F0DE] text-xs font-display rounded-sm border border-[#C9A227]/60 hover:bg-[#822F24] disabled:opacity-45 cursor-pointer"
        >
          {submitting ? 'Inscribing…' : 'Inscribe'}
        </button>
      </div>
    </form>
  );
}
