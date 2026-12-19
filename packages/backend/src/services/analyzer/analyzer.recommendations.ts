import type { FailureCategory } from '@deploypulse/shared';
import type { RuleMatch } from './analyzer.types.js';

export class AnalyzerRecommendations {
  private readonly defaultCategoryRecommendations: Record<FailureCategory, string[]> = {
    DEPENDENCY_ERROR: [
      'Inspect dependency resolution logs and conflicting semantic version ranges.',
      'Check package.json and verify lockfile consistency (e.g., package-lock.json or yarn.lock).',
      'Test installation locally in a clean directory with "npm install --dry-run".'
    ],
    TEST_FAILURE: [
      'Inspect the failing test assertion line and compare expected versus received values.',
      'Reproduce the failing test locally in isolation with your test runner.',
      'Review recent code changes affecting the tested module.'
    ],
    BUILD_OR_COMPILATION: [
      'Inspect compiler diagnostics and source line numbers referenced in the error message.',
      'Reproduce the compilation or build command locally in a clean checkout.',
      'Check recent source file and dependency changes that could cause type or syntax mismatches.'
    ],
    LINT_OR_FORMATTING: [
      'Inspect reported linting and formatting rule violations in the build output.',
      'Run the project code formatter (e.g., "npx prettier --write .") or linter with "--fix" locally.',
      'Ensure IDE formatting plugins match project styling configuration files.'
    ],
    DOCKER_BUILD: [
      'Review Dockerfile instructions and build context for missing files or misconfigured paths.',
      'Inspect .dockerignore to ensure required build files were not excluded.',
      'Test the image build locally using "docker build --no-cache" to isolate failing layers.'
    ],
    MISSING_CONFIGURATION: [
      'Verify required environment variables and GitHub repository secrets are properly defined.',
      'Check workflow YAML file "env:" blocks for missing or misspelled variable names.',
      'Ensure required configuration files exist or are generated before consumption.'
    ],
    PERMISSION_OR_AUTH: [
      'Verify authentication token validity and required repository or organizational permission scopes.',
      'Check workflow "permissions:" block (e.g. contents: write, id-token: write).',
      'Inspect runner file permissions and user access rights for executed scripts.'
    ],
    NETWORK_OR_TIMEOUT: [
      'Check status and availability of upstream APIs, registries, and remote services.',
      'Inspect DNS resolution and firewall rules affecting runner connectivity.',
      'Review client timeout settings and consider adding retries with exponential backoff.'
    ],
    RESOURCE_LIMIT: [
      'Inspect memory and disk usage metrics during the failing workflow run.',
      'Configure higher memory thresholds (e.g., NODE_OPTIONS="--max-old-space-size=4096").',
      'Reduce test runner concurrency or consider using a larger runner tier.'
    ],
    UNKNOWN: [
      'Inspect the full sanitized job log manually for non-standard error output.',
      'Check workflow step definition and runner environment configuration.',
      'Reproduce the job commands step-by-step in a local development container.'
    ]
  };

  /**
   * Produce structured, non-destructive investigation steps for the failure.
   */
  public generateRecommendations(
    category: FailureCategory,
    matches: RuleMatch[]
  ): string[] {
    const recommendations: string[] = [];
    const seen = new Set<string>();

    // 1. Gather specific recommendations from matched rules in the winning category
    const categoryMatches = matches.filter(m => m.rule.category === category);

    for (const match of categoryMatches) {
      for (const rec of match.rule.defaultRecommendations) {
        if (!seen.has(rec)) {
          seen.add(rec);
          recommendations.push(rec);
        }
      }
    }

    // 2. If fewer than 3 recommendations gathered, supplement with category baseline steps
    if (recommendations.length < 3) {
      const defaults = this.defaultCategoryRecommendations[category] || this.defaultCategoryRecommendations.UNKNOWN;
      for (const rec of defaults) {
        if (!seen.has(rec)) {
          seen.add(rec);
          recommendations.push(rec);
        }
      }
    }

    // Limit to at most 5 focused investigative steps
    return recommendations.slice(0, 5);
  }
}

export const analyzerRecommendations = new AnalyzerRecommendations();
