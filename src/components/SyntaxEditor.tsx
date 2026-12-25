import { useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  AlignLeft,
  BookOpen,
  X,
} from 'lucide-react';
import { ParseDiagnostic } from '../types/diagram';

interface SyntaxEditorProps {
  value: string;
  onChange: (next: string) => void;
  diagnostics: ParseDiagnostic[];
  activeLine: number | null;
  onFormat: () => void;
  onOpenSyntaxGuide: () => void;
  onClose: () => void;
}

function renderHighlightedLine(line: string, index: number) {
  if (!line) return <span key={index}> </span>;
  const trimmed = line.trim();
  if (!trimmed) return <span key={index}>{line}</span>;

  // Header keyword
  if (/^mindmap\b/i.test(trimmed)) {
    return (
      <span key={index} className="text-blue-600 dark:text-blue-400 font-semibold">
        {line}
      </span>
    );
  }

  // Comment
  if (trimmed.startsWith('%%')) {
    return (
      <span key={index} className="text-slate-400 dark:text-slate-500 italic">
        {line}
      </span>
    );
  }

  const leadingLen = line.search(/\S/);
  const leading = leadingLen > 0 ? line.slice(0, leadingLen) : '';
  const body = leadingLen >= 0 ? line.slice(leadingLen) : line;

  // Note line (> ...)
  if (body.startsWith('>')) {
    return (
      <span key={index}>
        {leading}
        <span className="text-teal-600 dark:text-teal-400 font-medium">&gt;</span>
        <span className="text-slate-500 dark:text-slate-400">{body.slice(1)}</span>
      </span>
    );
  }

  // Property line (@Key: Value)
  if (body.startsWith('@')) {
    const colonIdx = body.indexOf(':');
    if (colonIdx !== -1) {
      const key = body.slice(0, colonIdx + 1);
      const val = body.slice(colonIdx + 1);
      return (
        <span key={index}>
          {leading}
          <span className="text-violet-600 dark:text-violet-400 font-medium">{key}</span>
          <span className="text-slate-700 dark:text-slate-300">{val}</span>
        </span>
      );
    }
    return (
      <span key={index} className="text-amber-600 dark:text-amber-400">
        {line}
      </span>
    );
  }

  // Tag line (#tag)
  if (/^#[\p{L}\p{N}_-]+(\s+#[\p{L}\p{N}_-]+)*$/u.test(body)) {
    return (
      <span key={index}>
        {leading}
        <span className="text-amber-700 dark:text-amber-400">{body}</span>
      </span>
    );
  }

  // Root token
  const rootMatch = body.match(/^(root)(\s*\(\(.+\)\)|\s*\[.+\]|\s*\(.+\)|\s*\{\{.+\}\})/i);
  if (rootMatch) {
    return (
      <span key={index}>
        {leading}
        <span className="text-blue-600 dark:text-blue-400 font-semibold">{rootMatch[1]}</span>
        <span className="text-slate-900 dark:text-slate-100 font-semibold">{rootMatch[2]}</span>
        <span className="text-amber-700 dark:text-amber-400">
          {body.slice(rootMatch[0].length)}
        </span>
      </span>
    );
  }

  // Node with shape markers
  const shapeMatch = body.match(/^(\(\(|\{\{|\)\)|\[|\(|\))(.*?)(\)\)|\}\}|\(\(|\]|\)|\()$/);
  if (shapeMatch) {
    return (
      <span key={index}>
        {leading}
        <span className="text-blue-500 dark:text-blue-400">{shapeMatch[1]}</span>
        <span className="text-slate-900 dark:text-slate-100 font-medium">{shapeMatch[2]}</span>
        <span className="text-blue-500 dark:text-blue-400">{shapeMatch[3]}</span>
      </span>
    );
  }

  // Inline tags at end of plain node
  const tagIdx = body.search(/\s+#[\p{L}\p{N}_-]+/u);
  if (tagIdx !== -1) {
    return (
      <span key={index}>
        {leading}
        <span className="text-slate-800 dark:text-slate-200">{body.slice(0, tagIdx)}</span>
        <span className="text-amber-700 dark:text-amber-400">{body.slice(tagIdx)}</span>
      </span>
    );
  }

  return (
    <span key={index} className="text-slate-800 dark:text-slate-200">
      {line}
    </span>
  );
}

export function SyntaxEditor({
  value,
  onChange,
  diagnostics,
  activeLine,
  onFormat,
  onOpenSyntaxGuide,
  onClose,
}: SyntaxEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const lines = useMemo(() => value.split('\n'), [value]);
  const diagByLine = useMemo(() => {
    const map = new Map<number, ParseDiagnostic>();
    for (const d of diagnostics) {
      if (!map.has(d.line) || d.severity === 'error') map.set(d.line, d);
    }
    return map;
  }, [diagnostics]);

  // Synchronize scrolling across textarea, syntax overlay, and line gutter
  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  // Gently scroll active node line into view when user clicks a node on the canvas
  useEffect(() => {
    if (!activeLine || !textareaRef.current) return;
    const ta = textareaRef.current;
    if (document.activeElement === ta) return;
    const lineHeight = 13 * 1.65;
    const targetTop = Math.max(0, (activeLine - 1) * lineHeight - ta.clientHeight * 0.35);
    ta.scrollTo({ top: targetTop, behavior: 'smooth' });
  }, [activeLine]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;

    // Tab / Shift+Tab smart indentation
    if (e.key === 'Tab') {
      e.preventDefault();
      if (start === end && !e.shiftKey) {
        const next = value.slice(0, start) + '  ' + value.slice(end);
        onChange(next);
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = start + 2;
        });
        return;
      }

      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const lineEndIdx = value.indexOf('\n', end);
      const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
      const block = value.slice(lineStart, lineEnd);
      const blockLines = block.split('\n');

      let delta = 0;
      let firstDelta = 0;
      const updatedLines = blockLines.map((l, idx) => {
        if (e.shiftKey) {
          if (l.startsWith('  ')) {
            delta -= 2;
            if (idx === 0) firstDelta = -2;
            return l.slice(2);
          }
          if (l.startsWith(' ')) {
            delta -= 1;
            if (idx === 0) firstDelta = -1;
            return l.slice(1);
          }
          return l;
        }
        delta += 2;
        if (idx === 0) firstDelta = 2;
        return '  ' + l;
      });

      const next = value.slice(0, lineStart) + updatedLines.join('\n') + value.slice(lineEnd);
      onChange(next);
      requestAnimationFrame(() => {
        ta.selectionStart = Math.max(lineStart, start + firstDelta);
        ta.selectionEnd = Math.max(lineStart, end + delta);
      });
      return;
    }

    // Enter preserves current line indentation
    if (e.key === 'Enter') {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const currentLine = value.slice(lineStart, start);
      const indentMatch = currentLine.match(/^(\s*)/);
      const baseIndent = indentMatch ? indentMatch[1] : '';
      const trimmed = currentLine.trim();
      const extraIndent =
        /^mindmap\b/i.test(trimmed) || /^root\s*[(\[{]/i.test(trimmed) ? '  ' : '';

      if (baseIndent || extraIndent) {
        e.preventDefault();
        const insert = '\n' + baseIndent + extraIndent;
        const next = value.slice(0, start) + insert + value.slice(end);
        onChange(next);
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = start + insert.length;
        });
      }
    }
  };

  return (
    <aside
      aria-label="Diagram syntax editor"
      className="h-full w-full flex flex-col bg-[var(--surface-panel)] border-e border-[var(--border-hairline)] overflow-hidden"
    >
      {/* Editor Header */}
      <div className="h-11 shrink-0 px-3 flex items-center justify-between gap-2 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-[var(--ink-primary)] whitespace-nowrap">
            Syntax
          </span>
          <span className="text-[11px] text-[var(--ink-muted)] tabular-nums whitespace-nowrap">
            {lines.length} lines
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onFormat}
            title="Normalize indentation"
            className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors whitespace-nowrap"
          >
            <AlignLeft className="w-3.5 h-3.5" />
            <span>Format</span>
          </button>
          <button
            type="button"
            onClick={onOpenSyntaxGuide}
            title="Open syntax guide"
            className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Guide</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Hide syntax editor"
            className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors md:hidden"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Editor Body (kept strictly LTR so Mermaid indentation & caret align accurately in RTL UI) */}
      <div dir="ltr" className="relative flex-1 min-h-0 flex overflow-hidden">
        {/* Line number gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-11 shrink-0 overflow-hidden select-none bg-[var(--surface-canvas)] border-r border-[var(--border-hairline)] py-3 text-right pr-2"
        >
          {lines.map((_, i) => {
            const lineNum = i + 1;
            const diag = diagByLine.get(lineNum);
            const isActive = activeLine === lineNum;
            return (
              <div
                key={lineNum}
                className={`mindino-code-layer tabular-nums pr-0.5 ${
                  diag
                    ? diag.severity === 'error'
                      ? 'text-rose-600 dark:text-rose-400 font-semibold'
                      : 'text-amber-600 dark:text-amber-400 font-semibold'
                    : isActive
                      ? 'text-blue-600 dark:text-blue-400 font-semibold'
                      : 'text-slate-400 dark:text-slate-600'
                }`}
              >
                {lineNum}
              </div>
            );
          })}
        </div>

        {/* Highlighted pre + transparent textarea */}
        <div className="relative flex-1 min-w-0 overflow-hidden bg-[var(--surface-panel)]">
          {/* Active line highlight band (aligned with scroll) */}
          <pre
            ref={preRef}
            aria-hidden="true"
            className="mindino-code-layer absolute inset-0 m-0 py-3 px-3 overflow-hidden pointer-events-none select-none"
          >
            {lines.map((line, i) => {
              const lineNum = i + 1;
              const isActive = activeLine === lineNum;
              return (
                <div
                  key={lineNum}
                  className={
                    isActive
                      ? 'bg-blue-500/8 dark:bg-blue-400/12 -mx-3 px-3'
                      : ''
                  }
                >
                  {renderHighlightedLine(line, lineNum)}
                </div>
              );
            })}
          </pre>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label="Mindino diagram text syntax"
            className="mindino-code-layer absolute inset-0 w-full h-full m-0 py-3 px-3 bg-transparent text-transparent caret-blue-600 dark:caret-blue-400 resize-none outline-none overflow-auto"
          />
        </div>
      </div>

      {/* Diagnostics footer (only shown when warnings/errors exist) */}
      {diagnostics.length > 0 && (
        <div
          role="status"
          className="shrink-0 max-h-28 landscape-short:max-h-20 overflow-y-auto px-3 py-2 border-t border-[var(--border-hairline)] bg-amber-50/80 dark:bg-amber-950/30 space-y-1"
        >
          {diagnostics.slice(0, 4).map((d, i) => (
            <div
              key={`${d.line}-${i}`}
              className={`flex items-start gap-1.5 text-[11px] leading-snug ${
                d.severity === 'error'
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-amber-800 dark:text-amber-300'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span dir="auto">
                <strong className="tabular-nums font-semibold">Line {d.line}:</strong>{' '}
                {d.message}
              </span>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
