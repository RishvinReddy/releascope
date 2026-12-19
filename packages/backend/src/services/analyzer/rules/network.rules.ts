import type { AnalysisRule } from '../analyzer.types.js';

export const NETWORK_RULES: AnalysisRule[] = [
  {
    id: 'NET_CONNECTION_TIMEOUT',
    category: 'NETWORK_OR_TIMEOUT',
    name: 'Network Connection Timeout (ETIMEDOUT)',
    description: 'A TCP connection attempt to a remote host timed out before an acknowledgment was received.',
    patterns: [
      /connect ETIMEDOUT\s+[0-9.]+:\d+/i,
      /ETIMEDOUT/i,
      /Connection timed out/i,
      /connect timed out/i
    ],
    specificity: 95,
    severity: 'MEDIUM',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Check the status page or health of the upstream remote service or host.',
      'Verify firewall, security group, or VPC network routing rules allowing outbound CI traffic.',
      'Configure connection timeouts with exponential backoff and retries in the client configuration.'
    ]
  },
  {
    id: 'NET_CONNECTION_RESET_REFUSED',
    category: 'NETWORK_OR_TIMEOUT',
    name: 'Connection Reset or Refused (ECONNRESET / ECONNREFUSED)',
    description: 'A connection was abruptly closed by the peer (ECONNRESET) or no service was listening on the target port (ECONNREFUSED).',
    patterns: [
      /read ECONNRESET/i,
      /connect ECONNREFUSED\s+[0-9.]+:\d+/i,
      /socket hang up/i,
      /ECONNREFUSED/i,
      /Connection refused/i
    ],
    specificity: 95,
    severity: 'MEDIUM',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Confirm that the target service (e.g. database container or mock server) started and was listening before requests were made.',
      'Check service logs to see if the remote process crashed or terminated existing connections.'
    ]
  },
  {
    id: 'NET_DNS_RESOLUTION_FAILURE',
    category: 'NETWORK_OR_TIMEOUT',
    name: 'DNS Host Resolution Failure (ENOTFOUND)',
    description: 'The DNS resolver was unable to translate the hostname into an IP address.',
    patterns: [
      /getaddrinfo ENOTFOUND [^\s]+/i,
      /Could not resolve host: [^\s]+/i,
      /Name or service not known/i,
      /fatal: unable to access '[^']+': Could not resolve host/i
    ],
    specificity: 95,
    severity: 'MEDIUM',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Verify that the target hostname or domain is spelled correctly in configuration.',
      'Check whether the runner DNS servers are accessible or if the service domain was recently moved.'
    ]
  },
  {
    id: 'NET_HTTP_GATEWAY_ERROR',
    category: 'NETWORK_OR_TIMEOUT',
    name: 'HTTP 502 Bad Gateway / 503 / 504 Gateway Timeout',
    description: 'An upstream gateway, proxy, or server returned an infrastructure error indicating service downtime.',
    patterns: [
      /HTTP 502:? Bad Gateway/i,
      /HTTP 503:? Service Unavailable/i,
      /HTTP 504:? Gateway Timeout/i,
      /502 Bad Gateway/i,
      /503 Service Temporarily Unavailable/i
    ],
    specificity: 90,
    severity: 'MEDIUM',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Check the operational status of the upstream server, package registry, or API.',
      'Add retry mechanisms in workflow commands to absorb intermittent network blips.'
    ]
  },
  {
    id: 'NET_REQUEST_TIMEOUT_ABORT',
    category: 'NETWORK_OR_TIMEOUT',
    name: 'HTTP Request Timeout / Abort',
    description: 'An HTTP client timed out waiting for a response payload to complete.',
    patterns: [
      /FetchError: network timeout/i,
      /Request timed out after \d+ms/i,
      /The request was cancelled because it took longer than \d+ seconds/i,
      /Client\.Timeout exceeded while awaiting headers/i
    ],
    specificity: 85,
    severity: 'MEDIUM',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Increase the client request timeout setting for long-running network operations.',
      'Inspect network latency between the CI runner region and target endpoint.'
    ]
  }
];
