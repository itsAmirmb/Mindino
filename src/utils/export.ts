import {
  DiagramLayout,
  ParsedDiagram,
  ThemeMode,
  getBranchPalette,
  hasRtlScript,
} from '../types/diagram';
import { exportToMermaidSyntax } from '../parser/mindinoParser';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildStandaloneSvg(
  layout: DiagramLayout,
  theme: ThemeMode,
  title: string
): string {
  const isDark = theme === 'dark';
  const bg = isDark ? '#0c1018' : '#f5f6f8';
  const panelBg = isDark ? '#151d2b' : '#ffffff';
  const rootBg = isDark ? '#1d4ed8' : '#0f172a';
  const rootInk = '#ffffff';
  const ink = isDark ? '#f1f5f9' : '#0f172a';
  const mutedInk = isDark ? '#94a3b8' : '#64748b';
  const defaultBorder = isDark ? '#273449' : '#dbe1ea';

  const { minX, minY, width, height } = layout.bounds;
  const safeW = Math.max(width, 400);
  const safeH = Math.max(height, 260);

  const edgeMarkup = layout.edges
    .map((e) => {
      const palette = getBranchPalette(e.branchIndex);
      const color = isDark ? palette.strokeDark : palette.stroke;
      const opacity = e.depth === 1 ? 0.78 : e.depth === 2 ? 0.56 : 0.42;
      const sw = e.depth === 1 ? 2.2 : e.depth === 2 ? 1.6 : 1.3;
      return `<path d="${e.path}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-opacity="${opacity}" stroke-linecap="round" />`;
    })
    .join('\n  ');

  const nodeMarkup = layout.nodes
    .map((pn) => {
      const palette = getBranchPalette(pn.node.branchIndex);
      const isRoot = pn.node.depth === 0;
      const isPrimary = pn.node.depth === 1;
      const rx =
        pn.node.shape === 'circle' || pn.node.shape === 'rounded'
          ? pn.height / 2
          : pn.node.shape === 'square'
            ? 6
            : isRoot
              ? 14
              : isPrimary
                ? 10
                : 8;

      const fill = isRoot
        ? rootBg
        : isPrimary
          ? isDark
            ? palette.surfaceDark
            : palette.surface
          : panelBg;

      const stroke = isRoot
        ? 'none'
        : isPrimary
          ? isDark
            ? palette.borderDark
            : palette.border
          : defaultBorder;

      const textFill = isRoot ? rootInk : ink;
      const fontSize = isRoot ? 15 : isPrimary ? 13 : 12;
      const fontWeight = isRoot ? 700 : isPrimary ? 600 : 500;
      const lineHeight = isRoot ? 21 : isPrimary ? 18 : 16.5;

      const x = pn.x - pn.width / 2;
      const y = pn.y - pn.height / 2;
      const totalTextH = pn.lines.length * lineHeight;
      const startTextY = pn.y - totalTextH / 2 + lineHeight * 0.72;

      const textEls = pn.lines
        .map((line, i) => {
          const isLineRtl = hasRtlScript(line);
          return `<text x="${pn.x.toFixed(1)}" y="${(startTextY + i * lineHeight).toFixed(1)}" text-anchor="middle" direction="${isLineRtl ? 'rtl' : 'ltr'}" unicode-bidi="plaintext" font-family="Plus Jakarta Sans, DM Sans, Vazirmatn, system-ui, sans-serif" font-size="${fontSize}" font-weight="${fontWeight}" fill="${textFill}">${escapeXml(line)}</text>`;
        })
        .join('\n    ');

      const collapsedHint = pn.isCollapsed
        ? `<text x="${pn.x.toFixed(1)}" y="${(y + pn.height + 14).toFixed(1)}" text-anchor="middle" font-family="DM Sans, Vazirmatn, system-ui, sans-serif" font-size="10.5" fill="${mutedInk}">+${pn.hiddenChildCount} hidden</text>`
        : '';

      return `<g>
    <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${pn.width.toFixed(1)}" height="${pn.height.toFixed(1)}" rx="${rx.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${isPrimary ? 1.5 : 1}" />
    ${textEls}
    ${collapsedHint}
  </g>`;
    })
    .join('\n  ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX.toFixed(1)} ${minY.toFixed(1)} ${safeW.toFixed(1)} ${safeH.toFixed(1)}" width="${Math.ceil(safeW)}" height="${Math.ceil(safeH)}">
  <title>${escapeXml(title)}</title>
  <rect x="${minX.toFixed(1)}" y="${minY.toFixed(1)}" width="${safeW.toFixed(1)}" height="${safeH.toFixed(1)}" fill="${bg}" />
  ${edgeMarkup}
  ${nodeMarkup}
</svg>`;
}

export function triggerDownload(content: string | Blob, filename: string, mime?: string) {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mime ?? 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slugFilename(title: string, ext: string): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'mindino-diagram';
  return `${base}.${ext}`;
}

export function exportDiagramSvg(layout: DiagramLayout, theme: ThemeMode, title: string) {
  const svg = buildStandaloneSvg(layout, theme, title);
  triggerDownload(svg, slugFilename(title, 'svg'), 'image/svg+xml;charset=utf-8');
}

export async function exportDiagramPng(
  layout: DiagramLayout,
  theme: ThemeMode,
  title: string
): Promise<void> {
  const svgString = buildStandaloneSvg(layout, theme, title);
  const scale = 2;
  const width = Math.max(Math.ceil(layout.bounds.width), 400);
  const height = Math.max(Math.ceil(layout.bounds.height), 260);

  return new Promise((resolve, reject) => {
    const img = new Image();
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(width * scale, 6400);
      canvas.height = Math.min(height * scale, 6400);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Failed to render PNG'));
          return;
        }
        triggerDownload(blob, slugFilename(title, 'png'));
        resolve();
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to rasterize SVG'));
    };
    img.src = url;
  });
}

export function exportDiagramMermaid(parsed: ParsedDiagram, title: string, includeMeta: boolean) {
  const text = exportToMermaidSyntax(parsed, includeMeta);
  triggerDownload(text, slugFilename(title, 'mmd'), 'text/plain;charset=utf-8');
}

export function exportDiagramJson(
  parsed: ParsedDiagram,
  title: string,
  source?: string,
  defaultLayout?: string
) {
  const payload = {
    title,
    exportedAt: new Date().toISOString(),
    format: 'mindino-ast-v1',
    defaultLayout,
    totalNodes: parsed.totalNodes,
    source: source ?? parsed.lines.join('\n'),
    root: parsed.root,
  };
  triggerDownload(
    JSON.stringify(payload, null, 2),
    slugFilename(title, 'json'),
    'application/json;charset=utf-8'
  );
}
