import { useState } from 'react';
import {
  X,
  BookOpen,
  Feather,
  Users,
  GitBranch,
  ScrollText,
  ChevronLeft,
  ChevronRight,
  HelpCircle
} from 'lucide-react';

const TOUR_STEPS = [
  {
    title: '1. The Scriptorium Oak Shelf & PDF Ingestion',
    icon: BookOpen,
    accent: '#9E3B2E',
    body: 'Browse bound volumes on the oak bookshelf. Hover any spine to inspect its abstract, annotation breakdown, and hanging silk bookmark ribbon. Click "+ Ingest Manuscript" (Owner or Reader) to extract text layers from local PDFs via PDF.js or paste raw manuscript prose.'
  },
  {
    title: '2. 3-Column Manuscript Reader, Ink Connectors & Wax Seals',
    icon: Feather,
    accent: '#C9A227',
    body: 'Highlight any passage in the center folio to inscribe a Left (Personal) or Right (Circle) gloss without blocking modals. Live SVG Bezier ink lines and marginal manicules (☞ / ☜) link each gloss to its exact text span. Reviewers & Owners can stamp resolved threads with an animated crimson wax seal. Shortcuts: Q, C, E, M and ← / →.'
  },
  {
    title: '3. Live Reading Circles & Accessibility Comfort (Aa)',
    icon: Users,
    accent: '#2A4D9B',
    body: 'Start or join a real-time Socket.io Reading Circle to see live presence quills, lead or follow a synchronized seminar, or click "Simulate Peer Scholar" for an instant solo demo. Open the "Aa Comfort" popover for Dyslexia-Friendly Typography (Atkinson Hyperlegible), Reduced Motion, and Adjustable Margin Width.'
  },
  {
    title: '4. Inter-Paper Citation Graph & Contradictions Engine',
    icon: GitBranch,
    accent: '#2F5D46',
    body: 'Explore how manuscripts support, extend, cite, or contradict each other on the interactive SVG Citation Graph—drag nodes or link new citations. In the Contradictions ledger, inspect side-by-side Claim vs. Counter-evidence disputes, jump directly to the cited folio, and adjudicate tensions.'
  },
  {
    title: '5. 1-Click Markdown, LaTeX & BibTeX Synthesis Export',
    icon: ScrollText,
    accent: '#5C3D28',
    body: 'Select manuscripts and note types in the Synthesis Studio to compile publication-ready Markdown (.md), LaTeX (.tex), or BibTeX (.bib) documents. Copy to clipboard, download the file, or save a snapshot to your circle archive.'
  }
];

export default function GuideModal({ open, onClose }) {
  const [stepIdx, setStepIdx] = useState(0);

  if (!open) return null;

  const step = TOUR_STEPS[stepIdx];
  const Icon = step.icon;

  return (
    <div className="fixed inset-0 z-50 bg-[#2B2118]/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl vellum-card double-rule-border p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between border-b border-[#7A6A55]/30 pb-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#9E3B2E]" />
            <div>
              <p className="running-header text-[10px]">Scholar’s Orientation</p>
              <h3 className="font-display text-xl font-semibold text-[#2B2118]">
                Marginalia Quick Guide
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#7A6A55] hover:text-[#2B2118] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 bg-[#EFE4CC]/75 border border-[#7A6A55]/30 rounded-sm space-y-3 min-h-[175px]">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#F7F0DE] shrink-0"
              style={{ backgroundColor: step.accent }}
            >
              <Icon className="w-4 h-4" />
            </div>
            <h4 className="font-display text-lg font-semibold text-[#2B2118]">{step.title}</h4>
          </div>
          <p className="text-sm text-[#2B2118]/90 leading-relaxed">{step.body}</p>
        </div>

        {/* Step Dots & Controls */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#7A6A55]/40 rounded-sm text-xs font-display text-[#2B2118] hover:bg-[#EFE4CC] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-label={`Step ${idx + 1}`}
                className={`w-2.5 h-2.5 rounded-full transition-colors cursor-pointer ${
                  idx === stepIdx ? 'bg-[#9E3B2E]' : 'bg-[#7A6A55]/35 hover:bg-[#7A6A55]/60'
                }`}
              />
            ))}
          </div>

          {stepIdx < TOUR_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 bg-[#2B2118] text-[#F7F0DE] rounded-sm text-xs font-display hover:bg-[#9E3B2E] cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-[#9E3B2E] text-[#F7F0DE] border border-[#C9A227]/60 rounded-sm text-xs font-display hover:bg-[#822F24] cursor-pointer"
            >
              Begin Reading
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
