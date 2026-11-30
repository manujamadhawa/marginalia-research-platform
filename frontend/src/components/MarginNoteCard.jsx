import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { MessageSquare, Trash2, Send, Pencil, X, Check } from 'lucide-react';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';
import WaxSealStamp from './WaxSealStamp.jsx';

const BADGE_STYLES = {
  Question: 'bg-[#2A4D9B]/12 text-[#2A4D9B] border-[#2A4D9B]/40',
  Claim: 'bg-[#C9A227]/18 text-[#8B6914] border-[#C9A227]/55',
  'Counter-evidence': 'bg-[#9E3B2E]/14 text-[#9E3B2E] border-[#9E3B2E]/45',
  Method: 'bg-[#2E5A44]/14 text-[#2E5A44] border-[#2E5A44]/45'
};

const GLYPHS = ['☞', '✦', '⚖', '❓'];

export default function MarginNoteCard({
  annotation,
  isActive,
  isHovered,
  onHover,
  onSelect,
  onLayoutChange
}) {
  const {
    user,
    toggleResolveAnnotation,
    deleteAnnotation,
    updateAnnotation,
    addReply,
    toggleReaction
  } = useMarginaliaStore();

  const [expanded, setExpanded] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(annotation.body_text);

  const isGuest = !user || user.role === 'guest';
  const canEditOrDelete = user && (user.id === annotation.author_id || user.role === 'owner');
  const canResolve =
    user && (user.role === 'owner' || user.role === 'reviewer' || user.id === annotation.author_id);

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || isGuest) return;
    setSubmittingReply(true);
    try {
      await addReply(annotation.id, replyText.trim());
      setReplyText('');
      setExpanded(true);
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editText.trim()) return;
    await updateAnnotation(annotation.id, { body_text: editText.trim() });
    setEditing(false);
  };

  const replyCount = annotation.replies?.length || 0;

  return (
    <div
      data-card-id={annotation.id}
      onMouseEnter={() => onHover?.(annotation.id)}
      onMouseLeave={() => onHover?.(null)}
      onClick={() => onSelect?.(annotation)}
      className={`relative p-3.5 rounded-sm border transition-all cursor-pointer ${
        isActive || isHovered
          ? 'bg-[#F7F0DE] border-[#C9A227] shadow-md ring-1 ring-[#C9A227]/60'
          : 'bg-[#F7F0DE]/85 border-[#7A6A55]/30 hover:border-[#7A6A55]/60'
      } ${annotation.resolved ? 'opacity-75' : ''}`}
    >
      {/* Marginal Manicule pointing toward the center folio */}
      <span
        aria-hidden="true"
        className={`hidden lg:flex items-center justify-center absolute top-5 w-5 h-5 text-base leading-none select-none transition-transform ${
          annotation.side === 'left' ? '-right-5' : '-left-5'
        } ${
          isActive || isHovered ? 'text-[#9E3B2E] scale-125' : 'text-[#7A6A55]/80'
        }`}
      >
        {annotation.side === 'left' ? '☞' : '☜'}
      </span>

      {/* Header: Note Type + Animated Wax Seal Stamp */}
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <span
          className={`text-[10px] font-display font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-xs border ${
            BADGE_STYLES[annotation.note_type] || BADGE_STYLES.Claim
          }`}
        >
          {annotation.note_type}
        </span>

        <div className="flex items-center gap-1">
          <AnimatePresence mode="wait">
            {annotation.resolved ? (
              <WaxSealStamp
                key="sealed"
                resolvedByName={annotation.resolved_by_name}
                disabled={!canResolve}
                onToggle={() => toggleResolveAnnotation(annotation.id)}
              />
            ) : (
              canResolve && (
                <button
                  key="unsealed"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleResolveAnnotation(annotation.id);
                  }}
                  title="Stamp resolved wax seal"
                  className="text-[10px] font-display text-[#7A6A55] hover:text-[#9E3B2E] px-2 py-0.5 border border-[#7A6A55]/35 hover:border-[#9E3B2E]/50 rounded-full cursor-pointer transition-colors"
                >
                  Seal
                </button>
              )
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Author */}
      <div className="flex items-center gap-1.5 text-[11px] text-[#7A6A55] font-display mb-1">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: annotation.author_color || '#7A6A55' }}
        />
        <span className="font-semibold text-[#2B2118] truncate">{annotation.author_name}</span>
      </div>

      {/* Quoted Anchor Snippet */}
      <p className="text-[11px] italic text-[#7A6A55] border-l-2 border-[#C9A227]/60 pl-2 mb-2 line-clamp-2">
        “{annotation.quote_text}”
      </p>

      {/* Handwritten Gloss Body */}
      {editing ? (
        <div className="space-y-1.5 mb-2" onClick={(e) => e.stopPropagation()}>
          <textarea
            rows={3}
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="w-full p-2 text-sm bg-[#EFE4CC] border border-[#7A6A55]/45 rounded-sm font-gloss text-lg leading-snug focus:outline-none focus:border-[#9E3B2E]"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEditText(annotation.body_text);
                setEditing(false);
              }}
              className="p-1 text-[#7A6A55] hover:text-[#2B2118] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleSaveEdit}
              className="p-1 text-[#2E5A44] hover:text-[#2B2118] cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <p className="font-gloss text-[19px] leading-[1.25] text-[#2B2118] mb-2.5 border-b border-dashed border-[#7A6A55]/25 pb-2">
          {annotation.body_text}
        </p>
      )}

      {/* Glyph Reactions + Thread Toggle + Edit/Delete */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1">
          {GLYPHS.map((glyph) => {
            const matches = (annotation.reactions || []).filter((r) => r.glyph === glyph);
            const mine = user && matches.some((r) => r.user_id === user.id);
            return (
              <button
                key={glyph}
                type="button"
                disabled={isGuest}
                onClick={() => toggleReaction(annotation.id, glyph)}
                title={isGuest ? 'Read-only guest mode' : `React with ${glyph}`}
                className={`px-1.5 py-0.5 rounded-xs border text-[11px] transition-colors ${
                  mine
                    ? 'bg-[#C9A227]/25 border-[#C9A227] text-[#2B2118] font-semibold'
                    : 'bg-[#EFE4CC]/60 border-[#7A6A55]/25 text-[#7A6A55] hover:text-[#2B2118]'
                } ${isGuest ? 'opacity-60 cursor-default' : 'cursor-pointer'}`}
              >
                {glyph}
                {matches.length > 0 && <span className="ml-0.5">{matches.length}</span>}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-[#7A6A55]">
          <button
            type="button"
            onClick={() => {
              setExpanded((v) => !v);
              onLayoutChange?.();
            }}
            className="inline-flex items-center gap-1 hover:text-[#9E3B2E] font-display cursor-pointer"
          >
            <MessageSquare className="w-3 h-3" />
            <span>{replyCount > 0 ? `${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}` : 'Reply'}</span>
          </button>

          {canEditOrDelete && !editing && (
            <>
              <button
                type="button"
                onClick={() => setEditing(true)}
                title="Edit gloss"
                className="hover:text-[#2B2118] cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => deleteAnnotation(annotation.id)}
                title="Delete gloss"
                className="hover:text-[#9E3B2E] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Expandable Threaded Replies */}
      {expanded && (
        <div
          className="mt-2.5 pt-2.5 border-t border-[#7A6A55]/25 space-y-2"
          onClick={(e) => e.stopPropagation()}
        >
          {(annotation.replies || []).map((rep) => (
            <div key={rep.id} className="pl-2.5 border-l-2 border-[#7A6A55]/35 space-y-0.5">
              <div className="flex items-center gap-1.5 text-[10px] text-[#7A6A55] font-display">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: rep.author_color || '#7A6A55' }}
                />
                <span className="font-semibold text-[#2B2118]">{rep.author_name}</span>
              </div>
              <p className="font-gloss text-[16px] leading-snug text-[#2B2118]">{rep.body_text}</p>
            </div>
          ))}

          {!isGuest ? (
            <form onSubmit={handleReplySubmit} className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a scholarly reply…"
                className="flex-1 px-2 py-1 text-xs bg-[#EFE4CC] border border-[#7A6A55]/35 rounded-sm focus:outline-none focus:border-[#9E3B2E]"
              />
              <button
                type="submit"
                disabled={submittingReply || !replyText.trim()}
                className="px-2 py-1 bg-[#2B2118] text-[#F7F0DE] rounded-sm hover:bg-[#9E3B2E] disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-3 h-3" />
              </button>
            </form>
          ) : (
            <p className="text-[10px] italic text-[#7A6A55]">Guest mode — read-only</p>
          )}
        </div>
      )}
    </div>
  );
}
