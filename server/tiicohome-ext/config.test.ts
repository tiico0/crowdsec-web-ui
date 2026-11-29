/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Configuration Tests
 * ============================================================================
 *
 * File          : config.test.ts
 * Location      : server/tiicohome-ext/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec EXT GUI qualification
 * Target        : V0.1.0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Validate optional module configuration and activation safeguards.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Verify disabled-by-default behavior.
 * - Reject malformed activation values.
 * - Require an absolute snapshot path.
 * - Enforce freshness configuration boundaries.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest and EXT configuration module.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * pnpm exec vitest run server/tiicohome-ext/config.test.ts
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Explicit assertions for configuration validation.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic environment variables only.
 * No production paths, credentials or filesystem access.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep tests aligned with the configuration contract.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial dedicated configuration tests.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  ExtConfigError,
  loadExtConfig,
} from './config';

const snapshotFile =
  '/example/qualification/snapshot.json';

const enabledEnv = {
  TIICOHOME_EXT_ENABLED: 'true',
  TIICOHOME_EXT_SNAPSHOT_FILE: snapshotFile,
};

describe('EXT module configuration', () => {
  it('is disabled by default', () => {
    expect(loadExtConfig({})).toEqual({
      enabled: false,
      snapshotFile: null,
      maxAgeSeconds: 180,
      maxSnapshotSizeBytes: 16 * 1024 * 1024,
    });
  });

  it.each([
    '',
    ' ',
    'false',
    'FALSE',
    '0',
    ' false ',
  ])('accepts disabled value %j', value => {
    expect(loadExtConfig({
      TIICOHOME_EXT_ENABLED: value,
    }).enabled).toBe(false);
  });

  it.each([
    'true',
    'TRUE',
    '1',
    ' true ',
  ])('accepts enabled value %j', value => {
    expect(loadExtConfig({
      ...enabledEnv,
      TIICOHOME_EXT_ENABLED: value,
    })).toEqual({
      enabled: true,
      snapshotFile,
      maxAgeSeconds: 180,
      maxSnapshotSizeBytes: 16 * 1024 * 1024,
    });
  });

  it.each([
    'yes',
    'on',
    '2',
    'invalid',
  ])('rejects activation value %j', value => {
    expect(() => loadExtConfig({
      TIICOHOME_EXT_ENABLED: value,
    })).toThrow(ExtConfigError);
  });

  it('ignores invalid secondary settings when disabled', () => {
    expect(loadExtConfig({
      TIICOHOME_EXT_ENABLED: 'false',
      TIICOHOME_EXT_SNAPSHOT_FILE: 'relative',
      TIICOHOME_EXT_MAX_AGE_SECONDS: 'invalid',
    }).enabled).toBe(false);
  });

  it('requires a snapshot path when enabled', () => {
    expect(() => loadExtConfig({
      TIICOHOME_EXT_ENABLED: 'true',
    })).toThrow(ExtConfigError);
  });

  it.each([
    '',
    ' ',
    'snapshot.json',
    './snapshot.json',
    '../snapshot.json',
    '/example/\0snapshot.json',
  ])('rejects snapshot path %j', value => {
    expect(() => loadExtConfig({
      ...enabledEnv,
      TIICOHOME_EXT_SNAPSHOT_FILE: value,
    })).toThrow(ExtConfigError);
  });

  it('trims an absolute snapshot path', () => {
    expect(loadExtConfig({
      ...enabledEnv,
      TIICOHOME_EXT_SNAPSHOT_FILE:
        ` ${snapshotFile} `,
    }).snapshotFile).toBe(snapshotFile);
  });

  it.each([
    '',
    ' ',
  ])('uses default age for %j', value => {
    expect(loadExtConfig({
      ...enabledEnv,
      TIICOHOME_EXT_MAX_AGE_SECONDS: value,
    }).maxAgeSeconds).toBe(180);
  });

  it.each([
    ['60', 60],
    ['180', 180],
    ['3600', 3600],
    [' 120 ', 120],
  ])('accepts maximum age %j', (value, expected) => {
    expect(loadExtConfig({
      ...enabledEnv,
      TIICOHOME_EXT_MAX_AGE_SECONDS: value,
    }).maxAgeSeconds).toBe(expected);
  });

  it.each([
    '0',
    '59',
    '3601',
    '-1',
    '60.5',
    '1e2',
    'NaN',
    'Infinity',
    '9007199254740992',
  ])('rejects maximum age %j', value => {
    expect(() => loadExtConfig({
      ...enabledEnv,
      TIICOHOME_EXT_MAX_AGE_SECONDS: value,
    })).toThrow(ExtConfigError);
  });

  it('does not mutate environment variables', () => {
    const env = Object.freeze({
      ...enabledEnv,
    });

    expect(() => loadExtConfig(env)).not.toThrow();
    expect(env).toEqual(enabledEnv);
  });
});
