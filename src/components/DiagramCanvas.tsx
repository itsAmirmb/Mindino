import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FileText,
  Focus,
  Map as MapIcon,
  Maximize2,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import {
  DiagramLayout,
  DiagramNode,
  LayoutMode,
  ParsedDiagram,
  PositionedNode,
  ThemeMode,
  getBranchPalette,
} from '../types/diagram';
import { usePanZoom } from '../hooks/usePanZoom';
import { NodeQuickCard } from './NodeQuickCard';

interface DiagramCanvasProps {
  parsed: ParsedDiagram;
  layout: DiagramLayout;
  layoutMode: LayoutMode;
  theme: ThemeMode;
  selectedNodeId: string | null;
  quickCardOpen: boolean;
  showInspector: boolean;
  collapsedIds: Set<string>;
  focusedRootId: string | null;
  ancestorIds: Set<string>;
  fitRequestKey: number;
  centerRequest: { nodeId: string; seq: number } | null;
  onSelectNode: (nodeId: string) => void;
  onOpenSidebarForNode: (nodeId: string) => void;
  onDismissQuickCard: () => void;
  onToggleCollapse: (nodeId: string) => void;
  onFocusBranch: (nodeId: string | null) => void;
  onExpandToDepth: (depth: number) => void;
  onExpandAll: () => void;
  onCollapseOverview: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
  onNavigateBack: () => void;
  onNavigateForward: () => void;
}

export function DiagramCanvas({
  parsed,
  layout,
  layoutMode,
  theme,
  selectedNodeId,
  quickCardOpen,
  showInspector,
  collapsedIds,
  focusedRootId,
  ancestorIds,
  fitRequestKey,
  centerRequest,
  onSelectNode,
  onOpenSidebarForNode,
  onDismissQuickCard,
  onToggleCollapse,
  onFocusBranch,
  onExpandToDepth,
  onExpandAll,
  onCollapseOverview,
  canGoBack,
  canGoForward,
  onNavigateBack,
  onNavigateForward,
}: DiagramCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef<{ nodeId: string; time: number } | null>(null);
  const [showMinimap, setShowMinimap] = useState(true);
  const [containerSize, setContainerSize] = useState({ width: 900, height: 600 });
  const isDark = theme === 'dark';

  const {
    transform,
    isPanning,
    smoothTransition,
    fitToBounds,
    centerOnPoint,
    panToWorldCenter,
    zoomBy,
    resetZoom,
    consumeDidDrag,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  } = usePanZoom(containerRef);

  // Track container dimensions for accurate minimap viewport box
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fit whenever explicitly requested (document switch, layout switch, focus switch, F hotkey)
  useEffect(() => {
    if (layout.nodes.length === 0) return;
    const id = requestAnimationFrame(() => {
      fitToBounds(layout.bounds, fitRequestKey > 0);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitRequestKey]);

  // Smoothly center on requested node (e.g., from Search or Inspector jump)
  useEffect(() => {
    if (!centerRequest) return;
    const target = layout.nodes.find((n) => n.id === centerRequest.nodeId);
    if (target) {
      centerOnPoint(target.x, target.y, Math.max(transform.scale, 0.92));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerRequest]);

  // Breadcrumb path for current subtree focus
  const focusBreadcrumbs = useMemo(() => {
    if (!focusedRootId) return [];
    const list: DiagramNode[] = [];
    let cur = parsed.nodesById.get(focusedRootId);
    while (cur) {
      list.unshift(cur);
      cur = cur.parentId ? parsed.nodesById.get(cur.parentId) : undefined;
    }
    return list;
  }, [focusedRootId, parsed.nodesById]);

  const minimapData = useMemo(() => {
    if (layout.nodes.length === 0 || layout.bounds.width === 0) return null;
    const mapW = 164;
    const mapH = 104;
    const { minX, minY, width, height } = layout.bounds;
    const scale = Math.min(mapW / width, mapH / height);
    const offsetX = (mapW - width * scale) / 2;
    const offsetY = (mapH - height * scale) / 2;

    // Current viewport rectangle in world space
    const vpWorldLeft = (0 - transform.x) / transform.scale;
    const vpWorldTop = (0 - transform.y) / transform.scale;
    const vpWorldW = containerSize.width / transform.scale;
    const vpWorldH = containerSize.height / transform.scale;

    return {
      mapW,
      mapH,
      scale,
      offsetX,
      offsetY,
      minX,
      minY,
      vpX: (vpWorldLeft - minX) * scale + offsetX,
      vpY: (vpWorldTop - minY) * scale + offsetY,
      vpW: vpWorldW * scale,
      vpH: vpWorldH * scale,
    };
  }, [layout.nodes.length, layout.bounds, transform, containerSize]);

  const handleMinimapInteract = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!minimapData) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const worldX = (px - minimapData.offsetX) / minimapData.scale + minimapData.minX;
      const worldY = (py - minimapData.offsetY) / minimapData.scale + minimapData.minY;
      panToWorldCenter(worldX, worldY);
    },
    [minimapData, panToWorldCenter]
  );

  const getNodeShapeClasses = (pn: PositionedNode) => {
    const isRoot = pn.node.depth === 0 || pn.id === focusedRootId;
    if (pn.node.shape === 'circle' || pn.node.shape === 'rounded') return 'rounded-full';
    if (pn.node.shape === 'square') return 'rounded-md';
    if (pn.node.shape === 'cloud') return 'rounded-3xl';
    if (isRoot) return 'rounded-2xl';
    return 'rounded-xl';
  };

  // Viewport anchor coordinates for the single-click Quick-Look Overview card
  const selectedPositionedNode = useMemo(
    () => (selectedNodeId ? layout.nodes.find((n) => n.id === selectedNodeId) ?? null : null),
    [layout.nodes, selectedNodeId]
  );

  const quickCardAnchor = useMemo(() => {
    if (!selectedPositionedNode) return null;
    const left = (selectedPositionedNode.x - selectedPositionedNode.width / 2) * transform.scale + transform.x;
    const right = (selectedPositionedNode.x + selectedPositionedNode.width / 2) * transform.scale + transform.x;
    const top = (selectedPositionedNode.y - selectedPositionedNode.height / 2) * transform.scale + transform.y;
    const bottom = (selectedPositionedNode.y + selectedPositionedNode.height / 2) * transform.scale + transform.y;
    return {
      left,
      right,
      top,
      bottom,
      centerY: (top + bottom) / 2,
    };
  }, [selectedPositionedNode, transform]);

  const handleCanvasBackgroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (consumeDidDrag()) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-node-interactive="true"]') || target.closest('[data-canvas-ui="true"]')) {
      return;
    }
    if (quickCardOpen) onDismissQuickCard();
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={handleCanvasBackgroundClick}
      className={`relative w-full h-full overflow-hidden select-none touch-none bg-[var(--surface-canvas)] ${
        isPanning ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Subtle adaptive dot grid background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: isDark
            ? 'radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)'
            : 'radial-gradient(rgba(15, 23, 42, 0.085) 1px, transparent 1px)',
          backgroundSize: `${Math.max(16, 26 * transform.scale)}px ${Math.max(
            16,
            26 * transform.scale
          )}px`,
          backgroundPosition: `${transform.x}px ${transform.y}px`,
        }}
      />

      {/* Empty state if editor has no nodes */}
      {layout.nodes.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center p-8 pointer-events-none">
          <div className="max-w-sm text-center">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              Start typing in the Syntax panel
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-muted)] leading-relaxed">
              Begin with <code className="font-mono text-blue-600 dark:text-blue-400">mindmap</code> and an indented root node like <code className="font-mono">root((Topic))</code>.
            </p>
          </div>
        </div>
      )}

      {/* Transformed World Layer (kept strictly LTR so translate3d & SVG edge coordinates never drift in RTL UI) */}
      <div
        dir="ltr"
        className={`absolute top-0 left-0 origin-top-left ${
          smoothTransition ? 'transition-transform duration-250 ease-[cubic-bezier(0.16,1,0.3,1)]' : ''
        }`}
        style={{
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
        }}
      >
        {/* SVG Edges Layer */}
        <svg
          className="absolute top-0 left-0 overflow-visible pointer-events-none"
          width="1"
          height="1"
          aria-hidden="true"
        >
          {layout.edges.map((edge) => {
            const palette = getBranchPalette(edge.branchIndex);
            const onSelectedPath =
              ancestorIds.has(edge.sourceId) && ancestorIds.has(edge.targetId);
            const hasSelection = selectedNodeId !== null;
            const strokeColor = isDark ? palette.strokeDark : palette.stroke;
            const baseOpacity = edge.depth === 1 ? 0.72 : edge.depth === 2 ? 0.5 : 0.36;
            const opacity = onSelectedPath
              ? 1
              : hasSelection
                ? baseOpacity * 0.65
                : baseOpacity;
            const strokeWidth = onSelectedPath
              ? edge.depth === 1
                ? 3
                : 2.4
              : edge.depth === 1
                ? 2.1
                : 1.5;

            return (
              <path
                key={edge.id}
                d={edge.path}
                fill="none"
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeOpacity={opacity}
                strokeLinecap="round"
                className="mindino-edge-transition"
              />
            );
          })}
        </svg>

        {/* Interactive Nodes Layer */}
        {layout.nodes.map((pn) => {
          const isRoot = pn.node.depth === 0 || pn.id === focusedRootId;
          const isPrimary = !isRoot && (pn.node.depth === 1 || (focusedRootId !== null && pn.node.parentId === focusedRootId));
          const isSelected = pn.id === selectedNodeId;
          const isAncestor = ancestorIds.has(pn.id) && !isSelected;
          const palette = getBranchPalette(pn.node.branchIndex);
          const hasChildren = pn.node.children.length > 0;
          const isHexagon = pn.node.shape === 'hexagon';

          const accentDot = isDark ? palette.dotDark : palette.dot;
          const surfaceTint = isDark ? palette.surfaceDark : palette.surface;
          const borderTint = isDark ? palette.borderDark : palette.border;
          const strokeTint = isDark ? palette.strokeDark : palette.stroke;

          // Collapse toggle anchor position based on layout direction
          let togglePosClass = '-right-3 top-1/2 -translate-y-1/2';
          if (layoutMode === 'topdown' || pn.side === 'down') {
            togglePosClass = 'left-1/2 -translate-x-1/2 -bottom-3';
          } else if (pn.side === 'left') {
            togglePosClass = '-left-3 top-1/2 -translate-y-1/2';
          }

          return (
            <div
              key={pn.id}
              data-node-interactive="true"
              className="absolute mindino-node-transition group"
              style={{
                width: pn.width,
                height: pn.height,
                transform: `translate3d(${pn.x - pn.width / 2}px, ${pn.y - pn.height / 2}px, 0)`,
              }}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const now = Date.now();
                  // Double-tap support for touch screens where onDoubleClick may be suppressed
                  if (
                    lastTapRef.current &&
                    lastTapRef.current.nodeId === pn.id &&
                    now - lastTapRef.current.time < 320
                  ) {
                    lastTapRef.current = null;
                    onOpenSidebarForNode(pn.id);
                    return;
                  }
                  lastTapRef.current = { nodeId: pn.id, time: now };
                  onSelectNode(pn.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  lastTapRef.current = null;
                  onOpenSidebarForNode(pn.id);
                }}
                style={{
                  backgroundColor: isRoot
                    ? isDark
                      ? '#1d4ed8'
                      : '#0f172a'
                    : isPrimary
                      ? surfaceTint
                      : isDark
                        ? '#151d2b'
                        : '#ffffff',
                  borderColor: isSelected
                    ? strokeTint
                    : isAncestor
                      ? strokeTint
                      : isRoot
                        ? isDark
                          ? '#3b82f6'
                          : '#0f172a'
                        : isPrimary
                          ? borderTint
                          : isDark
                            ? '#273449'
                            : '#dde3ec',
                  boxShadow: isSelected
                    ? `0 0 0 3px ${isDark ? 'rgba(96,165,250,0.28)' : 'rgba(37,99,235,0.20)'}, 0 6px 18px -4px rgba(15,23,42,0.16)`
                    : isRoot
                      ? '0 10px 26px -10px rgba(15,23,42,0.35)'
                      : '0 1px 2px rgba(15,23,42,0.05)',
                  borderStyle: isHexagon ? 'dashed' : 'solid',
                }}
                className={`w-full h-full px-3.5 py-2 flex items-center justify-center text-center border-[1.5px] cursor-pointer transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${getNodeShapeClasses(
                  pn
                )}`}
              >
                <div className="flex items-center justify-center gap-1.5 min-w-0 max-w-full">
                  {!isRoot && !isPrimary && pn.node.depth === 2 && (
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: accentDot }}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    dir="auto"
                    className={`leading-[1.3] break-words ${
                      isRoot
                        ? 'text-[14.5px] font-bold tracking-tight text-white font-[var(--font-display)]'
                        : isPrimary
                          ? 'text-[13px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 font-[var(--font-display)]'
                          : pn.node.depth === 2
                            ? 'text-[12.25px] font-medium text-slate-800 dark:text-slate-200'
                            : 'text-[11.75px] font-normal text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {pn.node.label}
                  </span>
                  {pn.node.hasDetails && (
                    <FileText
                      className={`w-3 h-3 shrink-0 ${
                        isRoot
                          ? 'text-blue-200/80'
                          : 'text-slate-400 dark:text-slate-500 group-hover:text-blue-500'
                      }`}
                      aria-label="Has detailed notes or properties"
                    />
                  )}
                </div>
              </button>

              {/* Expand / collapse toggle handle on branch nodes */}
              {hasChildren && !isRoot && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCollapse(pn.id);
                  }}
                  title={
                    pn.isCollapsed
                      ? `Expand branch (${pn.hiddenChildCount} hidden)`
                      : 'Collapse branch'
                  }
                  aria-label={
                    pn.isCollapsed
                      ? `Expand ${pn.node.label}`
                      : `Collapse ${pn.node.label}`
                  }
                  style={{
                    borderColor: pn.isCollapsed ? strokeTint : isDark ? '#334155' : '#cbd5e1',
                    backgroundColor: pn.isCollapsed
                      ? strokeTint
                      : isDark
                        ? '#151d2b'
                        : '#ffffff',
                    color: pn.isCollapsed ? '#ffffff' : isDark ? '#cbd5e1' : '#475569',
                  }}
                  className={`absolute ${togglePosClass} h-[26px] min-w-[26px] sm:h-[20px] sm:min-w-[20px] px-1 rounded-full border text-[10.5px] sm:text-[10px] font-semibold tabular-nums flex items-center justify-center shadow-xs transition-opacity cursor-pointer z-10 ${
                    pn.isCollapsed || isSelected
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                  }`}
                >
                  {pn.isCollapsed ? pn.hiddenChildCount : '−'}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Top-Start: Subtree focus breadcrumb (only shown when focused into a branch) */}
      {focusedRootId && focusBreadcrumbs.length > 0 && (
        <div
          data-canvas-ui="true"
          className="absolute top-[calc(0.75rem+env(safe-area-inset-top))] start-[max(0.75rem,env(safe-area-inset-left))] flex items-center gap-1.5 px-2.5 py-1.5 landscape-short:py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-panel)]/95 backdrop-blur-xs shadow-xs max-w-[calc(100%-5rem)] overflow-x-auto"
        >
          <Focus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          {focusBreadcrumbs.map((crumb, idx) => (
            <div key={crumb.id} className="flex items-center gap-1.5 shrink-0">
              {idx > 0 && (
                <ChevronRight className="w-3 h-3 text-[var(--ink-muted)] shrink-0 rtl:rotate-180" />
              )}
              <button
                type="button"
                onClick={() =>
                  crumb.isRoot ? onFocusBranch(null) : onFocusBranch(crumb.id)
                }
                dir="auto"
                className={`text-xs whitespace-nowrap transition-colors ${
                  idx === focusBreadcrumbs.length - 1
                    ? 'font-semibold text-[var(--ink-primary)]'
                    : 'font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {crumb.label}
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => onFocusBranch(null)}
            className="ms-1 p-0.5 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
            title="Exit branch focus (Esc)"
            aria-label="Exit branch focus"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top-Start subtle summary when not focused */}
      {!focusedRootId && layout.nodes.length > 0 && (
        <div
          data-canvas-ui="true"
          className="absolute top-[calc(0.75rem+env(safe-area-inset-top))] start-[max(0.75rem,env(safe-area-inset-left))] landscape-short:top-2 flex items-center gap-2 px-2.5 py-1 landscape-short:py-0.5 rounded-md bg-[var(--surface-panel)]/85 backdrop-blur-xs border border-[var(--border-hairline)] text-[11px] text-[var(--ink-muted)] tabular-nums pointer-events-none"
        >
          <span>{layout.nodes.length} shown</span>
          <span aria-hidden="true">·</span>
          <span>{parsed.totalNodes} total</span>
          <span aria-hidden="true" className="hidden md:inline landscape-short:hidden">
            ·
          </span>
          <span className="hidden md:inline landscape-short:hidden">Click for overview · Double-click for sidebar</span>
        </div>
      )}

      {/* Single-click Quick-Look Overview & Details Popover (Desktop anchored / Mobile bottom sheet) */}
      {quickCardOpen && !showInspector && selectedPositionedNode && (
        <NodeQuickCard
          node={selectedPositionedNode.node}
          parsed={parsed}
          theme={theme}
          isCollapsed={collapsedIds.has(selectedPositionedNode.id)}
          isFocusedHere={focusedRootId === selectedPositionedNode.id}
          anchorRect={quickCardAnchor}
          containerSize={containerSize}
          onOpenSidebar={() => onOpenSidebarForNode(selectedPositionedNode.id)}
          onToggleCollapse={() => onToggleCollapse(selectedPositionedNode.id)}
          onFocusBranch={() =>
            onFocusBranch(
              focusedRootId === selectedPositionedNode.id ? null : selectedPositionedNode.id
            )
          }
          onSelectChild={(childId) => {
            if (collapsedIds.has(selectedPositionedNode.id)) {
              onToggleCollapse(selectedPositionedNode.id);
            }
            onSelectNode(childId);
          }}
          canGoBack={canGoBack}
          canGoForward={canGoForward}
          onNavigateBack={onNavigateBack}
          onNavigateForward={onNavigateForward}
          onClose={onDismissQuickCard}
        />
      )}

      {/* Bottom Floating Controls (always visible on desktop and mobile; kept LTR internally for - / 100% / + convention) */}
      <div
        data-canvas-ui="true"
        dir="ltr"
        className="absolute bottom-[calc(0.75rem+env(safe-area-inset-bottom))] landscape-short:bottom-[calc(0.5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 sm:translate-x-0 sm:left-[max(0.75rem,env(safe-area-inset-left))] rtl:sm:left-auto rtl:sm:right-[max(0.75rem,env(safe-area-inset-right))] z-20 flex items-center gap-0.5 sm:gap-1 p-1 landscape-short:p-0.5 rounded-xl sm:rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-panel)]/96 backdrop-blur-md shadow-md max-w-[calc(100%-16px-env(safe-area-inset-left)-env(safe-area-inset-right))] overflow-x-auto"
      >
        <button
          type="button"
          onClick={() => zoomBy(1 / 1.2)}
          aria-label="Zoom out"
          title="Zoom out"
          className="p-2 sm:p-1.5 rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={resetZoom}
          title="Reset zoom to 100%"
          className="px-1.5 py-1.5 sm:py-1 rounded-md text-[11px] font-medium tabular-nums text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] min-w-[42px] text-center whitespace-nowrap shrink-0"
        >
          {Math.round(transform.scale * 100)}%
        </button>
        <button
          type="button"
          onClick={() => zoomBy(1.2)}
          aria-label="Zoom in"
          title="Zoom in"
          className="p-2 sm:p-1.5 rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-[var(--border-hairline)] mx-0.5 shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={() => fitToBounds(layout.bounds, true)}
          title="Fit diagram to view (F)"
          aria-label="Fit diagram to view"
          className="p-2 sm:p-1.5 rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-[var(--border-hairline)] mx-0.5 shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={() => onExpandToDepth(1)}
          title="Show top-level branches (Level 1)"
          className="px-2 sm:px-1.5 py-1.5 sm:py-1 rounded-md text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors whitespace-nowrap shrink-0"
        >
          L1
        </button>
        <button
          type="button"
          onClick={() => onExpandToDepth(2)}
          title="Show two levels (Level 2)"
          className="px-2 sm:px-1.5 py-1.5 sm:py-1 rounded-md text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors whitespace-nowrap shrink-0"
        >
          L2
        </button>
        <button
          type="button"
          onClick={onExpandAll}
          title="Expand all nodes"
          aria-label="Expand all nodes"
          className="p-2 sm:p-1.5 rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0"
        >
          <ChevronsUpDown className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onCollapseOverview}
          title="Collapse to overview"
          aria-label="Collapse to overview"
          className="p-2 sm:p-1.5 rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0"
        >
          <ChevronsDownUp className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Bottom-End Minimap (auto-hidden on short landscape phones to preserve vertical canvas room) */}
      <div
        data-canvas-ui="true"
        className="absolute bottom-[calc(0.75rem+env(safe-area-inset-bottom))] end-[max(0.75rem,env(safe-area-inset-right))] hidden sm:flex landscape-short:hidden flex-col items-end gap-1.5"
      >
        {showMinimap && minimapData && (
          <div dir="ltr" className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-panel)]/95 backdrop-blur-xs shadow-sm p-1.5 overflow-hidden">
            <svg
              width={minimapData.mapW}
              height={minimapData.mapH}
              onPointerDown={(e) => {
                e.stopPropagation();
                handleMinimapInteract(e);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1) handleMinimapInteract(e);
              }}
              className="block cursor-crosshair rounded"
              aria-label="Diagram minimap"
            >
              {layout.edges.map((edge) => {
                const palette = getBranchPalette(edge.branchIndex);
                return (
                  <path
                    key={edge.id}
                    d={edge.path}
                    transform={`translate(${minimapData.offsetX - minimapData.minX * minimapData.scale}, ${minimapData.offsetY - minimapData.minY * minimapData.scale}) scale(${minimapData.scale})`}
                    fill="none"
                    stroke={isDark ? palette.strokeDark : palette.stroke}
                    strokeWidth={Math.max(0.8, 1.4 / minimapData.scale)}
                    strokeOpacity={0.45}
                  />
                );
              })}
              {layout.nodes.map((pn) => {
                const palette = getBranchPalette(pn.node.branchIndex);
                const rx = (pn.x - pn.width / 2 - minimapData.minX) * minimapData.scale + minimapData.offsetX;
                const ry = (pn.y - pn.height / 2 - minimapData.minY) * minimapData.scale + minimapData.offsetY;
                const rw = Math.max(3, pn.width * minimapData.scale);
                const rh = Math.max(2, pn.height * minimapData.scale);
                const isSelected = pn.id === selectedNodeId;
                return (
                  <rect
                    key={pn.id}
                    x={rx}
                    y={ry}
                    width={rw}
                    height={rh}
                    rx={1.5}
                    fill={
                      isSelected
                        ? '#2563eb'
                        : pn.node.depth === 0
                          ? isDark
                            ? '#60a5fa'
                            : '#0f172a'
                          : isDark
                            ? palette.strokeDark
                            : palette.stroke
                    }
                    fillOpacity={isSelected ? 1 : 0.72}
                  />
                );
              })}
              <rect
                x={minimapData.vpX}
                y={minimapData.vpY}
                width={Math.max(10, minimapData.vpW)}
                height={Math.max(8, minimapData.vpH)}
                rx={2}
                fill={isDark ? 'rgba(96,165,250,0.08)' : 'rgba(37,99,235,0.07)'}
                stroke={isDark ? '#60a5fa' : '#2563eb'}
                strokeWidth="1.25"
              />
            </svg>
          </div>
        )}
        <button
          type="button"
          onClick={() => setShowMinimap((v) => !v)}
          className="flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-panel)]/95 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] shadow-xs transition-colors"
        >
          <MapIcon className="w-3 h-3" />
          <span>{showMinimap ? 'Hide map' : 'Map'}</span>
        </button>
      </div>
    </div>
  );
}
