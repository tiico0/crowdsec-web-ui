/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Snapshot Tests
 * ============================================================================
 *
 * File          : snapshot.test.ts
 * Location      : server/tiicohome-ext/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * JSON schema   : 1
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Automated tests for runtime validation and secure snapshot
 * reading using exclusively synthetic data.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Validate normal collector snapshots.
 * - Verify malformed and stale data rejection.
 * - Verify filesystem security controls.
 * - Verify synchronization freshness recalculation.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest.
 * Node.js standard library.
 * EXT configuration, validator and snapshot reader.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * pnpm exec vitest run server/tiicohome-ext/snapshot.test.ts
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Vitest reports individual test results.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Temporary test directories only.
 * No production configuration or credentials.
 * No external network access.
 * Temporary files removed after every test.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Extend tests for new schema versions and availability states.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial validation and filesystem regression tests.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  mkdtemp,
  writeFile,
  readFile,
  rm,
  symlink,
  mkdir,
} from 'node:fs/promises';

import { tmpdir } from 'node:os';

import { join } from 'node:path';

import {
  type ExtValidSnapshot,
  type ExtSystemdStatus,
} from '../../shared/tiicohome-ext-types';

import {
  loadExtConfig,
  type ExtEnabledConfig,
} from './config';

import {
  validateExtSnapshot,
} from './validator';

import {
  readExtSnapshot,
} from './snapshot';

const NOW = 1_800_000_000;

function iso(epoch: number): string {
  return new Date(epoch * 1000).toISOString();
}

function service(
  unit: string,
  active = false,
): ExtSystemdStatus {
  return {
    valid: 1,
    unit,
    load_state: 'loaded',
    active_state: active
      ? 'active'
      : 'inactive',
    sub_state: active
      ? 'waiting'
      : 'dead',
    enabled_state: active
      ? 'enabled'
      : 'static',
    result: 'success',
    exit_status: '0',
    last_exit: null,
  };
}

function fixture(
  timestamp = NOW - 30,
): ExtValidSnapshot {
  return {
    version: '1.0.0',
    schema_version: 1,
    timestamp_epoch: timestamp,
    timestamp_iso: iso(timestamp),
    valid: 1,

    database: {
      valid: 1,
      integrity_ok: 1,
      size_bytes: 49152,
    },

    synchronization: {
      threshold_seconds: 600,
      fresh: true,
      sources: [
        {
          source_name: 'example-publisher',
          generation: 1,
          snapshot_time: iso(NOW - 120),
          synced_at: iso(NOW - 120),
          age_seconds: 90,
          fresh: true,
        },
      ],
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

    sanctions: [
      {
        sanction_id: 'synthetic-sanction-1',
        revision: 1,
        source_ip: '192.0.2.10',
        action: 'BAN',
        status: 'ACTIVE',
        effective_status: 'ACTIVE',
        expires_at: iso(NOW + 3600),
        received_at: iso(NOW - 120),
        source_generation: 1,
        historical_add_verified: true,
      },
    ],

    operation_counts: [
      {
        action: 'ADD',
        status: 'VERIFIED',
        count: 1,
      },
    ],

    operations: [
      {
        id: 1,
        ip: '192.0.2.10',
        action: 'ADD',
        status: 'VERIFIED',
        desired_expiry: iso(NOW + 3600),
        source_generation: 1,
        created_at: iso(NOW - 100),
        updated_at: iso(NOW - 99),
      },
    ],

    operations_exported: 1,
    operations_truncated: false,

    services: {
      sync: service('example-sync.service'),
      apply: service('example-apply.service'),
      sync_timer: service(
        'example-sync.timer',
        true,
      ),
      apply_timer: service(
        'example-apply.timer',
        true,
      ),
      qualification: {
        ...service(
          'example-qualification.timer',
        ),
        enabled_state: 'disabled',
      },
    },
  };
}

describe('EXT snapshot validator', () => {
  it('accepts a valid schema 1 snapshot', () => {
    expect(
      validateExtSnapshot(fixture()),
    ).toBe(true);
  });

  it('rejects an unsupported schema', () => {
    expect(
      validateExtSnapshot({
        ...fixture(),
        schema_version: 99,
      }),
    ).toBe(false);
  });

  it('rejects incomplete data', () => {
    expect(
      validateExtSnapshot({
        version: '1.0.0',
        valid: 1,
      }),
    ).toBe(false);
  });

  it('rejects unexpected fields', () => {
    expect(
      validateExtSnapshot({
        ...fixture(),
        internal_debug: 'unexpected',
      }),
    ).toBe(false);
  });

  it('rejects unexpected nested fields', () => {
    const data = fixture();

    const invalid = {
      ...data,
      operations: [
        {
          ...data.operations[0],
          internal_details: 'unexpected',
        },
      ],
    };

    expect(
      validateExtSnapshot(invalid),
    ).toBe(false);
  });

  it('rejects an invalid IP address', () => {
    const data = fixture();

    data.sanctions[0].source_ip = 'invalid';

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('accepts an IPv6 address', () => {
    const data = fixture();

    data.sanctions[0].source_ip = '2001:db8::1';
    data.operations[0].ip = '2001:db8::1';

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });

  it('rejects inconsistent timestamps', () => {
    const data = fixture();

    data.timestamp_epoch += 10;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects inconsistent sanction counters', () => {
    const data = fixture();

    data.summary.sanctions_total = 99;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects inconsistent operation counters', () => {
    const data = fixture();

    data.summary.operations_total = 99;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('rejects duplicate sanction identifiers', () => {
    const data = fixture();

    data.sanctions.push({
      ...data.sanctions[0],
    });

    data.summary.sanctions_total = 2;
    data.summary.sanctions_active = 2;

    expect(
      validateExtSnapshot(data),
    ).toBe(false);
  });

  it('accepts a truncated operation history', () => {
    const data = fixture();

    data.summary.operations_total = 2;
    data.summary.operations_verified_add = 2;
    data.operation_counts[0].count = 2;
    data.operations_truncated = true;

    expect(
      validateExtSnapshot(data),
    ).toBe(true);
  });
});

describe('EXT secure snapshot reader', () => {
  let directory: string;
  let file: string;
  let config: ExtEnabledConfig;

  beforeEach(async () => {
    directory = await mkdtemp(
      join(tmpdir(), 'crowdsec-ext-test-'),
    );

    file = join(directory, 'snapshot.json');

    const loaded = loadExtConfig({
      TIICOHOME_EXT_ENABLED: 'true',
      TIICOHOME_EXT_SNAPSHOT_FILE: file,
    });

    if (!loaded.enabled) {
      throw new Error(
        'Unexpected disabled test configuration',
      );
    }

    config = loaded;
  });

  afterEach(async () => {
    await rm(directory, {
      recursive: true,
      force: true,
    });
  });

  async function save(
    data: unknown,
  ): Promise<void> {
    await writeFile(
      file,
      JSON.stringify(data),
      { mode: 0o600 },
    );
  }

  it('returns DISABLED without reading a file', async () => {
    const disabled = loadExtConfig({});

    const result = await readExtSnapshot(
      disabled,
      NOW,
    );

    expect(result.availability).toBe('DISABLED');
    expect(result.snapshot).toBeNull();
  });

  it('returns MISSING for an absent file', async () => {
    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('MISSING');
    expect(result.snapshot).toBeNull();
  });

  it('returns AVAILABLE for a fresh snapshot', async () => {
    await save(fixture());

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('AVAILABLE');
    expect(result.snapshot_age_seconds).toBe(30);
    expect(result.snapshot?.summary.active_ips).toBe(1);
  });

  it('returns STALE for an old snapshot', async () => {
    await save(fixture(NOW - 181));

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('STALE');
    expect(result.snapshot).toBeNull();
  });

  it('accepts the exact freshness threshold', async () => {
    await save(fixture(NOW - 180));

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('AVAILABLE');
  });

  it('rejects excessive future timestamps', async () => {
    await save(fixture(NOW + 60));

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('INVALID');
  });

  it('accepts minor clock skew', async () => {
    await save(fixture(NOW + 3));

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('AVAILABLE');
    expect(result.snapshot_age_seconds).toBe(0);
  });

  it('rejects malformed JSON', async () => {
    await writeFile(file, '{invalid');

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('INVALID');
  });

  it('rejects invalid UTF-8', async () => {
    await writeFile(
      file,
      Buffer.from([0xff, 0xfe]),
    );

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('INVALID');
  });

  it('rejects an empty file', async () => {
    await writeFile(file, '');

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('INVALID');
  });

  it('rejects oversized files', async () => {
    await save(fixture());

    const limitedConfig = {
      ...config,
      maxSnapshotSizeBytes: 128,
    };

    const result = await readExtSnapshot(
      limitedConfig,
      NOW,
    );

    expect(result.availability).toBe('INVALID');
  });

  it('rejects symbolic links', async () => {
    const target = join(
      directory,
      'target.json',
    );

    await writeFile(
      target,
      JSON.stringify(fixture()),
    );

    await symlink(target, file);

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('INVALID');
  });

  it('rejects a directory', async () => {
    await mkdir(file);

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('INVALID');
  });

  it('handles collector failure without exposing errors', async () => {
    await save({
      version: '1.0.0',
      schema_version: 1,
      timestamp_epoch: NOW - 10,
      timestamp_iso: iso(NOW - 10),
      valid: 0,
      error: 'Synthetic internal error',
    });

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('UNAVAILABLE');
    expect(result.snapshot).toBeNull();

    expect(
      JSON.stringify(result),
    ).not.toContain('Synthetic internal error');
  });

  it('rejects failed database integrity checks', async () => {
    const data = fixture();

    data.database.integrity_ok = 0;

    await save(data);

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('UNAVAILABLE');
    expect(result.snapshot).toBeNull();
  });

  it('recalculates synchronization age', async () => {
    await save(fixture());

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(
      result.snapshot?.synchronization.sources[0]
        .age_seconds,
    ).toBe(120);
  });

  it('reports stale synchronization in a fresh snapshot', async () => {
    const data = fixture();

    data.synchronization.sources[0].synced_at =
      iso(NOW - 601);

    await save(data);

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(result.availability).toBe('AVAILABLE');

    expect(
      result.snapshot?.synchronization.fresh,
    ).toBe(false);
  });

  it('does not treat historical operations as current RouterOS state', async () => {
    await save(fixture());

    const result = await readExtSnapshot(
      config,
      NOW,
    );

    expect(
      result.snapshot?.summary.operations_verified_add,
    ).toBe(1);

    expect(
      result.snapshot?.summary.routeros_current_ips,
    ).toBeNull();
  });

  it('never modifies the snapshot file', async () => {
    await save(fixture());

    const before = await readFile(file);

    await readExtSnapshot(config, NOW);

    const after = await readFile(file);

    expect(after.equals(before)).toBe(true);
  });

  it('does not retain stale cached data after file removal', async () => {
    await save(fixture());

    const first = await readExtSnapshot(
      config,
      NOW,
    );

    expect(first.availability).toBe('AVAILABLE');

    await rm(file);

    const second = await readExtSnapshot(
      config,
      NOW,
    );

    expect(second.availability).toBe('MISSING');
    expect(second.snapshot).toBeNull();
  });
});
