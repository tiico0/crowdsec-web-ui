/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Sanction Registry
 * ============================================================================
 *
 * File          : ExtSanctions.tsx
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.3
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 *
 * DESCRIPTION
 * Search, filter and inspect received EXT sanctions.
 *
 * OBJECTIVES
 * Show original and effective status and historical verification.
 * Provide bounded table pagination.
 *
 * DEPENDENCIES
 * React, shared EXT contracts and shared presentation components.
 *
 * EXECUTION
 * Rendered from a validated EXT snapshot.
 *
 * SUPERVISION
 * Unknown expiration states remain visible.
 *
 * SECURITY
 * Read-only registry. No sanction modification controls.
 *
 * MAINTENANCE
 * Keep filter values synchronized with shared status contracts.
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
 * 0.1.0 - 2026-11-29 - Initial sanction registry.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { useTiicoHomeExtPresentation } from "../../hooks/useTiicoHomeExtPresentation";


import { useMemo, useState } from 'react';

import type {
  ExtEffectiveStatus,
  ExtSanction,
} from '../../../../shared/tiicohome-ext-types';

import { Card } from '../ui/Card';

import {
  ExtStatus,
  ExtTable,
  ExtPagination,
} from './ExtUi';

import { extInputClass, type ExtTone } from "./extUtils";

const PAGE_SIZE = 25;

type SanctionFilter =
  | 'ALL'
  | ExtEffectiveStatus;

const statusTones: Record<
  ExtEffectiveStatus,
  ExtTone
> = {
  ACTIVE: 'warning',
  EXPIRED: 'neutral',
  REVOKED: 'info',
  UNKNOWN: 'danger',
};

export function ExtSanctions({
  sanctions,
}: {
  sanctions: ExtSanction[];
}) {
  const { t, formatExtNumber, formatExtDate } = useTiicoHomeExtPresentation();

  const [search, setSearch] = useState('');

  const [status, setStatus] =
    useState<SanctionFilter>('ALL');

  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const query =
      search.trim().toLowerCase();

    return sanctions
      .filter(sanction => {
        const matchesStatus =
          status === 'ALL' ||
          sanction.effective_status === status;

        const matchesSearch =
          !query ||
          sanction.source_ip
            .toLowerCase()
            .includes(query) ||
          sanction.sanction_id
            .toLowerCase()
            .includes(query);

        return matchesStatus && matchesSearch;
      })
      .sort((left, right) => {
        const a = Date.parse(left.received_at);
        const b = Date.parse(right.received_at);

        return b - a;
      });
  }, [sanctions, search, status]);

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
    <Card>
      <div className="space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            {t("pages.tiicohomeExt.ui.ext_sanctions")}
          </h2>

          <span className="text-sm text-gray-500">
            {formatExtNumber(sanctions.length)} {' '}{t("pages.tiicohomeExt.ui.received_count_suffix")}
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          <input
            type="search"
            aria-label={t("pages.tiicohomeExt.ui.search_sanctions")}
            placeholder={t("pages.tiicohomeExt.ui.search_ip_or_sanction_id")}
            className={
              extInputClass + ' min-w-48 flex-1'
            }
            value={search}
            onChange={event => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />

          <select
            aria-label={t("pages.tiicohomeExt.ui.sanction_status")}
            className={extInputClass}
            value={status}
            onChange={event => {
              setStatus(
                event.target.value as SanctionFilter,
              );
              setPage(1);
            }}
          >
            <option value="ALL">{t("pages.tiicohomeExt.ui.all_statuses")}</option>
            <option value="ACTIVE">{t("pages.tiicohomeExt.ui.active")}</option>
            <option value="EXPIRED">{t("pages.tiicohomeExt.ui.expired")}</option>
            <option value="REVOKED">{t("pages.tiicohomeExt.ui.revoked")}</option>
            <option value="UNKNOWN">{t("pages.tiicohomeExt.ui.unknown")}</option>
          </select>
        </div>
      </div>

      <ExtTable
        headers={[
          t("pages.tiicohomeExt.ui.ip_address"),
          t("pages.tiicohomeExt.ui.effective_status"),
          t("pages.tiicohomeExt.ui.expiration"),
          t("pages.tiicohomeExt.ui.received"),
          t("pages.tiicohomeExt.ui.generation"),
          t("pages.tiicohomeExt.ui.historical_add"),
        ]}
        empty={visible.length === 0}
      >
        {visible.map(sanction => (
          <tr
            key={sanction.sanction_id}
            className="hover:bg-gray-50 dark:hover:bg-gray-700/30"
          >
            <td className="px-4 py-3">
              <div className="whitespace-nowrap font-mono font-medium">
                {sanction.source_ip}
              </div>

              <div
                className="max-w-48 truncate text-xs text-gray-500"
                title={sanction.sanction_id}
              >
                {sanction.sanction_id}
              </div>

              <div className="text-xs text-gray-500">
                {t("pages.tiicohomeExt.ui.revision")}{' '} {sanction.revision}
              </div>
            </td>

            <td className="px-4 py-3">
              <ExtStatus
                tone={
                  statusTones[
                    sanction.effective_status
                  ]
                }
              >
                {sanction.effective_status}
              </ExtStatus>

              <div className="mt-1 whitespace-nowrap text-xs text-gray-500">
                {t("pages.tiicohomeExt.ui.source")}{' '} {sanction.status}
              </div>
            </td>

            <td className="whitespace-nowrap px-4 py-3">
              {formatExtDate(sanction.expires_at)}
            </td>

            <td className="whitespace-nowrap px-4 py-3">
              {formatExtDate(sanction.received_at)}
            </td>

            <td className="px-4 py-3">
              {sanction.source_generation}
            </td>

            <td className="px-4 py-3">
              <ExtStatus
                tone={
                  sanction.historical_add_verified
                    ? 'success'
                    : 'neutral'
                }
              >
                {sanction.historical_add_verified
                  ? t("pages.tiicohomeExt.ui.verified")
                  : t("pages.tiicohomeExt.ui.not_verified")}
              </ExtStatus>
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
  );
}
