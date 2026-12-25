const configuredGithubUrl = import.meta.env.VITE_GITHUB_URL?.trim();
const defaultGithubUrl = 'https://github.com/itsAmirmb/Mindino';
const rawGithubUrl = (configuredGithubUrl || defaultGithubUrl).replace(/\/+$/, '');

// Allow only valid http(s) URLs to prevent unsafe links if env var is misconfigured
const safeGithubUrl = /^https?:\/\/.+/i.test(rawGithubUrl) ? rawGithubUrl : defaultGithubUrl;

export interface ReleaseSection {
  label: 'Added' | 'Changed' | 'Fixed';
  items: string[];
}

export interface ReleaseEntry {
  version: string;
  date: string;
  summary: string;
  sections: ReleaseSection[];
}

export const RELEASE_HISTORY: ReleaseEntry[] = [
  {
    version: '1.2.0',
    date: '2026-12-25',
    summary:
      'Fullscreen viewing mode, landscape phone layout refinements, stricter mind map import checks, and cleaner initial canvas defaults.',
    sections: [
      {
        label: 'Added',
        items: [
          'Fullscreen mode button (Shift+F) with native browser fullscreen and an automatic in-app fallback for restricted browsers.',
          'Dedicated landscape phone responsiveness with compact toolbars, safe-area inset handling, side-docked Quick-Look card, and slide-over drawers.',
          'Strict import validation rejecting non-mindmap files, other Mermaid diagram types, HTML/XML, binary, oversized, or invalid JSON files.',
        ],
      },
      {
        label: 'Changed',
        items: [
          'Diagrams now open collapsed to overview (Level 1) with the syntax editor hidden by default for an uncluttered canvas.',
          'Modals and export menus adapt cleanly to short landscape screens using dynamic viewport heights.',
        ],
      },
      {
        label: 'Fixed',
        items: [
          'Handled leading YAML frontmatter cleanly before the mindmap header during parsing and import.',
        ],
      },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-25',
    summary:
      'Automatic RTL text support with crisp Persian/Arabic typography, Unicode tags, BiDi SVG export, and a cleaner About dialog.',
    sections: [
      {
        label: 'Added',
        items: [
          'Automatic dir="auto" text rendering across nodes, cards, inspector fields, outline items, search, and diagram titles.',
          'Vazirmatn font fallback for harmonious Persian/Arabic and Latin typography.',
          'Unicode support for RTL #tags, node slugs, and BiDi SVG exports.',
        ],
      },
      {
        label: 'Changed',
        items: [
          'Streamlined the About dialog for production by removing internal versioning notes.',
          'Kept syntax editor, zoom controls, and canvas coordinates strictly LTR so mixed text never shifts layout.',
        ],
      },
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-25',
    summary:
      'First stable release with quick-card history navigation, About dialog, synced SemVer, and GitHub release automation.',
    sections: [
      {
        label: 'Added',
        items: [
          'Back and Forward navigation buttons in the Quick-Look card with smart history tracking across edits, renames, and collapsed branches.',
          'About Mindino dialog with Overview and Changelog tabs, version info, and GitHub links.',
        ],
      },
    ],
  },
  {
    version: '0.2.2',
    date: '2026-12-25',
    summary: 'Lossless round-trip export and import for Mermaid (.mmd) and JSON diagrams.',
    sections: [
      {
        label: 'Fixed',
        items: [
          'Encoded > notes, @Key: Value fields, and #tags as standard Mermaid %% comment directives on .mmd export.',
          'Unwrapped comment-encoded metadata on import so details remain attached to their parent node instead of becoming child blocks.',
          'Fixed formatter indentation handling around comment lines.',
          'Preserved raw source and defaultLayout in .json exports and imports.',
        ],
      },
    ],
  },
  {
    version: '0.2.1',
    date: '2026-12-25',
    summary: 'Mobile bottom toolbar visibility and viewport safe-area improvements.',
    sections: [
      {
        label: 'Changed',
        items: [
          'Switched workspace height to h-dvh and enabled viewport-fit=cover for mobile browser safe areas.',
          'Centered the floating zoom/expand bar on phones and lifted the mobile Quick-Look sheet cleanly above it.',
        ],
      },
      {
        label: 'Fixed',
        items: [
          'Fixed mobile zoom, fit, and expand/collapse toolbar being hidden on compact screens or beneath the quick card.',
        ],
      },
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-25',
    summary: 'Responsive mobile layout and single-click Quick-Look overview card.',
    sections: [
      {
        label: 'Added',
        items: [
          'Single-click Quick-Look card (anchored popover on desktop, bottom sheet on mobile) with overview, details, tags, and child breakdowns.',
          'Double-click / double-tap gesture to open the full editable Node Inspector sidebar.',
          'Mobile layout switcher strip for Mind Map, Tree, Hierarchy, and Outline views.',
          'Two-finger pinch-to-zoom, larger touch collapse handles, and mutually exclusive mobile drawers.',
        ],
      },
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-25',
    summary: 'Initial release of the Mindino interactive diagramming studio.',
    sections: [
      {
        label: 'Added',
        items: [
          'Mermaid-compatible mindmap parser supporting shapes, > notes, @Key: Value properties, and #tags.',
          'Interactive pan/zoom canvas with collapsible branches, subtree focus mode, and minimap.',
          'Four view modes: Mind Map, Tree, Hierarchy, and Outline.',
          'Syntax-highlighted editor with diagnostics, formatting, and interactive syntax reference.',
          'Bidirectional Node Inspector sidebar, quick search (Cmd/Ctrl+K or /), starter library, localStorage persistence, and light/dark themes.',
          'SVG, 2x PNG, plain Mermaid (.mmd), Mermaid + details (.mmd), and AST (.json) exports.',
        ],
      },
    ],
  },
];

export const APP_INFO = {
  name: 'Mindino',
  tagline:
    'Interactive node-based diagramming and knowledge exploration inspired by Mermaid mindmap syntax.',
  version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '1.0.0',
  releaseDateLabel: 'Dec 2026',
  license: 'MIT',
  githubUrl: safeGithubUrl,
  changelogUrl: `${safeGithubUrl}/blob/main/CHANGELOG.md`,
  releasesUrl: `${safeGithubUrl}/releases`,
  highlights: [
    'Fullscreen viewing mode with landscape phone ergonomics and safe-area support',
    'Automatic RTL text support with Vazirmatn typography and Unicode #tags',
    'Quick-look overview card with Back and Forward exploration history',
    'Strict mind map import validation and lossless SVG, PNG, Mermaid, and JSON exports',
  ],
} as const;
