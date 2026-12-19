import type { AnalysisRule } from '../analyzer.types.js';

export const BUILD_RULES: AnalysisRule[] = [
  {
    id: 'BUILD_TYPESCRIPT_DIAGNOSTIC',
    category: 'BUILD_OR_COMPILATION',
    name: 'TypeScript Compilation Error',
    description: 'The TypeScript compiler (tsc) reported one or more static type checking or syntax diagnostics.',
    patterns: [
      /error TS\d{4,5}:/i,
      /TS\d{4}: Type ['"][^'"]+['"] is not assignable to type ['"][^'"]+['"]/i,
      /TS\d{4}: Property ['"][^'"]+['"] does not exist on type/i,
      /TS\d{4}: Cannot find name ['"][^'"]+['"]/i
    ],
    specificity: 95,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect the file path and line number indicated by the "error TSxxxx:" diagnostic in the compiler output.',
      'Run "npx tsc --noEmit" locally to reproduce and resolve the type mismatch.',
      'Verify that type definitions (@types/...) are up-to-date with your package dependencies.'
    ]
  },
  {
    id: 'BUILD_SYNTAX_PARSE_ERROR',
    category: 'BUILD_OR_COMPILATION',
    name: 'Syntax or Parsing Error',
    description: 'A compiler or bundler encountered malformed syntax or an unparseable token in source code.',
    patterns: [
      /SyntaxError: Unexpected token/i,
      /SyntaxError: [^\n]+ \(\d+:\d+\)/i,
      /Parse error on line \d+/i,
      /Uncaught SyntaxError:/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect the source file, line, and column reported in the SyntaxError.',
      'Check for missing brackets, trailing commas, or syntax features unsupported by the target runtime.'
    ]
  },
  {
    id: 'BUILD_BUNDLER_FAILURE',
    category: 'BUILD_OR_COMPILATION',
    name: 'Bundler Compilation Failure (Vite / Webpack / Rollup)',
    description: 'A frontend bundler failed while resolving, transforming, or optimizing source modules.',
    patterns: [
      /\[vite\] Internal server error:/i,
      /Webpack compilation failed/i,
      /RollupError: [^\n]+/i,
      /Failed to compile\.\s+[\s\S]*?error in/i,
      /vite build.*failed with exit code/i
    ],
    specificity: 85,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect bundler logs for missing loaders, asset resolution errors, or configuration issues.',
      'Run the build command locally (e.g., npm run build) to inspect full error traces.'
    ]
  },
  {
    id: 'BUILD_C_CPP_RUST_COMPILE',
    category: 'BUILD_OR_COMPILATION',
    name: 'Native Compiler Error (C / C++ / Rust)',
    description: 'A native toolchain (gcc, clang, or rustc) failed to compile source code.',
    patterns: [
      /error: expected ['"][^'"]+['"] before/i,
      /fatal error: [^\s]+: No such file or directory\s+#include/i,
      /error\[E\d{4}\]: [^\n]+/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Review native build error messages and ensure required header files and toolchains are present.',
      'Check compiler flags and architectural compatibility on the CI runner.'
    ]
  },
  {
    id: 'BUILD_GO_COMPILATION',
    category: 'BUILD_OR_COMPILATION',
    name: 'Go Build Compilation Failure',
    description: 'The Go compiler encountered a syntax, typing, or package error during "go build".',
    patterns: [
      /[a-zA-Z0-9_.-]+\.go:\d+:\d+: [^\n]+/i,
      /# [a-zA-Z0-9/._-]+\s+[a-zA-Z0-9_.-]+\.go:\d+:\d+:/i
    ],
    specificity: 85,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect the Go source file and line referenced in the compilation failure.',
      'Run "go build ./..." locally to debug compiler messages.'
    ]
  },
  {
    id: 'BUILD_COMMAND_GENERIC_FAILED',
    category: 'BUILD_OR_COMPILATION',
    name: 'Build Step Non-Zero Exit',
    description: 'The build script exited with an error code.',
    patterns: [
      /npm run build.*failed with exit code/i,
      /Build command exited with code \d+/i,
      /Process completed with exit code \d+\. \(step: build\)/i
    ],
    specificity: 60,
    severity: 'MEDIUM',
    contribution: 'SUPPORTING',
    defaultRecommendations: [
      'Inspect stdout and stderr preceding the build failure line.',
      'Reproduce the exact build command in a clean local environment.'
    ]
  }
];
