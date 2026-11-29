/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Timeout Recovery Tests
 * ============================================================================
 *
 * File          : useTiicoHomeExtRecovery.test.tsx
 * Location      : client/src/hooks/__tests__/
 * Version       : 0.1.1
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec EXT GUI qualification
 * Target        : V0.1.0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Verify recovery from permanently pending API promises.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Verify automatic polling recovery after timeout.
 * - Verify manual recovery after timeout.
 * - Verify cleanup after component unmount.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * React Testing Library.
 * Vitest fake timers.
 * EXT data hook and abortable promise utility.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Run with vitest.client.config.ts.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Explicit request counts and state transition assertions.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic responses and permanently pending promises.
 * No network, credentials or production infrastructure.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Preserve 15-second timeout and 60-second polling behavior.
 * Never resolve permanently pending requests in recovery tests.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.1 - 2026-11-29
 * Correct TypeScript assertion syntax.
 * Preserve all timeout recovery assertions.
 *
 * 0.1.0 - 2026-11-29
 * Initial permanent promise blockage qualification.
 * Finalize timeout audit findings AUD-12 and AUD-13.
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

const TIMEOUT_MS = 15000;

const REFRESH_MS = 60000;

const response: ExtApiResponse = {
  enabled: true,
  availability: 'MISSING',
  snapshot_age_seconds: null,
  snapshot_max_age_seconds: 180,
  snapshot: null,
};

function permanentlyPending(): Promise<ExtApiResponse> {
  return new Promise<ExtApiResponse>(() => {});
}

function requestSignal(index = 0): AbortSignal {
  const signal =
    mocks.fetchExtSnapshot.mock.calls[index][0];

  return signal as AbortSignal;
}

async function advanceTime(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();

  mocks.fetchExtSnapshot.mockResolvedValue({
    ...response,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('EXT timeout recovery', () => {
  it('resumes polling after a permanently pending request', async () => {
    mocks.fetchExtSnapshot.mockReturnValueOnce(
      permanentlyPending(),
    );

    const { result } = renderHook(
      () => useTiicoHomeExt(),
    );

    expect(result.current.loading).toBe(true);

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(1);

    await advanceTime(TIMEOUT_MS - 1);

    expect(result.current.loading).toBe(true);
    expect(requestSignal().aborted).toBe(false);

    await advanceTime(1);

    expect(requestSignal().aborted).toBe(true);
    expect(result.current.error).toBe('TIMEOUT');
    expect(result.current.response).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.refreshing).toBe(false);
    expect(result.current.lastFetchedAt).toBeNull();

    await advanceTime(REFRESH_MS - 1);

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(1);

    await advanceTime(1);

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(2);

    expect(requestSignal(1).aborted).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.response).toEqual(response);

    expect(result.current.lastFetchedAt)
      .not.toBeNull();

    await advanceTime(REFRESH_MS);

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(3);
  });

  it('allows manual recovery after permanent request blockage', async () => {
    mocks.fetchExtSnapshot.mockReturnValueOnce(
      permanentlyPending(),
    );

    const { result } = renderHook(
      () => useTiicoHomeExt(),
    );

    await advanceTime(TIMEOUT_MS);

    expect(result.current.error).toBe('TIMEOUT');
    expect(requestSignal().aborted).toBe(true);

    await act(async () => {
      await result.current.refresh();
    });

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(2);

    expect(result.current.error).toBeNull();
    expect(result.current.response).toEqual(response);
    expect(result.current.loading).toBe(false);
    expect(result.current.refreshing).toBe(false);

    await advanceTime(REFRESH_MS - 1);

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(2);

    await advanceTime(1);

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(3);
  });

  it('does not resume polling after unmount during a blocked request', async () => {
    mocks.fetchExtSnapshot.mockReturnValueOnce(
      permanentlyPending(),
    );

    const { unmount } = renderHook(
      () => useTiicoHomeExt(),
    );

    const signal = requestSignal();

    expect(signal.aborted).toBe(false);

    unmount();

    expect(signal.aborted).toBe(true);

    await advanceTime(
      TIMEOUT_MS + REFRESH_MS * 3,
    );

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(1);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not resume polling after unmount following timeout', async () => {
    mocks.fetchExtSnapshot.mockReturnValueOnce(
      permanentlyPending(),
    );

    const { result, unmount } = renderHook(
      () => useTiicoHomeExt(),
    );

    await advanceTime(TIMEOUT_MS);

    expect(result.current.error).toBe('TIMEOUT');

    unmount();

    await advanceTime(REFRESH_MS * 3);

    expect(
      mocks.fetchExtSnapshot,
    ).toHaveBeenCalledTimes(1);

    expect(vi.getTimerCount()).toBe(0);
  });
});
