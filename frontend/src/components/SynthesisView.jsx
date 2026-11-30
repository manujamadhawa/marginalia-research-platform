import { useEffect, useState } from 'react';
import { ScrollText, Copy, Check, Download, Save, Archive } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';

const ALL_NOTE_TYPES = ['Question', 'Claim', 'Counter-evidence', 'Method'];
const FORMAT_TABS = [
  { id: 'markdown', label: 'Markdown (.md)' },
  { id: 'latex', label: 'LaTeX (.tex)' },
  { id: 'bibtex', label: 'BibTeX (.bib)' }
];

export default function SynthesisView() {
  const { user, documents } = useMarginaliaStore();

  const [title, setTitle] = useState('Seminar Synthesis: Provenance & Consensus');
  const [selectedDocIds, setSelectedDocIds] = useState([]);
  const [noteTypes, setNoteTypes] = useState(ALL_NOTE_TYPES);
  const [includeResolved, setIncludeResolved] = useState(true);
  const [includeReplies, setIncludeReplies] = useState(true);
  const [format, setFormat] = useState('markdown');

  const [preview, setPreview] = useState('');
  const [filename, setFilename] = useState('synthesis.md');
  const [stats, setStats] = useState({ documents: 0, annotations: 0, replies: 0 });
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedList, setSavedList] = useState([]);

  useEffect(() => {
    if (documents.length > 0 && selectedDocIds.length === 0) {
      setSelectedDocIds(documents.map((d) => d.id));
    }
  }, [documents]);

  const loadSavedSyntheses = async () => {
    try {
      const data = await apiRequest('/synthesis');
      setSavedList(data.syntheses || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadSavedSyntheses();
  }, []);

  useEffect(() => {
    if (documents.length === 0) return;
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest('/synthesis/export', {
          method: 'POST',
          body: JSON.stringify({
            docIds: selectedDocIds,
            noteTypes,
            includeResolved,
            includeReplies,
            format,
            title
          })
        });
        setPreview(res.content || '');
        setFilename(res.filename || 'synthesis.md');
        setStats(res.stats || { documents: 0, annotations: 0, replies: 0 });
      } catch {
        // ignore
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [selectedDocIds, noteTypes, includeResolved, includeReplies, format, title, documents.length]);

  const toggleDoc = (id) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleNoteType = (t) => {
    setNoteTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(preview);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([preview], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSaveSnapshot = async () => {
    if (!preview.trim()) return;
    setSaving(true);
    try {
      await apiRequest('/synthesis/save', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim() || 'Untitled Synthesis',
          content_md: preview
        })
      });
      await loadSavedSyntheses();
    } finally {
      setSaving(false);
    }
  };

  const canSave = user && user.role !== 'guest';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <div className="border-b border-[#7A6A55]/30 pb-4">
        <p className="running-header text-xs">Scholarly Publication Studio</p>
        <h2 className="font-display text-3xl font-semibold text-[#2B2118] flex items-center gap-2">
          <ScrollText className="w-6 h-6 text-[#9E3B2E]" />
          <span>1-Click Synthesis Export</span>
        </h2>
        <p className="text-sm text-[#7A6A55] mt-1">
          Compile margin glosses, threaded debates, and citations into publication-ready Markdown,
          LaTeX, or BibTeX.
        </p>
      </div>

      {/* Main Grid: Sidebar Config + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Config Sidebar */}
        <aside className="lg:col-span-4 vellum-card double-rule-border p-5 space-y-5">
          <div>
            <label className="block running-header text-[10px] mb-1">Synthesis Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 bg-[#EFE4CC]/70 border border-[#7A6A55]/40 rounded-sm text-sm font-display focus:outline-none focus:border-[#9E3B2E]"
            />
          </div>

          {/* Manuscripts Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="running-header text-[10px]">
                Manuscripts ({selectedDocIds.length}/{documents.length})
              </span>
              <div className="flex gap-2 text-[11px] font-display">
                <button
                  type="button"
                  onClick={() => setSelectedDocIds(documents.map((d) => d.id))}
                  className="text-[#2A4D9B] hover:underline cursor-pointer"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDocIds([])}
                  className="text-[#7A6A55] hover:underline cursor-pointer"
                >
                  None
                </button>
              </div>
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {documents.map((doc) => (
                <label
                  key={doc.id}
                  className="flex items-start gap-2 p-2 bg-[#EFE4CC]/55 rounded-sm border border-[#7A6A55]/25 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedDocIds.includes(doc.id)}
                    onChange={() => toggleDoc(doc.id)}
                    className="mt-0.5 accent-[#9E3B2E]"
                  />
                  <span className="font-display text-[#2B2118] leading-snug">{doc.title}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Note Types */}
          <div className="space-y-2">
            <span className="running-header text-[10px]">Include Note Types</span>
            <div className="flex flex-wrap gap-1.5">
              {ALL_NOTE_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleNoteType(t)}
                  className={`px-2.5 py-1 text-xs font-display rounded-xs border cursor-pointer ${
                    noteTypes.includes(t)
                      ? 'bg-[#2B2118] text-[#F7F0DE] border-[#C9A227]'
                      : 'bg-[#EFE4CC]/50 text-[#7A6A55] border-[#7A6A55]/30'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Options */}
          <div className="space-y-2 pt-2 border-t border-[#7A6A55]/25 text-xs font-display">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[#2B2118]">Include Resolved (Sealed) Glosses</span>
              <input
                type="checkbox"
                checked={includeResolved}
                onChange={(e) => setIncludeResolved(e.target.checked)}
                className="accent-[#9E3B2E]"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[#2B2118]">Include Threaded Replies</span>
              <input
                type="checkbox"
                checked={includeReplies}
                onChange={(e) => setIncludeReplies(e.target.checked)}
                className="accent-[#9E3B2E]"
              />
            </label>
          </div>
        </aside>

        {/* Right Live Preview & Actions */}
        <div className="lg:col-span-8 space-y-6">
          <div className="vellum-card double-rule-border p-5 space-y-4">
            {/* Format Tabs + Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#7A6A55]/30 pb-3">
              <div className="flex bg-[#EFE4CC] p-0.5 rounded-sm border border-[#7A6A55]/30">
                {FORMAT_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setFormat(tab.id)}
                    className={`px-3 py-1 text-xs font-display rounded-xs cursor-pointer ${
                      format === tab.id ? 'bg-[#2B2118] text-[#F7F0DE]' : 'text-[#7A6A55]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EFE4CC] hover:bg-[#E6D7B8] border border-[#7A6A55]/35 rounded-sm text-xs font-display text-[#2B2118] cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#2F5D46]" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2B2118] text-[#F7F0DE] hover:bg-[#9E3B2E] rounded-sm text-xs font-display cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>Download {filename.split('.').pop()?.toUpperCase()}</span>
                </button>

                {canSave && (
                  <button
                    onClick={handleSaveSnapshot}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#9E3B2E] text-[#F7F0DE] border border-[#C9A227]/60 hover:bg-[#822F24] rounded-sm text-xs font-display cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>{saving ? 'Saving…' : 'Save Snapshot'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Stats Strip */}
            <div className="text-[11px] font-display text-[#7A6A55] flex gap-4">
              <span>{stats.documents} manuscripts</span>
              <span>•</span>
              <span>{stats.annotations} glosses</span>
              <span>•</span>
              <span>{stats.replies} replies</span>
            </div>

            {/* Monospace / Clean Code Preview */}
            <pre className="p-4 bg-[#EFE4CC]/65 border border-[#7A6A55]/30 rounded-sm text-xs leading-relaxed text-[#2B2118] overflow-x-auto max-h-[420px] whitespace-pre-wrap font-mono">
              {preview || 'Select at least one manuscript to generate synthesis output…'}
            </pre>
          </div>

          {/* Saved Syntheses Archive */}
          <div className="vellum-card border border-[#7A6A55]/35 rounded-sm p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-[#7A6A55]/25 pb-2">
              <Archive className="w-4 h-4 text-[#9E3B2E]" />
              <h3 className="font-display text-lg font-semibold text-[#2B2118]">
                Saved Syntheses Archive ({savedList.length})
              </h3>
            </div>
            {savedList.length === 0 ? (
              <p className="text-xs italic text-[#7A6A55]">No saved snapshots yet.</p>
            ) : (
              <div className="divide-y divide-[#7A6A55]/20">
                {savedList.map((s) => (
                  <div
                    key={s.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-display font-semibold text-sm text-[#2B2118]">{s.title}</p>
                      <p className="text-[#7A6A55]">
                        By {s.author_name} • {s.created_at}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setTitle(s.title);
                        setPreview(s.content_md);
                      }}
                      className="px-2.5 py-1 bg-[#EFE4CC] hover:bg-[#E6D7B8] border border-[#7A6A55]/30 rounded-sm font-display text-[#2B2118] cursor-pointer"
                    >
                      Load
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
