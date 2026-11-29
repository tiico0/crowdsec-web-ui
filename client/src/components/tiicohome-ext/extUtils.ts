/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Presentation Utilities
 * ============================================================================
 *
 * File          : extUtils.ts
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.1
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Shared formatting functions, types and CSS constants.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * Separate utility logic from React component exports.
 * Preserve React Fast Refresh compatibility.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * TypeScript and shared EXT data contracts where applicable.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Imported by EXT presentation components.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Preserve explicit unknown and unavailable states.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Pure utility functions and constants.
 * No filesystem, network or infrastructure access.
 * No enforcement operations.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep behavior aligned with shared EXT contracts.
 * Keep non-component exports outside React component files.
 *
 * HISTORY
 * 0.1.1 - 2026-11-29
 * Integrate native i18n and presentation settings.
 *
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial extraction from EXT presentation components.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

export type ExtTone =
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

export const extInputClass =
  'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm ' +
  'text-gray-900 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 ' +
  'focus:outline-none focus:ring-2 focus:ring-blue-500';

export const extButtonClass =
  'rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium ' +
  'hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-700 ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';

export function formatExtNumber(
  value: number | null,
  language = 'en',
  unknown = 'Not measured',
): string {
  return value === null
    ? unknown
    : new Intl.NumberFormat(language).format(value);
}

export function formatExtDate(
  value: string | number | null,
  formatter: (value: Date) => string =
    date => date.toLocaleString(),
  unknown = 'Unknown',
): string {
  if (value === null) {
    return '—';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return unknown;
  }

  return formatter(date);
}

export function formatExtAge(
  seconds: number | null,
  language = 'en',
  unknown = 'Unknown',
): string {
  if (
    seconds === null ||
    !Number.isFinite(seconds) ||
    seconds < 0
  ) {
    return unknown;
  }

  const formatUnit = (
    value: number,
    unit: 'second' | 'minute' | 'hour',
  ) => new Intl.NumberFormat(language, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
  }).format(value);

  const total = Math.floor(seconds);

  if (total < 60) {
    return formatUnit(total, 'second');
  }

  const minutes = Math.floor(total / 60);

  if (minutes < 60) {
    return [
      formatUnit(minutes, 'minute'),
      formatUnit(total % 60, 'second'),
    ].join(' ');
  }

  return [
    formatUnit(Math.floor(minutes / 60), 'hour'),
    formatUnit(minutes % 60, 'minute'),
  ].join(' ');
}

export function formatExtBytes(
  bytes: number,
  language = 'en',
): string {
  const format = (value: number) =>
    new Intl.NumberFormat(language, {
      maximumFractionDigits: 1,
    }).format(value);

  if (bytes < 1024) {
    return format(bytes) + ' B';
  }

  if (bytes < 1024 * 1024) {
    return format(bytes / 1024) + ' KiB';
  }

  return format(bytes / (1024 * 1024)) + ' MiB';
}
