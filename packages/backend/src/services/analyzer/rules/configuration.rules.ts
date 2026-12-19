import type { AnalysisRule } from '../analyzer.types.js';

export const CONFIGURATION_RULES: AnalysisRule[] = [
  {
    id: 'CONF_MISSING_ENV_VAR',
    category: 'MISSING_CONFIGURATION',
    name: 'Missing Required Environment Variable',
    description: 'An application or script expected a specific environment variable that was not configured in the runner environment.',
    patterns: [
      /Environment variable [A-Z0-9_]+ is not defined/i,
      /Missing required environment variable ['"]?[A-Z0-9_]+['"]?/i,
      /process\.env\.[A-Z0-9_]+ is undefined/i,
      /Required environment variable [A-Z0-9_]+ not set/i,
      /KeyError: ['"][A-Z0-9_]+['"]\s+[\s\S]*?os\.environ/i
    ],
    specificity: 95,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Check the workflow YAML file under "env:" or "jobs.<job_id>.steps[*].env" for missing variable definitions.',
      'Verify that repository secrets referenced via ${{ secrets.NAME }} exist in GitHub Repository Settings.',
      'Provide fallback default values in application code where appropriate.'
    ]
  },
  {
    id: 'CONF_FILE_NOT_FOUND',
    category: 'MISSING_CONFIGURATION',
    name: 'Missing Configuration File',
    description: 'A required configuration file (.env, config.json, tsconfig.json, or similar) was missing.',
    patterns: [
      /Configuration file ['"]?[^'"\n]+\.(?:json|ya?ml|toml|env|properties)['"]? not found/i,
      /Cannot find config file: [^\n]+/i,
      /ENOENT: no such file or directory, open ['"][^'"]*\.(?:env|config\.[a-z]+)['"]/i,
      /Config file not found:/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Ensure the required configuration file is committed to the repository or created by a setup step.',
      'Check if the configuration file is generated from a template (e.g. copying .env.example to .env).'
    ]
  },
  {
    id: 'CONF_SECRET_EMPTY_OR_UNSET',
    category: 'MISSING_CONFIGURATION',
    name: 'Unset GitHub Secret',
    description: 'A secret expected by the CI pipeline was empty or missing.',
    patterns: [
      /Secret ['"]?[A-Z0-9_]+['"]? is missing or empty/i,
      /GitHub secret [A-Z0-9_]+ was not provided/i,
      /empty token or credential provided/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Navigate to GitHub Repository Settings > Secrets and variables > Actions to ensure the secret is configured.',
      'Check if the workflow run was triggered by a pull request from a fork (which cannot access write secrets by default).'
    ]
  },
  {
    id: 'CONF_INVALID_OPTION_OR_SCHEMA',
    category: 'MISSING_CONFIGURATION',
    name: 'Invalid Configuration Option or Schema Violation',
    description: 'A configuration file contained an unrecognized field or failed schema validation.',
    patterns: [
      /Invalid configuration option: [^\n]+/i,
      /ConfigError: [^\n]+/i,
      /Schema validation failed for config/i,
      /Validation error in [a-zA-Z0-9_.-]+\.(?:json|yaml|yml)/i
    ],
    specificity: 85,
    severity: 'MEDIUM',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Review configuration file schema documentation for deprecated or misspelled properties.',
      'Validate configuration files locally using a schema validator or linter.'
    ]
  }
];
