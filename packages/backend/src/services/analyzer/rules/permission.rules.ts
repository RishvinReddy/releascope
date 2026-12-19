import type { AnalysisRule } from '../analyzer.types.js';

export const PERMISSION_RULES: AnalysisRule[] = [
  {
    id: 'PERM_EACCES_SYSTEM',
    category: 'PERMISSION_OR_AUTH',
    name: 'Filesystem Permission Denied (EACCES)',
    description: 'A process was denied permission by the operating system to read, write, or execute a file or directory.',
    patterns: [
      /EACCES: permission denied/i,
      /chmod: changing permissions of [^\n]+: Operation not permitted/i,
      /bash: [^\n]+: Permission denied/i,
      /sh: [^\n]+: Permission denied/i,
      /EPERM: operation not permitted/i
    ],
    specificity: 95,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Check file permissions of scripts or binaries executed in the workflow (e.g. run "chmod +x <script>").',
      'Verify whether the process was executed as an unprivileged non-root user in a container.',
      'Check if target directories have appropriate write permissions on the runner.'
    ]
  },
  {
    id: 'PERM_HTTP_AUTH_FORBIDDEN',
    category: 'PERMISSION_OR_AUTH',
    name: 'HTTP 401 Unauthorized / 403 Forbidden',
    description: 'An API, registry, or service rejected an HTTP request due to invalid credentials or insufficient privileges.',
    patterns: [
      /HTTP 401:? Unauthorized/i,
      /HTTP 403:? Forbidden/i,
      /Must have admin rights to Repository/i,
      /401 Client Error: Unauthorized/i,
      /403 Client Error: Forbidden/i
    ],
    specificity: 95,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Verify that the authentication token or API key provided to the step is valid and unexpired.',
      'Check whether the token has the required repository or organization permission scopes.',
      'Confirm that the service endpoint URL is correct and accepts the authentication header format.'
    ]
  },
  {
    id: 'PERM_GITHUB_TOKEN_SCOPE',
    category: 'PERMISSION_OR_AUTH',
    name: 'GitHub Actions Token Permission Scope',
    description: 'The GITHUB_TOKEN lacked required permissions (e.g., contents: write, packages: write, id-token: write).',
    patterns: [
      /Resource not accessible by integration/i,
      /Permission to [^\s]+ denied to github-actions\[bot\]/i,
      /fatal: could not read Username for 'https:\/\/github\.com': No such device or address/i,
      /remote: Permission to [^\s]+ denied to [^\s]+/i
    ],
    specificity: 95,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Check the "permissions:" block in the workflow YAML file (e.g., contents: write, pull-requests: write).',
      'Navigate to Repository Settings > Actions > General > Workflow permissions and ensure "Read and write permissions" is enabled if write access is needed.'
    ]
  },
  {
    id: 'PERM_CLOUD_ACCESS_DENIED',
    category: 'PERMISSION_OR_AUTH',
    name: 'Cloud IAM Access Denied',
    description: 'Cloud provider IAM policies (AWS, GCP, or Azure) rejected an operation due to missing permissions.',
    patterns: [
      /AccessDeniedException/i,
      /User: [^\s]+ is not authorized to perform: [^\s]+/i,
      /UnauthorizedOperation: You are not authorized to perform this operation/i,
      /GoogleJsonResponseException: 403 Forbidden/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect the IAM policy attached to the role or service account used by the runner.',
      'Ensure the role includes permissions for the specific resource and action reported in the error message.'
    ]
  },
  {
    id: 'PERM_GENERIC_AUTH_FAILURE',
    category: 'PERMISSION_OR_AUTH',
    name: 'Authentication or Authorization Failure',
    description: 'General authentication or access denied error occurred during execution.',
    patterns: [
      /Authentication failed for [^\n]+/i,
      /Access denied for user [^\n]+/i,
      /Insufficient privileges to execute command/i
    ],
    specificity: 75,
    severity: 'HIGH',
    contribution: 'SUPPORTING',
    defaultRecommendations: [
      'Verify credentials, usernames, and passwords passed to database or service connections.',
      'Check credential expiration and role membership.'
    ]
  }
];
