/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Backend ESLint Configuration
 * ============================================================================
 *
 * File          : eslint.ext.config.js
 * Location      : Repository root
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Dedicated static analysis configuration for the EXT backend.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Apply ESLint recommended JavaScript rules.
 * - Apply TypeScript ESLint recommended rules.
 * - Cover EXT backend source files and tests.
 * - Preserve the native upstream ESLint configuration.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * ESLint.
 * @eslint/js.
 * typescript-eslint.
 * globals.
 * Existing repository development dependencies only.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * pnpm exec eslint --config eslint.ext.config.js server/tiicohome-ext/
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Report static analysis errors and warnings.
 * Qualification requires zero warnings and zero errors.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Static analysis only.
 * No production configuration or credentials.
 * No network, database or RouterOS access.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep rules aligned with native backend TypeScript conventions.
 * Preserve separation from upstream ESLint configuration.
 * Do not disable rules solely to obtain successful qualification.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial dedicated EXT backend static analysis configuration.
 * Resolve audit finding AUD-08.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import {
  defineConfig,
  globalIgnores,
} from 'eslint/config';

export default defineConfig([
  globalIgnores([
    'dist',
    'coverage',
    'node_modules',
  ]),

  {
    files: [
      'server/tiicohome-ext/**/*.ts',
    ],

    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
    ],

    languageOptions: {
      ecmaVersion: 'latest',

      globals: globals.node,

      parserOptions: {
        sourceType: 'module',
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },

    rules: {
      'no-unused-vars': 'off',

      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          varsIgnorePattern: '^[A-Z_]',
          argsIgnorePattern: '^_',
        },
      ],
    },
  },

  {
    files: [
      'eslint.ext.config.js',
    ],

    extends: [
      js.configs.recommended,
    ],

    languageOptions: {
      ecmaVersion: 'latest',
      globals: globals.node,

      parserOptions: {
        sourceType: 'module',
      },
    },
  },
]);
