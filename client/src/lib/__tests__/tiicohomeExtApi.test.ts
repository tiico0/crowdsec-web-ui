/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Frontend API Tests
 * ============================================================================
 *
 * File          : tiicohomeExtApi.test.ts
 * Location      : client/src/lib/__tests__/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Automated regression tests for the read-only EXT HTTP client.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest and EXT API client.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * pnpm exec vitest run client/src/lib/__tests__/tiicohomeExtApi.test.ts
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Mocked network responses only.
 * No production data or credentials.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Extend tests when API contracts or authentication rules change.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial frontend API tests.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  fetchExtSnapshot,
  isExtApiResponse,
} from '../tiicohomeExtApi';

import {
  sessionFetch,
} from '../sessionFetch';

vi.mock('../sessionFetch', () => ({
  sessionFetch: vi.fn(),
}));

vi.mock('../basePath', () => ({
  apiUrl: (path: string) =>
    `/test-base${path}`,
}));

const mockedFetch =
  vi.mocked(sessionFetch);

const disabledResponse = {
  enabled: false,
  availability: 'DISABLED',
  snapshot_age_seconds: null,
  snapshot_max_age_seconds: 180,
  snapshot: null,
};

function jsonResponse(
  body: unknown,
  status = 200,
): Response {
  return new Response(
    JSON.stringify(body),
    {
      status,
      headers: {
        'Content-Type':
          'application/json',
      },
    },
  );
}

beforeEach(() => {
  mockedFetch.mockReset();
});

describe('EXT frontend API client', () => {
  it('supports the native base path', async () => {
    mockedFetch.mockResolvedValueOnce(
      jsonResponse(disabledResponse),
    );

    await fetchExtSnapshot();

    expect(
      mockedFetch.mock.calls[0][0],
    ).toBe(
      '/test-base/api/tiicohome/ext',
    );
  });

  it('uses a same-origin read-only request', async () => {
    mockedFetch.mockResolvedValueOnce(
      jsonResponse(disabledResponse),
    );

    await fetchExtSnapshot();

    expect(
      mockedFetch.mock.calls[0][1],
    ).toMatchObject({
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
    });
  });

  it('forwards the cancellation signal', async () => {
    const controller =
      new AbortController();

    mockedFetch.mockResolvedValueOnce(
      jsonResponse(disabledResponse),
    );

    await fetchExtSnapshot(
      controller.signal,
    );

    expect(
      mockedFetch.mock.calls[0][1]?.signal,
    ).toBe(controller.signal);
  });

  it('accepts a disabled module response', async () => {
    mockedFetch.mockResolvedValueOnce(
      jsonResponse(disabledResponse),
    );

    expect(
      await fetchExtSnapshot(),
    ).toEqual(disabledResponse);
  });

  it('accepts a missing snapshot response', async () => {
    const missing = {
      ...disabledResponse,
      enabled: true,
      availability: 'MISSING',
    };

    mockedFetch.mockResolvedValueOnce(
      jsonResponse(missing),
    );

    expect(
      await fetchExtSnapshot(),
    ).toEqual(missing);
  });

  it('normalizes HTTP 401', async () => {
    mockedFetch.mockResolvedValueOnce(
      jsonResponse({}, 401),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      status: 401,
    });
  });

  it('normalizes disabled authentication', async () => {
    mockedFetch.mockResolvedValueOnce(
      jsonResponse({
        code: 'EXT_AUTH_REQUIRED',
      }, 403),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'AUTH_REQUIRED',
      status: 403,
    });
  });

  it('normalizes password change restrictions', async () => {
    mockedFetch.mockResolvedValueOnce(
      jsonResponse({
        code: 'PASSWORD_CHANGE_REQUIRED',
      }, 403),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'PASSWORD_CHANGE_REQUIRED',
    });
  });

  it('normalizes invalid configuration', async () => {
    mockedFetch.mockResolvedValueOnce(
      jsonResponse({
        code: 'EXT_CONFIGURATION_INVALID',
      }, 503),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'CONFIGURATION_INVALID',
    });
  });

  it('normalizes server errors', async () => {
    mockedFetch.mockResolvedValueOnce(
      jsonResponse({}, 500),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'SERVER_ERROR',
    });
  });

  it('normalizes network errors', async () => {
    mockedFetch.mockRejectedValueOnce(
      new TypeError('Network failure'),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('preserves request cancellation', async () => {
    const controller =
      new AbortController();

    controller.abort();

    const error =
      new DOMException(
        'Aborted',
        'AbortError',
      );

    mockedFetch.mockRejectedValueOnce(
      error,
    );

    await expect(
      fetchExtSnapshot(
        controller.signal,
      ),
    ).rejects.toBe(error);
  });

  it('rejects an HTML response', async () => {
    mockedFetch.mockResolvedValueOnce(
      new Response(
        '<html>Example</html>',
        {
          headers: {
            'Content-Type':
              'text/html',
          },
        },
      ),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('rejects malformed JSON', async () => {
    mockedFetch.mockResolvedValueOnce(
      new Response(
        '{invalid',
        {
          headers: {
            'Content-Type':
              'application/json',
          },
        },
      ),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('rejects an unknown availability state', () => {
    expect(
      isExtApiResponse({
        ...disabledResponse,
        availability: 'UNKNOWN',
      }),
    ).toBe(false);
  });

  it('rejects an available response without data', () => {
    expect(
      isExtApiResponse({
        ...disabledResponse,
        enabled: true,
        availability: 'AVAILABLE',
        snapshot_age_seconds: 30,
      }),
    ).toBe(false);
  });

  it('rejects inconsistent module activation', () => {
    expect(
      isExtApiResponse({
        ...disabledResponse,
        enabled: true,
      }),
    ).toBe(false);
  });

  it('rejects unexpected data in unavailable responses', () => {
    expect(
      isExtApiResponse({
        ...disabledResponse,
        enabled: true,
        availability: 'STALE',
        snapshot: {},
      }),
    ).toBe(false);
  });
});
