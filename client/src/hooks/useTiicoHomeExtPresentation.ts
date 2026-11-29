/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Native Presentation Hook
 * ============================================================================
 *
 * File          : useTiicoHomeExtPresentation.ts
 * Location      : client/src/hooks/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Expose native localization and formatting to EXT components.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * Reuse native translations, language and date/time settings.
 * Preserve explicit unknown and not-measured values.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Native useI18n and useDateTime hooks.
 * EXT pure formatting utilities.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Invoked by EXT presentation components during React rendering.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Formatting only; no operational state changes.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * No network requests, storage writes or infrastructure access.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep presentation aligned with native CrowdSec Web UI settings.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial native presentation adapter.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { useI18n } from '../lib/i18n';
import { useDateTime } from '../lib/dateTime';

import {
  formatExtNumber as formatNumber,
  formatExtDate as formatDate,
  formatExtAge as formatAge,
  formatExtBytes as formatBytes,
} from '../components/tiicohome-ext/extUtils';

export function useTiicoHomeExtPresentation() {
  const { t, language } = useI18n();
  const { formatDateTime } = useDateTime();

  return {
    t,

    formatExtNumber: (value: number | null) =>
      formatNumber(
        value,
        language,
        t("pages.tiicohomeExt.ui.not_measured"),
      ),

    formatExtDate: (value: string | number | null) =>
      formatDate(
        value,
        date => formatDateTime(date),
        t("pages.tiicohomeExt.ui.unknown"),
      ),

    formatExtAge: (value: number | null) =>
      formatAge(
        value,
        language,
        t("pages.tiicohomeExt.ui.unknown"),
      ),

    formatExtBytes: (value: number) =>
      formatBytes(value, language),
  };
}
