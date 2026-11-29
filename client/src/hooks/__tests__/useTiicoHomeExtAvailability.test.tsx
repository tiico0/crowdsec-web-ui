/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Availability Hook Tests
 * ============================================================================
 *
 * File          : useTiicoHomeExtAvailability.test.tsx
 * Location      : client/src/hooks/__tests__/
 * Version       : 0.1.2
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec EXT GUI qualification
 * Target        : V0.1.0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Validate authenticated EXT feature discovery and request lifecycle.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Verify authenticated feature discovery.
 * - Prevent requests without valid authentication.
 * - Validate HTTP and JSON error handling.
 * - Verify timeout and request cancellation.
 * - Prevent reuse of previous user availability state.
 * - Preserve native base path and sessionFetch integration.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * React, Testing Library, Vitest.
 * Native AuthContext and sessionFetch mocks.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Run with the native client Vitest configuration.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Validate loading, enabled, disabled and unavailable states.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic users and HTTP responses only.
 * No credentials, network access or production snapshots.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep test cases aligned with native authentication lifecycle.
 * Review cancellation behavior after React upgrades.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.2 - 2026-11-29
 * Assert timeout before pending promise settlement.
 *
 * 0.1.1 - 2026-11-29
 * Use native Testing Library root StrictMode configuration.
 * Preserve lifecycle replay and cancellation assertions.
 *
 * 0.1.0 - 2026-11-29
 * Initial availability hook qualification.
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

import {
  act,
  cleanup,
  renderHook,
  waitFor,
} from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  sessionFetch: vi.fn(),
  apiUrl: vi.fn(),
}));

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: mocks.useAuth,
}));

vi.mock('../../lib/sessionFetch', () => ({
  sessionFetch: mocks.sessionFetch,
}));

vi.mock('../../lib/basePath', () => ({
  apiUrl: mocks.apiUrl,
}));

import {
  useTiicoHomeExtAvailability,
} from '../useTiicoHomeExtAvailability';

const authenticatedUser = {
  authEnabled: true,
  authenticated: true,
  loading: false,
  setupRequired: false,
  passwordChangeRequired: false,
  user: {
    userId: 101,
    username: 'qualification-user',
  },
};

function jsonResponse(
  payload: unknown,
  status = 200,
): Response {
  return new Response(
    JSON.stringify(payload),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
      },
    },
  );
}

function deferredResponse() {
  let resolve!: (value: Response) => void;

  const promise = new Promise<Response>(
    complete => {
      resolve = complete;
    },
  );

  return {
    promise,
    resolve,
  };
}

function requestSignal(index = 0): AbortSignal {
  const options =
    mocks.sessionFetch.mock.calls[index][1] as RequestInit;

  if (!options.signal) {
    throw new Error('Missing request signal');
  }

  return options.signal;
}

beforeEach(() => {
  vi.resetAllMocks();

  mocks.useAuth.mockReturnValue(
    authenticatedUser,
  );

  mocks.apiUrl.mockImplementation(
    (path: string) => path,
  );

  mocks.sessionFetch.mockResolvedValue(
    jsonResponse({ enabled: true }),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('EXT availability authentication guards', () => {
  it.each([
    {
      name: 'authentication disabled',
      overrides: {
        authEnabled: false,
      },
    },
    {
      name: 'unauthenticated session',
      overrides: {
        authenticated: false,
      },
    },
    {
      name: 'authentication loading',
      overrides: {
        loading: true,
      },
    },
    {
      name: 'initial setup required',
      overrides: {
        setupRequired: true,
      },
    },
    {
      name: 'password change required',
      overrides: {
        passwordChangeRequired: true,
      },
    },
    {
      name: 'missing authenticated user',
      overrides: {
        user: null,
      },
    },
  ])(
    'does not request status: $name',
    ({ overrides }) => {
      mocks.useAuth.mockReturnValue({
        ...authenticatedUser,
        ...overrides,
      });

      const { result } = renderHook(
        () => useTiicoHomeExtAvailability(),
      );

      expect(result.current).toBe('disabled');

      expect(
        mocks.sessionFetch,
      ).not.toHaveBeenCalled();
    },
  );

  it('discovers EXT for an authenticated user', async () => {
    const pending = deferredResponse();

    mocks.sessionFetch.mockReturnValue(
      pending.promise,
    );

    const { result } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    expect(result.current).toBe('loading');

    await act(async () => {
      pending.resolve(
        jsonResponse({ enabled: true }),
      );
    });

    expect(result.current).toBe('enabled');

    expect(
      mocks.sessionFetch,
    ).toHaveBeenCalledTimes(1);
  });

  it('reports an explicitly disabled module', async () => {
    mocks.sessionFetch.mockResolvedValue(
      jsonResponse({ enabled: false }),
    );

    const { result } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    await waitFor(() => {
      expect(result.current).toBe('disabled');
    });
  });

  it('uses native base path and read-only HTTP options', async () => {
    mocks.apiUrl.mockImplementation(
      (path: string) => `/example${path}`,
    );

    const { result } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    await waitFor(() => {
      expect(result.current).toBe('enabled');
    });

    expect(mocks.apiUrl).toHaveBeenCalledWith(
      '/api/tiicohome/ext/status',
    );

    expect(mocks.sessionFetch).toHaveBeenCalledWith(
      '/example/api/tiicohome/ext/status',
      expect.objectContaining({
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        headers: {
          Accept: 'application/json',
        },
      }),
    );

    expect(requestSignal()).toBeDefined();
  });
});

describe('EXT availability error handling', () => {
  it.each([
    401,
    403,
    404,
    500,
    503,
  ])(
    'fails closed after HTTP %d',
    async status => {
      mocks.sessionFetch.mockResolvedValue(
        jsonResponse({ error: 'Synthetic error' }, status),
      );

      const { result } = renderHook(
        () => useTiicoHomeExtAvailability(),
      );

      await waitFor(() => {
        expect(result.current).toBe('unavailable');
      });
    },
  );

  it('fails closed after a network error', async () => {
    mocks.sessionFetch.mockRejectedValue(
      new TypeError('Synthetic network error'),
    );

    const { result } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    await waitFor(() => {
      expect(result.current).toBe('unavailable');
    });
  });

  it('rejects an HTML response', async () => {
    mocks.sessionFetch.mockResolvedValue(
      new Response('<html>Qualification</html>', {
        headers: {
          'Content-Type': 'text/html',
        },
      }),
    );

    const { result } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    await waitFor(() => {
      expect(result.current).toBe('unavailable');
    });
  });

  it('rejects malformed JSON', async () => {
    mocks.sessionFetch.mockResolvedValue(
      new Response('{"enabled":', {
        headers: {
          'Content-Type': 'application/json',
        },
      }),
    );

    const { result } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    await waitFor(() => {
      expect(result.current).toBe('unavailable');
    });
  });

  it.each([
    { payload: null },
    { payload: [] },
    { payload: {} },
    { payload: true },
    { payload: { enabled: 'true' } },
    { payload: { enabled: 1 } },
    { payload: { enabled: null } },
  ])(
    'rejects invalid status payload $payload',
    async ({ payload }) => {
      mocks.sessionFetch.mockResolvedValue(
        jsonResponse(payload),
      );

      const { result } = renderHook(
        () => useTiicoHomeExtAvailability(),
      );

      await waitFor(() => {
        expect(result.current).toBe('unavailable');
      });
    },
  );
});

describe('EXT availability request lifecycle', () => {
  it('starts discovery after authentication becomes available', async () => {
    mocks.useAuth.mockReturnValue({
      ...authenticatedUser,
      authenticated: false,
      user: null,
    });

    const { result, rerender } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    expect(result.current).toBe('disabled');

    mocks.useAuth.mockReturnValue(
      authenticatedUser,
    );

    rerender();

    await waitFor(() => {
      expect(result.current).toBe('enabled');
    });

    expect(
      mocks.sessionFetch,
    ).toHaveBeenCalledTimes(1);
  });

  it('does not repeat discovery for the same user', async () => {
    const { result, rerender } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    await waitFor(() => {
      expect(result.current).toBe('enabled');
    });

    mocks.useAuth.mockReturnValue({
      ...authenticatedUser,
      user: {
        ...authenticatedUser.user,
      },
    });

    rerender();

    expect(result.current).toBe('enabled');

    expect(
      mocks.sessionFetch,
    ).toHaveBeenCalledTimes(1);
  });

  it('immediately hides EXT after logout', async () => {
    const { result, rerender } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    await waitFor(() => {
      expect(result.current).toBe('enabled');
    });

    mocks.useAuth.mockReturnValue({
      ...authenticatedUser,
      authenticated: false,
      user: null,
    });

    rerender();

    expect(result.current).toBe('disabled');

    expect(
      mocks.sessionFetch,
    ).toHaveBeenCalledTimes(1);
  });

  it('cancels pending discovery after logout', async () => {
    const pending = deferredResponse();

    mocks.sessionFetch.mockReturnValue(
      pending.promise,
    );

    const { result, rerender } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    const signal = requestSignal();

    mocks.useAuth.mockReturnValue({
      ...authenticatedUser,
      authenticated: false,
      user: null,
    });

    rerender();

    expect(signal.aborted).toBe(true);
    expect(result.current).toBe('disabled');

    await act(async () => {
      pending.resolve(
        jsonResponse({ enabled: true }),
      );
    });

    expect(result.current).toBe('disabled');
  });

  it('discards responses belonging to a previous user', async () => {
    const first = deferredResponse();
    const second = deferredResponse();

    mocks.sessionFetch
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const { result, rerender } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    const firstSignal = requestSignal();

    mocks.useAuth.mockReturnValue({
      ...authenticatedUser,
      user: {
        userId: 102,
        username: 'qualification-reader',
      },
    });

    rerender();

    expect(firstSignal.aborted).toBe(true);
    expect(result.current).toBe('loading');

    expect(
      mocks.sessionFetch,
    ).toHaveBeenCalledTimes(2);

    await act(async () => {
      second.resolve(
        jsonResponse({ enabled: false }),
      );
    });

    expect(result.current).toBe('disabled');

    await act(async () => {
      first.resolve(
        jsonResponse({ enabled: true }),
      );
    });

    expect(result.current).toBe('disabled');
  });

  it('cancels pending discovery on unmount', async () => {
    const pending = deferredResponse();

    mocks.sessionFetch.mockReturnValue(
      pending.promise,
    );

    const { unmount } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    const signal = requestSignal();

    unmount();

    expect(signal.aborted).toBe(true);

    await act(async () => {
      pending.resolve(
        jsonResponse({ enabled: true }),
      );
    });
  });

  it('aborts discovery after the 15-second timeout', async () => {
    vi.useFakeTimers();

    mocks.sessionFetch.mockImplementation(
      (_url: string, options: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          options.signal?.addEventListener(
            'abort',
            () => reject(
              new DOMException('Aborted', 'AbortError'),
            ),
            { once: true },
          );
        }),
    );

    const { result } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    expect(result.current).toBe('loading');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(14999);
    });

    expect(requestSignal().aborted).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });

    expect(requestSignal().aborted).toBe(true);
    expect(result.current).toBe('unavailable');
  });

  it('rejects a successful response arriving after timeout', async () => {
    vi.useFakeTimers();

    const pending = deferredResponse();

    mocks.sessionFetch.mockReturnValue(
      pending.promise,
    );

    const { result } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });

    expect(requestSignal().aborted).toBe(true);
    expect(result.current).toBe('unavailable');

    await act(async () => {
      pending.resolve(
        jsonResponse({ enabled: true }),
      );
    });

    expect(result.current).toBe('unavailable');
  });

  it('does not poll the status endpoint periodically', async () => {
    vi.useFakeTimers();

    const { result } = renderHook(
      () => useTiicoHomeExtAvailability(),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current).toBe('enabled');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300000);
    });

    expect(
      mocks.sessionFetch,
    ).toHaveBeenCalledTimes(1);
  });

  it('supports React StrictMode lifecycle replay', async () => {
    const first = deferredResponse();
    const second = deferredResponse();

    mocks.sessionFetch
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const { result } = renderHook(
      () => useTiicoHomeExtAvailability(),
      {
        reactStrictMode: true,
      },
    );

    expect(
      mocks.sessionFetch,
    ).toHaveBeenCalledTimes(2);

    expect(requestSignal(0).aborted).toBe(true);
    expect(requestSignal(1).aborted).toBe(false);

    await act(async () => {
      second.resolve(
        jsonResponse({ enabled: true }),
      );
    });

    expect(result.current).toBe('enabled');

    await act(async () => {
      first.resolve(
        jsonResponse({ enabled: false }),
      );
    });

    expect(result.current).toBe('enabled');
  });
});
