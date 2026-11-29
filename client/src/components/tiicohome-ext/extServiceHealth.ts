/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Service Health Evaluation
 * ============================================================================
 *
 * File          : extServiceHealth.ts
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
 * Interpret collected systemd service and timer states.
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

import type {
  ExtSystemdStatus,
} from '../../../../shared/tiicohome-ext-types';

import type { ExtTone } from './extUtils';

export type ServiceKind =
  | 'oneshot'
  | 'timer'
  | 'qualification';

interface ServiceHealth {
  label: string;
  tone: ExtTone;
}

export function evaluateExtService(
  service: ExtSystemdStatus,
  kind: ServiceKind,
): ServiceHealth {
  if (service.valid !== 1) {
    return {
      label: "pages.tiicohomeExt.ui.unknown",
      tone: 'warning',
    };
  }

  if (service.load_state !== 'loaded') {
    return {
      label: "pages.tiicohomeExt.ui.not_loaded_or_unknown",
      tone: 'warning',
    };
  }

  if (service.active_state === 'failed') {
    return {
      label: "pages.tiicohomeExt.ui.failed",
      tone: 'danger',
    };
  }

  if (kind === 'qualification') {
    if (
      service.active_state === 'inactive' &&
      service.enabled_state === 'disabled'
    ) {
      return {
        label: "pages.tiicohomeExt.ui.intentionally_disabled",
        tone: 'neutral',
      };
    }

    return {
      label: "pages.tiicohomeExt.ui.review_qualification_state",
      tone: 'warning',
    };
  }

  if (kind === 'timer') {
    if (
      service.active_state === 'active' &&
      service.enabled_state === 'enabled'
    ) {
      return {
        label: "pages.tiicohomeExt.ui.active",
        tone: 'success',
      };
    }

    return {
      label: "pages.tiicohomeExt.ui.timer_not_fully_active",
      tone: 'warning',
    };
  }

  if (service.active_state === 'activating') {
    return {
      label: "pages.tiicohomeExt.ui.running",
      tone: 'info',
    };
  }

  if (
    service.active_state === 'inactive' &&
    service.result === 'success' &&
    service.exit_status === '0' &&
    service.last_exit
  ) {
    return {
      label: "pages.tiicohomeExt.ui.last_execution_successful",
      tone: 'success',
    };
  }

  if (
    service.result &&
    service.result !== 'success'
  ) {
    return {
      label: "pages.tiicohomeExt.ui.execution_failed",
      tone: 'danger',
    };
  }

  return {
    label: "pages.tiicohomeExt.ui.review_service_state",
    tone: 'warning',
  };
}
