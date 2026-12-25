const configuredGithubUrl = import.meta.env.VITE_GITHUB_URL?.trim();
const defaultGithubUrl = 'https://github.com/mindino-app/mindino';
const rawGithubUrl = (configuredGithubUrl || defaultGithubUrl).replace(/\/+$/, '');

// Allow only valid http(s) URLs to prevent unsafe links if env var is misconfigured
const safeGithubUrl = /^https?:\/\/.+/i.test(rawGithubUrl) ? rawGithubUrl : defaultGithubUrl;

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
  isCustomGithubUrl: Boolean(configuredGithubUrl),
  highlights: [
    'Mermaid-compatible syntax with rich notes, @Key: Value fields, and tags',
    'Quick-look overview card with Back and Forward exploration history',
    'Four synchronized views: Mind Map, Tree, Hierarchy, and Outline',
    'Lossless SVG, 2x PNG, Mermaid (.mmd), and AST (.json) export & import',
  ],
} as const;
