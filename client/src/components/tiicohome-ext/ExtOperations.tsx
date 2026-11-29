/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Enforcement Operations
 * ============================================================================
 *
 * File          : ExtOperations.tsx
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.3
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 *
 * DESCRIPTION
 * Display and filter historical RouterOS enforcement transactions.
 *
 * OBJECTIVES
 * Highlight unresolved operations and truncated history.
 * Distinguish transaction history from current router state.
 *
 * DEPENDENCIES
 * React, shared EXT contracts and native UI components.
 *
 * EXECUTION
 * Rendered from a validated EXT snapshot.
 *
 * SUPERVISION
 * Expose operation counters and verification status.
 *
 * SECURITY
 * No enforcement execution, retry or modification controls.
 *
 * MAINTENANCE
 * Preserve support for all transaction actions and statuses.
 *
 * HISTORY
 * 0.1.3 - 2026-11-29
 * Preserve numeric pagination properties.
 * Resolve TypeScript TS2322 errors.
 *
 * 0.1.2 - 2026-11-29
 * Integrate native i18n and presentation settings.
 *
 * 0.1.1 - 2026-11-29
 * Separate React components and utility exports.
 * Resolve React Fast Refresh lint violations.
 *
 * 0.1.0 - 2026-11-29 - Initial operations registry.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { useTiicoHomeExtPresentation } from "../../hooks/useTiicoHomeExtPresentation";


import { useMemo, useState } from 'react';

import type {
  ExtValidSnapshot,
  ExtOperationAction,
  ExtOperationStatus,
} from '../../../../shared/tiicohome-ext-types';

import { Card } from '../ui/Card';

import {
  ExtMetric,
  ExtNotice,
  ExtStatus,
  ExtTable,
  ExtPagination,
} from './ExtUi';

import { extInputClass, type ExtTone } from "./extUtils";

const PAGE_SIZE = 25;

const operationTones: Record<
  ExtOperationStatus,
  ExtTone
> = {
  VERIFIED: 'success',
  IN_FLIGHT: 'warning',
  UNCERTAIN: 'danger',
  REFUSED: 'danger',
};

export function ExtOperations({
  snapshot,
}: {
  snapshot: ExtValidSnapshot;
}) {
  const { t, formatExtNumber, formatExtDate } = useTiicoHomeExtPresentation();

  const [search, setSearch] = useState('');

  const [action, setAction] =
    useState<ExtOperationAction | 'ALL'>('ALL');

  const [status, setStatus] =
    useState<ExtOperationStatus | 'ALL'>('ALL');

  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const query =
      search.trim().toLowerCase();

    return snapshot.operations
      .filter(operation => {
        const matchesAction =
          action === 'ALL' ||
          operation.action === action;

        const matchesStatus =
          status === 'ALL' ||
          operation.status === status;

        const matchesSearch =
          !query ||
          operation.ip
            .toLowerCase()
            .includes(query) ||
          String(operation.id) === query;

        return (
          matchesAction &&
          matchesStatus &&
          matchesSearch
        );
      })
      .sort(
        (left, right) =>
          right.id - left.id,
      );
  }, [
    snapshot.operations,
    search,
    action,
    status,
  ]);

  const currentPage = Math.min(
    page,
    Math.max(
      1,
      Math.ceil(filtered.length / PAGE_SIZE),
    ),
  );

  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ExtMetric
          label={t("pages.tiicohomeExt.ui.total_transactions")}
          value={formatExtNumber(snapshot.summary.operations_total)}
        />

        <ExtMetric
          label={t("pages.tiicohomeExt.ui.historical_verified_add")}
          value={
            snapshot.summary.operations_verified_add
          }
        />

        <ExtMetric
          label={t("pages.tiicohomeExt.ui.unresolved_transactions")}
          value={
            snapshot.summary.operations_unresolved
          }
          tone={
            snapshot.summary.operations_unresolved > 0
              ? 'danger'
              : 'success'
          }
        />

        <ExtMetric
          label={t("pages.tiicohomeExt.ui.exported_transactions")}
          value={formatExtNumber(snapshot.operations_exported)}
        />
      </div>

      {snapshot.operations_truncated && (
        <ExtNotice
          title={t("pages.tiicohomeExt.ui.transaction_history_is_truncated")}
          tone="warning"
        >
          {t("pages.tiicohomeExt.ui.showing_the_latest")}
          {' '}{formatExtNumber(snapshot.operations_exported)}
          {' '}{t("pages.tiicohomeExt.ui.of")}
          {' '}{formatExtNumber(snapshot.summary.operations_total)}
          {' '}{t("pages.tiicohomeExt.ui.transactions_aggregate_counters_include_the_complete_recorded_history")}
        </ExtNotice>
      )}

      <Card>
        <div className="space-y-3 p-5">
          <h2 className="text-lg font-semibold">
            {t("pages.tiicohomeExt.ui.transaction_counters")}
          </h2>

          <div className="flex flex-wrap gap-3">
            {snapshot.operation_counts.map(group => (
              <div
                key={`${group.action}:${group.status}`}
                className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm dark:border-gray-700"
              >
                <span>{group.action}</span>

                <ExtStatus
                  tone={
                    operationTones[group.status]
                  }
                >
                  {group.status}
                </ExtStatus>

                <span className="font-semibold">
                  {formatExtNumber(group.count)}
                </span>
              </div>
            ))}

            {snapshot.operation_counts.length === 0 && (
              <span className="text-sm text-gray-500">
                {t("pages.tiicohomeExt.ui.no_recorded_transactions")}
              </span>
            )}
          </div>
        </div>
      </Card>

      <Card>
        <div className="space-y-3 p-5">
          <h2 className="text-lg font-semibold">
            {t("pages.tiicohomeExt.ui.enforcement_transactions")}
          </h2>

          <div className="flex flex-wrap gap-3">
            <input
              type="search"
              aria-label={t("pages.tiicohomeExt.ui.search_transactions")}
              placeholder={t("pages.tiicohomeExt.ui.search_ip_or_operation_id")}
              value={search}
              className={
                extInputClass + ' min-w-48 flex-1'
              }
              onChange={event => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />

            <select
              aria-label={t("pages.tiicohomeExt.ui.operation_action")}
              className={extInputClass}
              value={action}
              onChange={event => {
                setAction(
                  event.target.value as
                    ExtOperationAction | 'ALL',
                );
                setPage(1);
              }}
            >
              <option value="ALL">{t("pages.tiicohomeExt.ui.all_actions")}</option>
              <option value="ADD">ADD</option>
              <option value="UPDATE">UPDATE</option>
              <option value="REMOVE">REMOVE</option>
            </select>

            <select
              aria-label={t("pages.tiicohomeExt.ui.operation_status")}
              className={extInputClass}
              value={status}
              onChange={event => {
                setStatus(
                  event.target.value as
                    ExtOperationStatus | 'ALL',
                );
                setPage(1);
              }}
            >
              <option value="ALL">{t("pages.tiicohomeExt.ui.all_statuses")}</option>
              <option value="VERIFIED">{t("pages.tiicohomeExt.ui.verified")}</option>
              <option value="IN_FLIGHT">{t("pages.tiicohomeExt.ui.in_flight")}</option>
              <option value="UNCERTAIN">{t("pages.tiicohomeExt.ui.uncertain")}</option>
              <option value="REFUSED">{t("pages.tiicohomeExt.ui.refused")}</option>
            </select>
          </div>
        </div>

        <ExtTable
          headers={[
            t("pages.tiicohomeExt.ui.id"),
            t("pages.tiicohomeExt.ui.ip_address"),
            t("pages.tiicohomeExt.ui.action"),
            t("pages.tiicohomeExt.ui.status"),
            t("pages.tiicohomeExt.ui.generation"),
            t("pages.tiicohomeExt.ui.desired_expiration"),
            t("pages.tiicohomeExt.ui.created"),
            t("pages.tiicohomeExt.ui.updated"),
          ]}
          empty={visible.length === 0}
        >
          {visible.map(operation => (
            <tr
              key={operation.id}
              className="hover:bg-gray-50 dark:hover:bg-gray-700/30"
            >
              <td className="px-4 py-3">
                #{operation.id}
              </td>

              <td className="whitespace-nowrap px-4 py-3 font-mono">
                {operation.ip}
              </td>

              <td className="px-4 py-3">
                {operation.action}
              </td>

              <td className="px-4 py-3">
                <ExtStatus
                  tone={
                    operationTones[
                      operation.status
                    ]
                  }
                >
                  {operation.status}
                </ExtStatus>
              </td>

              <td className="px-4 py-3">
                {operation.source_generation}
              </td>

              <td className="whitespace-nowrap px-4 py-3">
                {formatExtDate(
                  operation.desired_expiry,
                )}
              </td>

              <td className="whitespace-nowrap px-4 py-3">
                {formatExtDate(operation.created_at)}
              </td>

              <td className="whitespace-nowrap px-4 py-3">
                {formatExtDate(operation.updated_at)}
              </td>
            </tr>
          ))}
        </ExtTable>

        <ExtPagination
          page={currentPage}
          total={filtered.length}
          pageSize={PAGE_SIZE}
          onChange={setPage}
        />
      </Card>

      <ExtNotice
        title={t("pages.tiicohomeExt.ui.read_only_transaction_history")}
        tone="info"
      >
        {t("pages.tiicohomeExt.ui.historical_verification_does_not_constitute_a_live_measurement_of_routeros_address_lists")}
      </ExtNotice>
    </div>
  );
}
