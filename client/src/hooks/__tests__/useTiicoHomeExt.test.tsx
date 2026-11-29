/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - React Hook Tests
 * ============================================================================
 *
 * File          : useTiicoHomeExt.test.tsx
 * Location      : client/src/hooks/__tests__/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Verify EXT request lifecycle, polling and error handling.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest.
 * React Testing Library.
 * React and EXT API client.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * pnpm exec vitest run client/src/hooks/__tests__/useTiicoHomeExt.test.tsx
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic API responses only.
 * No network access.
 * No production data.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Extend coverage when polling and authentication behavior evolve.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial React hook lifecycle tests.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

// @vitest-environment jsdom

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

import {
  useTiicoHomeExt,
} from '../useTiicoHomeExt';

import {
  ExtApiError,
  fetchExtSnapshot,
} from '../../lib/tiicohomeExtApi';

import type {
  ExtApiResponse,
} from '../../../../shared/tiicohome-ext-types';

vi.mock(
  '../../lib/tiicohomeExtApi',
  async importOriginal => {
    const original =
      await importOriginal<
        typeof import('../../lib/tiicohomeExtApi')
      >();

    return {
      ...original,
      fetchExtSnapshot: vi.fn(),
    };
  },
);

const mockedFetch =
  vi.mocked(fetchExtSnapshot);

function missing(): ExtApiResponse {
  return {
    enabled: true,
    availability: 'MISSING',
    snapshot_age_seconds: null,
    snapshot_max_age_seconds: 180,
    snapshot: null,
  };
}

function disabled(): ExtApiResponse {
  return {
    ...missing(),
    enabled: false,
    availability: 'DISABLED',
  };
}

beforeEach(() => {
  mockedFetch.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('EXT React data hook', () => {
  it('loads data automatically on mount', async () => {
    mockedFetch.mockResolvedValue(
      missing(),
    );

    const { result } = renderHook(
      () => useTiicoHomeExt(),
    );

    await waitFor(() => {
      expect(
        result.current.loading,
      ).toBe(false);
    });

    expect(
      result.current.response,
    ).toEqual(missing());

    expect(
      mockedFetch,
    ).toHaveBeenCalledTimes(1);
  });

  it('does not request data when disabled', () => {
    const { result } = renderHook(
      () => useTiicoHomeExt({
        enabled: false,
      }),
    );

    expect(
      mockedFetch,
    ).not.toHaveBeenCalled();

    expect(
      result.current.loading,
    ).toBe(false);

    expect(
      result.current.response,
    ).toBeNull();
  });

  it('supports manual refresh', async () => {
    mockedFetch.mockResolvedValue(
      missing(),
    );

    const { result } = renderHook(
      () => useTiicoHomeExt(),
    );

    await waitFor(() => {
      expect(
        result.current.loading,
      ).toBe(false);
    });

    await act(async () => {
      await result.current.refresh();
    });

    expect(
      mockedFetch,
    ).toHaveBeenCalledTimes(2);
  });

  it('prevents overlapping requests', async () => {
    let resolveRequest:
      (value: ExtApiResponse) => void =
      () => {};

    mockedFetch.mockImplementationOnce(
      () => new Promise(resolve => {
        resolveRequest = resolve;
      }),
    );

    const { result } = renderHook(
      () => useTiicoHomeExt(),
    );

    const first =
      result.current.refresh();

    const second =
      result.current.refresh();

    expect(first).toBe(second);

    expect(
      mockedFetch,
    ).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRequest(missing());
      await first;
    });

    expect(
      result.current.loading,
    ).toBe(false);
  });

  it('clears previous data after an error', async () => {
    mockedFetch.mockResolvedValueOnce(
      missing(),
    );

    mockedFetch.mockRejectedValueOnce(
      new ExtApiError(
        'NETWORK_ERROR',
      ),
    );

    const { result } = renderHook(
      () => useTiicoHomeExt(),
    );

    await waitFor(() => {
      expect(
        result.current.response,
      ).not.toBeNull();
    });

    await act(async () => {
      await result.current.refresh();
    });

    expect(
      result.current.response,
    ).toBeNull();

    expect(
      result.current.error,
    ).toBe('NETWORK_ERROR');
  });

  it('refreshes automatically after the interval', async () => {
    vi.useFakeTimers();

    mockedFetch.mockResolvedValue(
      missing(),
    );

    renderHook(
      () => useTiicoHomeExt(),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(
      mockedFetch,
    ).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(
        60_000,
      );
    });

    expect(
      mockedFetch,
    ).toHaveBeenCalledTimes(2);
  });

  it('stops automatic polling when the module is disabled', async () => {
    vi.useFakeTimers();

    mockedFetch.mockResolvedValue(
      disabled(),
    );

    renderHook(
      () => useTiicoHomeExt(),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(
        180_000,
      );
    });

    expect(
      mockedFetch,
    ).toHaveBeenCalledTimes(1);
  });

  it('stops automatic polling after authentication failure', async () => {
    vi.useFakeTimers();

    mockedFetch.mockRejectedValue(
      new ExtApiError(
        'UNAUTHORIZED',
        401,
      ),
    );

    const { result } = renderHook(
      () => useTiicoHomeExt(),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(
        180_000,
      );
    });

    expect(
      mockedFetch,
    ).toHaveBeenCalledTimes(1);

    expect(
      result.current.error,
    ).toBe('UNAUTHORIZED');
  });

  it('cancels pending requests on unmount', () => {
    mockedFetch.mockImplementation(
      () => new Promise(() => {}),
    );

    const { unmount } = renderHook(
      () => useTiicoHomeExt(),
    );

    const signal =
      mockedFetch.mock.calls[0][0];

    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);
  });

  it('cancels a request after its timeout', async () => {
    vi.useFakeTimers();

    mockedFetch.mockImplementation(
      signal =>
        new Promise((_, reject) => {
          signal?.addEventListener(
            'abort',
            () => reject(
              new DOMException(
                'Aborted',
                'AbortError',
              ),
            ),
            { once: true },
          );
        }),
    );

    const { result } = renderHook(
      () => useTiicoHomeExt(),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(
        15_000,
      );
    });

    expect(
      result.current.error,
    ).toBe('TIMEOUT');

    expect(
      result.current.response,
    ).toBeNull();

    expect(
      result.current.loading,
    ).toBe(false);
  });

  it('stops polling after unmount', async () => {
    vi.useFakeTimers();

    mockedFetch.mockResolvedValue(
      missing(),
    );

    const { unmount } = renderHook(
      () => useTiicoHomeExt(),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    unmount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(
        180_000,
      );
    });

    expect(
      mockedFetch,
    ).toHaveBeenCalledTimes(1);
  });
});
