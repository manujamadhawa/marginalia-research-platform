import { Sparkles } from 'lucide-react';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';

export default function PhasePlaceholder({ title, phase, description }) {
  const setActiveTab = useMarginaliaStore((s) => s.setActiveTab);

  return (
    <div className="max-w-3xl mx-auto my-12 p-8 vellum-card double-rule-border text-center">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFE4CC] border border-[#C9A227]/50 text-xs running-header mb-4">
        <Sparkles className="w-3.5 h-3.5 text-[#C9A227]" />
        <span>Scheduled for {phase}</span>
      </div>
      <h2 className="font-display text-3xl font-semibold text-[#2B2118] mb-3">{title}</h2>
      <p className="text-[#7A6A55] max-w-xl mx-auto leading-relaxed mb-6">{description}</p>
      <button
        onClick={() => setActiveTab('scriptorium')}
        className="px-5 py-2 bg-[#2B2118] text-[#F7F0DE] font-display text-sm rounded-sm hover:bg-[#9E3B2E] transition-colors cursor-pointer"
      >
        Return to Scriptorium Bookshelf
      </button>
    </div>
  );
}
