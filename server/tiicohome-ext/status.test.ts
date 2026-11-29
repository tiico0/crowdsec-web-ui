/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Status API Tests
 * ============================================================================
 *
 * File          : status.test.ts
 * Location      : server/tiicohome-ext/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Verify authenticated module activation discovery.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * Test authentication, activation, cache restrictions,
 * base path and snapshot independence.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest, Hono and EXT route registration.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * pnpm exec vitest run server/tiicohome-ext/status.test.ts
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic configuration and authentication only.
 * No production data or external network access.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep tests aligned with the feature discovery contract.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial status endpoint tests.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  Hono,
  type Context,
  type Next,
} from 'hono';

import {
  EXT_STATUS_API_PATH,
  registerExtRoutes,
} from './routes';

import {
  readExtSnapshot,
} from './snapshot';

vi.mock('./snapshot', () => ({
  readExtSnapshot: vi.fn(),
}));

interface TestOptions {
  authEnabled?: boolean;
  authenticated?: boolean;
  passwordChangeRequired?: boolean;
  basePath?: string;
  env?: NodeJS.ProcessEnv;
}

function createTestApp(
  options: TestOptions = {},
) {
  const app = new Hono();

  const {
    authEnabled = true,
    authenticated = true,
    passwordChangeRequired = false,
    basePath = '',
    env = {},
  } = options;

  const ensureAuth = vi.fn(
    async (
      context: Context,
      next: Next,
    ) => {
      if (!authenticated) {
        return context.json(
          { error: 'Unauthorized' },
          401,
        );
      }

      if (passwordChangeRequired) {
        return context.json(
          {
            code: 'PASSWORD_CHANGE_REQUIRED',
          },
          403,
        );
      }

      await next();
    },
  );

  registerExtRoutes({
    app,
    basePath,
    auth: {
      enabled: authEnabled,
      ensureAuth,
    },
    env,
  });

  return {
    app,
    ensureAuth,
    url: `${basePath}${EXT_STATUS_API_PATH}`,
  };
}

const enabledEnv = {
  TIICOHOME_EXT_ENABLED: 'true',
  TIICOHOME_EXT_SNAPSHOT_FILE:
    '/example/nonexistent/snapshot.json',
};

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('EXT module status API', () => {
  it('reports disabled by default', async () => {
    const { app, url } = createTestApp();

    const response =
      await app.request(url);

    expect(response.status).toBe(200);

    expect(
      await response.json(),
    ).toEqual({
      enabled: false,
    });
  });

  it('reports enabled without reading the snapshot', async () => {
    const { app, url } = createTestApp({
      env: enabledEnv,
    });

    const response =
      await app.request(url);

    expect(response.status).toBe(200);

    expect(
      await response.json(),
    ).toEqual({
      enabled: true,
    });

    expect(
      readExtSnapshot,
    ).not.toHaveBeenCalled();
  });

  it('rejects globally disabled authentication', async () => {
    const {
      app,
      url,
      ensureAuth,
    } = createTestApp({
      authEnabled: false,
      env: enabledEnv,
    });

    const response =
      await app.request(url);

    expect(response.status).toBe(403);

    expect(
      ensureAuth,
    ).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated requests', async () => {
    const { app, url } = createTestApp({
      authenticated: false,
      env: enabledEnv,
    });

    expect(
      (await app.request(url)).status,
    ).toBe(401);

    expect(
      readExtSnapshot,
    ).not.toHaveBeenCalled();
  });

  it('preserves password change restrictions', async () => {
    const { app, url } = createTestApp({
      passwordChangeRequired: true,
    });

    const response =
      await app.request(url);

    expect(response.status).toBe(403);

    expect(
      await response.json(),
    ).toMatchObject({
      code: 'PASSWORD_CHANGE_REQUIRED',
    });
  });

  it('supports a configured base path', async () => {
    const { app, url } = createTestApp({
      basePath: '/example',
      env: enabledEnv,
    });

    expect(
      (await app.request(url)).status,
    ).toBe(200);

    expect(
      (
        await app.request(
          EXT_STATUS_API_PATH,
        )
      ).status,
    ).toBe(404);
  });

  it('prevents HTTP caching', async () => {
    const { app, url } = createTestApp();

    const response =
      await app.request(url);

    expect(
      response.headers.get(
        'Cache-Control',
      ),
    ).toContain('no-store');
  });

  it('returns a sanitized configuration error', async () => {
    vi.spyOn(
      console,
      'warn',
    ).mockImplementation(() => {});

    const { app, url } = createTestApp({
      env: {
        TIICOHOME_EXT_ENABLED: 'invalid',
      },
    });

    const response =
      await app.request(url);

    expect(response.status).toBe(503);

    expect(
      await response.json(),
    ).toMatchObject({
      code: 'EXT_CONFIGURATION_INVALID',
    });
  });

  it('rejects mutation requests', async () => {
    const { app, url } = createTestApp();

    const response =
      await app.request(url, {
        method: 'POST',
      });

    expect(response.status).toBe(405);
  });
});
