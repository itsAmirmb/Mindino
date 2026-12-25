import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Copy,
  ExternalLink,
  FileUp,
  GitBranch,
  Plus,
  Search,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import { DiagramDocument, ParsedDiagram, getBranchPalette } from '../types/diagram';
import { APP_INFO, RELEASE_HISTORY } from '../config/appInfo';

/* ---------- Search Modal ---------- */
interface SearchModalProps {
  open: boolean;
  parsed: ParsedDiagram;
  onSelectResult: (nodeId: string) => void;
  onClose: () => void;
}

export function SearchModal({
  open,
  parsed,
  onSelectResult,
  onClose,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const normalizedResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = parsed.orderedNodes;
    if (!q) {
      return all.slice(0, 14).map((node) => ({
        node,
        snippet: node.notes[0]?.text ?? '',
      }));
    }

    return all
      .map((node) => {
        const labelMatch = node.label.toLowerCase().includes(q);
        const noteMatch = node.notes.find((n) => n.text.toLowerCase().includes(q));
        const propMatch = node.properties.find(
          (p) => p.key.toLowerCase().includes(q) || p.value.toLowerCase().includes(q)
        );
        const tagMatch = node.tags.some((t) => t.toLowerCase().includes(q));
        if (!labelMatch && !noteMatch && !propMatch && !tagMatch) return null;
        const snippet = propMatch
          ? `${propMatch.key}: ${propMatch.value}`
          : noteMatch?.text ?? '';
        const score = labelMatch ? 3 : propMatch ? 2 : 1;
        return { node, snippet, score };
      })
      .filter(
        (x): x is { node: ParsedDiagram['orderedNodes'][number]; snippet: string; score: number } =>
          x !== null
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, 20)
      .map(({ node, snippet }) => ({ node, snippet }));
  }, [parsed.orderedNodes, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12dvh] landscape-short:pt-[max(0.75rem,env(safe-area-inset-top))] ps-[max(1rem,env(safe-area-inset-left))] pe-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-950/35 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search diagram nodes"
        className="w-full max-w-xl rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-panel)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-hairline)]">
          <Search className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(normalizedResults.length - 1, i + 1));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              }
              if (e.key === 'Enter' && normalizedResults[activeIdx]) {
                onSelectResult(normalizedResults[activeIdx].node.id);
                onClose();
              }
            }}
            placeholder="Search nodes, notes, properties, or papers..."
            dir="auto"
            className="flex-1 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 landscape-short:max-h-[calc(100dvh-5.5rem)] overflow-y-auto py-1.5">
          {normalizedResults.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--ink-muted)]">
              No matching nodes found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            normalizedResults.map(({ node, snippet }, idx) => {
              const palette = getBranchPalette(node.branchIndex);
              const parent = node.parentId ? parsed.nodesById.get(node.parentId) : null;
              return (
                <button
                  key={node.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    onSelectResult(node.id);
                    onClose();
                  }}
                  className={`w-full px-4 py-2.5 text-start flex items-start gap-2.5 transition-colors ${
                    idx === activeIdx ? 'bg-[var(--surface-subtle)]' : ''
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0 mt-1.5"
                    style={{
                      backgroundColor: node.isRoot ? '#2563eb' : palette.dot,
                    }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span dir="auto" className="text-sm font-medium text-[var(--ink-primary)] truncate">
                        {node.label}
                      </span>
                      <span dir="auto" className="text-[11px] text-[var(--ink-muted)] shrink-0 truncate max-w-[160px]">
                        {parent ? parent.label : 'Root'}
                      </span>
                    </div>
                    {snippet && (
                      <p dir="auto" className="mt-0.5 text-xs text-[var(--ink-muted)] truncate">
                        {snippet}
                      </p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
          <span>Use arrow keys to navigate, Enter to jump</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Library Modal ---------- */
interface LibraryModalProps {
  open: boolean;
  documents: DiagramDocument[];
  activeId: string;
  onSelectDocument: (id: string) => void;
  onCreateDocument: () => void;
  onDuplicateDocument: (doc: DiagramDocument) => void;
  onDeleteDocument: (id: string) => void;
  onImportFile: (file: File) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export function LibraryModal({
  open,
  documents,
  activeId,
  onSelectDocument,
  onCreateDocument,
  onDuplicateDocument,
  onDeleteDocument,
  onImportFile,
  onClose,
}: LibraryModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setImportError(null);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center ps-[max(1rem,env(safe-area-inset-left))] pe-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-950/35 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Diagram library"
        className="w-full max-w-2xl rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-panel)] shadow-2xl overflow-hidden flex flex-col max-h-[82dvh] landscape-short:max-h-[92dvh]"
      >
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-[var(--font-display)] text-base font-bold text-[var(--ink-primary)]">
              Diagram Library
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Changes save automatically in this browser.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".mmd,.txt,.md,.json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setImportError(null);
                const result = await onImportFile(file);
                if (result.ok) {
                  onClose();
                } else {
                  setImportError(result.error ?? 'Invalid mindmap file.');
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-hairline)] text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] whitespace-nowrap"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Import file</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCreateDocument();
                onClose();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:opacity-90 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New diagram</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close library"
              className="p-1.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {importError && (
          <div
            role="alert"
            className="mx-5 mt-3.5 px-3 py-2.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300 flex items-start justify-between gap-2.5 shrink-0"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-snug">{importError}</span>
            </div>
            <button
              type="button"
              onClick={() => setImportError(null)}
              aria-label="Dismiss import error"
              className="p-0.5 rounded hover:bg-rose-100 dark:hover:bg-rose-900/40 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {documents.map((doc) => {
            const isActive = doc.id === activeId;
            return (
              <div
                key={doc.id}
                className={`rounded-lg border p-4 flex flex-col justify-between transition-colors ${
                  isActive
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/25'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)]/60 hover:border-[var(--border-strong)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectDocument(doc.id);
                    onClose();
                  }}
                  className="text-start flex-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                    <span>{doc.category}</span>
                    {isActive && (
                      <span className="text-blue-600 dark:text-blue-400 font-semibold">
                        Open
                      </span>
                    )}
                  </div>
                  <h3 dir="auto" className="mt-1 font-[var(--font-display)] text-sm font-semibold text-[var(--ink-primary)]">
                    {doc.title}
                  </h3>
                  <p dir="auto" className="mt-1 text-xs text-[var(--ink-secondary)] leading-relaxed line-clamp-2">
                    {doc.description}
                  </p>
                </button>

                <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                  <span>{doc.isBuiltIn ? 'Starter template' : 'Saved locally'}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicateDocument(doc)}
                      title="Duplicate diagram"
                      className="p-1 rounded hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {documents.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteDocument(doc.id)}
                        title="Delete diagram"
                        className="p-1 rounded hover:bg-[var(--surface-subtle)] hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- Syntax Guide Modal ---------- */
interface SyntaxGuideModalProps {
  open: boolean;
  onInsertSnippet: (snippet: string) => void;
  onClose: () => void;
}

const SNIPPETS = [
  {
    title: 'Plain Mermaid Mind Map',
    desc: 'Standard indentation creates hierarchy automatically.',
    code: `mindmap
  root((Topic Title))
    Branch One
      Sub-topic A
      Sub-topic B
    Branch Two`,
  },
  {
    title: 'Rich Node Details (@Fields & > Notes)',
    desc: 'Attach summaries, structured properties, and links directly beneath any node.',
    code: `    Example Branch
      > A concise academic summary with [source link](https://example.org).
      @Problem Name: Opinion Maximization
      @Core Goal: Shift equilibrium public sentiment
      @Key Papers: DeGroot (1974) · Friedkin & Johnsen (1990)
      #research #networks`,
  },
  {
    title: 'Node Shapes',
    desc: 'Use Mermaid-compatible delimiters for semantic distinction.',
    code: `    ((Central / Circle))
    (Rounded Pill)
    [Square Box]
    {{Model / Hexagon}}
    )Cloud(`,
  },
];

export function SyntaxGuideModal({
  open,
  onInsertSnippet,
  onClose,
}: SyntaxGuideModalProps) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center ps-[max(1rem,env(safe-area-inset-left))] pe-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-950/35 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mindino syntax guide"
        className="w-full max-w-xl rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-panel)] shadow-2xl overflow-hidden flex flex-col max-h-[82dvh] landscape-short:max-h-[92dvh]"
      >
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div>
            <h2 className="font-[var(--font-display)] text-base font-bold text-[var(--ink-primary)]">
              Syntax Reference
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              100% Mermaid mindmap compatible, with optional rich metadata lines.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close syntax guide"
            className="p-1.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {SNIPPETS.map((s, idx) => (
            <div key={s.title}>
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    {s.title}
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)]">{s.desc}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(s.code).catch(() => {});
                      setCopiedIdx(idx);
                      setTimeout(() => setCopiedIdx(null), 1500);
                    }}
                    className="flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  >
                    {copiedIdx === idx ? (
                      <>
                        <Check className="w-3 h-3 text-teal-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onInsertSnippet(s.code);
                        onClose();
                      }}
                      className="px-2 py-1 rounded bg-slate-900 dark:bg-blue-600 text-white text-[11px] font-medium hover:opacity-90"
                    >
                      Append
                    </button>
                  )}
                </div>
              </div>
              <pre dir="ltr" className="p-3 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-xs font-mono text-[var(--ink-primary)] text-left overflow-x-auto leading-relaxed">
                {s.code}
              </pre>
            </div>
          ))}

          <div className="pt-3 border-t border-[var(--border-hairline)]">
            <h3 className="text-xs font-semibold text-[var(--ink-primary)] mb-2">
              Keyboard Shortcuts
            </h3>
            <div className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-xs text-[var(--ink-secondary)]">
              <span>Search nodes</span>
              <span dir="ltr" className="font-mono text-end text-[var(--ink-muted)]">Cmd/Ctrl + K or /</span>
              <span>Fit diagram to view</span>
              <span dir="ltr" className="font-mono text-end text-[var(--ink-muted)]">F</span>
              <span>Toggle fullscreen</span>
              <span dir="ltr" className="font-mono text-end text-[var(--ink-muted)]">Shift + F</span>
              <span>Expand / collapse selected</span>
              <span dir="ltr" className="font-mono text-end text-[var(--ink-muted)]">Space</span>
              <span>Navigate hierarchy</span>
              <span dir="ltr" className="font-mono text-end text-[var(--ink-muted)]">Arrow keys</span>
              <span>Exit branch focus</span>
              <span dir="ltr" className="font-mono text-end text-[var(--ink-muted)]">Esc</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- About Modal ---------- */
interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  const [tab, setTab] = useState<'overview' | 'changelog'>('overview');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center ps-[max(1rem,env(safe-area-inset-left))] pe-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-950/35 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="About Mindino"
        className="w-full max-w-lg rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-panel)] shadow-2xl overflow-hidden flex flex-col max-h-[86dvh] landscape-short:max-h-[92dvh]"
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-3 border-b border-[var(--border-hairline)] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="text-slate-900 dark:text-slate-100"
                  aria-hidden="true"
                >
                  <circle cx="6" cy="12" r="2.75" fill="currentColor" />
                  <circle cx="18" cy="6.5" r="2.25" fill="#2563eb" />
                  <circle cx="18" cy="17.5" r="2.25" fill="#0d9488" />
                  <path
                    d="M8.6 11C11.5 10.6 12.2 6.8 15.6 6.6M8.6 13C11.5 13.4 12.2 17.2 15.6 17.4"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="min-w-0">
                <h2 className="font-[var(--font-display)] text-lg font-bold tracking-tight text-[var(--ink-primary)] leading-tight">
                  {APP_INFO.name}
                </h2>
                <p className="mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
                  Version {APP_INFO.version} · {APP_INFO.license} License · {APP_INFO.releaseDateLabel}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close about dialog"
              className="p-1.5 -me-1 -mt-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label="About sections"
            className="mt-3.5 inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--surface-subtle)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'overview'}
              onClick={() => setTab('overview')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                tab === 'overview'
                  ? 'bg-[var(--surface-panel)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'changelog'}
              onClick={() => setTab('changelog')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors tabular-nums ${
                tab === 'changelog'
                  ? 'bg-[var(--surface-panel)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Changelog ({RELEASE_HISTORY.length})
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {tab === 'overview' ? (
            <div className="space-y-4">
              <p className="text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                {APP_INFO.tagline}
              </p>

              <div>
                <h3 className="text-xs font-semibold text-[var(--ink-primary)] mb-2">
                  Highlights in v{APP_INFO.version}
                </h3>
                <ul className="space-y-1.5 text-xs text-[var(--ink-secondary)] leading-relaxed">
                  {APP_INFO.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0 mt-1.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {RELEASE_HISTORY.map((release, idx) => (
                <article
                  key={release.version}
                  className={idx > 0 ? 'pt-4 border-t border-[var(--border-hairline)]' : ''}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-[var(--font-display)] text-sm font-bold text-[var(--ink-primary)] tabular-nums">
                      v{release.version}
                      {release.version === APP_INFO.version && (
                        <span className="ml-2 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                          Current
                        </span>
                      )}
                    </h3>
                    <span className="text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">
                      {release.date}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)] leading-relaxed">
                    {release.summary}
                  </p>
                  <div className="mt-2.5 space-y-2.5">
                    {release.sections.map((sec) => (
                      <div key={sec.label}>
                        <p className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase tracking-wider mb-1">
                          {sec.label}
                        </p>
                        <ul className="space-y-1 text-xs text-[var(--ink-secondary)] leading-relaxed">
                          {sec.items.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <span
                                className="w-1 h-1 rounded-full bg-[var(--ink-muted)] shrink-0 mt-1.5"
                                aria-hidden="true"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Footer links */}
        <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--surface-canvas)]/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <a
            href={APP_INFO.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>GitHub</span>
            <ExternalLink className="w-3 h-3 opacity-80" />
          </a>

          <div className="flex items-center gap-3 text-xs font-medium">
            <a
              href={APP_INFO.changelogUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline whitespace-nowrap"
            >
              Changelog
            </a>
            <a
              href={APP_INFO.releasesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline whitespace-nowrap"
            >
              Releases
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

