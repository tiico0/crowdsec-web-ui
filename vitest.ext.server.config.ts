/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Backend Qualification Configuration
 * ============================================================================
 *
 * File          : vitest.ext.server.config.ts
 * Location      : Repository root
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Target        : EXT GUI V0.1.0
 * Upstream      : CrowdSec Web UI 2026.11.12
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Dedicated backend test and coverage configuration for EXT.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Run all EXT backend tests.
 * - Measure EXT backend production source coverage.
 * - Enforce dedicated EXT coverage thresholds.
 * - Preserve native upstream coverage configuration.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest and V8 coverage provider.
 * Native backend test setup.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * pnpm exec vitest run --config vitest.ext.server.config.ts
 * pnpm exec vitest run --config vitest.ext.server.config.ts --coverage
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Minimum coverage:
 * Lines       : 90 percent.
 * Statements  : 90 percent.
 * Functions   : 90 percent.
 * Branches    : 80 percent.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic test data only.
 * No production credentials or infrastructure configuration.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep test setup aligned with upstream.
 * Keep EXT coverage separate from upstream coverage.
 * Do not lower thresholds solely to obtain successful CI.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial dedicated backend qualification configuration.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',

    include: [
      'server/tiicohome-ext/**/*.test.ts',
    ],

    setupFiles: [
      './server/__tests__/setup.ts',
    ],

    testTimeout: 30_000,

    coverage: {
      provider: 'v8',

      reporter: [
        'text',
        'lcov',
        'json-summary',
        'html',
      ],

      reportsDirectory: './coverage/ext-server',

      include: [
        'server/tiicohome-ext/**/*.ts',
      ],

      exclude: [
        '**/*.test.ts',
        '**/*.d.ts',
      ],

      thresholds: {
        lines: 90,
        statements: 90,
        functions: 90,
        branches: 80,
      },
    },
  },
});
