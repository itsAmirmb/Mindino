# Changelog

All notable changes to **Mindino** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-25

### Added
- Mermaid-compatible `mindmap` text syntax parser with support for node shapes, `> notes`, `@Key: Value` properties, and `#tags`.
- Interactive pan/zoom canvas with cursor-anchored wheel zoom, two-finger touch pinch-to-zoom, collapsible branches, subtree focus mode, and minimap.
- Four synchronized view modes: **Mind Map**, **Tree**, **Hierarchy**, and **Outline**.
- Single-click **Quick-Look card** (desktop anchored popover and mobile bottom sheet) with overview, details, smart child summaries, and **Back / Forward** navigation history.
- Double-click (or double-tap) **Node Inspector sidebar** with bidirectional inline editing for titles, notes, properties, shapes, and child branches.
- Syntax-highlighted editor with smart indentation, diagnostics, formatting, and interactive syntax reference guide.
- Quick search (`Cmd/Ctrl + K` or `/`), keyboard hierarchy navigation, light/dark themes, and local diagram library persisted in `localStorage`.
- Export and import for SVG, 2x PNG, plain Mermaid (`.mmd`), Mermaid with comment-encoded details (`.mmd`), and structured AST (`.json`).
- Responsive mobile layout with dedicated layout switcher strip and always-visible zoom/expand toolbar.
- **About Mindino** dialog displaying version metadata, Semantic Versioning guidance, and configurable GitHub links.
- Tag-triggered GitHub Release workflow (`.github/workflows/release.yml`).
