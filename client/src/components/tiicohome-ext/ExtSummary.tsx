/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Summary Dashboard
 * ============================================================================
 *
 * File          : ExtSummary.tsx
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.1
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
 * 0.1.1 - 2026-11-29
 * Separate React components and utility exports.
 * Resolve React Fast Refresh lint violations.
 *
 * 0.1.0 - 2026-11-29 - Initial summary dashboard.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import type {
  ExtValidSnapshot,
} from '../../../../shared/tiicohome-ext-types';

import { Card } from '../ui/Card';

import {
  ExtMetric,
  ExtNotice,
  ExtStatus,
} from './ExtUi';

import {
  formatExtAge,
  formatExtBytes,
  formatExtDate,
  formatExtNumber,
} from './extUtils';

export function ExtSummary({
  snapshot,
}: {
  snapshot: ExtValidSnapshot;
}) {
  const {
    summary,
    synchronization,
    database,
  } = snapshot;

  return (
    <div className="space-y-5">
      {!synchronization.fresh && (
        <ExtNotice
          title="EXT synchronization is stale"
          tone="warning"
        >
          The local collector is available, but the
          upstream synchronization is not fresh.
        </ExtNotice>
      )}

      {summary.operations_unresolved > 0 && (
        <ExtNotice
          title="Unresolved enforcement operations"
          tone="danger"
        >
          {summary.operations_unresolved} operations
          require investigation.
        </ExtNotice>
      )}

      {summary.active_ips_without_verified_add > 0 && (
        <ExtNotice
          title="Active IP addresses without verified ADD"
          tone="warning"
        >
          {summary.active_ips_without_verified_add}
          {' '}active IP addresses have no historical
          verified ADD operation.
        </ExtNotice>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ExtMetric
          label="Received sanctions"
          value={summary.sanctions_total}
        />

        <ExtMetric
          label="Active sanctions"
          value={summary.sanctions_active}
          tone={
            summary.sanctions_active > 0
              ? 'info'
              : 'neutral'
          }
        />

        <ExtMetric
          label="Expired sanctions"
          value={summary.sanctions_expired}
        />

        <ExtMetric
          label="Revoked sanctions"
          value={summary.sanctions_revoked}
        />

        <ExtMetric
          label="Active unique IPs"
          value={summary.active_ips}
        />

        <ExtMetric
          label="Historical verified ADD"
          value={summary.operations_verified_add}
          description="Historical enforcement records"
        />

        <ExtMetric
          label="Unresolved operations"
          value={summary.operations_unresolved}
          tone={
            summary.operations_unresolved > 0
              ? 'danger'
              : 'success'
          }
        />

        <ExtMetric
          label="Unknown sanction status"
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
              EXT synchronization
            </h2>

            <ExtStatus
              tone={
                synchronization.fresh
                  ? 'success'
                  : 'warning'
              }
            >
              {synchronization.fresh
                ? 'Fresh'
                : 'Stale or unknown'}
            </ExtStatus>
          </div>

          {synchronization.sources.length === 0 && (
            <p className="text-sm text-gray-500">
              No synchronization source reported.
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
                  {source.fresh ? 'Fresh' : 'Stale'}
                </ExtStatus>
              </div>

              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-gray-500">
                    Generation
                  </dt>
                  <dd>{source.generation}</dd>
                </div>

                <div>
                  <dt className="text-gray-500">
                    Last synchronization
                  </dt>
                  <dd>
                    {formatExtDate(source.synced_at)}
                  </dd>
                </div>

                <div>
                  <dt className="text-gray-500">
                    Publisher snapshot
                  </dt>
                  <dd>
                    {formatExtDate(source.snapshot_time)}
                  </dd>
                </div>

                <div>
                  <dt className="text-gray-500">
                    Synchronization age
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
                  aria-label="Synchronization age"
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
              Collector and database
            </h2>

            <div className="flex justify-between gap-3 text-sm">
              <span>Collector version</span>
              <span>{snapshot.version}</span>
            </div>

            <div className="flex justify-between gap-3 text-sm">
              <span>JSON schema</span>
              <span>{snapshot.schema_version}</span>
            </div>

            <div className="flex justify-between gap-3 text-sm">
              <span>Database integrity</span>
              <ExtStatus
                tone={
                  database.integrity_ok === 1
                    ? 'success'
                    : 'danger'
                }
              >
                {database.integrity_ok === 1
                  ? 'OK'
                  : 'Failed'}
              </ExtStatus>
            </div>

            <div className="flex justify-between gap-3 text-sm">
              <span>Database size</span>
              <span>
                {formatExtBytes(database.size_bytes)}
              </span>
            </div>
          </div>
        </Card>

        <Card>
          <div className="space-y-4 p-5">
            <h2 className="text-lg font-semibold">
              RouterOS enforcement
            </h2>

            <div className="flex justify-between gap-3 text-sm">
              <span>Current RouterOS IPs</span>
              <span>
                {formatExtNumber(
                  summary.routeros_current_ips,
                )}
              </span>
            </div>

            <div className="flex justify-between gap-3 text-sm">
              <span>Historical verified ADD</span>
              <span>
                {summary.operations_verified_add}
              </span>
            </div>

            <div className="flex justify-between gap-3 text-sm">
              <span>Total transactions</span>
              <span>
                {summary.operations_total}
              </span>
            </div>

            <ExtNotice
              title="Historical records only"
              tone="info"
            >
              A verified historical ADD operation does
              not guarantee that an IP address is
              currently present on the router.
            </ExtNotice>
          </div>
        </Card>
      </div>
    </div>
  );
}
