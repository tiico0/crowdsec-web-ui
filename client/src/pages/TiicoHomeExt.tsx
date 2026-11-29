/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Main Dashboard Page
 * ============================================================================
 *
 * File          : TiicoHomeExt.tsx
 * Location      : client/src/pages/
 * Version       : 0.1.3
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
 * 0.1.3 - 2026-11-29
 * Align heading hierarchy with native Layout.
 *
 * 0.1.2 - 2026-11-29
 * Integrate native i18n and presentation settings.
 *
 * 0.1.1 - 2026-11-29
 * Separate React components and utility exports.
 * Resolve React Fast Refresh lint violations.
 *
 * 0.1.0 - 2026-11-29 - Initial EXT dashboard page.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { useTiicoHomeExtPresentation } from "../hooks/useTiicoHomeExtPresentation";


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

import { extButtonClass, type ExtTone } from "../components/tiicohome-ext/extUtils";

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
    label: "pages.tiicohomeExt.ui.summary",
  },
  {
    id: 'sanctions',
    label: "pages.tiicohomeExt.ui.sanctions",
  },
  {
    id: 'operations',
    label: "pages.tiicohomeExt.ui.transactions",
  },
  {
    id: 'services',
    label: "pages.tiicohomeExt.ui.services",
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
    label: "pages.tiicohomeExt.ui.available",
    message:
      "pages.tiicohomeExt.ui.validated_collector_snapshot_available",
    tone: 'success',
  },

  DISABLED: {
    label: "pages.tiicohomeExt.ui.disabled",
    message:
      "pages.tiicohomeExt.ui.the_ext_module_is_disabled_in_the_server_configuration",
    tone: 'neutral',
  },

  MISSING: {
    label: "pages.tiicohomeExt.ui.snapshot_missing",
    message:
      "pages.tiicohomeExt.ui.the_collector_snapshot_has_not_been_published_or_is_missing",
    tone: 'warning',
  },

  INVALID: {
    label: "pages.tiicohomeExt.ui.invalid_snapshot",
    message:
      "pages.tiicohomeExt.ui.the_collector_snapshot_failed_validation",
    tone: 'danger',
  },

  STALE: {
    label: "pages.tiicohomeExt.ui.stale_snapshot",
    message:
      "pages.tiicohomeExt.ui.the_collector_snapshot_exceeds_its_maximum_allowed_age",
    tone: 'warning',
  },

  UNAVAILABLE: {
    label: "pages.tiicohomeExt.ui.unavailable",
    message:
      "pages.tiicohomeExt.ui.the_collector_snapshot_cannot_currently_be_accessed",
    tone: 'danger',
  },
};

function requestErrorMessage(
  code: string,
): string {
  switch (code) {
    case 'UNAUTHORIZED':
      return "pages.tiicohomeExt.ui.your_session_is_no_longer_valid";

    case 'AUTH_REQUIRED':
      return "pages.tiicohomeExt.ui.dashboard_authentication_must_be_enabled";

    case 'PASSWORD_CHANGE_REQUIRED':
      return "pages.tiicohomeExt.ui.change_your_password_before_accessing_ext";

    case 'FORBIDDEN':
      return "pages.tiicohomeExt.ui.access_to_ext_has_been_denied";

    case 'TIMEOUT':
      return "pages.tiicohomeExt.ui.the_ext_request_exceeded_its_timeout";

    case 'NETWORK_ERROR':
      return "pages.tiicohomeExt.ui.the_ext_api_could_not_be_reached";

    case 'CONFIGURATION_INVALID':
      return "pages.tiicohomeExt.ui.the_ext_configuration_is_invalid";

    case 'SERVER_ERROR':
      return "pages.tiicohomeExt.ui.the_ext_server_returned_an_error";

    case 'INVALID_RESPONSE':
      return "pages.tiicohomeExt.ui.the_ext_api_returned_an_invalid_response";

    case 'HTTP_ERROR':
      return "pages.tiicohomeExt.ui.the_ext_http_request_failed";

    default:
      return "pages.tiicohomeExt.ui.the_ext_api_returned_an_unexpected_error";
  }
}

export function TiicoHomeExt() {
  const { t, formatExtDate, formatExtAge } = useTiicoHomeExtPresentation();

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
              <h2 className="text-2xl font-semibold">
                CrowdSec EXT
              </h2>

              <p className="text-sm text-gray-500 dark:text-gray-400">
                {t("pages.tiicohomeExt.ui.external_sanctions_and_enforcement_monitoring")}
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
              ? t("pages.tiicohomeExt.ui.refreshing")
              : t("pages.tiicohomeExt.ui.refresh")}
          </button>
        </div>

        <div
          aria-live="polite"
          className="flex flex-wrap items-center gap-3 text-sm"
        >
          <ExtStatus>{t("pages.tiicohomeExt.ui.read_only")}</ExtStatus>

          {availability && !error && (
            <ExtStatus tone={availability.tone}>
              {t(availability.label)}
            </ExtStatus>
          )}

          {response?.snapshot_age_seconds !== null &&
            response?.snapshot_age_seconds !== undefined && (
              <span className="text-gray-500">
                {t("pages.tiicohomeExt.ui.snapshot_age_at_fetch")}
                {' '}
                {formatExtAge(
                  response.snapshot_age_seconds,
                )}
              </span>
            )}

          {lastFetchedAt !== null && (
            <span className="text-gray-500">
              {t("pages.tiicohomeExt.ui.last_fetch")}
              {' '}
              {formatExtDate(lastFetchedAt)}
            </span>
          )}
        </div>
      </header>

      {loading && (
        <div role="status">
          <ExtNotice title={t("pages.tiicohomeExt.ui.loading_ext_snapshot")}>
            {t("pages.tiicohomeExt.ui.connecting_to_the_authenticated_ext_api")}
          </ExtNotice>
        </div>
      )}

      {error && (
        <div role="alert">
          <ExtNotice
            title={t("pages.tiicohomeExt.ui.ext_request_failed")}
            tone="danger"
          >
            {t(requestErrorMessage(error))}
          </ExtNotice>
        </div>
      )}

      {!loading &&
        !error &&
        availability &&
        response?.availability !== 'AVAILABLE' && (
          <ExtNotice
            title={t(availability.label)}
            tone={availability.tone}
          >
            {t(availability.message)}
          </ExtNotice>
        )}

      {snapshot && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-500 dark:text-gray-400">
            <span>
              {t("pages.tiicohomeExt.ui.snapshot")}
              {' '}
              {formatExtDate(
                snapshot.timestamp_iso,
              )}
            </span>

            <span>
              {t("pages.tiicohomeExt.ui.collector")}{' '} {snapshot.version}
              {' · '}
              {t("pages.tiicohomeExt.ui.schema")}{' '} {snapshot.schema_version}
            </span>
          </div>

          <nav
            aria-label={t("pages.tiicohomeExt.ui.ext_dashboard_sections")}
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
                {t(item.label)}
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
        {t("pages.tiicohomeExt.ui.read_only_monitoring")}
        {' · '}
        {t("pages.tiicohomeExt.ui.automatic_refresh_every_60_seconds_while_enabled")}
      </footer>
    </div>
  );
}
