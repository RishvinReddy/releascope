import type { AnalysisRule } from '../analyzer.types.js';
import { DEPENDENCY_RULES } from './dependency.rules.js';
import { TEST_RULES } from './test.rules.js';
import { BUILD_RULES } from './build.rules.js';
import { LINT_RULES } from './lint.rules.js';
import { DOCKER_RULES } from './docker.rules.js';
import { CONFIGURATION_RULES } from './configuration.rules.js';
import { PERMISSION_RULES } from './permission.rules.js';
import { NETWORK_RULES } from './network.rules.js';
import { RESOURCE_RULES } from './resource.rules.js';
import { UNKNOWN_RULES } from './unknown.rules.js';

export const ALL_ANALYSIS_RULES: AnalysisRule[] = [
  ...DEPENDENCY_RULES,
  ...TEST_RULES,
  ...BUILD_RULES,
  ...LINT_RULES,
  ...DOCKER_RULES,
  ...CONFIGURATION_RULES,
  ...PERMISSION_RULES,
  ...NETWORK_RULES,
  ...RESOURCE_RULES,
  ...UNKNOWN_RULES
];

export {
  DEPENDENCY_RULES,
  TEST_RULES,
  BUILD_RULES,
  LINT_RULES,
  DOCKER_RULES,
  CONFIGURATION_RULES,
  PERMISSION_RULES,
  NETWORK_RULES,
  RESOURCE_RULES,
  UNKNOWN_RULES
};
