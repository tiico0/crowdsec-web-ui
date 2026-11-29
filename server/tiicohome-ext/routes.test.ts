/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - API Route Tests
 * ============================================================================
 *
 * File          : routes.test.ts
 * Location      : server/tiicohome-ext/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Automated HTTP route tests using an isolated Hono application
 * and simulated native authentication middleware.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Verify mandatory authentication.
 * - Verify propagation of native authentication errors.
 * - Verify read-only access.
 * - Verify application base path handling.
 * - Verify disabled and unavailable module behavior.
 * - Verify cache restrictions and unsupported HTTP methods.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest.
 * Hono.
 * EXT API route registration.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * pnpm exec vitest run server/tiicohome-ext/routes.test.ts
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Individual HTTP response and authentication assertions.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic authentication states only.
 * Temporary test directories.
 * No external network access.
 * No production credentials or infrastructure configuration.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Review tests when upstream authentication behavior evolves.
 * Complement mocked authentication with full application tests.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial API route regression tests.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { Hono } from 'hono';

import type {
  Context,
  Next,
} from 'hono';

import {
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';

import { tmpdir } from 'node:os';

import { join } from 'node:path';

import {
  EXT_API_PATH,
  registerExtRoutes,
} from './routes';

type AuthState =
  | 'admin'
  | 'read-only'
  | 'unauthenticated'
  | 'password-change-required';

interface TestOptions {
  authenticationEnabled?: boolean;
  authState?: AuthState;
  basePath?: string;
  env?: NodeJS.ProcessEnv;
}

function createTestApp(
  options: TestOptions = {},
) {
  const app = new Hono();

  const {
    authenticationEnabled = true,
    authState = 'admin',
    basePath = '',
    env = {},
  } = options;

  const ensureAuth = vi.fn(
    async (
      context: Context,
      next: Next,
    ): Promise<Response | void> => {
      if (authState === 'unauthenticated') {
        return context.json(
          { error: 'Unauthorized' },
          401,
        );
      }

      if (
        authState ===
        'password-change-required'
      ) {
        return context.json(
          {
            error: 'Change your password to continue',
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
      enabled: authenticationEnabled,
      ensureAuth,
    },
    env,
  });

  /*
   * Simulate the main application remaining
   * operational independently of the EXT module.
   */
  app.get(
    '/api/health',
    context =>
      context.json({ status: 'ok' }),
  );

  return {
    app,
    ensureAuth,
    url: `${basePath}${EXT_API_PATH}`,
  };
}

describe('EXT authenticated API routes', () => {
  let directory: string;
  let snapshotFile: string;

  beforeEach(async () => {
    directory = await mkdtemp(
      join(tmpdir(), 'ext-routes-test-'),
    );

    snapshotFile = join(
      directory,
      'snapshot.json',
    );
  });

  afterEach(async () => {
    vi.restoreAllMocks();

    await rm(directory, {
      recursive: true,
      force: true,
    });
  });

  it('rejects access when authentication is disabled', async () => {
    const {
      app,
      url,
      ensureAuth,
    } = createTestApp({
      authenticationEnabled: false,
    });

    const response =
      await app.request(url);

    expect(response.status).toBe(403);

    expect(
      await response.json(),
    ).toMatchObject({
      code: 'EXT_AUTH_REQUIRED',
    });

    expect(
      ensureAuth,
    ).not.toHaveBeenCalled();
  });

  it('rejects requests without a valid session', async () => {
    const {
      app,
      url,
      ensureAuth,
    } = createTestApp({
      authState: 'unauthenticated',
    });

    const response =
      await app.request(url);

    expect(response.status).toBe(401);

    expect(
      ensureAuth,
    ).toHaveBeenCalledTimes(1);
  });

  it('preserves mandatory password change restrictions', async () => {
    const {
      app,
      url,
    } = createTestApp({
      authState: 'password-change-required',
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

  it.each([
    'admin',
    'read-only',
  ] as const)(
    'allows authenticated %s users to consult EXT',
    async authState => {
      const {
        app,
        url,
      } = createTestApp({
        authState,
      });

      const response =
        await app.request(url);

      expect(response.status).toBe(200);

      expect(
        await response.json(),
      ).toMatchObject({
        enabled: false,
        availability: 'DISABLED',
        snapshot: null,
      });
    },
  );

  it('supports an application base path', async () => {
    const {
      app,
      url,
    } = createTestApp({
      basePath: '/crowdsec',
    });

    const response =
      await app.request(url);

    expect(response.status).toBe(200);

    expect(
      (await app.request(EXT_API_PATH))
        .status,
    ).toBe(404);
  });

  it('disables HTTP caching for successful responses', async () => {
    const {
      app,
      url,
    } = createTestApp();

    const response =
      await app.request(url);

    expect(
      response.headers.get('Cache-Control'),
    ).toContain('no-store');

    expect(
      response.headers.get('Pragma'),
    ).toBe('no-cache');

    expect(
      response.headers.get('Expires'),
    ).toBe('0');
  });

  it('disables HTTP caching for authentication errors', async () => {
    const {
      app,
      url,
    } = createTestApp({
      authState: 'unauthenticated',
    });

    const response =
      await app.request(url);

    expect(response.status).toBe(401);

    expect(
      response.headers.get('Cache-Control'),
    ).toContain('no-store');
  });

  it('returns MISSING for an absent snapshot', async () => {
    const {
      app,
      url,
    } = createTestApp({
      env: {
        TIICOHOME_EXT_ENABLED: 'true',
        TIICOHOME_EXT_SNAPSHOT_FILE:
          snapshotFile,
      },
    });

    const response =
      await app.request(url);

    expect(response.status).toBe(200);

    expect(
      await response.json(),
    ).toMatchObject({
      enabled: true,
      availability: 'MISSING',
      snapshot: null,
    });
  });

  it('returns INVALID for malformed JSON', async () => {
    await writeFile(
      snapshotFile,
      '{invalid',
    );

    const {
      app,
      url,
    } = createTestApp({
      env: {
        TIICOHOME_EXT_ENABLED: 'true',
        TIICOHOME_EXT_SNAPSHOT_FILE:
          snapshotFile,
      },
    });

    const response =
      await app.request(url);

    expect(response.status).toBe(200);

    expect(
      await response.json(),
    ).toMatchObject({
      availability: 'INVALID',
      snapshot: null,
    });
  });

  it('isolates invalid module configuration', async () => {
    vi.spyOn(
      console,
      'warn',
    ).mockImplementation(() => {});

    const {
      app,
      url,
    } = createTestApp({
      env: {
        TIICOHOME_EXT_ENABLED: 'true',
        TIICOHOME_EXT_SNAPSHOT_FILE:
          'relative-path.json',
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

    const health =
      await app.request('/api/health');

    expect(health.status).toBe(200);
  });

  it('does not disclose configuration errors before authentication', async () => {
    vi.spyOn(
      console,
      'warn',
    ).mockImplementation(() => {});

    const {
      app,
      url,
    } = createTestApp({
      authState: 'unauthenticated',
      env: {
        TIICOHOME_EXT_ENABLED: 'invalid',
      },
    });

    const response =
      await app.request(url);

    expect(response.status).toBe(401);
  });

  it('does not disclose private filesystem paths', async () => {
    const {
      app,
      url,
    } = createTestApp({
      env: {
        TIICOHOME_EXT_ENABLED: 'true',
        TIICOHOME_EXT_SNAPSHOT_FILE:
          snapshotFile,
      },
    });

    const response =
      await app.request(url);

    const body =
      await response.text();

    expect(body).not.toContain(
      snapshotFile,
    );
  });

  it.each([
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
  ])(
    'rejects unsupported method %s',
    async method => {
      const {
        app,
        url,
      } = createTestApp();

      const response =
        await app.request(url, {
          method,
        });

      expect(response.status).toBe(405);

      expect(
        response.headers.get('Allow'),
      ).toBe('GET, HEAD');
    },
  );

  it('requires authentication for HEAD requests', async () => {
    const {
      app,
      url,
    } = createTestApp({
      authState: 'unauthenticated',
    });

    const response =
      await app.request(url, {
        method: 'HEAD',
      });

    expect(response.status).toBe(401);

    expect(
      await response.text(),
    ).toBe('');
  });
});
