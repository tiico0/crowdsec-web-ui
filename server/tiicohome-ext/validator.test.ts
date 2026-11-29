/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Extended Validator Tests
 * ============================================================================
 *
 * File          : validator.test.ts
 * Location      : server/tiicohome-ext/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec EXT GUI qualification
 * JSON schema   : 1
 * Collector     : 1.0.0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Extended qualification of snapshot consistency rules.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Verify unique active IP counters.
 * - Verify historical ADD consistency.
 * - Verify IPv4 and IPv6 normalization.
 * - Verify complete and truncated operation histories.
 * - Verify calendar timestamp validation.
 * - Verify input immutability.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest.
 * Shared EXT contracts.
 * Runtime snapshot validator.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Run with the native backend Vitest configuration.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Explicit assertions for valid and invalid snapshots.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic snapshots only.
 * Documentation IP addresses.
 * No filesystem, network or production access.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep fixtures aligned with collector schema version 1.
 * Preserve historical ADD and current RouterOS distinction.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial extended consistency qualification.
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
  ExtValidSnapshot,
  ExtSystemdStatus,
} from '../../shared/tiicohome-ext-types';

import {
  validateExtSnapshot,
} from './validator';

const TIMESTAMP = '2026-01-01T12:00:00Z';

const EXPIRY = '2026-01-02T12:00:00Z';

function service(unit: string): ExtSystemdStatus {
  return {
    valid: 1,
    unit,
    load_state: 'loaded',
    active_state: 'inactive',
    sub_state: 'dead',
    enabled_state: 'static',
    result: 'success',
    exit_status: '0',
    last_exit: null,
  };
}

function fixture(): ExtValidSnapshot {
  return {
    version: '1.0.0',
    schema_version: 1,
    timestamp_epoch:
      Math.floor(Date.parse(TIMESTAMP) / 1000),
    timestamp_iso: TIMESTAMP,
    valid: 1,

    database: {
      valid: 1,
      integrity_ok: 1,
      size_bytes: 49152,
    },

    synchronization: {
      threshold_seconds: 600,
      sources: [{
        source_name: 'example-publisher',
        generation: 1,
        snapshot_time: TIMESTAMP,
        synced_at: TIMESTAMP,
        age_seconds: 0,
        fresh: true,
      }],
      fresh: true,
    },

    summary: {
      sanctions_total: 1,
      sanctions_active: 1,
      sanctions_expired: 0,
      sanctions_revoked: 0,
      sanctions_unknown: 0,
      active_ips: 1,
      active_ips_without_verified_add: 0,
      operations_total: 1,
      operations_verified_add: 1,
      operations_unresolved: 0,
      routeros_current_ips: null,
    },

    sanctions: [{
      sanction_id: 'synthetic-1',
      revision: 1,
      source_ip: '192.0.2.10',
      action: 'BAN',
      status: 'ACTIVE',
      effective_status: 'ACTIVE',
      expires_at: EXPIRY,
      received_at: TIMESTAMP,
      source_generation: 1,
      historical_add_verified: true,
    }],

    operation_counts: [{
      action: 'ADD',
      status: 'VERIFIED',
      count: 1,
    }],

    operations: [{
      id: 1,
      ip: '192.0.2.10',
      action: 'ADD',
      status: 'VERIFIED',
      desired_expiry: EXPIRY,
      source_generation: 1,
      created_at: TIMESTAMP,
      updated_at: TIMESTAMP,
    }],

    services: {
      sync: service('example-sync.service'),
      apply: service('example-apply.service'),
      sync_timer: service('example-sync.timer'),
      apply_timer: service('example-apply.timer'),
      qualification: service('example-qualification.timer'),
    },

    operations_exported: 1,
    operations_truncated: false,
  };
}

function duplicateSanction(
  data: ExtValidSnapshot,
): void {
  data.sanctions.push({
    ...data.sanctions[0],
    sanction_id: 'synthetic-2',
  });

  data.summary.sanctions_total = 2;
  data.summary.sanctions_active = 2;
}

function truncateHistory(
  data: ExtValidSnapshot,
): void {
  data.operation_counts[0].count = 2;
  data.summary.operations_total = 2;
  data.summary.operations_verified_add = 2;
  data.operations_truncated = true;
}

describe('EXT unique IP consistency', () => {
  it('accepts a consistent baseline snapshot', () => {
    expect(
      validateExtSnapshot(fixture()),
    ).toBe(true);
  });

  it('rejects an underestimated active IP counter', () => {
    const data = fixture();

    data.summary.active_ips = 0;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects an overestimated active IP counter', () => {
    const data = fixture();

    duplicateSanction(data);

    data.summary.active_ips = 2;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('counts duplicate IPv4 sanctions only once', () => {
    const data = fixture();

    duplicateSanction(data);

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });

  it('normalizes equivalent IPv6 representations', () => {
    const data = fixture();

    data.sanctions[0].source_ip =
      '2001:db8::1';

    data.operations[0].ip =
      '2001:db8::1';

    duplicateSanction(data);

    data.sanctions[1].source_ip =
      '2001:0DB8:0000:0000:0000:0000:0000:0001';

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });

  it('normalizes IPv4 embedded in IPv6 addresses', () => {
    const data = fixture();

    data.sanctions[0].source_ip =
      '::ffff:192.0.2.10';

    data.operations[0].ip =
      '::ffff:c000:20a';

    duplicateSanction(data);

    data.sanctions[1].source_ip =
      '0:0:0:0:0:ffff:c000:020a';

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });

  it('keeps IPv4 and IPv4-mapped IPv6 distinct', () => {
    const data = fixture();

    duplicateSanction(data);

    data.sanctions[1].source_ip =
      '::ffff:192.0.2.10';

    data.sanctions[1].historical_add_verified = false;

    data.summary.active_ips = 2;
    data.summary.active_ips_without_verified_add = 1;

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });

  it('rejects an incorrect missing ADD counter', () => {
    const data = fixture();

    data.summary.active_ips_without_verified_add = 1;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('accepts an active IP without verified ADD', () => {
    const data = fixture();

    data.sanctions[0].historical_add_verified = false;

    data.operations[0].ip = '192.0.2.20';

    data.summary.active_ips_without_verified_add = 1;

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });

  it('rejects contradictory historical flags for one IP', () => {
    const data = fixture();

    duplicateSanction(data);

    data.sanctions[1].historical_add_verified = false;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('excludes expired sanctions from active IP counters', () => {
    const data = fixture();

    data.sanctions[0].effective_status = 'EXPIRED';
    data.sanctions[0].expires_at =
      '2025-12-31T12:00:00Z';

    data.summary.sanctions_active = 0;
    data.summary.sanctions_expired = 1;
    data.summary.active_ips = 0;

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });
});

describe('EXT operation group consistency', () => {
  it('rejects an exported group absent from global counters', () => {
    const data = fixture();

    data.operations[0].action = 'UPDATE';

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects a group exceeding its global count', () => {
    const data = fixture();

    data.operations.push({
      ...data.operations[0],
      id: 2,
    });

    data.operations_exported = 2;

    data.operation_counts.push({
      action: 'REMOVE',
      status: 'VERIFIED',
      count: 2,
    });

    data.summary.operations_total = 3;
    data.operations_truncated = true;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects inconsistent complete operation groups', () => {
    const data = fixture();

    data.operation_counts.push({
      action: 'UPDATE',
      status: 'VERIFIED',
      count: 1,
    });

    data.operations.push({
      ...data.operations[0],
      id: 2,
    });

    data.operations_exported = 2;
    data.summary.operations_total = 2;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('accepts consistent truncated history', () => {
    const data = fixture();

    truncateHistory(data);

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });

  it('rejects duplicate operation identifiers', () => {
    const data = fixture();

    data.operations.push({
      ...data.operations[0],
    });

    data.operation_counts[0].count = 2;
    data.operations_exported = 2;
    data.summary.operations_total = 2;
    data.summary.operations_verified_add = 2;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects duplicate operation counter groups', () => {
    const data = fixture();

    data.operation_counts.push({
      ...data.operation_counts[0],
    });

    data.summary.operations_total = 2;
    data.summary.operations_verified_add = 2;
    data.operations_truncated = true;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects an incorrect truncation flag', () => {
    const data = fixture();

    data.operations_truncated = true;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects unsafe aggregate integer sums', () => {
    const data = fixture();

    data.operation_counts[0].count =
      Number.MAX_SAFE_INTEGER;

    data.operation_counts.push({
      action: 'UPDATE',
      status: 'VERIFIED',
      count: 1,
    });

    data.summary.operations_total =
      Number.MAX_SAFE_INTEGER;

    data.summary.operations_verified_add =
      Number.MAX_SAFE_INTEGER;

    data.operations_truncated = true;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });
});

describe('EXT historical ADD consistency', () => {
  it('rejects a missing historical ADD in complete history', () => {
    const data = fixture();

    data.operations[0].ip = '192.0.2.20';

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('accepts historical ADD omitted from truncated history', () => {
    const data = fixture();

    truncateHistory(data);

    data.operations[0].ip = '192.0.2.20';

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });

  it('rejects a false historical flag contradicting exported ADD', () => {
    const data = fixture();

    truncateHistory(data);

    data.sanctions[0].historical_add_verified = false;
    data.summary.active_ips_without_verified_add = 1;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects more missing verified IPs than omitted ADD operations', () => {
    const data = fixture();

    truncateHistory(data);

    duplicateSanction(data);

    data.sanctions[1].source_ip = '192.0.2.20';

    data.operations[0].ip = '192.0.2.30';

    data.summary.active_ips = 2;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('preserves unmeasured current RouterOS state', () => {
    const data = fixture();

    expect(
      validateExtSnapshot(data),
    ).toBe(true);

    expect(
      data.summary.routeros_current_ips,
    ).toBeNull();
  });
});

describe('EXT strict calendar validation', () => {
  const invalidDates = [
    '2026-02-30T12:00:00Z',
    '2026-02-29T12:00:00Z',
    '2100-02-29T12:00:00Z',
    '2026-04-31T12:00:00Z',
    '2026-01-00T12:00:00Z',
    '2026-13-01T12:00:00Z',
    '0000-01-01T12:00:00Z',
    '2026-01-01T24:00:00Z',
    '2026-01-01T12:60:00Z',
    '2026-01-01T12:00:60Z',
    '2026-01-01T12:00:00',
    '2026-01-01T12:00:00+24:00',
  ];

  it.each(invalidDates)(
    'rejects invalid timestamp %s',
    date => {
      const data = fixture();

      data.sanctions[0].received_at = date;

      expect(
        validateExtSnapshot(data),
      ).toBe(false);
    },
  );

  const validDates = [
    '2024-02-29T12:00:00Z',
    '2000-02-29T12:00:00Z',
    '2026-01-01T12:00:00+01:00',
    '2026-01-01T12:00:00-05:30',
    '2026-01-01T12:00:00.123456+00:00',
    '2026-01-01T12:00:00.123Z',
  ];

  it.each(validDates)(
    'accepts valid timestamp %s',
    date => {
      const data = fixture();

      data.sanctions[0].received_at = date;

      expect(
        validateExtSnapshot(data),
      ).toBe(true);
    },
  );

  it('rejects normalized invalid top-level timestamps', () => {
    const data = fixture();

    data.timestamp_iso =
      '2026-02-30T12:00:00Z';

    data.timestamp_epoch =
      Math.floor(
        Date.parse('2026-03-02T12:00:00Z') / 1000,
      );

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects invalid operation timestamps', () => {
    const data = fixture();

    data.operations[0].updated_at =
      '2026-02-30T12:00:00Z';

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects invalid synchronization timestamps', () => {
    const data = fixture();

    data.synchronization.sources[0].synced_at =
      '2026-02-30T12:00:00Z';

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('preserves UNKNOWN sanctions with invalid expiry', () => {
    const data = fixture();

    data.sanctions[0].expires_at =
      'invalid-expiration';

    data.sanctions[0].effective_status = 'UNKNOWN';

    data.summary.sanctions_active = 0;
    data.summary.sanctions_unknown = 1;
    data.summary.active_ips = 0;

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });

  it('rejects ACTIVE sanctions with invalid expiry', () => {
    const data = fixture();

    data.sanctions[0].expires_at =
      '2026-02-30T12:00:00Z';

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });
});

describe('EXT validator safety', () => {
  it('does not mutate validated snapshots', () => {
    const data = fixture();

    const original = structuredClone(data);

    expect(
      validateExtSnapshot(data),
    ).toBe(true);

    expect(data).toEqual(original);
  });

  it('accepts a completely empty valid snapshot', () => {
    const data = fixture();

    data.sanctions = [];
    data.operations = [];
    data.operation_counts = [];

    data.summary.sanctions_total = 0;
    data.summary.sanctions_active = 0;
    data.summary.active_ips = 0;
    data.summary.operations_total = 0;
    data.summary.operations_verified_add = 0;

    data.operations_exported = 0;

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });
});
