import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  ExternalLink,
  Focus,
  FolderMinus,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  DiagramNode,
  NodeShape,
  ParsedDiagram,
  ThemeMode,
  getBranchPalette,
} from '../types/diagram';
import { analyzeChildGroups } from '../parser/mindinoParser';

interface NodeInspectorProps {
  parsed: ParsedDiagram;
  selectedNode: DiagramNode | null;
  collapsedIds: Set<string>;
  focusedRootId: string | null;
  theme: ThemeMode;
  onSelectNode: (nodeId: string, centerCanvas?: boolean) => void;
  onToggleCollapse: (nodeId: string) => void;
  onFocusBranch: (nodeId: string | null) => void;
  onUpdateTitle: (node: DiagramNode, newLabel: string, shape?: NodeShape) => void;
  onUpsertNote: (node: DiagramNode, text: string) => void;
  onAddProperty: (node: DiagramNode, key: string, value: string) => void;
  onUpdateProperty: (node: DiagramNode, propLine: number, key: string, value: string) => void;
  onDeleteProperty: (propLine: number) => void;
  onAddChild: (node: DiagramNode, label: string) => void;
  onDeleteNode: (node: DiagramNode) => void;
  onClose: () => void;
}

const SHAPE_OPTIONS: Array<{ value: NodeShape; label: string }> = [
  { value: 'default', label: 'Default' },
  { value: 'circle', label: 'Pill' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'square', label: 'Box' },
  { value: 'hexagon', label: 'Model' },
  { value: 'cloud', label: 'Cloud' },
];

/** Renders inline Markdown links [label](https://...) safely without dangerouslySetInnerHTML */
function RichText({ text }: { text: string }) {
  const parts: Array<string | { label: string; url: string }> = [];
  const regex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s)]+)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    if (match[1] && match[2]) {
      parts.push({ label: match[1], url: match[2] });
    } else if (match[3]) {
      parts.push({ label: match[3], url: match[3] });
    }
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
            <ExternalLink className="w-3 h-3 shrink-0 translate-y-[1px]" />
          </a>
        )
      )}
    </>
  );
}

export function NodeInspector({
  parsed,
  selectedNode,
  collapsedIds,
  focusedRootId,
  theme,
  onSelectNode,
  onToggleCollapse,
  onFocusBranch,
  onUpdateTitle,
  onUpsertNote,
  onAddProperty,
  onUpdateProperty,
  onDeleteProperty,
  onAddChild,
  onDeleteNode,
  onClose,
}: NodeInspectorProps) {
  const isDark = theme === 'dark';

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  const [addingProp, setAddingProp] = useState(false);
  const [newPropKey, setNewPropKey] = useState('');
  const [newPropVal, setNewPropVal] = useState('');

  const [editingPropLine, setEditingPropLine] = useState<number | null>(null);
  const [editPropKey, setEditPropKey] = useState('');
  const [editPropVal, setEditPropVal] = useState('');

  const [addingChild, setAddingChild] = useState(false);
  const [newChildLabel, setNewChildLabel] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(false);

  // Reset inline edit states when switching nodes
  useEffect(() => {
    setEditingTitle(false);
    setEditingNote(false);
    setAddingProp(false);
    setEditingPropLine(null);
    setAddingChild(false);
    setConfirmDelete(false);
    setTitleDraft(selectedNode?.label ?? '');
    setNoteDraft(selectedNode?.notes.map((n) => n.text).join('\n') ?? '');
  }, [selectedNode?.id]);

  // Keep draft synchronized when external editor edits change the node text
  useEffect(() => {
    if (!editingTitle && selectedNode) setTitleDraft(selectedNode.label);
    if (!editingNote && selectedNode) {
      setNoteDraft(selectedNode.notes.map((n) => n.text).join('\n'));
    }
  }, [selectedNode, editingTitle, editingNote]);

  const breadcrumbs = useMemo(() => {
    if (!selectedNode) return [];
    const list: DiagramNode[] = [];
    let cur: DiagramNode | undefined = selectedNode;
    while (cur) {
      list.unshift(cur);
      cur = cur.parentId ? parsed.nodesById.get(cur.parentId) : undefined;
    }
    return list;
  }, [selectedNode, parsed.nodesById]);

  const orderedIdx = useMemo(() => {
    if (!selectedNode) return -1;
    return parsed.orderedNodes.findIndex((n) => n.id === selectedNode.id);
  }, [parsed.orderedNodes, selectedNode]);

  const prevNode = orderedIdx > 0 ? parsed.orderedNodes[orderedIdx - 1] : null;
  const nextNode =
    orderedIdx >= 0 && orderedIdx < parsed.orderedNodes.length - 1
      ? parsed.orderedNodes[orderedIdx + 1]
      : null;

  const childGroups = useMemo(
    () => (selectedNode ? analyzeChildGroups(selectedNode) : []),
    [selectedNode]
  );

  if (!selectedNode) {
    return (
      <aside
        aria-label="Node details inspector"
        className="h-full w-full flex flex-col bg-[var(--surface-panel)] border-s border-[var(--border-hairline)] overflow-hidden"
      >
        <div className="h-11 px-4 flex items-center justify-between border-b border-[var(--border-hairline)]">
          <span className="text-xs font-semibold text-[var(--ink-primary)]">Details</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details panel"
            className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <p className="text-sm font-medium text-[var(--ink-primary)]">
            Select a node to inspect
          </p>
          <p className="mt-1.5 text-xs text-[var(--ink-muted)] leading-relaxed max-w-[240px]">
            Click any concept on the canvas to read its summary, structured properties, child branches, and references.
          </p>
        </div>
      </aside>
    );
  }

  const palette = getBranchPalette(selectedNode.branchIndex);
  const accentColor = isDark ? palette.dotDark : palette.dot;
  const isCollapsed = collapsedIds.has(selectedNode.id);
  const isFocusedHere = focusedRootId === selectedNode.id;

  const submitTitle = () => {
    setEditingTitle(false);
    const cleaned = titleDraft.trim();
    if (cleaned && cleaned !== selectedNode.label) {
      onUpdateTitle(selectedNode, cleaned);
    } else {
      setTitleDraft(selectedNode.label);
    }
  };

  const submitNote = () => {
    setEditingNote(false);
    onUpsertNote(selectedNode, noteDraft);
  };

  const submitNewProp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPropKey.trim()) return;
    onAddProperty(selectedNode, newPropKey, newPropVal);
    setNewPropKey('');
    setNewPropVal('');
    setAddingProp(false);
  };

  const submitEditProp = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingPropLine === null || !editPropKey.trim()) return;
    onUpdateProperty(selectedNode, editingPropLine, editPropKey, editPropVal);
    setEditingPropLine(null);
  };

  const submitNewChild = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChildLabel.trim()) return;
    onAddChild(selectedNode, newChildLabel);
    setNewChildLabel('');
    setAddingChild(false);
  };

  return (
    <aside
      aria-label="Node details inspector"
      data-allow-scroll="true"
      className="h-full w-full flex flex-col bg-[var(--surface-panel)] border-s border-[var(--border-hairline)] overflow-hidden"
    >
      {/* Inspector Header */}
      <div className="h-11 shrink-0 px-4 flex items-center justify-between gap-2 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] tabular-nums min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: selectedNode.isRoot ? '#2563eb' : accentColor }}
            aria-hidden="true"
          />
          <span className="truncate">
            {selectedNode.isRoot ? 'Root topic' : `Level ${selectedNode.depth}`}
          </span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">Line {selectedNode.line}</span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={!prevNode}
            onClick={() => prevNode && onSelectNode(prevNode.id, true)}
            title="Previous node"
            aria-label="Previous node"
            className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-30 disabled:pointer-events-none"
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
          <button
            type="button"
            disabled={!nextNode}
            onClick={() => nextNode && onSelectNode(nextNode.id, true)}
            title="Next node"
            aria-label="Next node"
            className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-30 disabled:pointer-events-none"
          >
            <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Hide details panel"
            className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] ms-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Inspector Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-6">
        {/* Breadcrumbs & Title */}
        <section>
          {breadcrumbs.length > 1 && (
            <nav
              aria-label="Node path"
              className="flex flex-wrap items-center gap-1 mb-2 text-[11px] text-[var(--ink-muted)]"
            >
              {breadcrumbs.slice(0, -1).map((crumb, idx) => (
                <div key={crumb.id} className="flex items-center gap-1 min-w-0">
                  {idx > 0 && <ChevronRight className="w-3 h-3 shrink-0 opacity-60 rtl:rotate-180" />}
                  <button
                    type="button"
                    onClick={() => onSelectNode(crumb.id, true)}
                    dir="auto"
                    className="hover:text-[var(--ink-primary)] hover:underline truncate max-w-[140px]"
                  >
                    {crumb.label}
                  </button>
                </div>
              ))}
            </nav>
          )}

          {editingTitle ? (
            <input
              type="text"
              autoFocus
              dir="auto"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={submitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitTitle();
                if (e.key === 'Escape') {
                  setTitleDraft(selectedNode.label);
                  setEditingTitle(false);
                }
              }}
              aria-label="Edit node title"
              className="w-full font-[var(--font-display)] text-lg font-bold tracking-tight text-[var(--ink-primary)] bg-[var(--surface-canvas)] border border-blue-500 rounded-md px-2.5 py-1.5 outline-none"
            />
          ) : (
            <div className="group flex items-start justify-between gap-2">
              <h2 dir="auto" className="font-[var(--font-display)] text-[19px] font-bold tracking-tight leading-snug text-[var(--ink-primary)]">
                {selectedNode.label}
              </h2>
              <button
                type="button"
                onClick={() => setEditingTitle(true)}
                aria-label="Rename node"
                title="Rename node"
                className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity shrink-0 mt-0.5"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Quiet inline metadata (no static pill badges) */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--ink-muted)] tabular-nums">
            <span>
              {selectedNode.children.length}{' '}
              {selectedNode.children.length === 1 ? 'child' : 'children'}
            </span>
            {selectedNode.descendantCount > selectedNode.children.length && (
              <>
                <span aria-hidden="true">·</span>
                <span>{selectedNode.descendantCount} total descendants</span>
              </>
            )}
            {selectedNode.tags.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--ink-secondary)]">
                  {selectedNode.tags.map((t) => `#${t}`).join('  ')}
                </span>
              </>
            )}
          </div>

          {/* Primary contextual actions */}
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            {selectedNode.children.length > 0 && (
              <button
                type="button"
                onClick={() => onToggleCollapse(selectedNode.id)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-panel)] hover:bg-[var(--surface-subtle)] text-xs font-medium text-[var(--ink-primary)] transition-colors whitespace-nowrap"
              >
                {isCollapsed ? (
                  <>
                    <FolderPlus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Expand branch</span>
                  </>
                ) : (
                  <>
                    <FolderMinus className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                    <span>Collapse branch</span>
                  </>
                )}
              </button>
            )}
            {!selectedNode.isRoot && selectedNode.children.length > 0 && (
              <button
                type="button"
                onClick={() => onFocusBranch(isFocusedHere ? null : selectedNode.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                  isFocusedHere
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-panel)] hover:bg-[var(--surface-subtle)] text-[var(--ink-primary)]'
                }`}
              >
                <Focus className="w-3.5 h-3.5" />
                <span>{isFocusedHere ? 'Exit focus' : 'Focus branch'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setAddingChild((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-panel)] hover:bg-[var(--surface-subtle)] text-xs font-medium text-[var(--ink-primary)] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add child</span>
            </button>
          </div>

          {addingChild && (
            <form onSubmit={submitNewChild} className="mt-2.5 flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                dir="auto"
                value={newChildLabel}
                onChange={(e) => setNewChildLabel(e.target.value)}
                placeholder="New child concept..."
                className="flex-1 min-w-0 text-xs px-2.5 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white hover:opacity-90"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingChild(false);
                  setNewChildLabel('');
                }}
                className="px-2 py-1.5 rounded-md text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                Cancel
              </button>
            </form>
          )}
        </section>

        <div className="border-t border-[var(--border-hairline)]" />

        {/* Summary / Notes Section */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-[var(--ink-primary)]">Overview</h3>
            {!editingNote && (
              <button
                type="button"
                onClick={() => setEditingNote(true)}
                className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                {selectedNode.notes.length > 0 ? 'Edit' : 'Add note'}
              </button>
            )}
          </div>

          {editingNote ? (
            <div className="space-y-2">
              <textarea
                autoFocus
                dir="auto"
                rows={4}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Write a concise summary or academic note... Supports [link text](https://...)"
                className="w-full text-[13px] leading-relaxed px-3 py-2 rounded-md border border-blue-500 bg-[var(--surface-canvas)] text-[var(--ink-primary)] outline-none resize-y"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={submitNote}
                  className="px-3 py-1 rounded-md text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white hover:opacity-90"
                >
                  Save note
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingNote(false);
                    setNoteDraft(selectedNode.notes.map((n) => n.text).join('\n'));
                  }}
                  className="px-2 py-1 rounded-md text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : selectedNode.notes.length > 0 ? (
            <div className="space-y-2 text-[13.5px] leading-[1.6] text-[var(--ink-secondary)]">
              {selectedNode.notes.map((n, i) => (
                <p key={i} dir="auto">
                  <RichText text={n.text} />
                </p>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--ink-muted)]">
              No summary attached yet. Use <code className="font-mono">&gt; note</code> in the editor or click Add note.
            </p>
          )}
        </section>

        {/* Structured Details / Properties */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
              Details
            </h3>
            <button
              type="button"
              onClick={() => setAddingProp((v) => !v)}
              className="flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              <Plus className="w-3 h-3" />
              <span>Add field</span>
            </button>
          </div>

          {selectedNode.properties.length > 0 ? (
            <dl className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
              {selectedNode.properties.map((prop) =>
                editingPropLine === prop.line ? (
                  <form
                    key={prop.line}
                    onSubmit={submitEditProp}
                    className="py-2.5 space-y-1.5"
                  >
                    <input
                      type="text"
                      dir="auto"
                      value={editPropKey}
                      onChange={(e) => setEditPropKey(e.target.value)}
                      placeholder="Field name"
                      className="w-full text-xs font-medium px-2 py-1 rounded border border-blue-500 bg-[var(--surface-canvas)] text-[var(--ink-primary)] outline-none"
                    />
                    <input
                      type="text"
                      dir="auto"
                      value={editPropVal}
                      onChange={(e) => setEditPropVal(e.target.value)}
                      placeholder="Value"
                      className="w-full text-xs px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] outline-none focus:border-blue-500"
                    />
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded text-[11px] font-medium bg-slate-900 dark:bg-blue-600 text-white"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPropLine(null)}
                        className="px-2 py-1 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div
                    key={prop.line}
                    className="group py-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <dt dir="auto" className="text-[11px] font-medium text-[var(--ink-muted)]">
                        {prop.key}
                      </dt>
                      <dd dir="auto" className="mt-0.5 text-[13px] leading-snug text-[var(--ink-primary)] break-words">
                        <RichText text={prop.value} />
                      </dd>
                    </div>
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPropLine(prop.line);
                          setEditPropKey(prop.key);
                          setEditPropVal(prop.value);
                        }}
                        aria-label={`Edit ${prop.key}`}
                        className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProperty(prop.line)}
                        aria-label={`Remove ${prop.key}`}
                        className="p-1 rounded text-[var(--ink-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-[var(--surface-subtle)]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )
              )}
            </dl>
          ) : !addingProp ? (
            <p className="text-xs text-[var(--ink-muted)]">
              Attach structured fields such as Problem Name, Inputs, Models, or Key Papers using <code className="font-mono">@Key: Value</code>.
            </p>
          ) : null}

          {addingProp && (
            <form
              onSubmit={submitNewProp}
              className="mt-2 p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] space-y-2"
            >
              <input
                type="text"
                autoFocus
                dir="auto"
                value={newPropKey}
                onChange={(e) => setNewPropKey(e.target.value)}
                placeholder="Field name (e.g., Key Papers)"
                className="w-full text-xs px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface-panel)] text-[var(--ink-primary)] outline-none focus:border-blue-500"
              />
              <input
                type="text"
                dir="auto"
                value={newPropVal}
                onChange={(e) => setNewPropVal(e.target.value)}
                placeholder="Value"
                className="w-full text-xs px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface-panel)] text-[var(--ink-primary)] outline-none focus:border-blue-500"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white"
                >
                  Add field
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingProp(false);
                    setNewPropKey('');
                    setNewPropVal('');
                  }}
                  className="px-2 py-1 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Smart Child Breakdown */}
        {childGroups.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                Connected Branches
              </h3>
              <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                {childGroups.length}
              </span>
            </div>

            <div className="space-y-2">
              {childGroups.map((group) => {
                const c = group.node;
                const childPalette = getBranchPalette(c.branchIndex);
                const dotColor = isDark ? childPalette.dotDark : childPalette.dot;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectNode(c.id, true)}
                    className="w-full text-start px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)]/70 hover:bg-[var(--surface-subtle)] hover:border-[var(--border-strong)] transition-colors group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: dotColor }}
                          aria-hidden="true"
                        />
                        <span dir="auto" className="text-[13px] font-semibold text-[var(--ink-primary)] truncate">
                          {c.label}
                        </span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-muted)] transition-transform shrink-0 rtl:rotate-180 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                    </div>

                    {group.kind === 'single-value' && (
                      <p dir="auto" className="mt-1 ps-3.5 text-xs text-[var(--ink-secondary)] leading-snug">
                        {group.summaryValues[0]}
                      </p>
                    )}

                    {group.kind === 'list' && (
                      <p dir="auto" className="mt-1 ps-3.5 text-xs text-[var(--ink-secondary)] leading-snug line-clamp-2">
                        {group.summaryValues.join(' · ')}
                      </p>
                    )}

                    {group.kind === 'branch' && c.children.length > 0 && (
                      <p className="mt-1 ps-3.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {c.children.length} sub-branches · {c.descendantCount} items
                      </p>
                    )}

                    {c.children.length === 0 && c.notes.length > 0 && (
                      <p dir="auto" className="mt-1 ps-3.5 text-xs text-[var(--ink-muted)] line-clamp-2">
                        {c.notes[0].text}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Shape Selector + Delete */}
        <section className="pt-2 border-t border-[var(--border-hairline)] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="mindino-node-shape"
              className="text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap"
            >
              Node shape
            </label>
            <select
              id="mindino-node-shape"
              value={selectedNode.shape}
              onChange={(e) =>
                onUpdateTitle(selectedNode, selectedNode.label, e.target.value as NodeShape)
              }
              className="text-xs px-2 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] outline-none focus:border-blue-500"
            >
              {SHAPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {!selectedNode.isRoot && (
            <div className="flex items-center justify-between">
              {confirmDelete ? (
                <div className="flex items-center gap-2 w-full justify-between">
                  <span className="text-xs text-rose-600 dark:text-rose-400">
                    Delete node{selectedNode.children.length > 0 ? ' and children?' : '?'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        onDeleteNode(selectedNode);
                      }}
                      className="px-2.5 py-1 rounded text-xs font-medium bg-rose-600 text-white hover:bg-rose-700"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2 py-1 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)] hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete node</span>
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
