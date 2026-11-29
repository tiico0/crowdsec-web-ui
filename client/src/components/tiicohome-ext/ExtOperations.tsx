/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Enforcement Operations
 * ============================================================================
 *
 * File          : ExtOperations.tsx
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.1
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
 * 0.1.1 - 2026-11-29
 * Separate React components and utility exports.
 * Resolve React Fast Refresh lint violations.
 *
 * 0.1.0 - 2026-11-29 - Initial operations registry.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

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

import {
  extInputClass,
  formatExtDate,
  type ExtTone,
} from './extUtils';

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
          label="Total transactions"
          value={snapshot.summary.operations_total}
        />

        <ExtMetric
          label="Historical verified ADD"
          value={
            snapshot.summary.operations_verified_add
          }
        />

        <ExtMetric
          label="Unresolved transactions"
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
          label="Exported transactions"
          value={snapshot.operations_exported}
        />
      </div>

      {snapshot.operations_truncated && (
        <ExtNotice
          title="Transaction history is truncated"
          tone="warning"
        >
          Showing the latest
          {' '}{snapshot.operations_exported}
          {' '}of
          {' '}{snapshot.summary.operations_total}
          {' '}transactions. Aggregate counters
          include the complete recorded history.
        </ExtNotice>
      )}

      <Card>
        <div className="space-y-3 p-5">
          <h2 className="text-lg font-semibold">
            Transaction counters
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
                  {group.count}
                </span>
              </div>
            ))}

            {snapshot.operation_counts.length === 0 && (
              <span className="text-sm text-gray-500">
                No recorded transactions.
              </span>
            )}
          </div>
        </div>
      </Card>

      <Card>
        <div className="space-y-3 p-5">
          <h2 className="text-lg font-semibold">
            Enforcement transactions
          </h2>

          <div className="flex flex-wrap gap-3">
            <input
              type="search"
              aria-label="Search transactions"
              placeholder="Search IP or operation ID"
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
              aria-label="Operation action"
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
              <option value="ALL">All actions</option>
              <option value="ADD">ADD</option>
              <option value="UPDATE">UPDATE</option>
              <option value="REMOVE">REMOVE</option>
            </select>

            <select
              aria-label="Operation status"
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
              <option value="ALL">All statuses</option>
              <option value="VERIFIED">Verified</option>
              <option value="IN_FLIGHT">In flight</option>
              <option value="UNCERTAIN">Uncertain</option>
              <option value="REFUSED">Refused</option>
            </select>
          </div>
        </div>

        <ExtTable
          headers={[
            'ID',
            'IP address',
            'Action',
            'Status',
            'Generation',
            'Desired expiration',
            'Created',
            'Updated',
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
        title="Read-only transaction history"
        tone="info"
      >
        Historical verification does not constitute
        a live measurement of RouterOS address lists.
      </ExtNotice>
    </div>
  );
}
