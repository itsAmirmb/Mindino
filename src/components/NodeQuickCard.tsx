import { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  ExternalLink,
  Focus,
  FolderMinus,
  FolderPlus,
  PanelRightOpen,
  X,
} from 'lucide-react';
import {
  DiagramNode,
  ParsedDiagram,
  ThemeMode,
  getBranchPalette,
} from '../types/diagram';
import { analyzeChildGroups } from '../parser/mindinoParser';

interface AnchorRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  centerY: number;
}

interface NodeQuickCardProps {
  node: DiagramNode;
  parsed: ParsedDiagram;
  theme: ThemeMode;
  isCollapsed: boolean;
  isFocusedHere: boolean;
  anchorRect: AnchorRect | null;
  containerSize: { width: number; height: number };
  onOpenSidebar: () => void;
  onToggleCollapse: () => void;
  onFocusBranch: () => void;
  onSelectChild: (nodeId: string) => void;
  canGoBack: boolean;
  canGoForward: boolean;
  onNavigateBack: () => void;
  onNavigateForward: () => void;
  onClose: () => void;
}

function QuickRichText({ text }: { text: string }) {
  const parts: Array<string | { label: string; url: string }> = [];
  const regex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s)]+)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) parts.push(text.slice(lastIdx, match.index));
    if (match[1] && match[2]) parts.push({ label: match[1], url: match[2] });
    else if (match[3]) parts.push({ label: match[3], url: match[3] });
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < text.length) parts.push(text.slice(lastIdx));

  return (
    <>
      {parts.map((part, idx) =>
        typeof part === 'string' ? (
          <span key={idx}>{part}</span>
        ) : (
          <a
            key={idx}
            href={part.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-baseline gap-0.5"
          >
            <span>{part.label}</span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0 translate-y-[1px]" />
          </a>
        )
      )}
    </>
  );
}

export function NodeQuickCard({
  node,
  parsed,
  theme,
  isCollapsed,
  isFocusedHere,
  anchorRect,
  containerSize,
  onOpenSidebar,
  onToggleCollapse,
  onFocusBranch,
  onSelectChild,
  canGoBack,
  canGoForward,
  onNavigateBack,
  onNavigateForward,
  onClose,
}: NodeQuickCardProps) {
  const isDark = theme === 'dark';
  const palette = getBranchPalette(node.branchIndex);
  const dotColor = node.isRoot ? '#2563eb' : isDark ? palette.dotDark : palette.dot;
  const parent = node.parentId ? parsed.nodesById.get(node.parentId) : null;
  const childGroups = useMemo(() => analyzeChildGroups(node), [node]);
  const hasChildren = node.children.length > 0;
  const isCompactViewport = containerSize.width < 640;
  const isLandscapeShort = containerSize.width >= 560 && containerSize.height <= 460;

  // Smart desktop positioning anchored beside the clicked node, clamped inside viewport
  const desktopStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (isCompactViewport || isLandscapeShort || !anchorRect) return undefined;
    const cardW = 340;
    const estH = 320;
    const gap = 16;
    const margin = 12;

    let left = anchorRect.right + gap;
    if (left + cardW > containerSize.width - margin) {
      const tryLeft = anchorRect.left - cardW - gap;
      if (tryLeft >= margin) {
        left = tryLeft;
      } else {
        left = Math.max(margin, Math.min(containerSize.width - cardW - margin, anchorRect.left));
      }
    }

    const top = Math.max(
      margin + 36,
      Math.min(containerSize.height - estH - margin, anchorRect.centerY - 72)
    );

    return {
      width: cardW,
      left,
      top,
      maxHeight: Math.max(220, containerSize.height - top - margin - 48),
    };
  }, [anchorRect, containerSize.width, containerSize.height, isCompactViewport, isLandscapeShort]);

  const cardInner = (
    <>
      {/* Subtle mobile sheet grab handle (portrait phones only) */}
      <div className="sm:hidden landscape-short:hidden flex justify-center pt-2 pb-1 shrink-0" aria-hidden="true">
        <span className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
      </div>

      {/* Header */}
      <div className="px-4 pt-3 pb-2.5 flex items-start justify-between gap-2.5 border-b border-[var(--border-hairline)] shrink-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: dotColor }}
              aria-hidden="true"
            />
            <span dir="auto" className="truncate">
              {node.isRoot ? 'Root topic' : parent ? parent.label : `Level ${node.depth}`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">Level {node.depth}</span>
          </div>
          <h3 dir="auto" className="mt-1 font-[var(--font-display)] text-[15.5px] font-bold tracking-tight leading-snug text-[var(--ink-primary)] break-words">
            {node.label}
          </h3>
        </div>
        <div className="flex items-center gap-0.5 -me-1 -mt-0.5 shrink-0">
          <button
            type="button"
            onClick={onNavigateBack}
            disabled={!canGoBack}
            aria-label="Previous visited node"
            title="Back (previous node)"
            className="p-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
          <button
            type="button"
            onClick={onNavigateForward}
            disabled={!canGoForward}
            aria-label="Next visited node"
            title="Forward (next node)"
            className="p-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
          <span className="h-4 w-px bg-[var(--border-hairline)] mx-0.5" aria-hidden="true" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close overview card"
            className="p-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div
        data-allow-scroll="true"
        className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3.5"
      >
        {/* Overview note */}
        {node.notes.length > 0 && (
          <div>
            <p className="text-[11px] font-medium text-[var(--ink-muted)] mb-1">Overview</p>
            <p dir="auto" className="text-[13px] leading-[1.55] text-[var(--ink-secondary)]">
              <QuickRichText text={node.notes[0].text} />
            </p>
          </div>
        )}

        {/* Structured Properties (@Key: Value) */}
        {node.properties.length > 0 && (
          <div>
            <p className="text-[11px] font-medium text-[var(--ink-muted)] mb-1">Details</p>
            <dl className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
              {node.properties.slice(0, 5).map((prop) => (
                <div key={prop.line} className="py-1.5">
                  <dt dir="auto" className="text-[11px] font-medium text-[var(--ink-muted)]">
                    {prop.key}
                  </dt>
                  <dd dir="auto" className="text-[12.5px] text-[var(--ink-primary)] leading-snug break-words">
                    <QuickRichText text={prop.value} />
                  </dd>
                </div>
              ))}
            </dl>
            {node.properties.length > 5 && (
              <p className="mt-1 text-[11px] text-[var(--ink-muted)] tabular-nums">
                +{node.properties.length - 5} more fields in sidebar
              </p>
            )}
          </div>
        )}

        {/* Smart Child Breakdown (shows structured overview even for plain Mermaid nodes) */}
        {childGroups.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                {node.properties.length > 0 ? 'Branches' : 'Details & Branches'}
              </p>
              <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                {childGroups.length}
              </span>
            </div>
            <div className="space-y-1">
              {childGroups.slice(0, 5).map((g) => (
                <button
                  key={g.node.id}
                  type="button"
                  onClick={() => onSelectChild(g.node.id)}
                  className="w-full text-start px-2.5 py-2 rounded-md hover:bg-[var(--surface-subtle)] transition-colors flex items-start justify-between gap-2 group"
                >
                  <div className="min-w-0 flex-1">
                    <span dir="auto" className="block text-[12.5px] font-semibold text-[var(--ink-primary)] truncate">
                      {g.node.label}
                    </span>
                    {g.kind === 'single-value' && (
                      <span dir="auto" className="block text-[11.5px] text-[var(--ink-secondary)] leading-snug line-clamp-2">
                        {g.summaryValues[0]}
                      </span>
                    )}
                    {g.kind === 'list' && (
                      <span dir="auto" className="block text-[11.5px] text-[var(--ink-secondary)] leading-snug truncate">
                        {g.summaryValues.join(' · ')}
                      </span>
                    )}
                    {g.kind === 'branch' && g.node.children.length > 0 && (
                      <span className="block text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {g.node.children.length} sub-branches
                      </span>
                    )}
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0 mt-0.5 transition-transform rtl:rotate-180 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                </button>
              ))}
              {childGroups.length > 5 && (
                <p className="px-2.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
                  +{childGroups.length - 5} more branches
                </p>
              )}
            </div>
          </div>
        )}

        {/* Empty detail hint */}
        {node.notes.length === 0 && node.properties.length === 0 && childGroups.length === 0 && (
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            No additional notes attached yet. Open the sidebar to add an overview, structured fields, or child nodes.
          </p>
        )}

        {node.tags.length > 0 && (
          <p dir="auto" className="text-[11px] text-[var(--ink-muted)] pt-0.5">
            {node.tags.map((t) => `#${t}`).join('  ')}
          </p>
        )}
      </div>

      {/* Footer Actions */}
      <div className="px-3.5 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--surface-canvas)]/70 shrink-0 space-y-1.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="flex-1 min-w-[128px] min-h-[36px] sm:min-h-[32px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <PanelRightOpen className="w-3.5 h-3.5 rtl:scale-x-[-1]" />
            <span>Open sidebar</span>
          </button>

          {hasChildren && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={isCollapsed ? 'Expand branch' : 'Collapse branch'}
              className="min-h-[36px] sm:min-h-[32px] flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-panel)] text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors whitespace-nowrap"
            >
              {isCollapsed ? (
                <>
                  <FolderPlus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Expand</span>
                </>
              ) : (
                <>
                  <FolderMinus className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                  <span>Collapse</span>
                </>
              )}
            </button>
          )}

          {hasChildren && !node.isRoot && (
            <button
              type="button"
              onClick={onFocusBranch}
              title={isFocusedHere ? 'Exit branch focus' : 'Focus this branch'}
              aria-label={isFocusedHere ? 'Exit branch focus' : 'Focus this branch'}
              className={`min-h-[36px] sm:min-h-[32px] px-2.5 py-1.5 rounded-md border transition-colors ${
                isFocusedHere
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-panel)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <Focus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <p className="hidden sm:block text-[10.5px] text-[var(--ink-muted)] text-center">
          Double-click any block to open the full sidebar
        </p>
      </div>
    </>
  );

  // Landscape phone: docked trailing side sheet so canvas stays visible beside details
  if (isLandscapeShort) {
    return (
      <div
        data-canvas-ui="true"
        role="dialog"
        aria-label={`Overview for ${node.label}`}
        className="absolute end-[max(0.5rem,env(safe-area-inset-right))] top-[calc(0.5rem+env(safe-area-inset-top))] bottom-[calc(0.5rem+env(safe-area-inset-bottom))] w-[min(310px,46vw)] z-30 flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-panel)]/98 backdrop-blur-md shadow-2xl overflow-hidden"
      >
        {cardInner}
      </div>
    );
  }

  // Mobile bottom sheet positioned cleanly above the always-visible zoom/expand bar
  if (isCompactViewport) {
    return (
      <div
        data-canvas-ui="true"
        role="dialog"
        aria-label={`Overview for ${node.label}`}
        className="absolute inset-x-[max(0.5rem,env(safe-area-inset-left))] bottom-[calc(4.15rem+env(safe-area-inset-bottom))] z-30 max-h-[50dvh] flex flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-panel)]/98 backdrop-blur-md shadow-2xl overflow-hidden"
      >
        {cardInner}
      </div>
    );
  }

  // Desktop anchored popover beside the clicked node
  return (
    <div
      data-canvas-ui="true"
      role="dialog"
      aria-label={`Overview for ${node.label}`}
      style={desktopStyle}
      className="absolute z-30 flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-panel)]/98 backdrop-blur-md shadow-xl overflow-hidden"
    >
      {cardInner}
    </div>
  );
}
