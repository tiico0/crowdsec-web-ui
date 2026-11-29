/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Service Health Tests
 * ============================================================================
 *
 * File          : extServiceHealth.test.ts
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec EXT GUI qualification
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Validate systemd service and timer health interpretation.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * Distinguish successful oneshot execution from service failure.
 * Detect disabled or failed operational timers.
 * Recognize intentionally disabled qualification timers.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest and shared EXT contracts.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Run with the native client Vitest configuration.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Validate health tones and native translation keys.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic systemd states only.
 * No systemctl calls or service modifications.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Review expected service states when architecture evolves.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial service health qualification tests.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  describe,
  expect,
  it,
} from 'vitest';

import type {
  ExtSystemdStatus,
} from '../../../../shared/tiicohome-ext-types';

import {
  evaluateExtService,
  type ServiceKind,
} from './extServiceHealth';

import type {
  ExtTone,
} from './extUtils';

const service: ExtSystemdStatus = {
  valid: 1,
  unit: 'qualification-example.service',
  load_state: 'loaded',
  active_state: 'inactive',
  sub_state: 'dead',
  enabled_state: 'static',
  result: 'success',
  exit_status: '0',
  last_exit: '2026-01-01T12:00:00Z',
};

interface HealthCase {
  name: string;
  kind: ServiceKind;
  overrides: Partial<ExtSystemdStatus>;
  tone: ExtTone;
  label: string;
}

const cases: HealthCase[] = [
  {
    name: 'unknown collection state',
    kind: 'oneshot',
    overrides: { valid: 0 },
    tone: 'warning',
    label: 'unknown',
  },
  {
    name: 'unit not loaded',
    kind: 'oneshot',
    overrides: { load_state: 'not-found' },
    tone: 'warning',
    label: 'not_loaded_or_unknown',
  },
  {
    name: 'failed oneshot service',
    kind: 'oneshot',
    overrides: { active_state: 'failed' },
    tone: 'danger',
    label: 'failed',
  },
  {
    name: 'failed operational timer',
    kind: 'timer',
    overrides: { active_state: 'failed' },
    tone: 'danger',
    label: 'failed',
  },
  {
    name: 'failed qualification timer',
    kind: 'qualification',
    overrides: { active_state: 'failed' },
    tone: 'danger',
    label: 'failed',
  },
  {
    name: 'intentionally disabled qualification timer',
    kind: 'qualification',
    overrides: {
      enabled_state: 'disabled',
    },
    tone: 'neutral',
    label: 'intentionally_disabled',
  },
  {
    name: 'unexpected active qualification timer',
    kind: 'qualification',
    overrides: {
      active_state: 'active',
      enabled_state: 'enabled',
    },
    tone: 'warning',
    label: 'review_qualification_state',
  },
  {
    name: 'healthy operational timer',
    kind: 'timer',
    overrides: {
      active_state: 'active',
      enabled_state: 'enabled',
    },
    tone: 'success',
    label: 'active',
  },
  {
    name: 'inactive operational timer',
    kind: 'timer',
    overrides: {
      active_state: 'inactive',
      enabled_state: 'enabled',
    },
    tone: 'warning',
    label: 'timer_not_fully_active',
  },
  {
    name: 'active but disabled operational timer',
    kind: 'timer',
    overrides: {
      active_state: 'active',
      enabled_state: 'disabled',
    },
    tone: 'warning',
    label: 'timer_not_fully_active',
  },
  {
    name: 'running oneshot execution',
    kind: 'oneshot',
    overrides: {
      active_state: 'activating',
    },
    tone: 'info',
    label: 'running',
  },
  {
    name: 'successful inactive oneshot',
    kind: 'oneshot',
    overrides: {},
    tone: 'success',
    label: 'last_execution_successful',
  },
  {
    name: 'oneshot execution returned an error',
    kind: 'oneshot',
    overrides: {
      result: 'exit-code',
      exit_status: '1',
    },
    tone: 'danger',
    label: 'execution_failed',
  },
  {
    name: 'missing last execution timestamp',
    kind: 'oneshot',
    overrides: {
      last_exit: null,
    },
    tone: 'warning',
    label: 'review_service_state',
  },
  {
    name: 'inconsistent successful result and exit status',
    kind: 'oneshot',
    overrides: {
      exit_status: '1',
    },
    tone: 'warning',
    label: 'review_service_state',
  },
  {
    name: 'missing execution result',
    kind: 'oneshot',
    overrides: {
      result: null,
    },
    tone: 'warning',
    label: 'review_service_state',
  },
];

describe('EXT service health evaluation', () => {
  it.each(cases)('$name', testCase => {
    const input = Object.freeze({
      ...service,
      ...testCase.overrides,
    });

    expect(
      evaluateExtService(input, testCase.kind),
    ).toEqual({
      label: `pages.tiicohomeExt.ui.${testCase.label}`,
      tone: testCase.tone,
    });
  });
});
