/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Authenticated API Routes
 * ============================================================================
 *
 * File          : routes.ts
 * Location      : server/tiicohome-ext/
 * Version       : 0.1.1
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
 * EXT module activation and validated collector snapshots.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Reuse native dashboard authentication.
 * - Require authentication even when globally disabled.
 * - Support the configured application base path.
 * - Expose module activation without reading snapshots.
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
 * GET <basePath>/api/tiicohome/ext/status
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Normal collector failures are exposed as availability states.
 * Unexpected failures return sanitized HTTP errors.
 * Configuration errors do not stop the main application.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Mandatory native authentication on both endpoints.
 * No authorization bypass when authentication is disabled.
 * Administrator and read-only users may consult EXT.
 * No mutation routes.
 * No direct database or RouterOS access.
 * No client-controlled filesystem paths.
 * No disclosure of internal error messages.
 * No HTTP response caching.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Review upstream authentication compatibility.
 * Keep route behavior synchronized with shared API contracts.
 * The status endpoint must never read the snapshot.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.1 - 2026-11-29
 * Add lightweight authenticated module status endpoint.
 * Share authentication and cache protection middleware.
 *
 * 0.1.0 - 2026-11-29
 * Initial authenticated EXT API endpoint.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import type {
  Hono,
  Context,
  Next,
} from 'hono';

import type {
  DashboardAuth,
} from '../app-auth';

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

export const EXT_STATUS_API_PATH =
  `${EXT_API_PATH}/status`;

function setNoCache(
  context: Context,
): void {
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
}

async function noCache(
  context: Context,
  next: Next,
): Promise<void> {
  setNoCache(context);

  await next();

  setNoCache(context);
}

function configurationError(
  context: Context,
) {
  return context.json(
    {
      error: 'EXT module unavailable',
      code: 'EXT_CONFIGURATION_INVALID',
    },
    503,
  );
}

function methodNotAllowed(
  context: Context,
) {
  context.header(
    'Allow',
    'GET, HEAD',
  );

  return context.json(
    {
      error: 'Method not allowed',
      code: 'EXT_METHOD_NOT_ALLOWED',
    },
    405,
  );
}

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

  const statusPath =
    `${basePath}${EXT_STATUS_API_PATH}`;

  let config: ExtModuleConfig | null = null;

  try {
    config = loadExtConfig(env);
  } catch {
    console.warn(
      '[CrowdSec EXT] Invalid module configuration.',
    );
  }

  async function requireAuth(
    context: Context,
    next: Next,
  ) {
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
  }

  /*
   * Cache protection applies to both endpoints,
   * including authentication and configuration errors.
   */
  app.use(routePath, noCache);
  app.use(statusPath, noCache);

  /*
   * Lightweight feature discovery.
   * Does not access the snapshot or filesystem.
   */
  app.get(
    statusPath,
    requireAuth,

    context => {
      if (!config) {
        return configurationError(context);
      }

      return context.json({
        enabled: config.enabled,
      });
    },
  );

  /*
   * Read-only snapshot endpoint.
   */
  app.get(
    routePath,
    requireAuth,

    async context => {
      if (!config) {
        return configurationError(context);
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
   * Prevent unsupported methods from reaching
   * the SPA fallback.
   */
  app.all(
    routePath,
    methodNotAllowed,
  );

  app.all(
    statusPath,
    methodNotAllowed,
  );
}
