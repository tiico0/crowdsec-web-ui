/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Service Health Evaluation
 * ============================================================================
 *
 * File          : extServiceHealth.ts
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.0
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
      label: 'Unknown',
      tone: 'warning',
    };
  }

  if (service.load_state !== 'loaded') {
    return {
      label: 'Not loaded or unknown',
      tone: 'warning',
    };
  }

  if (service.active_state === 'failed') {
    return {
      label: 'Failed',
      tone: 'danger',
    };
  }

  if (kind === 'qualification') {
    if (
      service.active_state === 'inactive' &&
      service.enabled_state === 'disabled'
    ) {
      return {
        label: 'Intentionally disabled',
        tone: 'neutral',
      };
    }

    return {
      label: 'Review qualification state',
      tone: 'warning',
    };
  }

  if (kind === 'timer') {
    if (
      service.active_state === 'active' &&
      service.enabled_state === 'enabled'
    ) {
      return {
        label: 'Active',
        tone: 'success',
      };
    }

    return {
      label: 'Timer not fully active',
      tone: 'warning',
    };
  }

  if (service.active_state === 'activating') {
    return {
      label: 'Running',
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
      label: 'Last execution successful',
      tone: 'success',
    };
  }

  if (
    service.result &&
    service.result !== 'success'
  ) {
    return {
      label: 'Execution failed',
      tone: 'danger',
    };
  }

  return {
    label: 'Review service state',
    tone: 'warning',
  };
}
