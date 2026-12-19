export type DemoScenarioId = 'winter-relief' | 'crc32';

export type InvestigationTab = 'diff' | 'log';

export interface DiffLine {
  lineNumber?: number;
  type: 'context' | 'del' | 'add';
  content: string;
}

export interface DemoDiagnostic {
  id: string;
  title: string;
  category: string;
  ruleId: string;
  ruleSummary: string;
  status: 'failed' | 'passed' | 'review';
  description: string;
  expectedBehavior: string;
  observedBehavior: string;
  filePath?: string;
  lineNumber?: number;
  evidence: string[];
  aiInterpretation: string;
  aiEvidenceRefs: string[];
}

export interface DemoScenario {
  id: DemoScenarioId;
  label: string;
  eyebrow: string;
  repository: string;
  branchLabel?: string;
  ciStatusLabel: string;
  scenarioType: 'controlled-simulation' | 'illustrative-regression';
  scenarioBadge: string;
  diagnostics: DemoDiagnostic[];
  diffHeader: string;
  diffLines: DiffLine[];
  sanitizedLog: string[];
  releaseDecision?: 'BLOCKED' | 'PASSED' | 'REVIEW_REQUIRED';
  decisionBadgeLabel: string;
  decisionExplanation: string;
}

export interface EngineeringPrinciple {
  id: 'ai' | 'evidence' | 'engineer';
  code: string;
  title: string;
  summary: string;
  detail: string;
}

export const DEMO_SCENARIOS: Record<DemoScenarioId, DemoScenario> = {
  'winter-relief': {
    id: 'winter-relief',
    label: 'Winter Relief',
    eyebrow: 'WINTER RELIEF / BOUNDARY REGRESSION',
    repository: 'build-bros/winter-relief-dispatch',
    branchLabel: 'release/winter-2026-patch',
    ciStatusLabel: 'CI GATE #20261219 · FAILED',
    scenarioType: 'controlled-simulation',
    scenarioBadge: 'CONTROLLED SIMULATION',
    diagnostics: [
      {
        id: 'winter-test',
        title: 'Threshold test',
        category: 'TEST_FAILURE',
        ruleId: 'TEST_ASSERTION_ERROR',
        ruleSummary: 'Detects unit/integration test assertion mismatches and extracts expected vs observed values.',
        status: 'failed',
        description: 'Boundary condition regression: alert missed at exactly 0°C.',
        expectedBehavior: 'Temperature <= 0°C must trigger CRITICAL_WINTER_ALERT.',
        observedBehavior: 'Condition changed to temperature < 0; returned NORMAL at 0°C.',
        filePath: 'src/services/shelter-priority.test.ts',
        lineNumber: 42,
        evidence: [
          'FAIL src/services/shelter-priority.test.ts:42:21',
          'AssertionError: expected "NORMAL" to be "CRITICAL_WINTER_ALERT" (input temperature: 0C)',
          'Changed comparison: temperature <= 0 -> temperature < 0'
        ],
        aiInterpretation:
          'The directional diff changes the boundary comparison from <= 0 to < 0. Consequently, the exact value of 0°C no longer satisfies the critical-alert condition. This matches the failing boundary assertion.',
        aiEvidenceRefs: [
          'Rule TEST_ASSERTION_ERROR at line 42',
          'Deleted operator: <= 0 | Added operator: < 0'
        ]
      },
      {
        id: 'winter-typecheck',
        title: 'Typecheck',
        category: 'BUILD_OR_COMPILATION',
        ruleId: 'TSC_ZERO_DIAGNOSTICS',
        ruleSummary: 'Verifies TypeScript compiler emits zero type or syntax diagnostics.',
        status: 'passed',
        description: '0 compiler errors across workspace.',
        expectedBehavior: 'TypeScript compilation completes with exit code 0.',
        observedBehavior: 'tsc --noEmit exited 0 (types valid, runtime logic regression still present).',
        filePath: 'src/services/shelter-priority.ts',
        evidence: [
          'tsc --noEmit completed with 0 diagnostics.',
          'Note: Type safety alone does not catch boundary operator regressions.'
        ],
        aiInterpretation:
          'Typechecking passed because both <= and < are type-compatible numeric operators. Deterministic test execution was required to catch the behavioral fault.',
        aiEvidenceRefs: ['tsc --noEmit exit code 0', 'Behavioral regression isolated by test suite']
      }
    ],
    diffHeader: '@@ -18,3 +18,3 @@ src/services/shelter-priority.ts',
    diffLines: [
      { lineNumber: 18, type: 'context', content: 'export function evaluateWinterAlert(temperature: number) {' },
      { lineNumber: 19, type: 'del', content: "  if (temperature <= 0) return 'CRITICAL_WINTER_ALERT';" },
      { lineNumber: 19, type: 'add', content: "  if (temperature < 0) return 'CRITICAL_WINTER_ALERT';" },
      { lineNumber: 20, type: 'context', content: "  return 'NORMAL';" }
    ],
    sanitizedLog: [
      '2026-12-19T16:40:01.102Z ##[group]Run npm test --workspace=@winter-relief/dispatch',
      '2026-12-19T16:40:03.900Z  FAIL  src/services/shelter-priority.test.ts:42:21',
      '2026-12-19T16:40:03.902Z AssertionError: expected "NORMAL" to be "CRITICAL_WINTER_ALERT" (0C)',
      '2026-12-19T16:40:04.050Z ##[error]Process completed with exit code 1.'
    ],
    releaseDecision: 'BLOCKED',
    decisionBadgeLabel: 'BLOCKED · DEMO RESPONSE',
    decisionExplanation:
      'The controlled Winter Relief demonstration returns a blocked decision because the scenario’s expected boundary assertion fails.'
  },
  crc32: {
    id: 'crc32',
    label: 'CRC32 Checksum',
    eyebrow: 'CRC32 / CHECKSUM REGRESSION',
    repository: 'illustrative-example/checksum-module',
    ciStatusLabel: 'ILLUSTRATIVE CI · FAILED',
    scenarioType: 'illustrative-regression',
    scenarioBadge: 'ILLUSTRATIVE CONTROLLED SCENARIO',
    diagnostics: [
      {
        id: 'crc32-test',
        title: 'Checksum assertion',
        category: 'TEST_FAILURE',
        ruleId: 'TEST_ASSERTION_ERROR',
        ruleSummary: 'Detects unit test assertion mismatches in deterministic checksum calculations.',
        status: 'failed',
        description: 'Bitwise XOR (^) replaced with arithmetic addition (+).',
        expectedBehavior: 'CRC32 accumulator applies bitwise XOR (^).',
        observedBehavior: 'Addition (+) alters the resulting checksum value.',
        filePath: 'src/checksum.ts',
        evidence: [
          'Old operation: XOR (^)',
          'Changed operation: addition (+)',
          'Resulting checksum calculation differs from expected output.'
        ],
        aiInterpretation:
          'The illustrative diff replaces XOR with addition in the checksum calculation. These operations are not equivalent, so the resulting checksum behavior changes.',
        aiEvidenceRefs: ['Illustrative operator change: ^ -> +', 'Rule TEST_ASSERTION_ERROR']
      }
    ],
    diffHeader: '@@ illustrative checksum calculation @@ src/checksum.ts',
    diffLines: [
      { type: 'del', content: '- crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xFF];' },
      { type: 'add', content: '+ crc = (crc >>> 8) + crcTable[(crc ^ byte) & 0xFF];' }
    ],
    sanitizedLog: [
      '[ILLUSTRATIVE SANITIZED LOG]',
      'FAIL checksum unit suite — expected checksum value did not match observed output',
      'Process completed with exit code 1.'
    ],
    releaseDecision: 'REVIEW_REQUIRED',
    decisionBadgeLabel: 'ILLUSTRATIVE · REVIEW REQUIRED',
    decisionExplanation: 'Illustrative scenario — decision details not supplied.'
  }
};

export const ENGINEERING_PRINCIPLES: EngineeringPrinciple[] = [
  {
    id: 'ai',
    code: '01 — AI ASSISTS',
    title: 'Local Qwen2.5-Coder Investigation',
    summary: 'Local Qwen2.5-Coder supports code investigation and explains relevant changes.',
    detail:
      'Runs through a locally hosted Ollama daemon (127.0.0.1:11434) using sanitized diffs and directional (-) vs (+) line tagging. If Ollama is unavailable, deterministic diagnostics remain usable.'
  },
  {
    id: 'evidence',
    code: '02 — EVIDENCE VALIDATES',
    title: 'Deterministic Diagnostics & Redaction',
    summary: 'Deterministic diagnostics provide structured evidence, relevant failure details and sanitized logs.',
    detail:
      'The 47-rule pattern engine extracts line-level failure evidence after ANSI normalization and multi-pattern secret redaction, never letting an LLM invent diagnostic evidence.'
  },
  {
    id: 'engineer',
    code: '03 — ENGINEERS DECIDE',
    title: 'Human-Controlled Release Gates',
    summary: 'Human engineers review proposed remediation and make release decisions.',
    detail:
      'Releascope never auto-merges or auto-deploys code. Proposed patches are checked in Code Studio and require explicit human approval.'
  }
];
