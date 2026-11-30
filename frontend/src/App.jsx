import { useEffect } from 'react';
import { useMarginaliaStore } from './store/useMarginaliaStore.js';
import TopHeader from './components/TopHeader.jsx';
import ScriptoriumDashboard from './components/ScriptoriumDashboard.jsx';
import ManuscriptReader from './components/ManuscriptReader.jsx';
import IngestModal from './components/IngestModal.jsx';
import CitationGraphView from './components/CitationGraphView.jsx';
import ContradictionsView from './components/ContradictionsView.jsx';
import SynthesisView from './components/SynthesisView.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

export default function App() {
  const { activeTab, setActiveTab, initApp, error, clearError } = useMarginaliaStore();

  useEffect(() => {
    initApp();
  }, [initApp]);

  return (
    <div className="min-h-screen flex flex-col">
      <TopHeader />

      {error && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 mt-4">
          <div className="p-3 bg-[#9E3B2E]/10 border border-[#9E3B2E]/40 text-[#9E3B2E] text-sm rounded-sm flex items-center justify-between">
            <span>{error}</span>
            <button onClick={clearError} className="underline text-xs cursor-pointer">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        <ErrorBoundary onReset={() => setActiveTab('scriptorium')}>
          {activeTab === 'scriptorium' && <ScriptoriumDashboard />}
          {activeTab === 'reader' && <ManuscriptReader />}
          {activeTab === 'citations' && <CitationGraphView />}
          {activeTab === 'contradictions' && <ContradictionsView />}
          {activeTab === 'synthesis' && <SynthesisView />}
        </ErrorBoundary>
      </main>

      <IngestModal />
    </div>
  );
}
