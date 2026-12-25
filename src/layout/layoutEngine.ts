import {
  DiagramLayout,
  DiagramNode,
  LayoutMode,
  PositionedEdge,
  PositionedNode,
} from '../types/diagram';

interface MeasureSpec {
  width: number;
  height: number;
  lines: string[];
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  // Safety cap so single extremely long paragraphs stay readable
  if (lines.length > 3) {
    return [lines[0], lines[1], lines[2].slice(0, Math.max(4, maxChars - 3)) + '…'];
  }
  return lines;
}

function measureNode(node: DiagramNode, relativeDepth: number): MeasureSpec {
  const isRoot = relativeDepth === 0;
  const isPrimary = relativeDepth === 1;
  const isSecondary = relativeDepth === 2;

  const maxChars = isRoot ? 26 : isPrimary ? 26 : isSecondary ? 28 : 30;
  const lines = wrapText(node.label, maxChars);
  const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);

  const charWidth = isRoot ? 8.4 : isPrimary ? 7.4 : isSecondary ? 6.9 : 6.5;
  const lineHeight = isRoot ? 22 : isPrimary ? 19 : 17.5;

  const horizontalPad = isRoot ? 48 : isPrimary ? 38 : 30;
  const extraIndicatorSpace = node.hasDetails ? 18 : 0;

  const minWidth = isRoot ? 184 : isPrimary ? 148 : 112;
  const maxWidth = isRoot ? 280 : isPrimary ? 256 : 244;

  const width = Math.max(
    minWidth,
    Math.min(maxWidth, Math.ceil(longest * charWidth + horizontalPad + extraIndicatorSpace))
  );

  const verticalPad = isRoot ? 30 : isPrimary ? 22 : isSecondary ? 18 : 14;
  const minHeight = isRoot ? 60 : isPrimary ? 46 : isSecondary ? 40 : 34;
  const height = Math.max(minHeight, Math.ceil(lines.length * lineHeight + verticalPad));

  return { width, height, lines };
}

function buildHorizontalEdge(
  parent: PositionedNode,
  child: PositionedNode,
  direction: 'left' | 'right'
): string {
  const startX = direction === 'right' ? parent.x + parent.width / 2 : parent.x - parent.width / 2;
  const startY = parent.y;
  const endX = direction === 'right' ? child.x - child.width / 2 : child.x + child.width / 2;
  const endY = child.y;

  const dx = Math.abs(endX - startX);
  const curve = Math.max(32, dx * 0.52);
  const c1x = direction === 'right' ? startX + curve : startX - curve;
  const c2x = direction === 'right' ? endX - curve : endX + curve;

  return `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${c1x.toFixed(1)} ${startY.toFixed(1)}, ${c2x.toFixed(1)} ${endY.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;
}

function buildVerticalEdge(parent: PositionedNode, child: PositionedNode): string {
  const startX = parent.x;
  const startY = parent.y + parent.height / 2;
  const endX = child.x;
  const endY = child.y - child.height / 2;
  const dy = Math.abs(endY - startY);
  const curve = Math.max(24, dy * 0.5);
  return `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${startX.toFixed(1)} ${(startY + curve).toFixed(1)}, ${endX.toFixed(1)} ${(endY - curve).toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;
}

interface SubtreeBox {
  node: DiagramNode;
  relativeDepth: number;
  measure: MeasureSpec;
  children: SubtreeBox[];
  subtreeHeight: number;
  subtreeWidth: number;
  isCollapsed: boolean;
}

const V_GAP = 14;
const H_GAP_ROOT = 76;
const H_GAP_BRANCH = 62;
const V_GAP_TOPDOWN = 62;
const H_GAP_TOPDOWN = 22;

function buildSubtreeBox(
  node: DiagramNode,
  collapsedIds: Set<string>,
  relativeDepth: number
): SubtreeBox {
  const measure = measureNode(node, relativeDepth);
  const isCollapsed = collapsedIds.has(node.id) && node.children.length > 0;
  const children = isCollapsed
    ? []
    : node.children.map((c) => buildSubtreeBox(c, collapsedIds, relativeDepth + 1));

  // Height for horizontal layouts
  let childrenTotalHeight = 0;
  if (children.length > 0) {
    childrenTotalHeight =
      children.reduce((sum, ch) => sum + ch.subtreeHeight, 0) +
      (children.length - 1) * V_GAP;
  }
  const branchBuffer = relativeDepth === 0 ? 0 : relativeDepth === 1 ? 10 : 4;
  const subtreeHeight = Math.max(measure.height + branchBuffer, childrenTotalHeight);

  // Width for top-down layout
  let childrenTotalWidth = 0;
  if (children.length > 0) {
    childrenTotalWidth =
      children.reduce((sum, ch) => sum + ch.subtreeWidth, 0) +
      (children.length - 1) * H_GAP_TOPDOWN;
  }
  const subtreeWidth = Math.max(measure.width + 12, childrenTotalWidth);

  return {
    node,
    relativeDepth,
    measure,
    children,
    subtreeHeight,
    subtreeWidth,
    isCollapsed,
  };
}

function finalizeBounds(nodes: PositionedNode[]) {
  if (nodes.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    minX = Math.min(minX, n.x - n.width / 2);
    minY = Math.min(minY, n.y - n.height / 2);
    maxX = Math.max(maxX, n.x + n.width / 2);
    maxY = Math.max(maxY, n.y + n.height / 2);
  }
  const pad = 72;
  return {
    minX: minX - pad,
    minY: minY - pad,
    maxX: maxX + pad,
    maxY: maxY + pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  };
}

/**
 * Horizontal left-to-right tree layout
 */
function layoutHorizontalTree(
  root: DiagramNode,
  collapsedIds: Set<string>
): DiagramLayout {
  const rootBox = buildSubtreeBox(root, collapsedIds, 0);
  const nodes: PositionedNode[] = [];
  const edges: PositionedEdge[] = [];

  const place = (
    box: SubtreeBox,
    leftX: number,
    centerY: number,
    parentPositioned: PositionedNode | null
  ) => {
    const pos: PositionedNode = {
      id: box.node.id,
      node: box.node,
      x: leftX + box.measure.width / 2,
      y: centerY,
      width: box.measure.width,
      height: box.measure.height,
      side: box.relativeDepth === 0 ? 'center' : 'right',
      isCollapsed: box.isCollapsed,
      hiddenChildCount: box.isCollapsed ? box.node.descendantCount : 0,
      lines: box.measure.lines,
    };
    nodes.push(pos);

    if (parentPositioned) {
      edges.push({
        id: `${parentPositioned.id}->${pos.id}`,
        sourceId: parentPositioned.id,
        targetId: pos.id,
        branchIndex: box.node.branchIndex,
        path: buildHorizontalEdge(parentPositioned, pos, 'right'),
        depth: box.relativeDepth,
      });
    }

    if (box.children.length > 0) {
      const totalChildHeight =
        box.children.reduce((sum, ch) => sum + ch.subtreeHeight, 0) +
        (box.children.length - 1) * V_GAP;
      let cursorY = centerY - totalChildHeight / 2;
      const gap = box.relativeDepth === 0 ? H_GAP_ROOT : H_GAP_BRANCH;
      const nextLeftX = leftX + box.measure.width + gap;

      for (const ch of box.children) {
        place(ch, nextLeftX, cursorY + ch.subtreeHeight / 2, pos);
        cursorY += ch.subtreeHeight + V_GAP;
      }
    }
  };

  place(rootBox, -rootBox.measure.width / 2, 0, null);
  return { nodes, edges, bounds: finalizeBounds(nodes) };
}

/**
 * Balanced two-sided radial mind map layout
 */
function layoutMindMap(
  root: DiagramNode,
  collapsedIds: Set<string>
): DiagramLayout {
  const rootBox = buildSubtreeBox(root, collapsedIds, 0);
  const nodes: PositionedNode[] = [];
  const edges: PositionedEdge[] = [];

  const rootPos: PositionedNode = {
    id: root.id,
    node: root,
    x: 0,
    y: 0,
    width: rootBox.measure.width,
    height: rootBox.measure.height,
    side: 'center',
    isCollapsed: rootBox.isCollapsed,
    hiddenChildCount: rootBox.isCollapsed ? root.descendantCount : 0,
    lines: rootBox.measure.lines,
  };
  nodes.push(rootPos);

  if (rootBox.children.length === 0) {
    return { nodes, edges, bounds: finalizeBounds(nodes) };
  }

  // Balance branches between right and left sides using greedy height sum
  const rightChildren: SubtreeBox[] = [];
  const leftChildren: SubtreeBox[] = [];
  let rightHeight = 0;
  let leftHeight = 0;

  if (rootBox.children.length <= 2) {
    // Keep very small maps neatly on the right or split 1/1
    if (rootBox.children.length === 1) {
      rightChildren.push(rootBox.children[0]);
    } else {
      rightChildren.push(rootBox.children[0]);
      leftChildren.push(rootBox.children[1]);
    }
  } else {
    rootBox.children.forEach((child, idx) => {
      if (idx === 0 || rightHeight <= leftHeight) {
        rightChildren.push(child);
        rightHeight += child.subtreeHeight + V_GAP;
      } else {
        leftChildren.push(child);
        leftHeight += child.subtreeHeight + V_GAP;
      }
    });
  }

  const placeSide = (
    box: SubtreeBox,
    edgeX: number,
    centerY: number,
    direction: 'left' | 'right',
    parentPositioned: PositionedNode
  ) => {
    const pos: PositionedNode = {
      id: box.node.id,
      node: box.node,
      x:
        direction === 'right'
          ? edgeX + box.measure.width / 2
          : edgeX - box.measure.width / 2,
      y: centerY,
      width: box.measure.width,
      height: box.measure.height,
      side: direction,
      isCollapsed: box.isCollapsed,
      hiddenChildCount: box.isCollapsed ? box.node.descendantCount : 0,
      lines: box.measure.lines,
    };
    nodes.push(pos);

    edges.push({
      id: `${parentPositioned.id}->${pos.id}`,
      sourceId: parentPositioned.id,
      targetId: pos.id,
      branchIndex: box.node.branchIndex,
      path: buildHorizontalEdge(parentPositioned, pos, direction),
      depth: box.relativeDepth,
    });

    if (box.children.length > 0) {
      const totalH =
        box.children.reduce((sum, ch) => sum + ch.subtreeHeight, 0) +
        (box.children.length - 1) * V_GAP;
      let cursorY = centerY - totalH / 2;
      const nextEdgeX =
        direction === 'right'
          ? edgeX + box.measure.width + H_GAP_BRANCH
          : edgeX - box.measure.width - H_GAP_BRANCH;

      for (const ch of box.children) {
        placeSide(ch, nextEdgeX, cursorY + ch.subtreeHeight / 2, direction, pos);
        cursorY += ch.subtreeHeight + V_GAP;
      }
    }
  };

  const renderGroup = (group: SubtreeBox[], direction: 'left' | 'right') => {
    if (group.length === 0) return;
    const branchGap = 24;
    const totalH =
      group.reduce((sum, ch) => sum + ch.subtreeHeight, 0) +
      (group.length - 1) * branchGap;
    let cursorY = -totalH / 2;
    const startEdgeX =
      direction === 'right'
        ? rootBox.measure.width / 2 + H_GAP_ROOT
        : -rootBox.measure.width / 2 - H_GAP_ROOT;

    for (const ch of group) {
      placeSide(ch, startEdgeX, cursorY + ch.subtreeHeight / 2, direction, rootPos);
      cursorY += ch.subtreeHeight + branchGap;
    }
  };

  renderGroup(rightChildren, 'right');
  renderGroup(leftChildren, 'left');

  return { nodes, edges, bounds: finalizeBounds(nodes) };
}

/**
 * Top-down hierarchy layout
 */
function layoutTopDown(
  root: DiagramNode,
  collapsedIds: Set<string>
): DiagramLayout {
  const rootBox = buildSubtreeBox(root, collapsedIds, 0);
  const nodes: PositionedNode[] = [];
  const edges: PositionedEdge[] = [];

  const place = (
    box: SubtreeBox,
    centerX: number,
    topY: number,
    parentPositioned: PositionedNode | null
  ) => {
    const pos: PositionedNode = {
      id: box.node.id,
      node: box.node,
      x: centerX,
      y: topY + box.measure.height / 2,
      width: box.measure.width,
      height: box.measure.height,
      side: box.relativeDepth === 0 ? 'center' : 'down',
      isCollapsed: box.isCollapsed,
      hiddenChildCount: box.isCollapsed ? box.node.descendantCount : 0,
      lines: box.measure.lines,
    };
    nodes.push(pos);

    if (parentPositioned) {
      edges.push({
        id: `${parentPositioned.id}->${pos.id}`,
        sourceId: parentPositioned.id,
        targetId: pos.id,
        branchIndex: box.node.branchIndex,
        path: buildVerticalEdge(parentPositioned, pos),
        depth: box.relativeDepth,
      });
    }

    if (box.children.length > 0) {
      const totalW =
        box.children.reduce((sum, ch) => sum + ch.subtreeWidth, 0) +
        (box.children.length - 1) * H_GAP_TOPDOWN;
      let cursorX = centerX - totalW / 2;
      const nextTopY = topY + box.measure.height + V_GAP_TOPDOWN;
      for (const ch of box.children) {
        place(ch, cursorX + ch.subtreeWidth / 2, nextTopY, pos);
        cursorX += ch.subtreeWidth + H_GAP_TOPDOWN;
      }
    }
  };

  place(rootBox, 0, -rootBox.measure.height / 2, null);
  return { nodes, edges, bounds: finalizeBounds(nodes) };
}

export function computeDiagramLayout(
  root: DiagramNode | null,
  mode: LayoutMode,
  collapsedIds: Set<string>
): DiagramLayout {
  if (!root) {
    return {
      nodes: [],
      edges: [],
      bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 },
    };
  }
  if (mode === 'tree') return layoutHorizontalTree(root, collapsedIds);
  if (mode === 'topdown') return layoutTopDown(root, collapsedIds);
  return layoutMindMap(root, collapsedIds);
}
