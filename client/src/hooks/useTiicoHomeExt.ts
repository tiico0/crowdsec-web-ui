/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - React Data Hook
 * ============================================================================
 *
 * File          : useTiicoHomeExt.ts
 * Location      : client/src/hooks/
 * Version       : 0.1.2
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Manage the lifecycle of EXT snapshot requests in React.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Initial snapshot loading.
 * - Automatic refresh every 60 seconds.
 * - Manual refresh.
 * - Request cancellation on component unmount.
 * - Prevention of overlapping requests.
 * - Removal of previous data after request failure.
 * - Stop polling after authentication failures.
 * - Reset data when hook configuration changes.
 * - Avoid synchronous state updates during effect initialization.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * React.
 * EXT frontend API client.
 * Shared EXT contracts.
 * Browser AbortController.
 *
 * FILES
 * ----------------------------------------------------------------------------
 * client/src/lib/tiicohomeExtApi.ts
 * shared/tiicohome-ext-types.ts
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Used by the authenticated EXT page.
 * No polling while the hook is disabled or unmounted.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Exposes loading, refreshing, error and last-fetch states.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * No persistent storage.
 * No direct database access.
 * No direct CrowdSec or RouterOS connections.
 * No enforcement operations.
 * Discard responses belonging to disposed request lifecycles.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep polling behavior compatible with the EXT API.
 * Ensure stale data is cleared after unsuccessful requests.
 * Preserve React lifecycle and authentication safeguards.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.2 - 2026-11-29
 * Enforce timeout independently of request settlement.
 * Allow polling recovery after a blocked promise.
 *
 * 0.1.1 - 2026-11-29
 * Reset state outside effect initialization.
 * Separate initial loading from subsequent refreshes.
 * Resolve react-hooks/set-state-in-effect violation.
 *
 * 0.1.0 - 2026-11-29
 * Initial EXT data lifecycle hook.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  EXT_REFRESH_INTERVAL_MS,
  type ExtApiResponse,
} from '../../../shared/tiicohome-ext-types';

import {
  ExtApiError,
  fetchExtSnapshot,
  type ExtApiErrorCode,
} from '../lib/tiicohomeExtApi';

import { awaitExtAbortable } from '../lib/extAbortable';

const REQUEST_TIMEOUT_MS = 15_000;

export type ExtHookErrorCode =
  | ExtApiErrorCode
  | 'TIMEOUT';

export interface ExtHookState {
  response: ExtApiResponse | null;
  loading: boolean;
  refreshing: boolean;
  error: ExtHookErrorCode | null;
  lastFetchedAt: number | null;
}

export interface ExtHookResult
  extends ExtHookState {
  refresh: () => Promise<void>;
}

export interface ExtHookOptions {
  enabled?: boolean;
  refreshIntervalMs?: number;
}

interface ExtHookConfiguration {
  enabled: boolean;
  interval: number;
}

function initialState(
  enabled: boolean,
): ExtHookState {
  return {
    response: null,
    loading: enabled,
    refreshing: false,
    error: null,
    lastFetchedAt: null,
  };
}

const AUTH_ERRORS:
  readonly ExtHookErrorCode[] = [
    'UNAUTHORIZED',
    'AUTH_REQUIRED',
    'PASSWORD_CHANGE_REQUIRED',
    'FORBIDDEN',
  ];

export function useTiicoHomeExt(
  options: ExtHookOptions = {},
): ExtHookResult {
  const {
    enabled = true,
    refreshIntervalMs =
      EXT_REFRESH_INTERVAL_MS,
  } = options;

  const interval =
    Number.isFinite(refreshIntervalMs) &&
    refreshIntervalMs >= 1000
      ? refreshIntervalMs
      : EXT_REFRESH_INTERVAL_MS;

  const [configuration, setConfiguration] =
    useState<ExtHookConfiguration>(
      () => ({
        enabled,
        interval,
      }),
    );

  const [state, setState] =
    useState<ExtHookState>(
      () => initialState(enabled),
    );

  /*
   * Reset state when the effective hook configuration
   * changes, before committing the new render.
   *
   * This conditional render-time adjustment avoids
   * resetting state synchronously inside useEffect.
   */
  const configurationChanged =
    configuration.enabled !== enabled ||
    configuration.interval !== interval;

  if (configurationChanged) {
    setConfiguration({
      enabled,
      interval,
    });

    setState(
      initialState(enabled),
    );
  }

  const refreshRef = useRef<
    () => Promise<void>
  >(async () => {});

  const refresh = useCallback(
    () => refreshRef.current(),
    [],
  );

  useEffect(() => {
    let disposed = false;

    let blocked = false;

    let timer:
      ReturnType<typeof setTimeout> |
      undefined;

    let requestTimeout:
      ReturnType<typeof setTimeout> |
      undefined;

    let controller:
      AbortController |
      null = null;

    let inFlight:
      Promise<void> |
      null = null;

    function clearPollingTimer(): void {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
    }

    function clearRequestTimer(): void {
      if (requestTimeout !== undefined) {
        clearTimeout(requestTimeout);
        requestTimeout = undefined;
      }
    }

    function schedule(): void {
      clearPollingTimer();

      if (
        disposed ||
        blocked ||
        !enabled
      ) {
        return;
      }

      timer = setTimeout(
        () => {
          void run();
        },
        interval,
      );
    }

    async function execute(
      initial = false,
    ): Promise<void> {
      const requestController =
        new AbortController();

      controller = requestController;

      let timedOut = false;

      requestTimeout = setTimeout(
        () => {
          timedOut = true;
          requestController.abort();
        },
        REQUEST_TIMEOUT_MS,
      );

      /*
       * Initial loading state has already been
       * established during rendering.
       *
       * Only subsequent polling or manual refreshes
       * require a refreshing-state transition.
       */
      if (!initial) {
        setState(previous => ({
          ...previous,
          refreshing: true,
          error: null,
        }));
      }

      try {
        const response =
          await awaitExtAbortable(
            fetchExtSnapshot(
              requestController.signal,
            ),
            requestController.signal,
          );

        if (
          disposed ||
          requestController.signal.aborted
        ) {
          if (!disposed && timedOut) {
            setState({
              response: null,
              loading: false,
              refreshing: false,
              error: 'TIMEOUT',
              lastFetchedAt: null,
            });
          }

          return;
        }

        if (!response.enabled) {
          blocked = true;
        }

        setState({
          response,
          loading: false,
          refreshing: false,
          error: null,
          lastFetchedAt: Date.now(),
        });
      } catch (error) {
        if (disposed) {
          return;
        }

        const code: ExtHookErrorCode =
          timedOut
            ? 'TIMEOUT'
            : error instanceof ExtApiError
              ? error.code
              : 'NETWORK_ERROR';

        if (AUTH_ERRORS.includes(code)) {
          blocked = true;
        }

        setState({
          response: null,
          loading: false,
          refreshing: false,
          error: code,
          lastFetchedAt: null,
        });
      } finally {
        clearRequestTimer();

        if (
          controller === requestController
        ) {
          controller = null;
        }
      }
    }

    function run(
      manual = false,
      initial = false,
    ): Promise<void> {
      if (
        disposed ||
        !enabled ||
        (blocked && !manual)
      ) {
        return Promise.resolve();
      }

      if (inFlight) {
        return inFlight;
      }

      clearPollingTimer();

      if (manual) {
        blocked = false;
      }

      inFlight = execute(initial).finally(
        () => {
          inFlight = null;
          schedule();
        },
      );

      return inFlight;
    }

    refreshRef.current =
      () => run(true);

    /*
     * Start the first request without a synchronous
     * state reset or refreshing-state update.
     */
    if (enabled) {
      void run(false, true);
    }

    return () => {
      disposed = true;

      clearPollingTimer();
      clearRequestTimer();

      controller?.abort();

      refreshRef.current =
        async () => {};
    };
  }, [enabled, interval]);

  return {
    ...(
      configurationChanged || !enabled
        ? initialState(enabled)
        : state
    ),
    refresh,
  };
}
