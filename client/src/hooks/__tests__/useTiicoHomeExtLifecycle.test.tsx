/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Data Hook Lifecycle Tests
 * ============================================================================
 *
 * File          : useTiicoHomeExtLifecycle.test.tsx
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
 * Extend EXT data hook qualification with lifecycle edge cases.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Verify React StrictMode effect replay.
 * - Verify configuration changes during pending requests.
 * - Reject obsolete and late responses.
 * - Verify recovery after temporary network failures.
 * - Preserve request cancellation and polling safeguards.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * React, Testing Library, Vitest.
 * EXT API client and shared data contracts.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Run with vitest.client.config.ts.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Validate request lifecycle, cancellation and state transitions.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic responses only.
 * No production data, credentials or network access.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep timeout and refresh assumptions aligned with the data hook.
 * Review React lifecycle behavior after dependency updates.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.2 - 2026-11-29
 * Assert timeout before pending promise settlement.
 *
 * 0.1.1 - 2026-11-29
 * Correct TypeScript assertion syntax.
 * Preserve all lifecycle test assertions.
 *
 * 0.1.0 - 2026-11-29
 * Initial extended data hook lifecycle qualification.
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

import type {
  ExtApiResponse,
} from '../../../../shared/tiicohome-ext-types';

const mocks = vi.hoisted(() => ({
  fetchExtSnapshot: vi.fn(),
}));

vi.mock('../../lib/tiicohomeExtApi', async importOriginal => {
  const actual =
    await importOriginal<
      typeof import('../../lib/tiicohomeExtApi')
    >();

  return {
    ...actual,
    fetchExtSnapshot: mocks.fetchExtSnapshot,
  };
});

import {
  useTiicoHomeExt,
} from '../useTiicoHomeExt';

const response: ExtApiResponse = {
  enabled: true,
  availability: 'MISSING',
  snapshot_age_seconds: null,
  snapshot_max_age_seconds: 180,
  snapshot: null,
};

function deferredResponse() {
  let resolve!: (value: ExtApiResponse) => void;

  const promise = new Promise<ExtApiResponse>(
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
  const signal =
    mocks.fetchExtSnapshot.mock.calls[index][0];

  return signal as AbortSignal;
}

beforeEach(() => {
  vi.resetAllMocks();

  mocks.fetchExtSnapshot.mockResolvedValue({
    ...response,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('EXT extended data hook lifecycle', () => {
  it('supports React StrictMode lifecycle replay', async () => {
    const first = deferredResponse();
    const second = deferredResponse();

    mocks.fetchExtSnapshot
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const { result } = renderHook(
      () => useTiicoHomeExt(),
      {
        reactStrictMode: true,
      },
    );

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(2);

    expect(requestSignal(0).aborted).toBe(true);
    expect(requestSignal(1).aborted).toBe(false);

    await act(async () => {
      second.resolve({
        ...response,
        snapshot_max_age_seconds: 180,
      });
    });

    expect(result.current.loading).toBe(false);

    expect(
      result.current.response?.snapshot_max_age_seconds,
    ).toBe(180);

    await act(async () => {
      first.resolve({
        ...response,
        snapshot_max_age_seconds: 300,
      });
    });

    expect(
      result.current.response?.snapshot_max_age_seconds,
    ).toBe(180);
  });

  it('cancels pending requests when disabled', async () => {
    const pending = deferredResponse();

    mocks.fetchExtSnapshot.mockReturnValue(
      pending.promise,
    );

    const { result, rerender } = renderHook(
      ({ enabled }) => useTiicoHomeExt({
        enabled,
      }),
      {
        initialProps: {
          enabled: true,
        },
      },
    );

    const signal = requestSignal();

    rerender({
      enabled: false,
    });

    expect(signal.aborted).toBe(true);
    expect(result.current.response).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.refreshing).toBe(false);

    await act(async () => {
      pending.resolve({
        ...response,
      });
    });

    expect(result.current.response).toBeNull();

    await act(async () => {
      await result.current.refresh();
    });

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(1);
  });

  it('loads a new snapshot after reactivation', async () => {
    const { result, rerender } = renderHook(
      ({ enabled }) => useTiicoHomeExt({
        enabled,
      }),
      {
        initialProps: {
          enabled: false,
        },
      },
    );

    expect(result.current.response).toBeNull();

    expect(
      mocks.fetchExtSnapshot,
    ).not.toHaveBeenCalled();

    rerender({
      enabled: true,
    });

    await waitFor(() => {
      expect(result.current.response).toEqual(
        response,
      );
    });

    rerender({
      enabled: false,
    });

    expect(result.current.response).toBeNull();

    rerender({
      enabled: true,
    });

    await waitFor(() => {
      expect(result.current.response).toEqual(
        response,
      );
    });

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(2);
  });

  it('discards responses from a previous polling configuration', async () => {
    const first = deferredResponse();
    const second = deferredResponse();

    mocks.fetchExtSnapshot
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const { result, rerender } = renderHook(
      ({ interval }) => useTiicoHomeExt({
        refreshIntervalMs: interval,
      }),
      {
        initialProps: {
          interval: 60000,
        },
      },
    );

    const signal = requestSignal();

    rerender({
      interval: 30000,
    });

    expect(signal.aborted).toBe(true);
    expect(result.current.response).toBeNull();
    expect(result.current.loading).toBe(true);

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(2);

    await act(async () => {
      second.resolve({
        ...response,
        snapshot_max_age_seconds: 180,
      });
    });

    await act(async () => {
      first.resolve({
        ...response,
        snapshot_max_age_seconds: 300,
      });
    });

    expect(
      result.current.response?.snapshot_max_age_seconds,
    ).toBe(180);
  });

  it('uses the new polling interval after configuration changes', async () => {
    vi.useFakeTimers();

    const { rerender } = renderHook(
      ({ interval }) => useTiicoHomeExt({
        refreshIntervalMs: interval,
      }),
      {
        initialProps: {
          interval: 60000,
        },
      },
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(1);

    rerender({
      interval: 30000,
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(2);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(29999);
    });

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(2);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(3);
  });

  it('falls back to the default interval for invalid values', async () => {
    vi.useFakeTimers();

    renderHook(
      () => useTiicoHomeExt({
        refreshIntervalMs: 0,
      }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(59999);
    });

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(2);
  });

  it('rejects a successful response received after timeout', async () => {
    vi.useFakeTimers();

    const pending = deferredResponse();

    mocks.fetchExtSnapshot.mockReturnValue(
      pending.promise,
    );

    const { result } = renderHook(
      () => useTiicoHomeExt(),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });

    expect(requestSignal().aborted).toBe(true);
    expect(result.current.response).toBeNull();
    expect(result.current.error).toBe('TIMEOUT');
    expect(result.current.loading).toBe(false);
    expect(result.current.refreshing).toBe(false);
    expect(result.current.lastFetchedAt).toBeNull();

    await act(async () => {
      pending.resolve({
        ...response,
      });
    });

    expect(result.current.response).toBeNull();
    expect(result.current.error).toBe('TIMEOUT');
    expect(result.current.loading).toBe(false);
    expect(result.current.refreshing).toBe(false);
    expect(result.current.lastFetchedAt).toBeNull();
  });

  it('recovers automatically after a temporary network failure', async () => {
    vi.useFakeTimers();

    mocks.fetchExtSnapshot
      .mockRejectedValueOnce(
        new TypeError('Synthetic network failure'),
      )
      .mockResolvedValueOnce({
        ...response,
      });

    const { result } = renderHook(
      () => useTiicoHomeExt(),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.error).toBe(
      'NETWORK_ERROR',
    );

    expect(result.current.response).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.response).toEqual(
      response,
    );

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(2);
  });

  it('recovers after a successful manual refresh', async () => {
    mocks.fetchExtSnapshot
      .mockRejectedValueOnce(
        new TypeError('Synthetic network failure'),
      )
      .mockResolvedValueOnce({
        ...response,
      });

    const { result } = renderHook(
      () => useTiicoHomeExt(),
    );

    await waitFor(() => {
      expect(result.current.error).toBe(
        'NETWORK_ERROR',
      );
    });

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.response).toEqual(
      response,
    );

    expect(result.current.lastFetchedAt)
      .not.toBeNull();
  });
});
