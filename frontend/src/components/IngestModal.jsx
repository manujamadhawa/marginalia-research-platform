import { useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { X, Upload, FileText, BookPlus, Loader2 } from 'lucide-react';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const SPINE_COLORS = [
  { name: 'Madder Red', hex: '#9E3B2E' },
  { name: 'Lapis Blue', hex: '#2A4D9B' },
  { name: 'Forest Iron-Gall', hex: '#2F5D46' },
  { name: 'Deep Umber', hex: '#5C3D28' },
  { name: 'Gilded Ochre', hex: '#8B6914' }
];

export default function IngestModal() {
  const { isIngestOpen, setIngestOpen, ingestDocument } = useMarginaliaStore();

  const [mode, setMode] = useState('pdf'); // 'pdf' | 'text'
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [venue, setVenue] = useState('');
  const [spineColor, setSpineColor] = useState('#9E3B2E');
  const [rawText, setRawText] = useState('');
  const [extractedPages, setExtractedPages] = useState([]);
  const [pdfName, setPdfName] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!isIngestOpen) return null;

  const resetForm = () => {
    setTitle('');
    setAuthors('');
    setYear(String(new Date().getFullYear()));
    setVenue('');
    setSpineColor('#9E3B2E');
    setRawText('');
    setExtractedPages([]);
    setPdfName('');
    setError(null);
  };

  const handleClose = () => {
    resetForm();
    setIngestOpen(false);
  };

  const handlePdfFile = async (file) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid PDF file.');
      return;
    }

    setError(null);
    setExtracting(true);
    setPdfName(file.name);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const pages = [];

      for (let i = 1; i <= pdf.numPages; i += 1) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const text = textContent.items
          .map((item) => item.str)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();

        if (text) {
          pages.push({
            page_number: i,
            section_title: `Page ${i}`,
            content_text: text
          });
        }
      }

      if (pages.length === 0) {
        setError('No selectable text layer found in this PDF. Try the "Paste Manuscript Text" tab.');
      } else {
        setExtractedPages(pages);
        if (!title) {
          setTitle(file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '));
        }
      }
    } catch (err) {
      setError(`Failed to parse PDF: ${err.message}`);
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!title.trim() || !authors.trim()) {
      setError('Title and authors are required.');
      return;
    }
    if (mode === 'pdf' && extractedPages.length === 0) {
      setError('Please drop or select a PDF with extractable text.');
      return;
    }
    if (mode === 'text' && !rawText.trim()) {
      setError('Please paste the manuscript text.');
      return;
    }

    setSubmitting(true);
    try {
      await ingestDocument({
        title: title.trim(),
        authors: authors.trim(),
        year: Number(year) || new Date().getFullYear(),
        venue: venue.trim() || 'Working Manuscript',
        spine_color: spineColor,
        pages: mode === 'pdf' ? extractedPages : undefined,
        raw_text: mode === 'text' ? rawText.trim() : undefined
      });
      handleClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#2B2118]/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl vellum-card double-rule-border p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#7A6A55]/30 pb-3 mb-5">
          <div className="flex items-center gap-2.5">
            <BookPlus className="w-5 h-5 text-[#9E3B2E]" />
            <h3 className="font-display text-2xl font-semibold text-[#2B2118]">
              Ingest New Manuscript
            </h3>
          </div>
          <button
            onClick={handleClose}
            className="p-1 text-[#7A6A55] hover:text-[#2B2118] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="flex gap-2 mb-5 bg-[#EFE4CC] p-1 rounded-sm border border-[#7A6A55]/30">
          <button
            type="button"
            onClick={() => setMode('pdf')}
            className={`flex-1 py-1.5 text-sm font-display rounded-xs flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'pdf' ? 'bg-[#2B2118] text-[#F7F0DE]' : 'text-[#7A6A55]'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Upload PDF (pdfjs-dist)</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`flex-1 py-1.5 text-sm font-display rounded-xs flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'text' ? 'bg-[#2B2118] text-[#F7F0DE]' : 'text-[#7A6A55]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Paste Manuscript Text</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'pdf' ? (
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handlePdfFile(e.dataTransfer.files?.[0]);
              }}
              className="block border-2 border-dashed border-[#7A6A55]/45 rounded-sm p-6 text-center bg-[#EFE4CC]/50 hover:bg-[#EFE4CC] transition-colors cursor-pointer"
            >
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => handlePdfFile(e.target.files?.[0])}
              />
              {extracting ? (
                <div className="flex flex-col items-center gap-2 text-[#2B2118]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#9E3B2E]" />
                  <span className="font-display text-sm">Extracting text layers from {pdfName}…</span>
                </div>
              ) : extractedPages.length > 0 ? (
                <div className="space-y-1">
                  <p className="font-display text-base font-semibold text-[#2F5D46]">
                    ✓ Extracted {extractedPages.length} pages from {pdfName}
                  </p>
                  <p className="text-xs text-[#7A6A55]">Click or drop another PDF to replace</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Upload className="w-7 h-7 mx-auto text-[#9E3B2E]" />
                  <p className="font-display text-base text-[#2B2118]">
                    Drop a research PDF here, or click to browse
                  </p>
                  <p className="text-xs text-[#7A6A55]">
                    Per-page text layers are extracted locally in your browser
                  </p>
                </div>
              )}
            </label>
          ) : (
            <div>
              <label className="block running-header text-[11px] mb-1">
                Manuscript Text (paragraphs separated by blank lines)
              </label>
              <textarea
                rows={6}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste abstract, sections, or full paper prose here…"
                className="w-full p-3 bg-[#EFE4CC]/60 border border-[#7A6A55]/40 rounded-sm text-sm font-manuscript focus:outline-none focus:border-[#9E3B2E]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block running-header text-[11px] mb-1">Manuscript Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Epistemic Provenance in Collaborative Reading"
                className="w-full px-3 py-2 bg-[#EFE4CC]/60 border border-[#7A6A55]/40 rounded-sm text-sm focus:outline-none focus:border-[#9E3B2E]"
              />
            </div>

            <div>
              <label className="block running-header text-[11px] mb-1">Authors *</label>
              <input
                type="text"
                value={authors}
                onChange={(e) => setAuthors(e.target.value)}
                placeholder="e.g., Vance, E., & Silva, A."
                className="w-full px-3 py-2 bg-[#EFE4CC]/60 border border-[#7A6A55]/40 rounded-sm text-sm focus:outline-none focus:border-[#9E3B2E]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block running-header text-[11px] mb-1">Year</label>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full px-3 py-2 bg-[#EFE4CC]/60 border border-[#7A6A55]/40 rounded-sm text-sm focus:outline-none focus:border-[#9E3B2E]"
                />
              </div>
              <div>
                <label className="block running-header text-[11px] mb-1">Venue</label>
                <input
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Preprint"
                  className="w-full px-3 py-2 bg-[#EFE4CC]/60 border border-[#7A6A55]/40 rounded-sm text-sm focus:outline-none focus:border-[#9E3B2E]"
                />
              </div>
            </div>
          </div>

          {/* Binding Spine Color */}
          <div>
            <label className="block running-header text-[11px] mb-1.5">Binding Spine Color</label>
            <div className="flex flex-wrap gap-2">
              {SPINE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setSpineColor(c.hex)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-sm border text-xs font-display cursor-pointer ${
                    spineColor === c.hex
                      ? 'border-[#2B2118] bg-[#EFE4CC] font-semibold'
                      : 'border-[#7A6A55]/30 bg-transparent'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-[#2B2118]/30"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-2.5 bg-[#9E3B2E]/10 border border-[#9E3B2E]/40 text-[#9E3B2E] text-xs rounded-sm">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-[#7A6A55]/25">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-sm font-display text-[#7A6A55] hover:text-[#2B2118] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || extracting}
              className="px-5 py-2 bg-[#9E3B2E] text-[#F7F0DE] font-display text-sm rounded-sm border border-[#C9A227]/60 hover:bg-[#822F24] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Binding Volume…' : 'Place on Oak Shelf'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
