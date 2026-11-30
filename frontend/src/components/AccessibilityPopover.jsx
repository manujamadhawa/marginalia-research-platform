import { useState, useRef, useEffect } from 'react';
import { Eye, Sparkles, Columns3 } from 'lucide-react';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';

const MARGIN_OPTIONS = [
  { id: 'compact', label: 'Compact' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'wide', label: 'Wide' }
];

export default function AccessibilityPopover({ onLayoutChange }) {
  const {
    dyslexiaMode,
    reducedMotion,
    marginWidth,
    setDyslexiaMode,
    setReducedMotion,
    setMarginWidth
  } = useMarginaliaStore();

  const [open, setOpen] = useState(false);
  const popRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (popRef.current && !popRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const activeCount = (dyslexiaMode ? 1 : 0) + (reducedMotion ? 1 : 0) + (marginWidth !== 'balanced' ? 1 : 0);

  return (
    <div ref={popRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Accessibility & Reading Comfort"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border text-xs font-display transition-colors cursor-pointer ${
          open || activeCount > 0
            ? 'bg-[#2B2118] text-[#F7F0DE] border-[#C9A227]'
            : 'bg-[#F7F0DE] text-[#2B2118] border-[#7A6A55]/35 hover:border-[#9E3B2E]'
        }`}
      >
        <Eye className="w-3.5 h-3.5 text-[#C9A227]" />
        <span className="font-semibold">Aa</span>
        <span className="hidden sm:inline">Comfort</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 vellum-card double-rule-border p-4 z-50 space-y-4 shadow-xl">
          <div className="border-b border-[#7A6A55]/25 pb-2">
            <p className="running-header text-[10px]">Scholarly Accessibility</p>
            <h4 className="font-display text-lg font-semibold text-[#2B2118]">
              Reading Comfort
            </h4>
          </div>

          {/* Dyslexia-Friendly Mode */}
          <label className="flex items-start justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-xs font-display font-semibold text-[#2B2118]">
                Dyslexia-Friendly Typography
              </div>
              <div className="text-[11px] text-[#7A6A55]">
                Atkinson Hyperlegible font, wider tracking &amp; spacing
              </div>
            </div>
            <input
              type="checkbox"
              checked={dyslexiaMode}
              onChange={(e) => {
                setDyslexiaMode(e.target.checked);
                onLayoutChange?.();
              }}
              className="mt-0.5 accent-[#9E3B2E] w-4 h-4 cursor-pointer"
            />
          </label>

          {/* Reduced-Motion Mode */}
          <label className="flex items-start justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-xs font-display font-semibold text-[#2B2118] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#C9A227]" />
                <span>Reduced Motion</span>
              </div>
              <div className="text-[11px] text-[#7A6A55]">
                Disable page-turn curls, wax-seal springs &amp; ink bleed
              </div>
            </div>
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="mt-0.5 accent-[#9E3B2E] w-4 h-4 cursor-pointer"
            />
          </label>

          {/* Adjustable Margin Width */}
          <div className="space-y-1.5 pt-1 border-t border-[#7A6A55]/20">
            <div className="text-xs font-display font-semibold text-[#2B2118] flex items-center gap-1.5">
              <Columns3 className="w-3.5 h-3.5 text-[#2A4D9B]" />
              <span>Margin Width</span>
            </div>
            <div className="grid grid-cols-3 gap-1 bg-[#EFE4CC] p-0.5 rounded-sm border border-[#7A6A55]/30">
              {MARGIN_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setMarginWidth(opt.id);
                    onLayoutChange?.();
                  }}
                  className={`py-1 text-[11px] font-display rounded-xs cursor-pointer transition-colors ${
                    marginWidth === opt.id
                      ? 'bg-[#2B2118] text-[#F7F0DE] font-semibold'
                      : 'text-[#7A6A55] hover:text-[#2B2118]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
