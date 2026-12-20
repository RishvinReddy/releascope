export interface KeywordCluster {
  id: string;
  intent: string;
  targetRoute: string;
  keywords: string[];
}

export const KEYWORD_CLUSTERS: KeywordCluster[] = [
  {
    id: 'brand-and-core',
    intent: 'Brand & Software Delivery Intelligence',
    targetRoute: '/',
    keywords: [
      'Releascope',
      'software delivery intelligence',
      'release assurance platform',
      'CI/CD observability',
      'release readiness analysis',
      'deployment intelligence',
      'Winter Hacks 2026',
      'Build Bros'
    ]
  },
  {
    id: 'github-cicd',
    intent: 'GitHub Actions Monitoring & Workflow Diagnostics',
    targetRoute: '/guide/github-integration',
    keywords: [
      'GitHub Actions monitoring',
      'GitHub Actions failure analysis',
      'GitHub workflow logs',
      'CI pipeline troubleshooting',
      'GitHub repository monitoring',
      'ETag conditional polling'
    ]
  },
  {
    id: 'deterministic-diagnostics',
    intent: 'Deterministic CI/CD Root Cause & Evidence',
    targetRoute: '/guide/diagnostics',
    keywords: [
      'deterministic CI/CD diagnostics',
      'build failure diagnosis',
      'evidence-based debugging',
      'evidence-grounded remediation',
      '47 diagnostic rules',
      'release decision support'
    ]
  },
  {
    id: 'local-ai-devops',
    intent: 'Local AI for DevOps & Ollama Model Hub',
    targetRoute: '/guide/local-ai',
    keywords: [
      'local AI for DevOps',
      'Ollama model management',
      'Local AI Model Hub',
      'AI incident intelligence',
      'local LLM developer tools',
      'model capability management'
    ]
  },
  {
    id: 'architecture-and-api',
    intent: 'Developer Architecture, Security & API Reference',
    targetRoute: '/guide/api-reference',
    keywords: [
      'Releascope API reference',
      'CI/CD security boundaries',
      'AES-256-GCM token vault',
      'SQLite WAL DevOps architecture'
    ]
  }
];

export function getKeywordsForCluster(clusterIds: string[]): string[] {
  const seen = new Set<string>();
  for (const id of clusterIds) {
    const cluster = KEYWORD_CLUSTERS.find((c) => c.id === id);
    if (cluster) {
      for (const kw of cluster.keywords) {
        seen.add(kw);
      }
    }
  }
  return Array.from(seen);
}
