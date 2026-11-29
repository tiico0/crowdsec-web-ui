/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Shared UI Components
 * ============================================================================
 *
 * File          : ExtUi.tsx
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.2
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 *
 * DESCRIPTION
 * Shared presentation components and formatting utilities.
 *
 * OBJECTIVES
 * Consistent status colors, responsive tables and metric cards.
 *
 * DEPENDENCIES
 * React, Tailwind CSS and native CrowdSec Web UI Card.
 *
 * EXECUTION
 * Imported by EXT presentation components.
 *
 * SUPERVISION
 * Unknown values are explicitly distinguished from zero.
 *
 * SECURITY
 * Presentation only. No network, storage or enforcement access.
 *
 * MAINTENANCE
 * Keep styles aligned with upstream light and dark themes.
 * Move translatable labels to native localization resources.
 *
 * HISTORY
 * 0.1.2 - 2026-11-29
 * Integrate native i18n and presentation settings.
 *
 * 0.1.1 - 2026-11-29
 * Separate React components and utility exports.
 * Resolve React Fast Refresh lint violations.
 *
 * 0.1.0 - 2026-11-29 - Initial shared UI components.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { useTiicoHomeExtPresentation } from "../../hooks/useTiicoHomeExtPresentation";


import type { ReactNode } from 'react';

import { Card } from '../ui/Card';

import { extButtonClass, type ExtTone } from "./extUtils";


const toneClasses: Record<ExtTone, string> = {
  neutral:
    'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  success:
    'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  warning:
    'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  danger:
    'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  info:
    'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
};


export function ExtStatus({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: ExtTone;
}) {
  return (
    <span
      className={
        'inline-flex rounded-md px-2 py-1 text-xs font-medium ' +
        toneClasses[tone]
      }
    >
      {children}
    </span>
  );
}

export function ExtMetric({
  label,
  value,
  description,
  tone = 'neutral',
}: {
  label: string;
  value: number | string | null;
  description?: string;
  tone?: ExtTone;
}) {
  const { formatExtNumber } = useTiicoHomeExtPresentation();

  return (
    <Card>
      <div className="space-y-2 p-5">
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
          {label}
        </p>

        <div className="flex items-center gap-2">
          <span className="text-2xl font-semibold tabular-nums">
            {typeof value === 'string'
              ? value
              : formatExtNumber(value)}
          </span>

          {tone !== 'neutral' && (
            <span
              aria-hidden="true"
              className={
                'h-2.5 w-2.5 rounded-full ' +
                (
                  tone === 'success'
                    ? 'bg-emerald-500'
                    : tone === 'warning'
                      ? 'bg-amber-500'
                      : tone === 'danger'
                        ? 'bg-red-500'
                        : 'bg-blue-500'
                )
              }
            />
          )}
        </div>

        {description && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {description}
          </p>
        )}
      </div>
    </Card>
  );
}

export function ExtNotice({
  title,
  children,
  tone = 'neutral',
}: {
  title: string;
  children?: ReactNode;
  tone?: ExtTone;
}) {
  return (
    <div
      className={
        'rounded-lg p-4 text-sm ' +
        toneClasses[tone]
      }
    >
      <p className="font-semibold">{title}</p>

      {children && (
        <div className="mt-1">
          {children}
        </div>
      )}
    </div>
  );
}

export function ExtTable({
  headers,
  children,
  empty,
  emptyMessage,
}: {
  headers: string[];
  children: ReactNode;
  empty: boolean;
  emptyMessage?: string;
}) {
  const { t } = useTiicoHomeExtPresentation();

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-gray-50 text-xs text-gray-600 dark:bg-gray-900/40 dark:text-gray-300">
          <tr>
            {headers.map(header => (
              <th
                key={header}
                scope="col"
                className="whitespace-nowrap px-4 py-3 font-semibold"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
          {empty ? (
            <tr>
              <td
                colSpan={headers.length}
                className="px-4 py-8 text-center text-gray-500"
              >
                {emptyMessage ?? t("pages.tiicohomeExt.ui.no_matching_records")}
              </td>
            </tr>
          ) : children}
        </tbody>
      </table>
    </div>
  );
}

export function ExtPagination({
  page,
  total,
  pageSize,
  onChange,
}: {
  page: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
}) {
  const { t, formatExtNumber } = useTiicoHomeExtPresentation();

  const pages = Math.max(
    1,
    Math.ceil(total / pageSize),
  );

  const currentPage = Math.min(
    Math.max(1, page),
    pages,
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
      <span className="text-gray-500 dark:text-gray-400">
        {total === 0
          ? t("pages.tiicohomeExt.ui.0_records")
          : `${formatExtNumber((currentPage - 1) * pageSize + 1)}–${formatExtNumber(Math.min(currentPage * pageSize, total))} / ${formatExtNumber(total)}`}
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          className={extButtonClass}
          disabled={currentPage <= 1}
          onClick={() => onChange(currentPage - 1)}
        >
          {t("pages.tiicohomeExt.ui.previous")}
        </button>

        <span>
          {formatExtNumber(currentPage)} / {formatExtNumber(pages)}
        </span>

        <button
          type="button"
          className={extButtonClass}
          disabled={currentPage >= pages}
          onClick={() => onChange(currentPage + 1)}
        >
          {t("pages.tiicohomeExt.ui.next")}
        </button>
      </div>
    </div>
  );
}
