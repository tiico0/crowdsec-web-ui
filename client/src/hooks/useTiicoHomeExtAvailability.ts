/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Module Availability Hook
 * ============================================================================
 *
 * File          : useTiicoHomeExtAvailability.ts
 * Location      : client/src/hooks/
 * Version       : 0.1.1
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Discover EXT module activation for authenticated navigation.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Hide EXT navigation when disabled.
 * - Prevent access when dashboard authentication is disabled.
 * - Reuse native session management and base path.
 * - Avoid downloading collector snapshots for navigation.
 * - Cancel requests when the authentication context changes.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * React.
 * Native AuthContext.
 * Native sessionFetch and apiUrl.
 * Browser Fetch API and AbortController.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Used by the sidebar and protected EXT route.
 * GET /api/tiicohome/ext/status
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Reports enabled, disabled, loading or unavailable states.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Fail closed.
 * No persistent storage.
 * No direct infrastructure access.
 * Never request status without an authenticated user.
 * Never reuse data from another authentication context.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep status handling synchronized with the backend endpoint.
 * Preserve native session invalidation behavior.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.1 - 2026-11-29
 * Enforce timeout independently of request settlement.
 * Protect both HTTP response and JSON body waits.
 *
 * 0.1.0 - 2026-11-29
 * Initial authenticated feature discovery hook.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  useEffect,
  useState,
} from 'react';

import {
  useAuth,
} from '../contexts/AuthContext';

import {
  apiUrl,
} from '../lib/basePath';

import {
  sessionFetch,
} from '../lib/sessionFetch';

import { awaitExtAbortable } from '../lib/extAbortable';

const EXT_STATUS_PATH =
  '/api/tiicohome/ext/status';

const STATUS_TIMEOUT_MS = 15_000;

export type ExtModuleAvailability =
  | 'loading'
  | 'enabled'
  | 'disabled'
  | 'unavailable';

interface AvailabilityState {
  userId: number | null;
  availability: ExtModuleAvailability;
}

function initialState(
  userId: number | null,
): AvailabilityState {
  return {
    userId,
    availability:
      userId === null
        ? 'disabled'
        : 'loading',
  };
}

export function useTiicoHomeExtAvailability():
  ExtModuleAvailability {
  const {
    authEnabled,
    authenticated,
    loading,
    setupRequired,
    passwordChangeRequired,
    user,
  } = useAuth();

  const userId =
    !loading &&
    authEnabled &&
    authenticated &&
    !setupRequired &&
    !passwordChangeRequired &&
    user
      ? user.userId
      : null;

  const [state, setState] =
    useState<AvailabilityState>(
      () => initialState(userId),
    );

  /*
   * Reset discovery state when the authenticated
   * user changes, outside effect initialization.
   */
  const userChanged =
    state.userId !== userId;

  if (userChanged) {
    setState(initialState(userId));
  }

  useEffect(() => {
    if (userId === null) {
      return;
    }

    let disposed = false;

    const controller =
      new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      STATUS_TIMEOUT_MS,
    );

    async function discover(): Promise<void> {
      try {
        const response =
          await awaitExtAbortable(
            sessionFetch(
            apiUrl(EXT_STATUS_PATH),
            {
              method: 'GET',
              credentials: 'same-origin',
              cache: 'no-store',
              redirect: 'error',
              headers: {
                Accept: 'application/json',
              },
              signal: controller.signal,
            },
            ),
            controller.signal,
          );

        if (!response.ok) {
          throw new Error(
            'EXT status unavailable',
          );
        }

        const contentType =
          response.headers.get(
            'Content-Type',
          ) ?? '';

        if (
          !contentType
            .toLowerCase()
            .includes('application/json')
        ) {
          throw new Error(
            'Invalid EXT status response',
          );
        }

        const payload: unknown =
          await awaitExtAbortable(
            response.json(),
            controller.signal,
          );

        if (
          typeof payload !== 'object' ||
          payload === null ||
          !('enabled' in payload) ||
          typeof payload.enabled !== 'boolean'
        ) {
          throw new Error(
            'Invalid EXT status payload',
          );
        }

        if (
          disposed ||
          controller.signal.aborted
        ) {
          if (!disposed) {
            setState({
              userId,
              availability: 'unavailable',
            });
          }

          return;
        }

        setState({
          userId,
          availability: payload.enabled
            ? 'enabled'
            : 'disabled',
        });
      } catch {
        if (!disposed) {
          setState({
            userId,
            availability: 'unavailable',
          });
        }
      } finally {
        clearTimeout(timeout);
      }
    }

    void discover();

    return () => {
      disposed = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [userId]);

  if (userId === null) {
    return 'disabled';
  }

  if (userChanged) {
    return 'loading';
  }

  return state.availability;
}
