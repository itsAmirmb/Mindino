# Mindino

Interactive node-based diagramming and knowledge exploration inspired by Mermaid `mindmap` syntax.

Write clean, indented text syntax and explore it as a structured, zoomable diagram where every node supports rich overviews, structured fields, tags, links, and progressive branch disclosure.

## Features

- **Mermaid-Compatible Syntax**: Standard `mindmap` indentation and node shapes (`((circle))`, `(rounded)`, `[square]`, `{{hexagon}}`, `)cloud(`), plus optional `> note`, `@Key: Value`, and `#tag` metadata lines.
- **Four Views**: Mind Map, Tree, Hierarchy (top-down), and reading Outline.
- **Progressive Disclosure**: Single-click any block for a quick overview card (with Back/Forward exploration history); double-click or double-tap to open the full editable details sidebar.
- **Lossless Export & Import**: Export to SVG, 2x PNG, plain Mermaid (`.mmd`), Mermaid with `%%`-encoded details (`.mmd`), or full AST (`.json`). Re-importing `.mmd` files with details restores notes, properties, and tags directly on their parent nodes.
- **Mobile & Touch Ready**: Responsive layout switcher, pinch-to-zoom, bottom-sheet quick card, and always-visible zoom/expand bar.

## Local Development

```bash
npm install
npm run dev
```

Build and type-check:

```bash
npm run lint
npm run build
```

## Configuration

Set `VITE_GITHUB_URL` in your environment (see `.env.example`) to point the in-app About dialog to your own GitHub repository:

```env
VITE_GITHUB_URL="https://github.com/itsAmirmb/Mindino"
```

## Versioning & Releases

Mindino follows [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`) and [Keep a Changelog](https://keepachangelog.com/):

- **MAJOR**: Breaking changes to diagram syntax or exported JSON schema.
- **MINOR**: Backward-compatible new features or views.
- **PATCH**: Bug fixes and polish.

### Creating a Release

1. Move entries from `[Unreleased]` in `CHANGELOG.md` into a new dated version heading (e.g., `## [1.1.0] - YYYY-MM-DD`).
2. Bump `version` in `package.json` and create a Git tag:

```bash
npm version patch   # or minor / major
git push origin main --follow-tags
```

Pushing a `v*.*.*` tag automatically triggers `.github/workflows/release.yml`, which runs type-checking, builds the app, and publishes a GitHub Release with generated notes.

### Tagging Previous Commits (v0.1.0 – v1.1.0)

To attach version tags to historical commits in your local Git clone and publish them to GitHub:

```bash
git log --oneline

git tag -a v0.1.0 <commit-sha> -m "Release v0.1.0 - Initial Mindino studio"
git tag -a v0.2.0 <commit-sha> -m "Release v0.2.0 - Mobile layout and Quick-Look card"
git tag -a v0.2.1 <commit-sha> -m "Release v0.2.1 - Mobile toolbar visibility fix"
git tag -a v0.2.2 <commit-sha> -m "Release v0.2.2 - Lossless .mmd and .json round-trip"
git tag -a v1.0.0 <commit-sha> -m "Release v1.0.0 - Back/Forward history, About dialog, and GitHub versioning"
git tag -a v1.1.0 <commit-sha> -m "Release v1.1.0 - Automatic RTL text support and About dialog cleanup"

git push origin --tags
```

## License

MIT
