import { useState } from 'react';
import {
  Copy,
  Edit3,
  FileDown,
  Search,
  Trash2,
  Undo2,
} from 'lucide-react';
import { APP_BRAND } from '../config/access';
import {
  exportBlankSheetPdf,
  exportCombinedPdf,
  exportLogoFreePptx,
} from '../services/handwritingRenderer';
import type { SavedDocument, UndoSnapshot } from '../types';

interface LibraryScreenProps {
  library: SavedDocument[];
  undoStack: UndoSnapshot[];
  onOpen: (doc: SavedDocument) => void;
  onRename: (id: string, newTitle: string) => void;
  onDuplicate: (doc: SavedDocument) => void;
  onDelete: (id: string) => void;
  onUndo: () => void;
  onToast: (msg: string) => void;
}

export function LibraryScreen({
  library,
  undoStack,
  onOpen,
  onRename,
  onDuplicate,
  onDelete,
  onUndo,
  onToast,
}: LibraryScreenProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'handwritten' | 'presentation' | 'blank-sheet'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'title'>('newest');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const filtered = library
    .filter((item) => {
      if (typeFilter !== 'all' && item.mode !== typeFilter) return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.mode.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'oldest') return a.updatedAt.localeCompare(b.updatedAt);
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  const handleExport = async (doc: SavedDocument) => {
    if (doc.mode === 'handwritten') await exportCombinedPdf(doc);
    else if (doc.mode === 'presentation') await exportLogoFreePptx(doc.title, doc.slides);
    else exportBlankSheetPdf(doc.blankTemplate, doc.title);
    onToast('Exported logo-free file!');
  };

  return (
    <div className="max-w-2xl mx-auto px-4 pt-safe-top pb-28 space-y-4 animate-view-in">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-extrabold text-[#7f1d1d]">Library &amp; History</h2>
          <p className="text-[12px] text-slate-500">
            {library.length} saved item{library.length === 1 ? '' : 's'} • Auto-backup active
          </p>
        </div>

        <button
          onClick={onUndo}
          disabled={undoStack.length === 0}
          className="px-3 py-2 rounded-2xl glass-pill text-[12px] font-bold text-[#7f1d1d] disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5 text-[#dc2626]" />
          <span>Undo{undoStack.length > 0 ? ` (${undoStack.length})` : ''}</span>
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search saved assignments, slides, subjects…"
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl glass border border-red-100 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-red-500/30"
        />
      </div>

      {/* Filter & Sort */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'handwritten', label: 'Handwritten' },
              { id: 'presentation', label: 'Slides' },
              { id: 'blank-sheet', label: 'Sheet' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => setTypeFilter(f.id)}
              className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                typeFilter === f.id ? 'bg-[#7f1d1d] text-white' : 'bg-white text-slate-600'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'title')}
          className="shrink-0 px-2 py-1 rounded-xl bg-white text-[11px] font-bold text-[#5c1118] border border-stone-200"
        >
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="title">A–Z</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="glass rounded-[26px] p-10 text-center">
          <img src={APP_BRAND.mascotPath} alt="" className="w-20 h-20 mx-auto object-contain mix-blend-multiply mb-2" />
          <p className="text-[14.5px] font-bold text-[#7f1d1d]">
            {library.length === 0 ? 'Your library is empty' : 'No matching sheets'}
          </p>
          <p className="text-[12.5px] text-slate-500 mt-1">
            {library.length === 0 ? 'Create your first handwritten sheet to save it here.' : 'Try another keyword.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((doc) => {
            const isEditing = editingId === doc.id;
            return (
              <div key={doc.id} className="glass rounded-[22px] p-4 space-y-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-100 text-[#b91c1c]">
                      {doc.mode}
                    </span>
                    <span className="text-[11px] text-slate-500">{new Date(doc.updatedAt).toLocaleDateString()}</span>
                  </div>

                  {isEditing ? (
                    <div className="flex gap-1.5 mt-1">
                      <input
                        autoFocus
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && editTitle.trim()) {
                            onRename(doc.id, editTitle.trim());
                            setEditingId(null);
                          }
                        }}
                        className="flex-1 px-2.5 py-1 rounded-lg border border-[#dc2626] bg-white text-[13.5px] font-bold"
                      />
                      <button
                        onClick={() => {
                          if (editTitle.trim()) onRename(doc.id, editTitle.trim());
                          setEditingId(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#dc2626] text-white text-[12px] font-bold cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <button onClick={() => onOpen(doc)} className="text-left block w-full cursor-pointer">
                      <div className="text-[14.5px] font-extrabold text-[#7f1d1d] truncate">{doc.title}</div>
                      <div className="text-[12px] text-slate-500 mt-0.5 truncate">
                        {doc.mode === 'handwritten' ? `${doc.pages.length} pages • ${doc.subject}` : doc.mode === 'presentation' ? `${doc.slides.length} slides` : doc.blankTemplate}
                      </div>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-red-100/70">
                  <button onClick={() => onOpen(doc)} className="px-3 py-1.5 rounded-xl bg-[#dc2626] text-white text-[11.5px] font-bold cursor-pointer">
                    Open / Regen
                  </button>
                  <button onClick={() => void handleExport(doc)} className="px-2.5 py-1.5 rounded-xl bg-white border border-red-100 text-[#7f1d1d] text-[11.5px] font-bold flex items-center gap-1 cursor-pointer">
                    <FileDown className="w-3.5 h-3.5 text-[#dc2626]" /> PDF
                  </button>
                  <button onClick={() => { setEditingId(doc.id); setEditTitle(doc.title); }} className="px-2.5 py-1.5 rounded-xl bg-white border border-red-100 text-slate-700 text-[11.5px] font-bold flex items-center gap-1 cursor-pointer">
                    <Edit3 className="w-3.5 h-3.5" /> Rename
                  </button>
                  <button onClick={() => onDuplicate(doc)} className="px-2.5 py-1.5 rounded-xl bg-white border border-red-100 text-slate-700 text-[11.5px] font-bold flex items-center gap-1 cursor-pointer">
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                  <button onClick={() => onDelete(doc.id)} className="ml-auto px-2.5 py-1.5 rounded-xl bg-red-50 border border-red-200 text-[#dc2626] text-[11.5px] font-bold flex items-center gap-1 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
