/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Main Dashboard Page
 * ============================================================================
 *
 * File          : TiicoHomeExt.tsx
 * Location      : client/src/pages/
 * Version       : 0.1.1
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 *
 * DESCRIPTION
 * Main authenticated, read-only EXT monitoring page.
 *
 * OBJECTIVES
 * Provide summary, sanctions, transactions and service monitoring.
 * Present normalized availability states.
 * Integrate automatic and manual data refresh.
 *
 * DEPENDENCIES
 * React, Lucide icons, native Card and EXT data hook.
 *
 * FILES
 * components/tiicohome-ext/ExtUi.tsx
 * components/tiicohome-ext/ExtSummary.tsx
 * components/tiicohome-ext/ExtSanctions.tsx
 * components/tiicohome-ext/ExtOperations.tsx
 * components/tiicohome-ext/ExtServices.tsx
 * hooks/useTiicoHomeExt.ts
 *
 * EXECUTION
 * Intended for registration in the authenticated application router.
 *
 * SUPERVISION
 * Display snapshot availability, freshness and request failures.
 *
 * SECURITY
 * Read-only presentation.
 * No persistent storage of security information.
 * No direct database or infrastructure connections.
 * No modification or enforcement actions.
 *
 * MAINTENANCE
 * Keep status handling aligned with shared EXT contracts.
 * Integrate translations and native navigation separately.
 *
 * HISTORY
 * 0.1.1 - 2026-11-29
 * Separate React components and utility exports.
 * Resolve React Fast Refresh lint violations.
 *
 * 0.1.0 - 2026-11-29 - Initial EXT dashboard page.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { useState } from 'react';

import {
  RefreshCw,
  Shield,
} from 'lucide-react';

import type {
  ExtAvailability,
} from '../../../shared/tiicohome-ext-types';

import {
  useTiicoHomeExt,
} from '../hooks/useTiicoHomeExt';

import {
  ExtNotice,
  ExtStatus,
} from '../components/tiicohome-ext/ExtUi';

import {
  extButtonClass,
  formatExtAge,
  formatExtDate,
  type ExtTone,
} from '../components/tiicohome-ext/extUtils';

import {
  ExtSummary,
} from '../components/tiicohome-ext/ExtSummary';

import {
  ExtSanctions,
} from '../components/tiicohome-ext/ExtSanctions';

import {
  ExtOperations,
} from '../components/tiicohome-ext/ExtOperations';

import {
  ExtServices,
} from '../components/tiicohome-ext/ExtServices';

type ExtTab =
  | 'summary'
  | 'sanctions'
  | 'operations'
  | 'services';

const tabs: {
  id: ExtTab;
  label: string;
}[] = [
  {
    id: 'summary',
    label: 'Summary',
  },
  {
    id: 'sanctions',
    label: 'Sanctions',
  },
  {
    id: 'operations',
    label: 'Transactions',
  },
  {
    id: 'services',
    label: 'Services',
  },
];

const availabilityStates: Record<
  ExtAvailability,
  {
    label: string;
    message: string;
    tone: ExtTone;
  }
> = {
  AVAILABLE: {
    label: 'Available',
    message:
      'Validated collector snapshot available.',
    tone: 'success',
  },

  DISABLED: {
    label: 'Disabled',
    message:
      'The EXT module is disabled in the server configuration.',
    tone: 'neutral',
  },

  MISSING: {
    label: 'Snapshot missing',
    message:
      'The collector snapshot has not been published or is missing.',
    tone: 'warning',
  },

  INVALID: {
    label: 'Invalid snapshot',
    message:
      'The collector snapshot failed validation.',
    tone: 'danger',
  },

  STALE: {
    label: 'Stale snapshot',
    message:
      'The collector snapshot exceeds its maximum allowed age.',
    tone: 'warning',
  },

  UNAVAILABLE: {
    label: 'Unavailable',
    message:
      'The collector snapshot cannot currently be accessed.',
    tone: 'danger',
  },
};

function requestErrorMessage(
  code: string,
): string {
  switch (code) {
    case 'UNAUTHORIZED':
      return 'Your session is no longer valid.';

    case 'AUTH_REQUIRED':
      return 'Dashboard authentication must be enabled.';

    case 'PASSWORD_CHANGE_REQUIRED':
      return 'Change your password before accessing EXT.';

    case 'FORBIDDEN':
      return 'Access to EXT has been denied.';

    case 'TIMEOUT':
      return 'The EXT request exceeded its timeout.';

    case 'NETWORK_ERROR':
      return 'The EXT API could not be reached.';

    default:
      return 'The EXT API returned an unexpected error.';
  }
}

export function TiicoHomeExt() {
  const [tab, setTab] =
    useState<ExtTab>('summary');

  const {
    response,
    loading,
    refreshing,
    error,
    lastFetchedAt,
    refresh,
  } = useTiicoHomeExt();

  const snapshot =
    !error &&
    response?.availability === 'AVAILABLE'
      ? response.snapshot
      : null;

  const availability = response
    ? availabilityStates[response.availability]
    : null;

  return (
    <div className="space-y-6 text-gray-900 dark:text-gray-100">
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <Shield
              className="h-8 w-8 text-primary-600 dark:text-primary-400"
              aria-hidden="true"
            />

            <div>
              <h1 className="text-2xl font-semibold">
                CrowdSec EXT
              </h1>

              <p className="text-sm text-gray-500 dark:text-gray-400">
                External sanctions and enforcement monitoring
              </p>
            </div>
          </div>

          <button
            type="button"
            className={
              extButtonClass +
              ' inline-flex items-center gap-2'
            }
            disabled={loading || refreshing}
            onClick={() => {
              void refresh();
            }}
          >
            <RefreshCw
              aria-hidden="true"
              className={
                'h-4 w-4 ' +
                (
                  refreshing || loading
                    ? 'animate-spin'
                    : ''
                )
              }
            />

            {refreshing
              ? 'Refreshing…'
              : 'Refresh'}
          </button>
        </div>

        <div
          aria-live="polite"
          className="flex flex-wrap items-center gap-3 text-sm"
        >
          <ExtStatus>Read-only</ExtStatus>

          {availability && !error && (
            <ExtStatus tone={availability.tone}>
              {availability.label}
            </ExtStatus>
          )}

          {response?.snapshot_age_seconds !== null &&
            response?.snapshot_age_seconds !== undefined && (
              <span className="text-gray-500">
                Snapshot age at fetch:
                {' '}
                {formatExtAge(
                  response.snapshot_age_seconds,
                )}
              </span>
            )}

          {lastFetchedAt !== null && (
            <span className="text-gray-500">
              Last fetch:
              {' '}
              {formatExtDate(lastFetchedAt)}
            </span>
          )}
        </div>
      </header>

      {loading && (
        <div role="status">
          <ExtNotice title="Loading EXT snapshot">
            Connecting to the authenticated EXT API.
          </ExtNotice>
        </div>
      )}

      {error && (
        <div role="alert">
          <ExtNotice
            title="EXT request failed"
            tone="danger"
          >
            {requestErrorMessage(error)}
          </ExtNotice>
        </div>
      )}

      {!loading &&
        !error &&
        availability &&
        response?.availability !== 'AVAILABLE' && (
          <ExtNotice
            title={availability.label}
            tone={availability.tone}
          >
            {availability.message}
          </ExtNotice>
        )}

      {snapshot && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-500 dark:text-gray-400">
            <span>
              Snapshot:
              {' '}
              {formatExtDate(
                snapshot.timestamp_iso,
              )}
            </span>

            <span>
              Collector {snapshot.version}
              {' · '}
              Schema {snapshot.schema_version}
            </span>
          </div>

          <nav
            aria-label="EXT dashboard sections"
            className="flex flex-wrap gap-1 border-b border-gray-200 dark:border-gray-700"
          >
            {tabs.map(item => (
              <button
                key={item.id}
                type="button"
                aria-pressed={tab === item.id}
                onClick={() => {
                  setTab(item.id);
                }}
                className={
                  'border-b-2 px-4 py-3 text-sm font-medium ' +
                  (
                    tab === item.id
                      ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                      : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
                  )
                }
              >
                {item.label}
              </button>
            ))}
          </nav>

          {tab === 'summary' && (
            <ExtSummary snapshot={snapshot}/>
          )}

          {tab === 'sanctions' && (
            <ExtSanctions
              sanctions={snapshot.sanctions}
            />
          )}

          {tab === 'operations' && (
            <ExtOperations snapshot={snapshot}/>
          )}

          {tab === 'services' && (
            <ExtServices
              services={snapshot.services}
            />
          )}
        </>
      )}

      <footer className="border-t border-gray-200 pt-4 text-xs text-gray-500 dark:border-gray-700 dark:text-gray-400">
        TiicoHome CrowdSec EXT V0.1.0
        {' · '}
        Read-only monitoring
        {' · '}
        Automatic refresh every 60 seconds while enabled
      </footer>
    </div>
  );
}
