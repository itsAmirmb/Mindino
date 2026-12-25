# Changelog

All notable changes to **Mindino** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.2.0] - 2026-12-25

### Added
- **Fullscreen viewing mode** (`useFullscreen`) with a toolbar button and `Shift+F` shortcut, using the standard Fullscreen API (with WebKit prefix support) and a graceful in-app immersive fallback with a floating Exit button.
- **Landscape phone responsiveness** using a dedicated `landscape-short` (`orientation: landscape` and `max-height: 500px`) breakpoint, horizontal/vertical safe-area insets (`env(safe-area-inset-*)`), compact headers and zoom bars, auto-hidden minimap, side-docked Quick-Look card, and slide-over editor/inspector drawers.
- **Strict import validation guard** (`validateMindmapSource` and `validateMindmapJsonNode`) rejecting empty, binary, oversized (> 2 MB), unsupported extension, HTML/XML, non-mindmap Mermaid diagram types, plain text without a `mindmap` header, malformed JSON, and syntax-broken or nodeless diagrams with a dismissible inline error alert.

### Changed
- **Cleaner initial workspace defaults**: diagrams now open collapsed to overview (`depth = 1`) and the syntax editor starts hidden by default across all viewports.
- Replaced hardcoded mobile drawer top offsets with container-relative `absolute inset-0` overlays inside `<main>`, and updated modals/menus to use `dvh` sizing for short landscape screens.

### Fixed
- Skipped optional leading YAML frontmatter (`--- ... ---`) in `parseMindino` so valid Mermaid mind maps with frontmatter parse and import properly.

## [1.1.0] - 2026-12-25

### Added
- **Automatic RTL text support** across Mindino using `dir="auto"` on diagram nodes, Quick-Look card fields, inspector inputs/content, outline items, search results, library cards, diagram titles, and syntax diagnostics.
- Loaded the **Vazirmatn** Google Font fallback alongside `Plus Jakarta Sans`, `DM Sans`, and `JetBrains Mono` for crisp Persian/Arabic rendering with Latin text.
- **Unicode RTL `#tag` and slug parsing** across `mindinoParser.ts` and syntax highlighting so non-Latin tags and node IDs work seamlessly.
- **BiDi SVG exports** with `direction` and `unicode-bidi="plaintext"` attributes plus `Vazirmatn` font stack on exported `<text>` nodes.

### Changed
- Kept the syntax editor, code snippets, zoom controls, minimap, and canvas coordinate layer explicitly `dir="ltr"` so indentation, carets, and panning stay pixel-accurate with mixed RTL/LTR content.
- Adopted logical CSS properties (`start`/`end`, `ms`/`me`, `ps`/`pe`, `border-s`/`border-e`, `text-start`/`text-end`) across UI components.
- Streamlined the **About Mindino** dialog for production by removing the internal Versioning note and internal build/CI bullets from the in-app Changelog tab.

## [1.0.0] - 2026-12-25

First stable release completing core exploration, responsive mobile ergonomics, lossless export/import, and automated GitHub release versioning.

### Added
- **Back and Forward navigation** inside the single-click Quick-Look card (`NodeQuickCard`) with browser-style exploration history that skips nodes removed via syntax edits, preserves renamed node IDs, expands collapsed ancestors, and smoothly centers the target node.
- **About Mindino dialog** accessible from the desktop toolbar info icon and the mobile Export menu, displaying the synchronized app version, license, release highlights, full interactive changelog view, and direct GitHub / Changelog / Releases links.
- **Single source of truth versioning** injecting `package.json` version into the app at build time via Vite (`__APP_VERSION__`), plus standard `repository`, `homepage`, and `bugs` fields pointing to `https://github.com/itsAmirmb/Mindino`.
- **GitHub Release workflow** (`.github/workflows/release.yml`) triggered on `v*.*.*` tags to verify tag/package version alignment, run `tsc --noEmit`, build the production bundle, and publish a GitHub Release with generated notes.
- Project documentation (`README.md`) covering syntax usage, configuration (`VITE_GITHUB_URL`), Semantic Versioning rules, and tagging instructions including retroactive commit tagging.

## [0.2.2] - 2026-12-25

### Fixed
- **Lossless Mermaid (`.mmd`) export and import round-trip**: exporting with details now encodes `> notes`, `@Key: Value` properties, and `#tags` as standard Mermaid `%%` comment directives so files remain valid Mermaid while preserving metadata.
- Updated parser and import normalization (`normalizeImportedMermaid` / `unwrapMetaDirective`) so re-importing `.mmd` files restores details directly onto their parent nodes instead of converting them into connected child blocks.
- Fixed syntax formatter (`formatMindinoSource`) so comment lines do not reset the indentation stack.
- Included raw `source` and `defaultLayout` in `.json` exports and restored them cleanly on import.

## [0.2.1] - 2026-12-25

### Changed
- Switched workspace root container from `h-screen` to `h-dvh` and enabled `viewport-fit=cover` safe-area insets for reliable sizing behind mobile browser chrome.
- Centered the floating zoom, fit, and expand/collapse toolbar on small screens with bottom safe-area spacing so controls stay visible on phones.
- Positioned the mobile Quick-Look bottom sheet cleanly above the floating zoom toolbar with bounded height (`max-h-[50vh]`).

### Fixed
- Fixed mobile zoom/expand toolbar visibility when opening the Quick-Look card or viewing on compact mobile viewports.

## [0.2.0] - 2026-12-25

### Added
- **Single-click Quick-Look Overview & Details card** (`NodeQuickCard`) rendered as an anchored viewport-clamped popover on desktop and a bottom sheet on mobile, surfacing node overview notes, `@Key: Value` details, tags, smart child breakdowns, collapse/expand, branch focus, and an **Open sidebar** action.
- **Double-click / double-tap interaction** to open the full editable **Node Inspector** sidebar directly on both desktop and touch devices.
- **Mobile layout switcher strip** keeping Mind Map, Tree, Hierarchy, and Outline views accessible on phones.
- Two-finger touch pinch-to-zoom, touch-friendly collapse handles, and mutually exclusive mobile editor/inspector drawers.

### Changed
- Made header controls, title truncation, and toolbar sizing responsive across phone, tablet, and desktop breakpoints.

## [0.1.0] - 2026-12-25

Initial release of **Mindino**.

### Added
- **Fault-tolerant Mermaid-compatible `mindmap` parser** supporting indented hierarchy, node shapes (`((circle))`, `(rounded)`, `[square]`, `{{hexagon}}`, `)cloud(`), overview notes (`> text`), structured properties (`@Key: Value`), and `#tags`.
- **Interactive pan/zoom canvas** with cursor-anchored wheel zoom, trackpad panning, progressive branch expand/collapse, subtree focus mode with breadcrumbs, adaptive dot grid, and interactive toggleable minimap.
- **Four synchronized view modes**: **Mind Map** (radial balanced layout), **Tree** (left-to-right), **Hierarchy** (top-down), and **Outline** (structured reading view).
- **Syntax-highlighted editor** aligned line-for-line with textarea input, gutter line numbers, active-line highlighting, Tab/Shift+Tab/Enter smart indentation, live diagnostics, formatter, and interactive syntax reference modal.
- **Bidirectional Node Inspector sidebar** for inline editing of node titles, notes, properties, shapes, child branches, and deletions synced directly back to diagram source text.
- **Workspace utilities**: quick search (`Cmd/Ctrl + K` or `/`), keyboard hierarchy navigation, four starter research diagrams (including *Social Influence Analysis*, *Transformer Architecture*, *Distributed Systems*, and *Research Workflow*), local diagram library saved in `localStorage`, and light/dark theme toggle.
- **Export options**: SVG vector, 2x PNG raster, plain Mermaid (`.mmd`), Mermaid with details (`.mmd`), and structured AST (`.json`).

[Unreleased]: https://github.com/itsAmirmb/Mindino/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/itsAmirmb/Mindino/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/itsAmirmb/Mindino/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/itsAmirmb/Mindino/compare/v0.2.2...v1.0.0
[0.2.2]: https://github.com/itsAmirmb/Mindino/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/itsAmirmb/Mindino/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/itsAmirmb/Mindino/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/itsAmirmb/Mindino/releases/tag/v0.1.0
