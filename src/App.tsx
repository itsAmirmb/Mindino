import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DiagramDocument,
  DiagramNode,
  LayoutMode,
  NodeShape,
  ThemeMode,
} from './types/diagram';
import {
  addChildNodeInSource,
  addPropertyInSource,
  deleteLineInSource,
  deleteNodeSubtreeInSource,
  formatMindinoSource,
  formatNodeWithShape,
  getAncestorIds,
  getDefaultCollapsedIds,
  normalizeImportedMermaid,
  parseMindino,
  updateNodeLabelInSource,
  updatePropertyInSource,
  upsertNoteInSource,
} from './parser/mindinoParser';
import { computeDiagramLayout } from './layout/layoutEngine';
import { BUILT_IN_DIAGRAMS, NEW_DIAGRAM_TEMPLATE } from './data/presets';
import {
  exportDiagramJson,
  exportDiagramMermaid,
  exportDiagramPng,
  exportDiagramSvg,
} from './utils/export';
import { TopBar } from './components/TopBar';
import { SyntaxEditor } from './components/SyntaxEditor';
import { DiagramCanvas } from './components/DiagramCanvas';
import { NodeInspector } from './components/NodeInspector';
import { OutlineView } from './components/OutlineView';
import { AboutModal, LibraryModal, SearchModal, SyntaxGuideModal } from './components/Modals';

const STORAGE_DOCS_KEY = 'mindino.documents.v1';
const STORAGE_ACTIVE_ID_KEY = 'mindino.activeDocId.v1';
const STORAGE_THEME_KEY = 'mindino.theme.v1';

function loadInitialDocuments(): DiagramDocument[] {
  try {
    const raw = localStorage.getItem(STORAGE_DOCS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.source) {
        return parsed;
      }
    }
  } catch {
    // Fall back to curated defaults
  }
  return BUILT_IN_DIAGRAMS;
}

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Default to clean light research studio canvas
  }
  return 'light';
}

export default function App() {
  const [documents, setDocuments] = useState<DiagramDocument[]>(loadInitialDocuments);
  const [activeDocId, setActiveDocId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ACTIVE_ID_KEY);
      if (saved) return saved;
    } catch {
      // Ignore storage error
    }
    return BUILT_IN_DIAGRAMS[0].id;
  });

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocId) ?? documents[0],
    [documents, activeDocId]
  );

  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(activeDoc.defaultLayout);
  const [showEditor, setShowEditor] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [showInspector, setShowInspector] = useState(false);
  const [quickCardOpen, setQuickCardOpen] = useState(false);
  const [editorWidth, setEditorWidth] = useState(336);
  const [inspectorWidth, setInspectorWidth] = useState(360);

  const [searchOpen, setSearchOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [syntaxGuideOpen, setSyntaxGuideOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Parse active diagram source into AST
  const parsed = useMemo(() => parseMindino(activeDoc.source), [activeDoc.source]);

  // Progressive disclosure state (collapsed branch node IDs)
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() =>
    getDefaultCollapsedIds(parseMindino(activeDoc.source), activeDoc.defaultExpandDepth)
  );

  // Selected node (defaults to Example 1 on initial Social Influence map so details shine immediately)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(() => {
    const initialParsed = parseMindino(activeDoc.source);
    const firstChild = initialParsed.root?.children[0];
    return firstChild?.id ?? initialParsed.root?.id ?? null;
  });

  // Quick-card browser-style exploration history (Back / Forward)
  const [navHistory, setNavHistory] = useState<{ stack: string[]; index: number }>(() => {
    const initialParsed = parseMindino(activeDoc.source);
    const initialId = initialParsed.root?.children[0]?.id ?? initialParsed.root?.id ?? null;
    return initialId ? { stack: [initialId], index: 0 } : { stack: [], index: -1 };
  });

  const resetNavHistory = useCallback((initialId: string | null) => {
    setNavHistory(initialId ? { stack: [initialId], index: 0 } : { stack: [], index: -1 });
  }, []);

  const pushNavHistory = useCallback((nodeId: string) => {
    setNavHistory((prev) => {
      if (prev.stack[prev.index] === nodeId) return prev;
      const sliced = prev.stack.slice(0, prev.index + 1);
      sliced.push(nodeId);
      const maxLen = 50;
      if (sliced.length > maxLen) {
        const overflow = sliced.length - maxLen;
        return { stack: sliced.slice(overflow), index: sliced.length - overflow - 1 };
      }
      return { stack: sliced, index: sliced.length - 1 };
    });
  }, []);

  // Optional subtree focus root
  const [focusedRootId, setFocusedRootId] = useState<string | null>(null);
  const [fitRequestKey, setFitRequestKey] = useState(0);
  const [centerRequest, setCenterRequest] = useState<{ nodeId: string; seq: number } | null>(null);

  // Sync theme class on <html>
  useEffect(() => {
    const rootEl = document.documentElement;
    if (theme === 'dark') rootEl.classList.add('dark');
    else rootEl.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  // Persist documents & active ID
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(documents));
      localStorage.setItem(STORAGE_ACTIVE_ID_KEY, activeDoc.id);
    } catch {
      // Ignore storage quota errors
    }
  }, [documents, activeDoc.id]);

  // Keep valid selection & focus if user edits syntax and deletes a node
  const selectedNode = useMemo(
    () => (selectedNodeId ? parsed.nodesById.get(selectedNodeId) ?? null : null),
    [parsed.nodesById, selectedNodeId]
  );

  const effectiveFocusedRoot = useMemo(() => {
    if (!focusedRootId) return parsed.root;
    return parsed.nodesById.get(focusedRootId) ?? parsed.root;
  }, [focusedRootId, parsed.nodesById, parsed.root]);

  useEffect(() => {
    if (focusedRootId && !parsed.nodesById.has(focusedRootId)) {
      setFocusedRootId(null);
    }
  }, [focusedRootId, parsed.nodesById]);

  const ancestorIds = useMemo(
    () => new Set(getAncestorIds(parsed, selectedNode?.id ?? null)),
    [parsed, selectedNode?.id]
  );

  const layout = useMemo(
    () => computeDiagramLayout(effectiveFocusedRoot, layoutMode, collapsedIds),
    [effectiveFocusedRoot, layoutMode, collapsedIds]
  );

  // Update active diagram source text
  const updateActiveSource = useCallback(
    (nextSource: string) => {
      setDocuments((prev) =>
        prev.map((doc) =>
          doc.id === activeDoc.id
            ? { ...doc, source: nextSource, updatedAt: Date.now() }
            : doc
        )
      );
    },
    [activeDoc.id]
  );

  const handleRenameDocument = useCallback(
    (nextTitle: string) => {
      setDocuments((prev) =>
        prev.map((doc) =>
          doc.id === activeDoc.id
            ? { ...doc, title: nextTitle, updatedAt: Date.now() }
            : doc
        )
      );
    },
    [activeDoc.id]
  );

  // Switch active document cleanly
  const handleSwitchDocument = useCallback(
    (docId: string) => {
      const target = documents.find((d) => d.id === docId);
      if (!target) return;
      const targetParsed = parseMindino(target.source);
      const targetId = targetParsed.root?.children[0]?.id ?? targetParsed.root?.id ?? null;
      setActiveDocId(target.id);
      setLayoutMode(target.defaultLayout);
      setFocusedRootId(null);
      setCollapsedIds(getDefaultCollapsedIds(targetParsed, target.defaultExpandDepth));
      setSelectedNodeId(targetId);
      resetNavHistory(targetId);
      setFitRequestKey((k) => k + 1);
    },
    [documents, resetNavHistory]
  );

  const handleCreateDocument = useCallback(() => {
    const id = `doc-${Date.now()}`;
    const next: DiagramDocument = {
      id,
      title: 'Untitled Diagram',
      category: 'Personal',
      description: 'Custom Mindino diagram created locally.',
      source: NEW_DIAGRAM_TEMPLATE,
      defaultLayout: 'mindmap',
      defaultExpandDepth: 2,
      updatedAt: Date.now(),
    };
    const nextParsed = parseMindino(next.source);
    const nextId = nextParsed.root?.id ?? null;
    setDocuments((prev) => [next, ...prev]);
    setActiveDocId(id);
    setLayoutMode('mindmap');
    setFocusedRootId(null);
    setCollapsedIds(getDefaultCollapsedIds(nextParsed, 2));
    setSelectedNodeId(nextId);
    resetNavHistory(nextId);
    setShowEditor(true);
    setFitRequestKey((k) => k + 1);
    notify('Created new diagram');
  }, [notify, resetNavHistory]);

  const handleDuplicateDocument = useCallback(
    (doc: DiagramDocument) => {
      const id = `doc-${Date.now()}`;
      const copy: DiagramDocument = {
        ...doc,
        id,
        title: `${doc.title} (Copy)`,
        isBuiltIn: false,
        updatedAt: Date.now(),
      };
      setDocuments((prev) => [copy, ...prev]);
      notify(`Duplicated "${doc.title}"`);
    },
    [notify]
  );

  const handleDeleteDocument = useCallback(
    (id: string) => {
      setDocuments((prev) => {
        if (prev.length <= 1) return prev;
        const remaining = prev.filter((d) => d.id !== id);
        if (id === activeDoc.id) {
          const fallback = remaining[0];
          const fallbackParsed = parseMindino(fallback.source);
          const fallbackId = fallbackParsed.root?.id ?? null;
          setActiveDocId(fallback.id);
          setFocusedRootId(null);
          setCollapsedIds(getDefaultCollapsedIds(fallbackParsed, fallback.defaultExpandDepth));
          setSelectedNodeId(fallbackId);
          resetNavHistory(fallbackId);
          setFitRequestKey((k) => k + 1);
        }
        return remaining;
      });
      notify('Diagram removed');
    },
    [activeDoc.id, notify, resetNavHistory]
  );

  const handleImportFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        let source = text;
        let title = file.name.replace(/\.(mmd|txt|md|json)$/i, '') || 'Imported Diagram';
        let importedLayout: LayoutMode = 'mindmap';

        if (file.name.toLowerCase().endsWith('.json')) {
          const json = JSON.parse(text);
          if (json?.title) title = String(json.title);
          if (
            json?.defaultLayout === 'mindmap' ||
            json?.defaultLayout === 'tree' ||
            json?.defaultLayout === 'topdown' ||
            json?.defaultLayout === 'outline'
          ) {
            importedLayout = json.defaultLayout;
          }
          if (typeof json?.source === 'string') {
            source = normalizeImportedMermaid(json.source);
          } else if (json?.root?.label) {
            const rebuild = (node: DiagramNode, depth: number): string => {
              const indent = '  '.repeat(depth + 1);
              const token = formatNodeWithShape(
                String(node.label),
                node.shape ?? (depth === 0 ? 'circle' : 'default'),
                depth === 0
              );
              const lines = [`${indent}${token}`];
              for (const n of node.notes ?? []) {
                if (n?.text) lines.push(`${indent}  > ${String(n.text).trim()}`);
              }
              for (const p of node.properties ?? []) {
                if (p?.key) {
                  lines.push(`${indent}  @${String(p.key).trim()}: ${String(p.value ?? '').trim()}`);
                }
              }
              if (Array.isArray(node.tags) && node.tags.length > 0) {
                lines.push(`${indent}  ${node.tags.map((t) => `#${String(t).trim()}`).join(' ')}`);
              }
              for (const c of node.children ?? []) {
                lines.push(rebuild(c, depth + 1));
              }
              return lines.join('\n');
            };
            source = `mindmap\n${rebuild(json.root, 0)}`;
          }
        } else {
          // Unwrap Mermaid-safe `%% >`, `%% @Key: Value`, and `%% #tag` lines cleanly
          // so node details stay attached as metadata instead of turning into child blocks.
          source = normalizeImportedMermaid(text);
        }

        const id = `doc-${Date.now()}`;
        const imported: DiagramDocument = {
          id,
          title,
          category: 'Imported',
          description: `Imported from ${file.name}`,
          source,
          defaultLayout: importedLayout,
          defaultExpandDepth: 2,
          updatedAt: Date.now(),
        };
        const importedParsed = parseMindino(source);
        const importedRootId = importedParsed.root?.id ?? null;
        setDocuments((prev) => [imported, ...prev]);
        setActiveDocId(id);
        setLayoutMode(importedLayout);
        setFocusedRootId(null);
        setQuickCardOpen(false);
        setCollapsedIds(getDefaultCollapsedIds(importedParsed, 2));
        setSelectedNodeId(importedRootId);
        resetNavHistory(importedRootId);
        setFitRequestKey((k) => k + 1);
        notify(`Imported "${title}"`);
      } catch {
        notify('Could not read file. Use a .mmd, .txt, or Mindino .json file.');
      }
    },
    [notify, resetNavHistory]
  );

  // Single-click selects a node and shows the Quick-Look Overview & Details card (or updates the open sidebar)
  const handleSelectNode = useCallback(
    (nodeId: string, centerCanvas = false, recordInHistory = true) => {
      setSelectedNodeId(nodeId);
      if (recordInHistory) {
        pushNavHistory(nodeId);
      }
      if (!showInspector) {
        setQuickCardOpen(true);
      }

      if (centerCanvas) {
        const ancestors = getAncestorIds(parsed, nodeId);
        if (focusedRootId && !ancestors.includes(focusedRootId)) {
          setFocusedRootId(null);
        }
        setCollapsedIds((prev) => {
          let changed = false;
          const next = new Set(prev);
          for (const aid of ancestors.slice(0, -1)) {
            if (next.has(aid)) {
              next.delete(aid);
              changed = true;
            }
          }
          return changed ? next : prev;
        });
        setCenterRequest((prev) => ({ nodeId, seq: (prev?.seq ?? 0) + 1 }));
      }
    },
    [parsed, focusedRootId, showInspector, pushNavHistory]
  );

  // Compute nearest valid Back / Forward targets (skipping any node IDs removed via syntax edits)
  const backTargetIndex = useMemo(() => {
    for (let i = navHistory.index - 1; i >= 0; i--) {
      if (parsed.nodesById.has(navHistory.stack[i])) return i;
    }
    return -1;
  }, [navHistory, parsed.nodesById]);

  const forwardTargetIndex = useMemo(() => {
    for (let i = navHistory.index + 1; i < navHistory.stack.length; i++) {
      if (parsed.nodesById.has(navHistory.stack[i])) return i;
    }
    return -1;
  }, [navHistory, parsed.nodesById]);

  const handleNavigateBack = useCallback(() => {
    if (backTargetIndex < 0) return;
    const targetId = navHistory.stack[backTargetIndex];
    setNavHistory((prev) => ({ ...prev, index: backTargetIndex }));
    handleSelectNode(targetId, true, false);
  }, [backTargetIndex, navHistory.stack, handleSelectNode]);

  const handleNavigateForward = useCallback(() => {
    if (forwardTargetIndex < 0) return;
    const targetId = navHistory.stack[forwardTargetIndex];
    setNavHistory((prev) => ({ ...prev, index: forwardTargetIndex }));
    handleSelectNode(targetId, true, false);
  }, [forwardTargetIndex, navHistory.stack, handleSelectNode]);

  // Double-click (or explicit "Open sidebar" button) opens the full editable sidebar
  const handleOpenSidebarForNode = useCallback(
    (nodeId: string) => {
      setSelectedNodeId(nodeId);
      pushNavHistory(nodeId);
      setQuickCardOpen(false);
      setShowInspector(true);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setShowEditor(false);
      }
    },
    [pushNavHistory]
  );

  const handleToggleEditor = useCallback(() => {
    setShowEditor((prev) => {
      const next = !prev;
      if (next && typeof window !== 'undefined' && window.innerWidth < 768) {
        setShowInspector(false);
        setQuickCardOpen(false);
      }
      return next;
    });
  }, []);

  const handleToggleInspector = useCallback(() => {
    setShowInspector((prev) => {
      const next = !prev;
      if (next) {
        setQuickCardOpen(false);
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          setShowEditor(false);
        }
      }
      return next;
    });
  }, []);

  const handleToggleCollapse = useCallback((nodeId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  }, []);

  const handleFocusBranch = useCallback((nodeId: string | null) => {
    setFocusedRootId(nodeId);
    if (nodeId) {
      setCollapsedIds((prev) => {
        const next = new Set(prev);
        next.delete(nodeId);
        return next;
      });
      setSelectedNodeId(nodeId);
    }
    setFitRequestKey((k) => k + 1);
  }, []);

  const handleExpandToDepth = useCallback(
    (depth: number) => {
      setCollapsedIds(getDefaultCollapsedIds(parsed, depth));
      setFitRequestKey((k) => k + 1);
    },
    [parsed]
  );

  const handleExpandAll = useCallback(() => {
    setCollapsedIds(new Set());
    setFitRequestKey((k) => k + 1);
  }, []);

  const handleCollapseOverview = useCallback(() => {
    setCollapsedIds(getDefaultCollapsedIds(parsed, 1));
    setFocusedRootId(null);
    setFitRequestKey((k) => k + 1);
  }, [parsed]);

  const handleChangeLayout = useCallback((nextMode: LayoutMode) => {
    setLayoutMode(nextMode);
    if (nextMode !== 'outline') {
      setFitRequestKey((k) => k + 1);
    }
  }, []);

  // Bidirectional Inspector -> Syntax mutations
  const handleUpdateNodeTitle = useCallback(
    (node: DiagramNode, newLabel: string, shape?: NodeShape) => {
      const next = updateNodeLabelInSource(activeDoc.source, node, newLabel, shape);
      updateActiveSource(next);
      // Track updated slug ID seamlessly so selection stays pinned on the renamed node
      const nextParsed = parseMindino(next);
      const updatedNode = nextParsed.orderedNodes.find((n) => n.line === node.line);
      if (updatedNode) {
        setSelectedNodeId(updatedNode.id);
        setNavHistory((prev) => ({
          ...prev,
          stack: prev.stack.map((id) => (id === node.id ? updatedNode.id : id)),
        }));
        if (focusedRootId === node.id) setFocusedRootId(updatedNode.id);
      }
    },
    [activeDoc.source, updateActiveSource, focusedRootId]
  );

  const handleUpsertNote = useCallback(
    (node: DiagramNode, text: string) => {
      updateActiveSource(upsertNoteInSource(activeDoc.source, node, text));
    },
    [activeDoc.source, updateActiveSource]
  );

  const handleAddProperty = useCallback(
    (node: DiagramNode, key: string, value: string) => {
      updateActiveSource(addPropertyInSource(activeDoc.source, node, key, value));
    },
    [activeDoc.source, updateActiveSource]
  );

  const handleUpdateProperty = useCallback(
    (node: DiagramNode, propLine: number, key: string, value: string) => {
      updateActiveSource(
        updatePropertyInSource(activeDoc.source, node, propLine, key, value)
      );
    },
    [activeDoc.source, updateActiveSource]
  );

  const handleDeleteProperty = useCallback(
    (propLine: number) => {
      updateActiveSource(deleteLineInSource(activeDoc.source, propLine));
    },
    [activeDoc.source, updateActiveSource]
  );

  const handleAddChild = useCallback(
    (parent: DiagramNode, childLabel: string) => {
      const next = addChildNodeInSource(activeDoc.source, parent, childLabel);
      updateActiveSource(next);
      setCollapsedIds((prev) => {
        if (!prev.has(parent.id)) return prev;
        const n = new Set(prev);
        n.delete(parent.id);
        return n;
      });
      notify(`Added "${childLabel}"`);
    },
    [activeDoc.source, updateActiveSource, notify]
  );

  const handleDeleteNode = useCallback(
    (node: DiagramNode) => {
      const next = deleteNodeSubtreeInSource(activeDoc.source, node);
      updateActiveSource(next);
      setSelectedNodeId(node.parentId);
      notify(`Deleted "${node.label}"`);
    },
    [activeDoc.source, updateActiveSource, notify]
  );

  const handleFormatSource = useCallback(() => {
    updateActiveSource(formatMindinoSource(activeDoc.source));
    notify('Indentation formatted');
  }, [activeDoc.source, updateActiveSource, notify]);

  const handleInsertSnippet = useCallback(
    (snippet: string) => {
      const next = `${activeDoc.source.trimEnd()}\n${snippet}\n`;
      updateActiveSource(next);
      setShowEditor(true);
      notify('Snippet appended to syntax');
    },
    [activeDoc.source, updateActiveSource, notify]
  );

  // Resizable pane drag handlers
  const startResize = useCallback(
    (side: 'editor' | 'inspector', e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = side === 'editor' ? editorWidth : inspectorWidth;
      document.body.style.cursor = 'col-resize';

      const onMove = (ev: PointerEvent) => {
        const delta = ev.clientX - startX;
        if (side === 'editor') {
          setEditorWidth(Math.max(240, Math.min(580, startWidth + delta)));
        } else {
          setInspectorWidth(Math.max(280, Math.min(540, startWidth - delta)));
        }
      };

      const onUp = () => {
        document.body.style.cursor = '';
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [editorWidth, inspectorWidth]
  );

  // Global keyboard shortcuts (disabled while typing inside inputs/textareas)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      // Cmd/Ctrl+K always opens quick search
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }

      if (e.key === 'Escape') {
        if (searchOpen) setSearchOpen(false);
        else if (libraryOpen) setLibraryOpen(false);
        else if (syntaxGuideOpen) setSyntaxGuideOpen(false);
        else if (aboutOpen) setAboutOpen(false);
        else if (quickCardOpen) setQuickCardOpen(false);
        else if (focusedRootId) handleFocusBranch(null);
        return;
      }

      if (isTyping || searchOpen || libraryOpen || syntaxGuideOpen || aboutOpen) return;

      if (e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFitRequestKey((k) => k + 1);
      } else if (e.key === ' ' && selectedNode && selectedNode.children.length > 0) {
        e.preventDefault();
        handleToggleCollapse(selectedNode.id);
      } else if (selectedNode && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'ArrowLeft' && selectedNode.parentId) {
          handleSelectNode(selectedNode.parentId, true);
        } else if (e.key === 'ArrowRight' && selectedNode.children.length > 0) {
          setCollapsedIds((prev) => {
            if (!prev.has(selectedNode.id)) return prev;
            const n = new Set(prev);
            n.delete(selectedNode.id);
            return n;
          });
          handleSelectNode(selectedNode.children[0].id, true);
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          const parent = selectedNode.parentId
            ? parsed.nodesById.get(selectedNode.parentId)
            : null;
          if (!parent) return;
          const idx = parent.children.findIndex((c) => c.id === selectedNode.id);
          const nextIdx = e.key === 'ArrowDown' ? idx + 1 : idx - 1;
          if (parent.children[nextIdx]) {
            handleSelectNode(parent.children[nextIdx].id, true);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    searchOpen,
    libraryOpen,
    syntaxGuideOpen,
    aboutOpen,
    quickCardOpen,
    focusedRootId,
    selectedNode,
    parsed.nodesById,
    handleFocusBranch,
    handleToggleCollapse,
    handleSelectNode,
  ]);

  // Export handlers
  const handleExportSvg = useCallback(() => {
    exportDiagramSvg(layout, theme, activeDoc.title);
    notify('Exported SVG vector');
  }, [layout, theme, activeDoc.title, notify]);

  const handleExportPng = useCallback(async () => {
    try {
      await exportDiagramPng(layout, theme, activeDoc.title);
      notify('Exported PNG image');
    } catch {
      notify('Could not export PNG. Try exporting SVG instead.');
    }
  }, [layout, theme, activeDoc.title, notify]);

  const handleExportMermaid = useCallback(
    (includeMeta: boolean) => {
      exportDiagramMermaid(parsed, activeDoc.title, includeMeta);
      notify(includeMeta ? 'Exported Mermaid + details (.mmd)' : 'Exported plain Mermaid (.mmd)');
    },
    [parsed, activeDoc.title, notify]
  );

  const handleExportJson = useCallback(() => {
    exportDiagramJson(parsed, activeDoc.title, activeDoc.source, layoutMode);
    notify('Exported structured AST (.json)');
  }, [parsed, activeDoc.title, activeDoc.source, layoutMode, notify]);

  return (
    <div className="h-dvh w-screen flex flex-col overflow-hidden bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <TopBar
        title={activeDoc.title}
        onRenameTitle={handleRenameDocument}
        layoutMode={layoutMode}
        onChangeLayout={handleChangeLayout}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        showEditor={showEditor}
        onToggleEditor={handleToggleEditor}
        showInspector={showInspector}
        onToggleInspector={handleToggleInspector}
        onOpenLibrary={() => setLibraryOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onExportSvg={handleExportSvg}
        onExportPng={handleExportPng}
        onExportMermaid={handleExportMermaid}
        onExportJson={handleExportJson}
      />

      {/* Main 3-Pane Resizable Workspace */}
      <main className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Left Pane: Syntax Editor */}
        {showEditor && (
          <>
            <div
              style={{ width: editorWidth }}
              className="hidden md:block h-full shrink-0 overflow-hidden"
            >
              <SyntaxEditor
                value={activeDoc.source}
                onChange={updateActiveSource}
                diagnostics={parsed.diagnostics}
                activeLine={selectedNode?.line ?? null}
                onFormat={handleFormatSource}
                onOpenSyntaxGuide={() => setSyntaxGuideOpen(true)}
                onClose={() => setShowEditor(false)}
              />
            </div>

            {/* Mobile drawer overlay for editor */}
            <div className="md:hidden fixed inset-x-0 bottom-0 top-[96px] z-40">
              <SyntaxEditor
                value={activeDoc.source}
                onChange={updateActiveSource}
                diagnostics={parsed.diagnostics}
                activeLine={selectedNode?.line ?? null}
                onFormat={handleFormatSource}
                onOpenSyntaxGuide={() => setSyntaxGuideOpen(true)}
                onClose={() => setShowEditor(false)}
              />
            </div>

            {/* Resize Handle */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize syntax editor"
              onPointerDown={(e) => startResize('editor', e)}
              className="hidden md:block w-[5px] -ml-[2px] -mr-[3px] z-20 cursor-col-resize hover:bg-blue-500/35 active:bg-blue-500/60 transition-colors shrink-0"
            />
          </>
        )}

        {/* Center Pane: Interactive Diagram Canvas OR Outline Reading View */}
        <section className="flex-1 min-w-0 h-full relative overflow-hidden">
          {layoutMode === 'outline' ? (
            <OutlineView
              parsed={parsed}
              selectedNodeId={selectedNode?.id ?? null}
              collapsedIds={collapsedIds}
              theme={theme}
              onSelectNode={(id) => handleOpenSidebarForNode(id)}
              onOpenSidebar={handleOpenSidebarForNode}
              onToggleCollapse={handleToggleCollapse}
            />
          ) : (
            <DiagramCanvas
              parsed={parsed}
              layout={layout}
              layoutMode={layoutMode}
              theme={theme}
              selectedNodeId={selectedNode?.id ?? null}
              quickCardOpen={quickCardOpen}
              showInspector={showInspector}
              collapsedIds={collapsedIds}
              focusedRootId={focusedRootId}
              ancestorIds={ancestorIds}
              fitRequestKey={fitRequestKey}
              centerRequest={centerRequest}
              onSelectNode={(id) => handleSelectNode(id, false)}
              onOpenSidebarForNode={handleOpenSidebarForNode}
              onDismissQuickCard={() => setQuickCardOpen(false)}
              onToggleCollapse={handleToggleCollapse}
              onFocusBranch={handleFocusBranch}
              onExpandToDepth={handleExpandToDepth}
              onExpandAll={handleExpandAll}
              onCollapseOverview={handleCollapseOverview}
              canGoBack={backTargetIndex >= 0}
              canGoForward={forwardTargetIndex >= 0}
              onNavigateBack={handleNavigateBack}
              onNavigateForward={handleNavigateForward}
            />
          )}
        </section>

        {/* Right Pane: Structured Node Inspector */}
        {showInspector && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize details panel"
              onPointerDown={(e) => startResize('inspector', e)}
              className="hidden md:block w-[5px] -ml-[3px] -mr-[2px] z-20 cursor-col-resize hover:bg-blue-500/35 active:bg-blue-500/60 transition-colors shrink-0"
            />

            <div
              style={{ width: inspectorWidth }}
              className="hidden md:block h-full shrink-0 overflow-hidden"
            >
              <NodeInspector
                parsed={parsed}
                selectedNode={selectedNode}
                collapsedIds={collapsedIds}
                focusedRootId={focusedRootId}
                theme={theme}
                onSelectNode={handleSelectNode}
                onToggleCollapse={handleToggleCollapse}
                onFocusBranch={handleFocusBranch}
                onUpdateTitle={handleUpdateNodeTitle}
                onUpsertNote={handleUpsertNote}
                onAddProperty={handleAddProperty}
                onUpdateProperty={handleUpdateProperty}
                onDeleteProperty={handleDeleteProperty}
                onAddChild={handleAddChild}
                onDeleteNode={handleDeleteNode}
                onClose={() => setShowInspector(false)}
              />
            </div>

            {/* Mobile overlay inspector */}
            <div className="md:hidden fixed inset-x-0 bottom-0 top-[96px] z-30">
              <NodeInspector
                parsed={parsed}
                selectedNode={selectedNode}
                collapsedIds={collapsedIds}
                focusedRootId={focusedRootId}
                theme={theme}
                onSelectNode={handleSelectNode}
                onToggleCollapse={handleToggleCollapse}
                onFocusBranch={handleFocusBranch}
                onUpdateTitle={handleUpdateNodeTitle}
                onUpsertNote={handleUpsertNote}
                onAddProperty={handleAddProperty}
                onUpdateProperty={handleUpdateProperty}
                onDeleteProperty={handleDeleteProperty}
                onAddChild={handleAddChild}
                onDeleteNode={handleDeleteNode}
                onClose={() => setShowInspector(false)}
              />
            </div>
          </>
        )}
      </main>

      {/* Modals */}
      <SearchModal
        open={searchOpen}
        parsed={parsed}
        onSelectResult={(nodeId) => handleSelectNode(nodeId, true)}
        onClose={() => setSearchOpen(false)}
      />

      <LibraryModal
        open={libraryOpen}
        documents={documents}
        activeId={activeDoc.id}
        onSelectDocument={handleSwitchDocument}
        onCreateDocument={handleCreateDocument}
        onDuplicateDocument={handleDuplicateDocument}
        onDeleteDocument={handleDeleteDocument}
        onImportFile={handleImportFile}
        onClose={() => setLibraryOpen(false)}
      />

      <SyntaxGuideModal
        open={syntaxGuideOpen}
        onInsertSnippet={handleInsertSnippet}
        onClose={() => setSyntaxGuideOpen(false)}
      />

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* Subtle transient feedback toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg pointer-events-none"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
