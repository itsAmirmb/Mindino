export type NodeShape =
  | 'default'
  | 'circle'
  | 'rounded'
  | 'square'
  | 'hexagon'
  | 'cloud'
  | 'bang';

export type LayoutMode = 'mindmap' | 'tree' | 'topdown' | 'outline';

export type ThemeMode = 'light' | 'dark';

const RTL_SCRIPT_REGEX = /[\u0590-\u08FF\uFB1D-\uFDFD\uFE70-\uFEFC]/;

export function hasRtlScript(text: string): boolean {
  return RTL_SCRIPT_REGEX.test(text);
}

export interface NodeProperty {
  key: string;
  value: string;
  line: number;
}

export interface NodeNote {
  text: string;
  line: number;
}

export interface DiagramNode {
  id: string;
  label: string;
  rawLine: string;
  line: number;
  indent: number;
  depth: number;
  shape: NodeShape;
  isRoot: boolean;
  parentId: string | null;
  branchIndex: number; // 0..N-1 for top-level branch color grouping, -1 for root
  children: DiagramNode[];
  properties: NodeProperty[];
  notes: NodeNote[];
  tags: string[];
  links: Array<{ label: string; url: string }>;
  // Computed metadata helpers
  descendantCount: number;
  hasDetails: boolean;
}

export interface ParseDiagnostic {
  line: number;
  severity: 'warning' | 'error';
  message: string;
}

export interface ParsedDiagram {
  header: string;
  hasMindmapHeader: boolean;
  root: DiagramNode | null;
  nodesById: Map<string, DiagramNode>;
  orderedNodes: DiagramNode[];
  diagnostics: ParseDiagnostic[];
  totalNodes: number;
  maxDepth: number;
  lines: string[];
}

export interface PositionedNode {
  id: string;
  node: DiagramNode;
  x: number; // center x
  y: number; // center y
  width: number;
  height: number;
  side: 'center' | 'left' | 'right' | 'down';
  isCollapsed: boolean;
  hiddenChildCount: number;
  lines: string[]; // wrapped label lines
}

export interface PositionedEdge {
  id: string;
  sourceId: string;
  targetId: string;
  branchIndex: number;
  path: string;
  depth: number;
}

export interface DiagramLayout {
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
  };
}

export interface DiagramDocument {
  id: string;
  title: string;
  category: string;
  description: string;
  source: string;
  defaultLayout: LayoutMode;
  defaultExpandDepth: number;
  updatedAt: number;
  isBuiltIn?: boolean;
}

export interface BranchPalette {
  name: string;
  stroke: string;
  strokeDark: string;
  surface: string;
  surfaceDark: string;
  border: string;
  borderDark: string;
  accentText: string;
  accentTextDark: string;
  dot: string;
  dotDark: string;
}

export const BRANCH_PALETTES: BranchPalette[] = [
  {
    name: 'Cobalt',
    stroke: '#3b82f6',
    strokeDark: '#60a5fa',
    surface: '#eff6ff',
    surfaceDark: '#132038',
    border: '#bfdbfe',
    borderDark: '#1e3a5f',
    accentText: '#1d4ed8',
    accentTextDark: '#93c5fd',
    dot: '#2563eb',
    dotDark: '#60a5fa',
  },
  {
    name: 'Teal',
    stroke: '#0d9488',
    strokeDark: '#2dd4bf',
    surface: '#f0fdfa',
    surfaceDark: '#102626',
    border: '#99f6e4',
    borderDark: '#1b4744',
    accentText: '#0f766e',
    accentTextDark: '#5eead4',
    dot: '#0d9488',
    dotDark: '#2dd4bf',
  },
  {
    name: 'Amber',
    stroke: '#d97706',
    strokeDark: '#fbbf24',
    surface: '#fffbeb',
    surfaceDark: '#281f10',
    border: '#fde68a',
    borderDark: '#523b18',
    accentText: '#b45309',
    accentTextDark: '#fcd34d',
    dot: '#d97706',
    dotDark: '#fbbf24',
  },
  {
    name: 'Plum',
    stroke: '#7c3aed',
    strokeDark: '#a78bfa',
    surface: '#f5f3ff',
    surfaceDark: '#1d1730',
    border: '#ddd6fe',
    borderDark: '#3c2e63',
    accentText: '#6d28d9',
    accentTextDark: '#c4b5fd',
    dot: '#7c3aed',
    dotDark: '#a78bfa',
  },
  {
    name: 'Rose',
    stroke: '#e11d48',
    strokeDark: '#fb7185',
    surface: '#fff1f2',
    surfaceDark: '#2b151d',
    border: '#fecdd3',
    borderDark: '#5c2437',
    accentText: '#be123c',
    accentTextDark: '#fda4af',
    dot: '#e11d48',
    dotDark: '#fb7185',
  },
  {
    name: 'Slate',
    stroke: '#475569',
    strokeDark: '#94a3b8',
    surface: '#f8fafc',
    surfaceDark: '#1a2230',
    border: '#cbd5e1',
    borderDark: '#334155',
    accentText: '#334155',
    accentTextDark: '#cbd5e1',
    dot: '#475569',
    dotDark: '#94a3b8',
  },
];

export function getBranchPalette(branchIndex: number): BranchPalette {
  if (branchIndex < 0) return BRANCH_PALETTES[0];
  return BRANCH_PALETTES[branchIndex % BRANCH_PALETTES.length];
}
