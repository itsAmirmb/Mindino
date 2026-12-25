import {
  DiagramNode,
  NodeShape,
  ParseDiagnostic,
  ParsedDiagram,
} from '../types/diagram';

const URL_REGEX = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s)]+)/g;
const TAG_REGEX = /(?:^|\s)#([\p{L}\p{N}_-]{2,})/gu;

function slugify(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return cleaned || 'node';
}

function getIndentWidth(rawLine: string): number {
  let width = 0;
  for (let i = 0; i < rawLine.length; i++) {
    const ch = rawLine[i];
    if (ch === ' ') width += 1;
    else if (ch === '\t') width += 2;
    else break;
  }
  return width;
}

/**
 * Extracts Mermaid mindmap shape delimiters from a trimmed node line.
 * Supports:
 * - root((Label))
 * - ((Label))
 * - (Label)
 * - [Label]
 * - {{Label}}
 * - ))Label((
 * - )Label(
 * - Label::icon(...) or trailing #tags
 */
export function parseNodeToken(trimmed: string): {
  label: string;
  shape: NodeShape;
  isRootKeyword: boolean;
  tags: string[];
} {
  let work = trimmed.trim();
  const tags: string[] = [];

  // Strip Mermaid ::icon(...) directive if present
  work = work.replace(/::icon\([^)]*\)/g, '').trim();
  // Strip optional Mermaid class shorthand :::className
  work = work.replace(/:::[a-zA-Z0-9_-]+/g, '').trim();

  let isRootKeyword = false;
  if (/^root\s*([(\[{)])/i.test(work)) {
    isRootKeyword = true;
    work = work.replace(/^root\s*/i, '');
  }

  let shape: NodeShape = 'default';
  let label = work;

  if (work.startsWith('((') && work.endsWith('))') && work.length > 4) {
    shape = 'circle';
    label = work.slice(2, -2);
  } else if (work.startsWith('{{') && work.endsWith('}}') && work.length > 4) {
    shape = 'hexagon';
    label = work.slice(2, -2);
  } else if (work.startsWith('))') && work.endsWith('((') && work.length > 4) {
    shape = 'bang';
    label = work.slice(2, -2);
  } else if (work.startsWith(')') && work.endsWith('(') && work.length > 2) {
    shape = 'cloud';
    label = work.slice(1, -1);
  } else if (work.startsWith('[') && work.endsWith(']') && work.length > 2) {
    shape = 'square';
    label = work.slice(1, -1);
  } else if (work.startsWith('(') && work.endsWith(')') && work.length > 2) {
    shape = 'rounded';
    label = work.slice(1, -1);
  }

  // Extract inline #tags at end or embedded (only if preceded by whitespace)
  label = label.replace(TAG_REGEX, (_match, tag: string) => {
    tags.push(tag);
    return '';
  });

  // Unescape double quotes if wrapped
  label = label.trim();
  if (label.startsWith('"') && label.endsWith('"') && label.length >= 2) {
    label = label.slice(1, -1);
  }

  return { label: label.trim() || 'Untitled Node', shape, isRootKeyword, tags };
}

export function formatNodeWithShape(label: string, shape: NodeShape, isRoot: boolean): string {
  const safe = label.trim() || 'Untitled';
  const prefix = isRoot ? 'root' : '';
  switch (shape) {
    case 'circle':
      return `${prefix}((${safe}))`;
    case 'hexagon':
      return `${prefix}{{${safe}}}`;
    case 'square':
      return `${prefix}[${safe}]`;
    case 'rounded':
      return `${prefix}(${safe})`;
    case 'cloud':
      return `${prefix})${safe}(`;
    case 'bang':
      return `${prefix}))${safe}((`;
    default:
      return isRoot ? `root((${safe}))` : safe;
  }
}

function extractLinks(text: string): Array<{ label: string; url: string }> {
  const links: Array<{ label: string; url: string }> = [];
  let match: RegExpExecArray | null;
  URL_REGEX.lastIndex = 0;
  while ((match = URL_REGEX.exec(text)) !== null) {
    if (match[1] && match[2]) {
      links.push({ label: match[1], url: match[2] });
    } else if (match[3]) {
      const url = match[3].replace(/[.,;]+$/, '');
      let hostLabel = url;
      try {
        hostLabel = new URL(url).hostname.replace(/^www\./, '');
      } catch {
        hostLabel = url;
      }
      links.push({ label: hostLabel, url });
    }
  }
  return links;
}

const TAG_LINE_REGEX = /^#[\p{L}\p{N}_-]+(\s+#[\p{L}\p{N}_-]+)*$/u;

/**
 * Recognizes both native Mindino metadata directives (`>`, `@`, `#tags`)
 * and Mermaid-safe commented directives (`%% >`, `%% @`, `%% #tags`).
 * Ordinary `%%` comments return null and are skipped cleanly.
 */
function unwrapMetaDirective(
  trimmed: string
): { directive: string; isCommentedMeta: boolean } | null {
  let candidate = trimmed;
  let isCommentedMeta = false;

  if (candidate.startsWith('%%')) {
    const rest = candidate.slice(2).trimStart();
    if (
      rest.startsWith('>') ||
      rest.startsWith('@') ||
      TAG_LINE_REGEX.test(rest)
    ) {
      candidate = rest;
      isCommentedMeta = true;
    } else {
      return null;
    }
  }

  if (
    candidate.startsWith('>') ||
    candidate.startsWith('@') ||
    TAG_LINE_REGEX.test(candidate)
  ) {
    return { directive: candidate, isCommentedMeta };
  }
  return null;
}

/**
 * Strips optional markdown code fence (```mermaid ... ```) gracefully
 * so users pasting straight from docs or notebooks get instant results.
 */
function preprocessLines(rawText: string): { lines: string[]; lineOffset: number } {
  const normalized = rawText.replace(/\r\n/g, '\n');
  const rawLines = normalized.split('\n');
  return { lines: rawLines, lineOffset: 0 };
}

/**
 * Cleans imported .mmd/.txt/.md content:
 * - Extracts content inside ```mermaid ... ``` fence if present
 * - Unwraps Mermaid-safe metadata comments (`%% >`, `%% @`, `%% #tag`) back
 *   into crisp Mindino editor directives without altering ordinary comments
 */
export function normalizeImportedMermaid(rawText: string): string {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/^\uFEFF/, '');
  const rawLines = normalized.split('\n');

  // If the file wraps a ```mermaid ... ``` block, extract that block cleanly
  const fenceStart = rawLines.findIndex((l) => /^```mermaid\b/i.test(l.trim()));
  let targetLines = rawLines;
  if (fenceStart !== -1) {
    const fenceEnd = rawLines.findIndex(
      (l, idx) => idx > fenceStart && l.trim().startsWith('```')
    );
    targetLines =
      fenceEnd !== -1
        ? rawLines.slice(fenceStart + 1, fenceEnd)
        : rawLines.slice(fenceStart + 1);
  }

  return targetLines
    .map((rawLine) => {
      const leadingLen = rawLine.search(/\S/);
      if (leadingLen === -1) return '';
      const leading = rawLine.slice(0, leadingLen);
      const trimmed = rawLine.slice(leadingLen).trimEnd();
      const meta = unwrapMetaDirective(trimmed);
      if (meta && meta.isCommentedMeta) {
        return `${leading}${meta.directive}`;
      }
      return `${leading}${trimmed}`;
    })
    .join('\n')
    .trimEnd();
}

export function parseMindino(source: string): ParsedDiagram {
  const { lines } = preprocessLines(source);
  const diagnostics: ParseDiagnostic[] = [];
  const nodesById = new Map<string, DiagramNode>();
  const orderedNodes: DiagramNode[] = [];

  let header = 'mindmap';
  let hasMindmapHeader = false;
  let seenContent = false;
  let inCodeFence = false;

  const stack: DiagramNode[] = [];
  const siblingSlugCounts = new Map<string, number>();

  const makeUniqueId = (parentId: string | null, label: string): string => {
    const base = `${parentId ?? 'root'}__${slugify(label)}`;
    const count = siblingSlugCounts.get(base) ?? 0;
    siblingSlugCounts.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  let root: DiagramNode | null = null;
  const virtualRoots: DiagramNode[] = [];
  let startLine = 0;

  // Skip optional Mermaid YAML frontmatter (`--- ... ---`) at the top of the file
  if (lines[0]?.trim() === '---') {
    const endFm = lines.findIndex((l, idx) => idx > 0 && l.trim() === '---');
    if (endFm !== -1) {
      startLine = endFm + 1;
    }
  }

  for (let i = startLine; i < lines.length; i++) {
    const rawLine = lines[i];
    const lineNum = i + 1;
    const trimmed = rawLine.trim();

    if (!trimmed) continue;

    // Ignore fenced code markers gently
    if (trimmed.startsWith('```')) {
      inCodeFence = !inCodeFence;
      continue;
    }

    // Check for native or Mermaid-commented metadata directives first
    const indent = getIndentWidth(rawLine);
    const meta = unwrapMetaDirective(trimmed);

    // Ordinary Mermaid %% comments (not metadata directives)
    if (!meta && trimmed.startsWith('%%')) continue;

    // Mindmap header declaration
    if (!seenContent && /^mindmap\b/i.test(trimmed)) {
      header = trimmed;
      hasMindmapHeader = true;
      seenContent = true;
      continue;
    }

    if (meta) {
      const directive = meta.directive;
      const target = findAttachmentTarget(stack, indent);

      // Note attachment: `> note text` or `%% > note text`
      if (directive.startsWith('>')) {
        const noteText = directive.slice(1).trim();
        if (!target) {
          diagnostics.push({
            line: lineNum,
            severity: 'warning',
            message: 'Note line has no parent node above it.',
          });
          continue;
        }
        if (noteText) {
          target.notes.push({ text: noteText, line: lineNum });
          const noteLinks = extractLinks(noteText);
          if (noteLinks.length > 0) target.links.push(...noteLinks);
        }
        continue;
      }

      // Property attachment: `@Key: Value` or `%% @Key: Value`
      if (directive.startsWith('@')) {
        if (!target) {
          diagnostics.push({
            line: lineNum,
            severity: 'warning',
            message: 'Property line has no parent node above it.',
          });
          continue;
        }
        const colonIdx = directive.indexOf(':');
        if (colonIdx === -1) {
          diagnostics.push({
            line: lineNum,
            severity: 'warning',
            message: 'Expected "@Key: Value" format with a colon.',
          });
          continue;
        }
        const key = directive.slice(1, colonIdx).trim();
        const value = directive.slice(colonIdx + 1).trim();
        if (!key) {
          diagnostics.push({
            line: lineNum,
            severity: 'warning',
            message: 'Property key cannot be empty.',
          });
          continue;
        }
        target.properties.push({ key, value, line: lineNum });
        const propLinks = extractLinks(value);
        if (propLinks.length > 0) target.links.push(...propLinks);
        continue;
      }

      // Standalone tag directive line: `#tag1 #tag2` or `%% #tag1 #tag2`
      if (TAG_LINE_REGEX.test(directive) && target) {
        const lineTags = directive
          .split(/\s+/)
          .map((t) => t.replace(/^#/, '').trim())
          .filter(Boolean);
        target.tags.push(...lineTags);
        continue;
      }
    }

    seenContent = true;

    // Pop stack until we find a parent with strictly smaller indentation
    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }

    const parent = stack.length > 0 ? stack[stack.length - 1] : null;
    const { label, shape, isRootKeyword, tags } = parseNodeToken(trimmed);
    const id = makeUniqueId(parent?.id ?? null, label);

    const node: DiagramNode = {
      id,
      label,
      rawLine,
      line: lineNum,
      indent,
      depth: parent ? parent.depth + 1 : 0,
      shape: parent === null && shape === 'default' && isRootKeyword ? 'circle' : shape,
      isRoot: parent === null && !root,
      parentId: parent?.id ?? null,
      branchIndex: -1,
      children: [],
      properties: [],
      notes: [],
      tags,
      links: extractLinks(label),
      descendantCount: 0,
      hasDetails: false,
    };

    if (parent) {
      parent.children.push(node);
    } else if (!root) {
      root = node;
    } else {
      // Multiple root-level nodes detected — collect and warn cleanly
      virtualRoots.push(node);
      diagnostics.push({
        line: lineNum,
        severity: 'warning',
        message: `"${label}" is at the root indent level. It was attached under "${root.label}". Indent it under a parent node to organize explicitly.`,
      });
    }

    stack.push(node);
  }

  // If multiple top-level lines existed, attach them safely under the first root
  if (root && virtualRoots.length > 0) {
    for (const extra of virtualRoots) {
      extra.parentId = root.id;
      extra.isRoot = false;
      root.children.push(extra);
    }
  }

  // Finalize depths, branchIndex, descendant counts, links dedup, ordered traversal
  let maxDepth = 0;

  const finalize = (node: DiagramNode, depth: number, branchIndex: number): number => {
    node.depth = depth;
    node.branchIndex = branchIndex;
    maxDepth = Math.max(maxDepth, depth);
    nodesById.set(node.id, node);
    orderedNodes.push(node);

    // Deduplicate tags & links
    node.tags = Array.from(new Set(node.tags));
    const seenUrls = new Set<string>();
    node.links = node.links.filter((l) => {
      if (seenUrls.has(l.url)) return false;
      seenUrls.add(l.url);
      return true;
    });

    let count = 0;
    for (let idx = 0; idx < node.children.length; idx++) {
      const child = node.children[idx];
      const childBranch = depth === 0 ? idx : branchIndex;
      count += 1 + finalize(child, depth + 1, childBranch);
    }
    node.descendantCount = count;
    node.hasDetails =
      node.properties.length > 0 || node.notes.length > 0 || node.links.length > 0;
    return count;
  };

  if (root) {
    finalize(root, 0, -1);
  } else if (source.trim().length > 0) {
    diagnostics.push({
      line: 1,
      severity: 'error',
      message: 'No diagram nodes found. Add a root node line under "mindmap".',
    });
  }

  return {
    header,
    hasMindmapHeader,
    root,
    nodesById,
    orderedNodes,
    diagnostics,
    totalNodes: orderedNodes.length,
    maxDepth,
    lines,
  };
}

function findAttachmentTarget(stack: DiagramNode[], indent: number): DiagramNode | null {
  if (stack.length === 0) return null;
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i].indent < indent) return stack[i];
  }
  return stack[stack.length - 1];
}

/**
 * Finds the last line index (0-based) belonging to a node's own metadata block
 * (lines starting with @, >, or # directly underneath before any child node).
 */
function findNodeMetadataEndLine(lines: string[], node: DiagramNode): number {
  let lastLineIdx = node.line - 1;
  for (let i = node.line; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const indent = getIndentWidth(raw);
    if (indent <= node.indent) break;
    if (unwrapMetaDirective(trimmed)) {
      lastLineIdx = i;
    } else {
      break;
    }
  }
  return lastLineIdx;
}

/**
 * Finds the last line index (0-based) of a node's entire subtree (including children).
 */
function findSubtreeEndLine(lines: string[], node: DiagramNode): number {
  let lastLineIdx = node.line - 1;
  for (let i = node.line; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const indent = getIndentWidth(raw);
    if (indent <= node.indent) break;
    lastLineIdx = i;
  }
  return lastLineIdx;
}

export function getChildIndentUnit(node: DiagramNode): string {
  return ' '.repeat(node.indent + 2);
}

/**
 * Surgical bidirectional AST -> text mutations
 */
export function updateNodeLabelInSource(
  source: string,
  node: DiagramNode,
  newLabel: string,
  shapeOverride?: NodeShape
): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const idx = node.line - 1;
  if (idx < 0 || idx >= lines.length) return source;
  const leading = ' '.repeat(node.indent);
  const shape = shapeOverride ?? node.shape;
  const tagSuffix = node.tags.length > 0 ? ' ' + node.tags.map((t) => `#${t}`).join(' ') : '';
  lines[idx] = `${leading}${formatNodeWithShape(newLabel, shape, node.isRoot)}${tagSuffix}`;
  return lines.join('\n');
}

export function addPropertyInSource(
  source: string,
  node: DiagramNode,
  key: string,
  value: string
): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const insertAfter = findNodeMetadataEndLine(lines, node);
  const childIndent = getChildIndentUnit(node);
  const propLine = `${childIndent}@${key.trim()}: ${value.trim()}`;
  lines.splice(insertAfter + 1, 0, propLine);
  return lines.join('\n');
}

export function updatePropertyInSource(
  source: string,
  node: DiagramNode,
  propLine: number,
  key: string,
  value: string
): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const idx = propLine - 1;
  if (idx < 0 || idx >= lines.length) return source;
  const indent = getIndentWidth(lines[idx]);
  lines[idx] = `${' '.repeat(Math.max(indent, node.indent + 2))}@${key.trim()}: ${value.trim()}`;
  return lines.join('\n');
}

export function deleteLineInSource(source: string, lineNumber: number): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const idx = lineNumber - 1;
  if (idx < 0 || idx >= lines.length) return source;
  lines.splice(idx, 1);
  return lines.join('\n');
}

export function upsertNoteInSource(
  source: string,
  node: DiagramNode,
  noteText: string
): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const trimmed = noteText.trim();
  const childIndent = getChildIndentUnit(node);
  const newNoteLines = trimmed
    ? trimmed.split('\n').map((l) => `${childIndent}> ${l.trim()}`)
    : [];

  if (node.notes.length > 0) {
    // Replace existing note lines
    const firstIdx = node.notes[0].line - 1;
    const noteLineSet = new Set(node.notes.map((n) => n.line - 1));
    const filtered = lines.filter((_, i) => !noteLineSet.has(i));
    const insertAt = Math.min(firstIdx, filtered.length);
    filtered.splice(insertAt, 0, ...newNoteLines);
    return filtered.join('\n');
  } else if (newNoteLines.length > 0) {
    const insertAfter = node.line - 1;
    lines.splice(insertAfter + 1, 0, ...newNoteLines);
    return lines.join('\n');
  }
  return source;
}

export function addChildNodeInSource(
  source: string,
  parent: DiagramNode,
  childLabel: string
): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const insertAfter = findSubtreeEndLine(lines, parent);
  const childIndent = getChildIndentUnit(parent);
  const line = `${childIndent}${childLabel.trim() || 'New Concept'}`;
  lines.splice(insertAfter + 1, 0, line);
  return lines.join('\n');
}

export function deleteNodeSubtreeInSource(source: string, node: DiagramNode): string {
  if (node.isRoot) return source;
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const startIdx = node.line - 1;
  const endIdx = findSubtreeEndLine(lines, node);
  if (startIdx < 0 || startIdx >= lines.length) return source;
  lines.splice(startIdx, endIdx - startIdx + 1);
  return lines.join('\n');
}

/**
 * Normalizes indentation to clean 2-space steps and removes trailing whitespace.
 */
export function formatMindinoSource(source: string): string {
  const rawLines = source.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  const indentLevels: number[] = [];

  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (out.length > 0 && out[out.length - 1] !== '') {
        out.push('');
      }
      continue;
    }
    if (/^mindmap\b/i.test(trimmed) || trimmed.startsWith('```')) {
      out.push(trimmed);
      indentLevels.length = 0;
      continue;
    }

    const width = getIndentWidth(raw);
    const meta = unwrapMetaDirective(trimmed);

    if (trimmed.startsWith('%%') && !meta) {
      // Preserve ordinary comments without resetting the active node indentation stack
      out.push(`${' '.repeat(width)}${trimmed}`);
      continue;
    }

    if (indentLevels.length === 0) {
      indentLevels.push(width);
      out.push(`  ${meta ? meta.directive : trimmed}`);
      continue;
    }

    if (meta) {
      // Keep metadata cleanly indented 1 level deeper than current active node
      out.push(`${' '.repeat(indentLevels.length * 2 + 2)}${meta.directive}`);
      continue;
    }

    while (indentLevels.length > 1 && indentLevels[indentLevels.length - 1] >= width) {
      indentLevels.pop();
    }
    if (width > indentLevels[indentLevels.length - 1]) {
      indentLevels.push(width);
    } else if (width < indentLevels[indentLevels.length - 1]) {
      indentLevels[indentLevels.length - 1] = width;
    }
    out.push(`${' '.repeat(indentLevels.length * 2)}${trimmed}`);
  }

  return out.join('\n').trimEnd() + '\n';
}

/**
 * Exports Mermaid-compliant mindmap syntax.
 * - When `includeDetails` is false: pure Mermaid hierarchy + shapes only.
 * - When `includeDetails` is true: encodes Mindino notes (`>`), structured
 *   properties (`@Key: Value`), and `#tags` as standard Mermaid `%%` comment
 *   directives. External Mermaid renderers ignore `%%` lines cleanly, while
 *   Mindino restores every detail losslessly without turning metadata into
 *   child blocks.
 */
export function exportToMermaidSyntax(
  parsed: ParsedDiagram,
  includeDetails: boolean
): string {
  if (!parsed.root) return 'mindmap\n  root((Untitled))';
  const out: string[] = ['mindmap'];

  const writeNode = (node: DiagramNode, depth: number) => {
    const indent = '  '.repeat(depth + 1);
    const token = formatNodeWithShape(node.label, node.shape, node.isRoot);
    out.push(`${indent}${token}`);

    if (includeDetails) {
      const metaIndent = `${indent}  `;
      for (const note of node.notes) {
        if (note.text.trim()) {
          out.push(`${metaIndent}%% > ${note.text.trim()}`);
        }
      }
      for (const prop of node.properties) {
        out.push(`${metaIndent}%% @${prop.key.trim()}: ${prop.value.trim()}`);
      }
      if (node.tags.length > 0) {
        out.push(`${metaIndent}%% ${node.tags.map((t) => `#${t}`).join(' ')}`);
      }
    }
    for (const child of node.children) {
      writeNode(child, depth + 1);
    }
  };

  writeNode(parsed.root, 0);
  return out.join('\n') + '\n';
}

/**
 * Smart semantic analysis of a node's children for the Inspector.
 * Detects key-value style children like:
 *   Problem Name
 *     Opinion Dynamics and Opinion Maximization
 *   Inputs
 *     Social Network Graph
 *     Initial Opinion Vector
 */
export interface ChildGroupSummary {
  node: DiagramNode;
  kind: 'single-value' | 'list' | 'branch';
  summaryValues: string[];
}

export function analyzeChildGroups(node: DiagramNode): ChildGroupSummary[] {
  return node.children.map((child) => {
    if (child.children.length === 0) {
      return { node: child, kind: 'branch', summaryValues: [] };
    }
    const allLeaves = child.children.every((gc) => gc.children.length === 0);
    if (allLeaves && child.children.length === 1) {
      return {
        node: child,
        kind: 'single-value',
        summaryValues: [child.children[0].label],
      };
    }
    if (allLeaves) {
      return {
        node: child,
        kind: 'list',
        summaryValues: child.children.map((gc) => gc.label),
      };
    }
    return {
      node: child,
      kind: 'branch',
      summaryValues: child.children.map((gc) => gc.label),
    };
  });
}

export function getAncestorIds(parsed: ParsedDiagram, nodeId: string | null): string[] {
  if (!nodeId) return [];
  const path: string[] = [];
  let cur = parsed.nodesById.get(nodeId);
  while (cur) {
    path.unshift(cur.id);
    cur = cur.parentId ? parsed.nodesById.get(cur.parentId) : undefined;
  }
  return path;
}

export function getDefaultCollapsedIds(parsed: ParsedDiagram, expandDepth: number): Set<string> {
  const collapsed = new Set<string>();
  for (const node of parsed.orderedNodes) {
    if (node.children.length > 0 && node.depth >= expandDepth) {
      collapsed.add(node.id);
    }
  }
  return collapsed;
}

const OTHER_MERMAID_TYPES_REGEX =
  /^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|gantt|pie|gitGraph|journey|requirementDiagram|C4Context|C4Container|C4Component|C4Dynamic|C4Deployment|sankey-beta|xychart-beta|block-beta|quadrantChart|timeline|zenuml|kanban|architecture-beta|packet-beta)\b/i;

export type ImportValidationResult =
  | { ok: true; parsed: ParsedDiagram }
  | { ok: false; error: string };

/**
 * Strictly validates that imported text/Mermaid/Markdown content is a valid
 * `mindmap` diagram (rejecting empty files, other Mermaid diagram types,
 * HTML/XML, arbitrary prose/JSON, and files with no nodes or fatal syntax errors).
 */
export function validateMindmapSource(rawSource: string): ImportValidationResult {
  if (!rawSource || !rawSource.trim()) {
    return { ok: false, error: 'This file is empty. Please choose a valid mindmap file.' };
  }
  if (rawSource.includes('\u0000')) {
    return { ok: false, error: 'Unsupported binary file. Only text mindmap files can be imported.' };
  }

  const lines = rawSource.replace(/\r\n/g, '\n').split('\n');
  let i = 0;

  // Skip leading blank lines, comments, and optional Mermaid YAML frontmatter (`--- ... ---`)
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith('%%')) {
      i += 1;
      continue;
    }
    if (i === 0 && trimmed === '---') {
      const endFm = lines.findIndex((l, idx) => idx > 0 && l.trim() === '---');
      if (endFm !== -1) {
        i = endFm + 1;
        continue;
      }
    }
    break;
  }

  const firstContentLine = i < lines.length ? lines[i].trim() : '';
  if (!firstContentLine) {
    return { ok: false, error: 'No mindmap content found in this file.' };
  }

  if (/^(<!doctype\s+html|<html\b|<svg\b|<\?xml\b)/i.test(firstContentLine)) {
    return { ok: false, error: 'Invalid format: HTML/XML files cannot be imported as a mind map.' };
  }

  const otherMermaid = firstContentLine.match(OTHER_MERMAID_TYPES_REGEX);
  if (otherMermaid) {
    return {
      ok: false,
      error: `Unsupported Mermaid diagram type ("${otherMermaid[1]}"). Only "mindmap" diagrams can be imported.`,
    };
  }

  if (!/^mindmap\b/i.test(firstContentLine)) {
    return {
      ok: false,
      error: 'Invalid format: file must start with the "mindmap" keyword.',
    };
  }

  const parsed = parseMindino(rawSource);
  if (!parsed.hasMindmapHeader) {
    return {
      ok: false,
      error: 'Invalid format: missing "mindmap" header.',
    };
  }

  const fatalError = parsed.diagnostics.find((d) => d.severity === 'error');
  if (fatalError) {
    return {
      ok: false,
      error: `Syntax error on line ${fatalError.line}: ${fatalError.message}`,
    };
  }

  if (!parsed.root || parsed.totalNodes === 0) {
    return {
      ok: false,
      error: 'This mindmap contains no nodes to import.',
    };
  }

  return { ok: true, parsed };
}

/**
 * Validates the recursive shape of a Mindino AST `root` node when importing `.json`.
 */
export function validateMindmapJsonNode(node: unknown, depth = 0): string | null {
  if (depth > 64) {
    return 'Invalid Mindino JSON: diagram hierarchy exceeds maximum depth.';
  }
  if (!node || typeof node !== 'object' || Array.isArray(node)) {
    return 'Invalid Mindino JSON: each node must be an object.';
  }
  const rec = node as Record<string, unknown>;
  if (typeof rec.label !== 'string' || !rec.label.trim()) {
    return 'Invalid Mindino JSON: every node must have a non-empty string "label".';
  }
  if (rec.children !== undefined) {
    if (!Array.isArray(rec.children)) {
      return 'Invalid Mindino JSON: node "children" must be an array.';
    }
    for (const child of rec.children) {
      const childError = validateMindmapJsonNode(child, depth + 1);
      if (childError) return childError;
    }
  }
  return null;
}

