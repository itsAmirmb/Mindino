import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Code2,
  Download,
  FileCode2,
  FileJson,
  FolderOpen,
  Image as ImageIcon,
  Info,
  ListTree,
  Maximize,
  Minimize,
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
import { APP_INFO } from '../config/appInfo';

interface TopBarProps {
  title: string;
  onRenameTitle: (next: string) => void;
  layoutMode: LayoutMode;
  onChangeLayout: (mode: LayoutMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  showEditor: boolean;
  onToggleEditor: () => void;
  showInspector: boolean;
  onToggleInspector: () => void;
  onOpenLibrary: () => void;
  onOpenSearch: () => void;
  onOpenAbout: () => void;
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
  isFullscreen,
  onToggleFullscreen,
  showEditor,
  onToggleEditor,
  showInspector,
  onToggleInspector,
  onOpenLibrary,
  onOpenSearch,
  onOpenAbout,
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
    <div className="shrink-0 z-30 bg-[var(--surface-panel)] pt-[env(safe-area-inset-top)]">
      <header className="h-14 landscape-short:h-11 ps-[max(0.75rem,env(safe-area-inset-left))] pe-[max(0.75rem,env(safe-area-inset-right))] sm:ps-[max(1rem,env(safe-area-inset-left))] sm:pe-[max(1rem,env(safe-area-inset-right))] flex items-center justify-between gap-2 sm:gap-4 border-b border-[var(--border-hairline)]">
        {/* Zone 1: Brand + active diagram selector */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 select-none">
            <svg
              width="22"
              height="22"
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
            <span className="hidden sm:inline font-[var(--font-display)] text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
              Mindino
            </span>
          </div>

          <span className="hidden sm:block h-5 w-px bg-[var(--border-hairline)] shrink-0" aria-hidden="true" />

          <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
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
                dir="auto"
                className="text-sm font-medium px-2 py-1 rounded-md border border-blue-500 bg-[var(--surface-panel)] text-[var(--ink-primary)] outline-none w-36 sm:w-52 max-w-[260px]"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingTitle(true)}
                title="Click to rename diagram"
                dir="auto"
                className="text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] px-1.5 sm:px-2 py-1 rounded-md transition-colors truncate max-w-[116px] sm:max-w-[190px] lg:max-w-[260px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {title}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenLibrary}
              className="flex items-center gap-1 p-1.5 sm:px-2 sm:py-1 rounded-md text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              title="Switch or manage diagrams"
              aria-label="Open diagram library"
            >
              <FolderOpen className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Library</span>
              <ChevronDown className="hidden sm:inline w-3 h-3 opacity-70" />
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
      <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-md text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          title="Search nodes and notes (⌘K or /)"
          aria-label="Search nodes"
        >
          <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          <span className="hidden xl:inline">Search</span>
        </button>

        <button
          type="button"
          onClick={onToggleEditor}
          aria-pressed={showEditor}
          aria-label="Toggle syntax editor"
          className={`flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            showEditor
              ? 'bg-[var(--surface-subtle)] text-[var(--ink-primary)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
          }`}
          title="Toggle syntax editor"
        >
          <Code2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          <span className="hidden lg:inline">Editor</span>
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          aria-pressed={showInspector}
          aria-label="Toggle details sidebar"
          className={`flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            showInspector
              ? 'bg-[var(--surface-subtle)] text-[var(--ink-primary)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
          }`}
          title="Toggle node details sidebar"
        >
          <PanelRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          <span className="hidden lg:inline">Details</span>
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-pressed={isFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={isFullscreen ? 'Exit fullscreen (Esc or Shift+F)' : 'Enter fullscreen (Shift+F)'}
          className="p-2 landscape-short:p-1.5 rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="p-2 landscape-short:p-1.5 rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenAbout}
          className="hidden sm:flex landscape-short:hidden lg:landscape-short:flex p-2 landscape-short:p-1.5 rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label={`About Mindino v${APP_INFO.version}`}
          title={`About Mindino (v${APP_INFO.version})`}
        >
          <Info className="w-4 h-4" />
        </button>

        <div className="relative shrink-0" ref={exportRef}>
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            aria-label="Export diagram"
            className="flex items-center gap-1.5 p-2 landscape-short:p-1.5 sm:px-3 sm:py-1.5 landscape-short:sm:px-2.5 landscape-short:sm:py-1 rounded-md text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>

          {exportOpen && (
            <div
              role="menu"
              className="absolute end-0 mt-2 w-60 max-h-[calc(100dvh-4rem)] overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-panel)] shadow-lg py-1.5 z-50"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExportSvg();
                }}
                className="w-full px-3 py-2 text-start text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2.5"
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
                className="w-full px-3 py-2 text-start text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2.5"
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
                className="w-full px-3 py-2 text-start text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2.5"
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
                className="w-full px-3 py-2 text-start text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2.5"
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
                className="w-full px-3 py-2 text-start text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] flex items-center gap-2.5"
              >
                <FileJson className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                <span>Structured AST (.json)</span>
              </button>
              <div className="my-1 border-t border-[var(--border-hairline)]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onOpenAbout();
                }}
                className="w-full px-3 py-2 text-start text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2.5">
                  <Info className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                  <span>About Mindino</span>
                </span>
                <span className="text-[11px] font-mono text-[var(--ink-muted)] tabular-nums">
                  v{APP_INFO.version}
                </span>
              </button>
            </div>
          )}
        </div>
        </div>
      </header>

      {/* Compact mobile layout switcher strip (keeps Mind Map / Tree / Hierarchy / Outline accessible on phones) */}
      <nav
        aria-label="Diagram layout mode"
        className="md:hidden h-10 landscape-short:h-8 ps-[max(0.5rem,env(safe-area-inset-left))] pe-[max(0.5rem,env(safe-area-inset-right))] flex items-center gap-1 border-b border-[var(--border-hairline)] overflow-x-auto bg-[var(--surface-panel)]"
      >
        {LAYOUT_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = layoutMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeLayout(opt.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--surface-subtle)] text-[var(--ink-primary)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
