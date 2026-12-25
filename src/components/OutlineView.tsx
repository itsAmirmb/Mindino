import { ChevronDown, ChevronRight, FileText } from 'lucide-react';
import { DiagramNode, ParsedDiagram, ThemeMode, getBranchPalette } from '../types/diagram';

interface OutlineViewProps {
  parsed: ParsedDiagram;
  selectedNodeId: string | null;
  collapsedIds: Set<string>;
  theme: ThemeMode;
  onSelectNode: (nodeId: string) => void;
  onOpenSidebar?: (nodeId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
}

export function OutlineView({
  parsed,
  selectedNodeId,
  collapsedIds,
  theme,
  onSelectNode,
  onOpenSidebar,
  onToggleCollapse,
}: OutlineViewProps) {
  const isDark = theme === 'dark';

  if (!parsed.root) {
    return (
      <div className="h-full flex items-center justify-center bg-[var(--surface-canvas)] p-8 text-center">
        <p className="text-sm text-[var(--ink-muted)]">
          Add content in the Syntax panel to view the structured outline.
        </p>
      </div>
    );
  }

  const renderBranch = (node: DiagramNode, depth: number) => {
    const isSelected = node.id === selectedNodeId;
    const isCollapsed = collapsedIds.has(node.id);
    const hasChildren = node.children.length > 0;
    const palette = getBranchPalette(node.branchIndex);
    const dotColor = isDark ? palette.dotDark : palette.dot;

    return (
      <li key={node.id} className="select-none">
        <div
          className={`flex items-start gap-2 rounded-lg px-2.5 py-2 transition-colors ${
            isSelected
              ? 'bg-blue-50 dark:bg-blue-950/45 text-[var(--ink-primary)]'
              : 'hover:bg-[var(--surface-subtle)]'
          }`}
        >
          <div className="w-5 h-5 flex items-center justify-center shrink-0 mt-0.5">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => onToggleCollapse(node.id)}
                aria-label={isCollapsed ? `Expand ${node.label}` : `Collapse ${node.label}`}
                className="p-0.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                {isCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            ) : (
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: dotColor }}
                aria-hidden="true"
              />
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelectNode(node.id)}
            onDoubleClick={() => onOpenSidebar?.(node.id)}
            className="flex-1 min-w-0 text-start"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                dir="auto"
                className={`truncate ${
                  depth === 0
                    ? 'font-[var(--font-display)] text-lg font-bold text-[var(--ink-primary)]'
                    : depth === 1
                      ? 'font-[var(--font-display)] text-[15px] font-semibold text-[var(--ink-primary)]'
                      : depth === 2
                        ? 'text-sm font-medium text-[var(--ink-primary)]'
                        : 'text-[13px] text-[var(--ink-secondary)]'
                }`}
              >
                {node.label}
              </span>
              {node.hasDetails && (
                <FileText className="w-3 h-3 text-[var(--ink-muted)] shrink-0" />
              )}
              {isCollapsed && hasChildren && (
                <span className="text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">
                  {node.descendantCount} hidden
                </span>
              )}
            </div>

            {node.notes.length > 0 && (
              <p dir="auto" className="mt-0.5 text-xs text-[var(--ink-muted)] leading-relaxed line-clamp-2">
                {node.notes[0].text}
              </p>
            )}

            {node.properties.length > 0 && depth <= 2 && (
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[var(--ink-secondary)]">
                {node.properties.slice(0, 3).map((p) => (
                  <span key={p.line} dir="auto" className="truncate max-w-full">
                    <span className="text-[var(--ink-muted)]">{p.key}:</span> {p.value}
                  </span>
                ))}
              </div>
            )}
          </button>
        </div>

        {hasChildren && !isCollapsed && (
          <ul className="ms-5 ps-3 border-s border-[var(--border-hairline)] space-y-0.5 mt-0.5">
            {node.children.map((child) => renderBranch(child, depth + 1))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div
      data-allow-scroll="true"
      className="h-full overflow-y-auto bg-[var(--surface-canvas)] px-6 py-8"
    >
      <div className="max-w-3xl mx-auto">
        <div className="mb-6 pb-4 border-b border-[var(--border-hairline)] flex items-baseline justify-between gap-4">
          <div>
            <h1 dir="auto" className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
              {parsed.root.label}
            </h1>
            {parsed.root.notes.length > 0 && (
              <p dir="auto" className="mt-1.5 text-sm text-[var(--ink-secondary)] leading-relaxed max-w-2xl">
                {parsed.root.notes[0].text}
              </p>
            )}
          </div>
          <span className="text-xs text-[var(--ink-muted)] tabular-nums whitespace-nowrap shrink-0">
            {parsed.totalNodes} nodes · {parsed.maxDepth} levels
          </span>
        </div>

        <ul className="space-y-1.5">
          {parsed.root.children.map((child) => renderBranch(child, 1))}
        </ul>
      </div>
    </div>
  );
}
