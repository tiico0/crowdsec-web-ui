/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Frontend Qualification Configuration
 * ============================================================================
 *
 * File          : vitest.ext.client.config.ts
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
 * Dedicated frontend test and coverage configuration for EXT.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Run EXT frontend regression tests.
 * - Measure EXT component, hook and API coverage.
 * - Enforce dedicated EXT coverage thresholds.
 * - Preserve native upstream coverage configuration.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest and V8 coverage provider.
 * React and Tailwind Vite plugins.
 * Native frontend test setup.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * pnpm exec vitest run --config vitest.ext.client.config.ts
 * pnpm exec vitest run --config vitest.ext.client.config.ts --coverage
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
 * No production credentials, configuration or network access.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep test setup aligned with upstream.
 * Include new EXT source and test files when required.
 * Do not lower thresholds solely to obtain successful CI.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial dedicated frontend qualification configuration.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import path from 'node:path';

import { defineConfig } from 'vitest/config';

import react from '@vitejs/plugin-react';

import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

  resolve: {
    alias: {
      '@shared': path.resolve(
        import.meta.dirname,
        'shared',
      ),
    },
  },

  test: {
    environment: 'jsdom',

    globals: true,

    include: [
      'client/src/components/tiicohome-ext/**/*.test.ts',
      'client/src/components/tiicohome-ext/**/*.test.tsx',

      'client/src/hooks/__tests__/useTiicoHomeExt*.test.ts',
      'client/src/hooks/__tests__/useTiicoHomeExt*.test.tsx',

      'client/src/lib/__tests__/tiicohomeExtApi*.test.ts',
      'client/src/lib/__tests__/extAbortable.test.ts',

      'client/src/locales/__tests__/tiicohomeExtLocales.test.ts',

      'client/src/pages/**/TiicoHomeExt*.test.tsx',
    ],

    setupFiles: [
      './client/src/test/setup.ts',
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

      reportsDirectory: './coverage/ext-client',

      include: [
        'client/src/components/tiicohome-ext/**/*.{ts,tsx}',

        'client/src/hooks/useTiicoHomeExt*.ts',

        'client/src/lib/tiicohomeExtApi.ts',
        'client/src/lib/extAbortable.ts',

        'client/src/pages/TiicoHomeExt.tsx',
      ],

      exclude: [
        '**/*.test.ts',
        '**/*.test.tsx',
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
