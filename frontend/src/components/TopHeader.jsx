import { useState } from 'react';
import { BookOpen, Feather, GitBranch, AlertTriangle, ScrollText, Shield, HelpCircle } from 'lucide-react';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';
import GuideModal from './GuideModal.jsx';

const TABS = [
  { id: 'scriptorium', label: 'Scriptorium', icon: BookOpen },
  { id: 'reader', label: 'Reader', icon: Feather },
  { id: 'citations', label: 'Citation Graph', icon: GitBranch },
  { id: 'contradictions', label: 'Contradictions', icon: AlertTriangle },
  { id: 'synthesis', label: 'Synthesis', icon: ScrollText }
];

const ROLES = [
  { id: 'owner', label: 'Owner', hint: 'Full codex & ingest' },
  { id: 'reader', label: 'Reader', hint: 'Annotate & ingest' },
  { id: 'reviewer', label: 'Reviewer', hint: 'Annotate & resolve' },
  { id: 'guest', label: 'Guest', hint: 'Read-only scholar' }
];

export default function TopHeader() {
  const { user, activeTab, setActiveTab, switchDemoRole } = useMarginaliaStore();
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <>
    <header className="sticky top-0 z-30 border-b border-[#7A6A55]/35 bg-[#F7F0DE]/95 backdrop-blur-sm shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Marginalia Illuminated Crest */}
        <div
          className="flex items-center gap-3 cursor-pointer select-none"
          onClick={() => setActiveTab('scriptorium')}
        >
          <div className="w-11 h-11 rounded-sm bg-[#9E3B2E] border-2 border-[#C9A227] shadow-inner flex items-center justify-center relative">
            <span className="font-blackletter text-3xl text-[#F7F0DE] leading-none pt-1">M</span>
            <span className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-[#C9A227] rotate-45 border border-[#2B2118]" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-wide text-[#2B2118] leading-none">
                Marginalia
              </h1>
              <span className="running-header text-[11px] hidden sm:inline">Anno Domini MMXXVI</span>
            </div>
            <p className="text-xs text-[#7A6A55] font-display italic">
              Illuminated Research Scriptorium
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 bg-[#EFE4CC]/80 p-1 rounded-sm border border-[#7A6A55]/30">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-display transition-all rounded-sm cursor-pointer ${
                  isActive
                    ? 'bg-[#2B2118] text-[#F7F0DE] shadow-sm'
                    : 'text-[#2B2118]/80 hover:bg-[#F7F0DE] hover:text-[#9E3B2E]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* 1-Click Demo Role Switcher + ? GUIDE */}
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#EFE4CC] hover:bg-[#2B2118] hover:text-[#F7F0DE] border border-[#C9A227]/60 rounded-sm text-[11px] font-display font-semibold text-[#9E3B2E] transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3 h-3" />
              <span>GUIDE</span>
            </button>
            <span className="running-header text-[10px] mr-0.5 hidden md:inline">
              <Shield className="w-3 h-3 inline mr-0.5 -mt-0.5 text-[#9E3B2E]" />
              Role:
            </span>
            <div className="flex items-center bg-[#EFE4CC] border border-[#7A6A55]/35 rounded-sm p-0.5">
              {ROLES.map((r) => {
                const active = user?.role === r.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => switchDemoRole(r.id)}
                    title={r.hint}
                    className={`px-2 py-0.5 text-xs font-display rounded-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#9E3B2E] text-[#F7F0DE] font-semibold'
                        : 'text-[#7A6A55] hover:text-[#2B2118] hover:bg-[#F7F0DE]/70'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>
          {user && (
            <div className="text-[11px] text-[#7A6A55] flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full inline-block"
                style={{ backgroundColor: user.avatar_color }}
              />
              <span className="font-medium text-[#2B2118]">{user.display_name}</span>
              <span className="opacity-60">•</span>
              <span className="italic">
                {user.permissions?.slice(0, 4).join(', ')}
                {user.permissions?.length > 4 ? '…' : ''}
              </span>
            </div>
          )}
        </div>
      </div>
    </header>
    <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
}
