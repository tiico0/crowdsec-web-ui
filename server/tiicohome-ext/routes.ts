/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Authenticated API Routes
 * ============================================================================
 *
 * File          : routes.ts
 * Location      : server/tiicohome-ext/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 * JSON schema   : 1
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Register authenticated, read-only HTTP routes exposing
 * validated EXT collector snapshots.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Reuse native dashboard authentication.
 * - Require authentication even when globally disabled.
 * - Support the configured application base path.
 * - Expose normalized snapshot availability states.
 * - Prevent HTTP caching of security information.
 * - Isolate invalid EXT configuration from the main application.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Hono.
 * Native DashboardAuth interface.
 * EXT configuration and secure snapshot reader.
 *
 * FILES
 * ----------------------------------------------------------------------------
 * config.ts
 * snapshot.ts
 * validator.ts
 * shared/tiicohome-ext-types.ts
 *
 * CONFIGURATION
 * ----------------------------------------------------------------------------
 * TIICOHOME_EXT_ENABLED
 * TIICOHOME_EXT_SNAPSHOT_FILE
 * TIICOHOME_EXT_MAX_AGE_SECONDS
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Registered once during application initialization.
 *
 * GET <basePath>/api/tiicohome/ext
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Normal collector failures are exposed as availability states.
 * Unexpected failures return sanitized HTTP errors.
 * Configuration errors do not stop the main application.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Mandatory native authentication.
 * No authorization bypass when dashboard authentication is disabled.
 * Administrator and read-only users may consult snapshots.
 * No mutation routes.
 * No direct database or RouterOS access.
 * No client-controlled filesystem paths.
 * No disclosure of internal error messages.
 * No HTTP response caching.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Review compatibility when upstream authentication interfaces evolve.
 * Keep route behavior synchronized with shared API contracts.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial authenticated EXT API endpoint.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import type { Hono } from 'hono';

import type { DashboardAuth } from '../app-auth';

import {
  loadExtConfig,
  type ExtModuleConfig,
} from './config';

import {
  readExtSnapshot,
} from './snapshot';

type ExtRouteAuth = Pick<
  DashboardAuth,
  'enabled' | 'ensureAuth'
>;

export interface ExtRouteOptions {
  app: Hono;
  basePath: string;
  auth: ExtRouteAuth;
  env?: NodeJS.ProcessEnv;
}

export const EXT_API_PATH =
  '/api/tiicohome/ext';

export function registerExtRoutes(
  options: ExtRouteOptions,
): void {
  const {
    app,
    basePath,
    auth,
    env = process.env,
  } = options;

  const routePath =
    `${basePath}${EXT_API_PATH}`;

  let config: ExtModuleConfig | null = null;

  try {
    config = loadExtConfig(env);
  } catch {
    console.warn(
      '[CrowdSec EXT] Invalid module configuration.',
    );
  }

  /*
   * Apply cache restrictions to successful responses
   * and authentication or configuration errors.
   */
  app.use(
    routePath,
    async (context, next) => {
      context.header(
        'Cache-Control',
        'private, no-store, max-age=0',
      );

      context.header(
        'Pragma',
        'no-cache',
      );

      context.header(
        'Expires',
        '0',
      );

      await next();

      context.header(
        'Cache-Control',
        'private, no-store, max-age=0',
      );

      context.header(
        'Pragma',
        'no-cache',
      );

      context.header(
        'Expires',
        '0',
      );
    },
  );

  /*
   * Read-only endpoint.
   * Native authentication is mandatory.
   */
  app.get(
    routePath,

    async (context, next) => {
      if (!auth.enabled) {
        return context.json(
          {
            error: 'Authentication required',
            code: 'EXT_AUTH_REQUIRED',
          },
          403,
        );
      }

      return auth.ensureAuth(
        context,
        next,
      );
    },

    async context => {
      if (!config) {
        return context.json(
          {
            error: 'EXT module unavailable',
            code: 'EXT_CONFIGURATION_INVALID',
          },
          503,
        );
      }

      try {
        const result =
          await readExtSnapshot(config);

        return context.json(result);
      } catch {
        console.warn(
          '[CrowdSec EXT] Unexpected snapshot reader failure.',
        );

        return context.json(
          {
            error: 'EXT module unavailable',
            code: 'EXT_INTERNAL_ERROR',
          },
          503,
        );
      }
    },
  );

  /*
   * Explicitly reject unsupported methods.
   * This also prevents the application SPA fallback
   * from handling mutation requests to this endpoint.
   */
  app.all(
    routePath,
    context => {
      context.header('Allow', 'GET, HEAD');

      return context.json(
        {
          error: 'Method not allowed',
          code: 'EXT_METHOD_NOT_ALLOWED',
        },
        405,
      );
    },
  );
}
