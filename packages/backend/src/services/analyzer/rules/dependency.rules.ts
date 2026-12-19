import type { AnalysisRule } from '../analyzer.types.js';

export const DEPENDENCY_RULES: AnalysisRule[] = [
  {
    id: 'DEP_ERESOLVE',
    category: 'DEPENDENCY_ERROR',
    name: 'npm ERESOLVE Dependency Conflict',
    description: 'npm was unable to resolve the dependency tree due to incompatible peer dependencies.',
    patterns: [
      /npm ERR! code ERESOLVE/i,
      /ERESOLVE unable to resolve dependency tree/i,
      /ERESOLVE could not resolve/i
    ],
    specificity: 95,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect conflicting package versions reported in the npm ERESOLVE tree output.',
      'Check package.json and verify peer dependency requirements across shared libraries.',
      'Test installation locally with "npm install --dry-run" to reproduce the tree conflict.',
      'Consider updating the conflicting dependency or using an explicit override in package.json.'
    ]
  },
  {
    id: 'DEP_MODULE_NOT_FOUND',
    category: 'DEPENDENCY_ERROR',
    name: 'Module or Package Not Found',
    description: 'A required module or package was imported but is not installed or available in node_modules.',
    patterns: [
      /Cannot find module ['"]([^'"]+)['"]/i,
      /Module not found: Error: Can't resolve ['"]([^'"]+)['"]/i,
      /Error: Cannot find module/i
    ],
    specificity: 85,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Verify that the missing package is declared in dependencies or devDependencies in package.json.',
      'Check whether the install step ("npm ci" or "npm install") completed successfully before this step.',
      'Confirm the import path capitalization and extension match the installed module.'
    ]
  },
  {
    id: 'DEP_PEER_CONFLICT',
    category: 'DEPENDENCY_ERROR',
    name: 'Peer Dependency Conflict',
    description: 'Incompatible peer dependency requirements were detected between installed packages.',
    patterns: [
      /Could not resolve dependency:[^\n]+peer/i,
      /Conflicting peer dependency:[^\n]+/i,
      /peerDependencies WARNING/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Compare declared peer dependency constraints in package.json against installed versions.',
      'Review lockfile consistency and update packages to aligned semantic version ranges.'
    ]
  },
  {
    id: 'DEP_PACKAGE_NOT_FOUND',
    category: 'DEPENDENCY_ERROR',
    name: 'Registry Package Not Found (HTTP 404)',
    description: 'The package manager attempted to fetch a package or version that does not exist in the registry.',
    patterns: [
      /npm ERR! 404 Not Found - [A-Za-z0-9@/._-]+/i,
      /error Couldn't find package ['"]?[^'"\n]+['"]? on the "npm" registry/i,
      /npm ERR! 404 '[^']+' is not in the npm registry/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Verify the package name spelling and version tag in package.json.',
      'If using private or scoped packages, verify the .npmrc registry URL and authentication token.'
    ]
  },
  {
    id: 'DEP_LOCKFILE_OUT_OF_SYNC',
    category: 'DEPENDENCY_ERROR',
    name: 'Lockfile Desynchronization',
    description: 'The lockfile does not match package.json or is missing required package entries.',
    patterns: [
      /'npm ci' can only install with an existing package-lock\.json/i,
      /Your lockfile needs to be updated/i,
      /npm ERR! code ENOENT[^\n]+package-lock\.json/i,
      /yarn\.lock and package\.json are out of sync/i
    ],
    specificity: 90,
    severity: 'MEDIUM',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Regenerate the lockfile locally with "npm install" and commit package-lock.json.',
      'Ensure "npm ci" is run in clean CI environments with a committed lockfile.'
    ]
  },
  {
    id: 'DEP_PYTHON_NO_MATCH',
    category: 'DEPENDENCY_ERROR',
    name: 'Python Pip Distribution Not Found',
    description: 'pip could not satisfy required version constraints or find a compatible distribution.',
    patterns: [
      /No matching distribution found for [A-Za-z0-9_.-]+/i,
      /Could not find a version that satisfies the requirement/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Check Python version compatibility in workflow matrix and requirements.txt.',
      'Verify package name spelling and PyPI availability.'
    ]
  },
  {
    id: 'DEP_INSTALL_SCRIPT_FAILED',
    category: 'DEPENDENCY_ERROR',
    name: 'Dependency Installation Lifecycle Failure',
    description: 'A package post-install or build script failed during the dependency installation step.',
    patterns: [
      /npm ERR! code 1\s+npm ERR! path [^\n]+node_modules/i,
      /npm ERR!.*failed at the [a-zA-Z0-9_-]+ install script/i,
      /npm ERR! A complete log of this run can be found in:[^\n]+npm-debug/i
    ],
    specificity: 70,
    severity: 'HIGH',
    contribution: 'SUPPORTING',
    defaultRecommendations: [
      'Inspect the native compilation logs (node-gyp, python, or gcc) required by the failing package.',
      'Verify required system build tools (build-essential, python) are installed on the CI runner.'
    ]
  }
];
