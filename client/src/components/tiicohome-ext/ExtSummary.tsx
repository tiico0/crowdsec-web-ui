/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Summary Dashboard
 * ============================================================================
 *
 * File          : ExtSummary.tsx
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.2
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 *
 * DESCRIPTION
 * Present EXT synchronization, sanctions and enforcement summary.
 *
 * OBJECTIVES
 * Distinguish historical transactions from current firewall state.
 * Highlight synchronization and enforcement anomalies.
 *
 * DEPENDENCIES
 * Shared EXT contracts, React and native Card components.
 *
 * EXECUTION
 * Rendered from a validated EXT API snapshot.
 *
 * SUPERVISION
 * Display synchronization freshness and unresolved transactions.
 *
 * SECURITY
 * Read-only presentation. No direct infrastructure access.
 *
 * MAINTENANCE
 * Preserve the distinction between unknown and zero values.
 *
 * HISTORY
 * 0.1.2 - 2026-11-29
 * Integrate native i18n and presentation settings.
 *
 * 0.1.1 - 2026-11-29
 * Separate React components and utility exports.
 * Resolve React Fast Refresh lint violations.
 *
 * 0.1.0 - 2026-11-29 - Initial summary dashboard.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { useTiicoHomeExtPresentation } from "../../hooks/useTiicoHomeExtPresentation";


import type {
  ExtValidSnapshot,
} from '../../../../shared/tiicohome-ext-types';

import { Card } from '../ui/Card';

import {
  ExtMetric,
  ExtNotice,
  ExtStatus,
} from './ExtUi';



export function ExtSummary({
  snapshot,
}: {
  snapshot: ExtValidSnapshot;
}) {
  const { t, formatExtNumber, formatExtDate, formatExtAge, formatExtBytes } = useTiicoHomeExtPresentation();

  const {
    summary,
    synchronization,
    database,
  } = snapshot;

  return (
    <div className="space-y-5">
      {!synchronization.fresh && (
        <ExtNotice
          title={t("pages.tiicohomeExt.ui.ext_synchronization_is_stale")}
          tone="warning"
        >
          {t("pages.tiicohomeExt.ui.the_local_collector_is_available_but_the_upstream_synchronization_is_not_fresh")}
        </ExtNotice>
      )}

      {summary.operations_unresolved > 0 && (
        <ExtNotice
          title={t("pages.tiicohomeExt.ui.unresolved_enforcement_operations")}
          tone="danger"
        >
          {formatExtNumber(summary.operations_unresolved)} {' '}{t("pages.tiicohomeExt.ui.operations_require_investigation")}
        </ExtNotice>
      )}

      {summary.active_ips_without_verified_add > 0 && (
        <ExtNotice
          title={t("pages.tiicohomeExt.ui.active_ip_addresses_without_verified_add")}
          tone="warning"
        >
          {formatExtNumber(summary.active_ips_without_verified_add)}
          {' '}{t("pages.tiicohomeExt.ui.active_ip_addresses_have_no_historical_verified_add_operation")}
        </ExtNotice>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ExtMetric
          label={t("pages.tiicohomeExt.ui.received_sanctions")}
          value={summary.sanctions_total}
        />

        <ExtMetric
          label={t("pages.tiicohomeExt.ui.active_sanctions")}
          value={summary.sanctions_active}
          tone={
            summary.sanctions_active > 0
              ? 'info'
              : 'neutral'
          }
        />

        <ExtMetric
          label={t("pages.tiicohomeExt.ui.expired_sanctions")}
          value={summary.sanctions_expired}
        />

        <ExtMetric
          label={t("pages.tiicohomeExt.ui.revoked_sanctions")}
          value={summary.sanctions_revoked}
        />

        <ExtMetric
          label={t("pages.tiicohomeExt.ui.active_unique_ips")}
          value={summary.active_ips}
        />

        <ExtMetric
          label={t("pages.tiicohomeExt.ui.historical_verified_add")}
          value={formatExtNumber(summary.operations_verified_add)}
          description={t("pages.tiicohomeExt.ui.historical_enforcement_records")}
        />

        <ExtMetric
          label={t("pages.tiicohomeExt.ui.unresolved_operations")}
          value={formatExtNumber(summary.operations_unresolved)}
          tone={
            summary.operations_unresolved > 0
              ? 'danger'
              : 'success'
          }
        />

        <ExtMetric
          label={t("pages.tiicohomeExt.ui.unknown_sanction_status")}
          value={summary.sanctions_unknown}
          tone={
            summary.sanctions_unknown > 0
              ? 'warning'
              : 'neutral'
          }
        />
      </div>

      <Card>
        <div className="space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">
              {t("pages.tiicohomeExt.ui.ext_synchronization")}
            </h2>

            <ExtStatus
              tone={
                synchronization.fresh
                  ? 'success'
                  : 'warning'
              }
            >
              {synchronization.fresh
                ? t("pages.tiicohomeExt.ui.fresh")
                : t("pages.tiicohomeExt.ui.stale_or_unknown")}
            </ExtStatus>
          </div>

          {synchronization.sources.length === 0 && (
            <p className="text-sm text-gray-500">
              {t("pages.tiicohomeExt.ui.no_synchronization_source_reported")}
            </p>
          )}

          {synchronization.sources.map(source => (
            <div
              key={source.source_name}
              className="space-y-3 rounded-lg border border-gray-200 p-4 dark:border-gray-700"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">
                  {source.source_name}
                </p>

                <ExtStatus
                  tone={
                    source.fresh
                      ? 'success'
                      : 'warning'
                  }
                >
                  {source.fresh ? t("pages.tiicohomeExt.ui.fresh") : t("pages.tiicohomeExt.ui.stale")}
                </ExtStatus>
              </div>

              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-gray-500">
                    {t("pages.tiicohomeExt.ui.generation")}
                  </dt>
                  <dd>{source.generation}</dd>
                </div>

                <div>
                  <dt className="text-gray-500">
                    {t("pages.tiicohomeExt.ui.last_synchronization")}
                  </dt>
                  <dd>
                    {formatExtDate(source.synced_at)}
                  </dd>
                </div>

                <div>
                  <dt className="text-gray-500">
                    {t("pages.tiicohomeExt.ui.publisher_snapshot")}
                  </dt>
                  <dd>
                    {formatExtDate(source.snapshot_time)}
                  </dd>
                </div>

                <div>
                  <dt className="text-gray-500">
                    {t("pages.tiicohomeExt.ui.synchronization_age")}
                  </dt>
                  <dd>
                    {formatExtAge(source.age_seconds)}
                    {' / '}
                    {formatExtAge(
                      synchronization.threshold_seconds,
                    )}
                  </dd>
                </div>
              </dl>

              {source.age_seconds !== null && (
                <div
                  role="meter"
                  aria-label={t("pages.tiicohomeExt.ui.synchronization_age")}
                  aria-valuemin={0}
                  aria-valuemax={
                    synchronization.threshold_seconds
                  }
                  aria-valuenow={
                    Math.min(
                      source.age_seconds,
                      synchronization.threshold_seconds,
                    )
                  }
                  className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
                >
                  <div
                    className={
                      'h-full rounded-full ' +
                      (
                        source.fresh
                          ? 'bg-emerald-500'
                          : 'bg-amber-500'
                      )
                    }
                    style={{
                      width:
                        `${Math.min(
                          100,
                          source.age_seconds /
                          synchronization.threshold_seconds *
                          100,
                        )}%`,
                    }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="space-y-4 p-5">
            <h2 className="text-lg font-semibold">
              {t("pages.tiicohomeExt.ui.collector_and_database")}
            </h2>

            <div className="flex justify-between gap-3 text-sm">
              <span>{t("pages.tiicohomeExt.ui.collector_version")}</span>
              <span>{snapshot.version}</span>
            </div>

            <div className="flex justify-between gap-3 text-sm">
              <span>{t("pages.tiicohomeExt.ui.json_schema")}</span>
              <span>{snapshot.schema_version}</span>
            </div>

            <div className="flex justify-between gap-3 text-sm">
              <span>{t("pages.tiicohomeExt.ui.database_integrity")}</span>
              <ExtStatus
                tone={
                  database.integrity_ok === 1
                    ? 'success'
                    : 'danger'
                }
              >
                {database.integrity_ok === 1
                  ? t("pages.tiicohomeExt.ui.ok")
                  : t("pages.tiicohomeExt.ui.failed")}
              </ExtStatus>
            </div>

            <div className="flex justify-between gap-3 text-sm">
              <span>{t("pages.tiicohomeExt.ui.database_size")}</span>
              <span>
                {formatExtBytes(database.size_bytes)}
              </span>
            </div>
          </div>
        </Card>

        <Card>
          <div className="space-y-4 p-5">
            <h2 className="text-lg font-semibold">
              {t("pages.tiicohomeExt.ui.routeros_enforcement")}
            </h2>

            <div className="flex justify-between gap-3 text-sm">
              <span>{t("pages.tiicohomeExt.ui.current_routeros_ips")}</span>
              <span>
                {formatExtNumber(
                  summary.routeros_current_ips,
                )}
              </span>
            </div>

            <div className="flex justify-between gap-3 text-sm">
              <span>{t("pages.tiicohomeExt.ui.historical_verified_add")}</span>
              <span>
                {formatExtNumber(summary.operations_verified_add)}
              </span>
            </div>

            <div className="flex justify-between gap-3 text-sm">
              <span>{t("pages.tiicohomeExt.ui.total_transactions")}</span>
              <span>
                {formatExtNumber(summary.operations_total)}
              </span>
            </div>

            <ExtNotice
              title={t("pages.tiicohomeExt.ui.historical_records_only")}
              tone="info"
            >
              {t("pages.tiicohomeExt.ui.a_verified_historical_add_operation_does_not_guarantee_that_an_ip_address_is_currently_present_on_the_router")}
            </ExtNotice>
          </div>
        </Card>
      </div>
    </div>
  );
}
