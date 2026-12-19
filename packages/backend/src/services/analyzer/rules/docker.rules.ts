import type { AnalysisRule } from '../analyzer.types.js';

export const DOCKER_RULES: AnalysisRule[] = [
  {
    id: 'DOCKER_COPY_FAILED',
    category: 'DOCKER_BUILD',
    name: 'Docker COPY Instruction Failed',
    description: 'Docker build failed while executing a COPY or ADD instruction because source files were missing from the build context.',
    patterns: [
      /COPY failed: file not found in build context/i,
      /COPY failed: stat [^\n]+ no such file or directory/i,
      /failed to compute cache key: failed to walk: [^\n]+ not found/i,
      /failed to calculate checksum of ref [^\n]+: not found/i
    ],
    specificity: 95,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Check the build context passed to "docker build" in your workflow step.',
      'Inspect your .dockerignore file to ensure required source files were not accidentally excluded.',
      'Verify that preceding workflow steps generated expected build artifacts before invoking Docker build.'
    ]
  },
  {
    id: 'DOCKER_SYNTAX_INSTRUCTION',
    category: 'DOCKER_BUILD',
    name: 'Dockerfile Syntax or Instruction Error',
    description: 'The Docker daemon could not parse the Dockerfile due to invalid syntax or an unknown instruction.',
    patterns: [
      /Dockerfile parse error/i,
      /unknown instruction: [A-Z]+/i,
      /dockerfile:\d+:\d+ Error:/i,
      /failed to solve with frontend dockerfile.v0/i
    ],
    specificity: 95,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect the Dockerfile line indicated by the syntax error.',
      'Verify that instruction keywords (FROM, RUN, COPY, EXPOSE, ENTRYPOINT) are correctly spelled and capitalized.'
    ]
  },
  {
    id: 'DOCKER_BASE_IMAGE_NOT_FOUND',
    category: 'DOCKER_BUILD',
    name: 'Docker Base Image Not Found',
    description: 'Docker failed to pull the requested base image from the container registry.',
    patterns: [
      /manifest for [^\s]+ not found: manifest unknown/i,
      /pull access denied for [^\s]+, repository does not exist/i,
      /repository [^\s]+ not found: does not exist or no pull access/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Verify the base image name and tag in your Dockerfile FROM instruction.',
      'If using a private container registry, ensure "docker login" executed successfully prior to build.'
    ]
  },
  {
    id: 'DOCKER_DAEMON_CONNECT',
    category: 'DOCKER_BUILD',
    name: 'Docker Daemon Unreachable',
    description: 'The Docker client could not connect to the Docker daemon socket.',
    patterns: [
      /Cannot connect to the Docker daemon at unix:\/\/\/var\/run\/docker\.sock/i,
      /Is the docker daemon running\?/i,
      /error during connect: [^\n]+docker_engine/i
    ],
    specificity: 95,
    severity: 'CRITICAL',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Ensure the runner environment supports Docker (e.g., standard ubuntu-latest runner or Docker-in-Docker service).',
      'Verify the Docker daemon service is running before executing docker commands.'
    ]
  },
  {
    id: 'DOCKER_BUILD_STEP_EXIT',
    category: 'DOCKER_BUILD',
    name: 'Docker RUN Step Non-Zero Exit',
    description: 'A RUN instruction inside the Dockerfile failed during image layer construction.',
    patterns: [
      /The command '\/bin\/sh -c [^']+' returned a non-zero code:\s*\d+/i,
      /ERROR: failed to solve: process '\/bin\/sh -c [^']+' did not complete successfully: exit code: \d+/i
    ],
    specificity: 85,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect the console output inside the failing RUN layer in the build output.',
      'Test the failing container command interactively in a local container shell.'
    ]
  }
];
