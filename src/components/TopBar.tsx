import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Code2,
  Download,
  FileCode2,
  FileJson,
  FolderOpen,
  Image as ImageIcon,
  ListTree,
  Moon,
  Network,
  PanelRight,
  Search,
  Share2,
  Sun,
  Workflow,
  GitBranch,
} from 'lucide-react';
import { LayoutMode, ThemeMode } from '../types/diagram';

interface TopBarProps {
  title: string;
  onRenameTitle: (next: string) => void;
  layoutMode: LayoutMode;
  onChangeLayout: (mode: LayoutMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  showEditor: boolean;
  onToggleEditor: () => void;
  showInspector: boolean;
  onToggleInspector: () => void;
  onOpenLibrary: () => void;
  onOpenSearch: () => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onExportMermaid: (includeMeta: boolean) => void;
  onExportJson: () => void;
}

const LAYOUT_OPTIONS: Array<{ id: LayoutMode; label: string; icon: typeof Network }> = [
  { id: 'mindmap', label: 'Mind Map', icon: Network },
  { id: 'tree', label: 'Tree', icon: GitBranch },
  { id: 'topdown', label: 'Hierarchy', icon: Workflow },
  { id: 'outline', label: 'Outline', icon: ListTree },
];

export function TopBar({
  title,
  onRenameTitle,
  layoutMode,
  onChangeLayout,
  theme,
  onToggleTheme,
  showEditor,
  onToggleEditor,
  showInspector,
  onToggleInspector,
  onOpenLibrary,
  onOpenSearch,
  onExportSvg,
  onExportPng,
  onExportMermaid,
  onExportJson,
}: TopBarProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftTitle(title);
  }, [title]);

  useEffect(() => {
    if (editingTitle) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingTitle]);

  useEffect(() => {
    if (!exportOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClick);
    return () => window.removeEventListener('mousedown', handleClick);
  }, [exportOpen]);

  const commitTitle = () => {
    setEditingTitle(false);
    const cleaned = draftTitle.trim();
    if (cleaned && cleaned !== title) {
      onRenameTitle(cleaned);
    } else {
      setDraftTitle(title);
    }
  };

  return (
    <header className="h-14 shrink-0 px-4 flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--surface-panel)] z-30">
      {/* Zone 1: Brand + active diagram selector */}
      <div className="flex items-center gap-3 min-w-0 shrink">
        <div className="flex items-center gap-2 shrink-0 select-none">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            className="text-slate-900 dark:text-slate-100 shrink-0"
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
          <span className="font-[var(--font-display)] text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            Mindino
          </span>
        </div>

        <span className="h-5 w-px bg-[var(--border-hairline)] shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-1 min-w-0">
          {editingTitle ? (
            <input
              ref={inputRef}
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle();
                if (e.key === 'Escape') {
                  setDraftTitle(title);
                  setEditingTitle(false);
                }
              }}
              aria-label="Diagram title"
              className="text-sm font-medium px-2 py-1 rounded-md border border-blue-500 bg-[var(--surface-panel)] text-[var(--ink-primary)] outline-none w-52 max-w-[260px]"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              title="Click to rename diagram"
              className="text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] px-2 py-1 rounded-md transition-colors truncate max-w-[180px] lg:max-w-[260px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {title}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenLibrary}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            title="Switch or manage diagrams"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Library</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>
        </div>
      </div>

      {/* Zone 2: Layout mode segmented control */}
      <nav
        aria-label="Diagram layout mode"
        className="hidden md:flex items-center gap-0.5 p-1 rounded-lg bg-[var(--surface-subtle)] shrink-0"
      >
        {LAYOUT_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = layoutMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeLayout(opt.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                active
                  ? 'bg-[var(--surface-panel)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Workspace actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          title="Search nodes and notes (⌘K or /)"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Search</span>
        </button>

        <button
          type="button"
          onClick={onToggleEditor}
          aria-pressed={showEditor}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            showEditor
              ? 'bg-[var(--surface-subtle)] text-[var(--ink-primary)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
          }`}
          title="Toggle syntax editor"
        >
          <Code2 className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Editor</span>
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          aria-pressed={showInspector}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            showInspector
              ? 'bg-[var(--surface-subtle)] text-[var(--ink-primary)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
          }`}
          title="Toggle node details inspector"
        >
          <PanelRight className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Details</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="p-2 rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        <div className="relative shrink-0" ref={exportRef}>
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>

          {exportOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-60 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-panel)] shadow-lg py-1.5 z-50"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExportSvg();
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2.5"
              >
                <Share2 className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                <span>Download SVG vector</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExportPng();
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2.5"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                <span>Download PNG (2x)</span>
              </button>
              <div className="my-1 border-t border-[var(--border-hairline)]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExportMermaid(false);
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2.5"
              >
                <FileCode2 className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                <span>Plain Mermaid (.mmd)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExportMermaid(true);
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2.5"
              >
                <FileCode2 className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                <span>Mermaid + details (.mmd)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExportJson();
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2.5"
              >
                <FileJson className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                <span>Structured AST (.json)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
