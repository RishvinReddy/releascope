import type { AnalysisRule } from '../analyzer.types.js';

export const RESOURCE_RULES: AnalysisRule[] = [
  {
    id: 'RES_JAVASCRIPT_HEAP_OOM',
    category: 'RESOURCE_LIMIT',
    name: 'JavaScript Heap Out of Memory (Node.js OOM)',
    description: 'The Node.js V8 JavaScript engine exceeded its allocated memory limit during execution.',
    patterns: [
      /JavaScript heap out of memory/i,
      /FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed/i,
      /Allocation failed - JavaScript heap out of memory/i,
      /CALL_AND_RETRY_LAST Allocation failed - JavaScript heap out of memory/i
    ],
    specificity: 95,
    severity: 'CRITICAL',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Increase Node.js heap ceiling in your CI step using: NODE_OPTIONS="--max-old-space-size=4096".',
      'Inspect build or test scripts for memory leaks, unbound caches, or excessive parallel workers (e.g. adjust Jest maxWorkers).',
      'Optimize bundler asset chunking and source-map generation settings.'
    ]
  },
  {
    id: 'RES_OOM_KILLER_SIGKILL',
    category: 'RESOURCE_LIMIT',
    name: 'Process Terminated by Linux OOM Killer (SIGKILL)',
    description: 'The operating system kernel terminated a process because total system memory was exhausted.',
    patterns: [
      /process killed by signal: SIGKILL/i,
      /Out of memory: Kill process \d+/i,
      /Killed\s+(?:npm|node|yarn|mvn|gradle|pytest|tsc|cargo)/i,
      /The command [^\n]+ was aborted with signal SIGKILL/i
    ],
    specificity: 95,
    severity: 'CRITICAL',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Reduce parallelism in compilers, test runners, or matrix configurations to lower concurrent RAM consumption.',
      'Consider running resource-intensive builds on larger GitHub-hosted runners or self-hosted instances with more RAM.'
    ]
  },
  {
    id: 'RES_NO_SPACE_DISK_FULL',
    category: 'RESOURCE_LIMIT',
    name: 'Disk Space Exhausted (ENOSPC)',
    description: 'The runner disk storage volume ran out of free space.',
    patterns: [
      /ENOSPC: no space left on device/i,
      /No space left on device/i,
      /Disk quota exceeded/i,
      /failed to write [^\n]+: No space left on device/i
    ],
    specificity: 95,
    severity: 'CRITICAL',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Clean up unused pre-installed toolchains or Docker images at the start of the job.',
      'Disable unnecessary artifact generation or heavy build caches that saturate disk space.',
      'Prune old build caches or container volumes using "docker system prune -af".'
    ]
  },
  {
    id: 'RES_RUNNER_EXECUTION_TIMEOUT',
    category: 'RESOURCE_LIMIT',
    name: 'GitHub Actions Job Execution Timeout',
    description: 'The job exceeded the maximum execution duration allowed by GitHub Actions or the workflow configuration.',
    patterns: [
      /The job running on runner [^\n]+ has exceeded the maximum execution time of/i,
      /Job execution timed out/i,
      /The operation was canceled because it exceeded the timeout of \d+ minutes/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect workflow step execution times to identify hanging commands or infinite loops.',
      'Adjust "timeout-minutes:" property in the workflow YAML if a longer execution duration is expected.',
      'Add verbose logging to identify which specific step or command failed to terminate.'
    ]
  }
];
