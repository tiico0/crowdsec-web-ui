/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Module Configuration
 * ============================================================================
 *
 * File          : config.ts
 * Location      : server/tiicohome-ext/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 * JSON schema   : 1
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Load and validate the optional EXT module configuration from
 * environment variables.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Disable the module by default.
 * - Require explicit activation.
 * - Validate the configured snapshot file path.
 * - Validate the maximum snapshot age.
 * - Avoid dependencies on private infrastructure settings.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * - Node.js standard library.
 * - Shared EXT data contracts.
 *
 * CONFIGURATION
 * ----------------------------------------------------------------------------
 * TIICOHOME_EXT_ENABLED
 * TIICOHOME_EXT_SNAPSHOT_FILE
 * TIICOHOME_EXT_MAX_AGE_SECONDS
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Invoked by the backend during module initialization.
 * Does not perform filesystem or network operations.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Invalid configuration is reported through explicit errors.
 * No credentials or environment values are logged.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Read-only configuration.
 * Absolute snapshot path required when enabled.
 * Invalid configuration must not activate the module.
 * No private infrastructure data or credentials.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep defaults synchronized with shared EXT contracts.
 * Preserve disabled-by-default behavior.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial environment-based configuration.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { isAbsolute } from 'node:path';

import {
  EXT_SNAPSHOT_MAX_AGE_SECONDS,
} from '../../shared/tiicohome-ext-types';

export const EXT_MIN_MAX_AGE_SECONDS = 60;

export const EXT_MAX_MAX_AGE_SECONDS = 3600;

export const EXT_MAX_SNAPSHOT_SIZE_BYTES =
  16 * 1024 * 1024;

export interface ExtDisabledConfig {
  enabled: false;
  snapshotFile: null;
  maxAgeSeconds: number;
  maxSnapshotSizeBytes: number;
}

export interface ExtEnabledConfig {
  enabled: true;
  snapshotFile: string;
  maxAgeSeconds: number;
  maxSnapshotSizeBytes: number;
}

export type ExtModuleConfig =
  | ExtDisabledConfig
  | ExtEnabledConfig;

export class ExtConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExtConfigError';
  }
}

function parseEnabled(
  value: string | undefined,
): boolean {
  if (value === undefined || value.trim() === '') {
    return false;
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === 'true' || normalized === '1') {
    return true;
  }

  if (normalized === 'false' || normalized === '0') {
    return false;
  }

  throw new ExtConfigError(
    'TIICOHOME_EXT_ENABLED must be true, false, 1 or 0.',
  );
}

function parseSnapshotFile(
  value: string | undefined,
): string {
  const path = value?.trim();

  if (!path) {
    throw new ExtConfigError(
      'TIICOHOME_EXT_SNAPSHOT_FILE is required.',
    );
  }

  if (!isAbsolute(path)) {
    throw new ExtConfigError(
      'TIICOHOME_EXT_SNAPSHOT_FILE must be an absolute path.',
    );
  }

  if (path.includes('\0')) {
    throw new ExtConfigError(
      'TIICOHOME_EXT_SNAPSHOT_FILE contains invalid characters.',
    );
  }

  return path;
}

function parseMaxAge(
  value: string | undefined,
): number {
  if (value === undefined || value.trim() === '') {
    return EXT_SNAPSHOT_MAX_AGE_SECONDS;
  }

  const normalized = value.trim();

  if (!/^\d+$/.test(normalized)) {
    throw new ExtConfigError(
      'TIICOHOME_EXT_MAX_AGE_SECONDS must be an integer.',
    );
  }

  const seconds = Number(normalized);

  if (
    !Number.isSafeInteger(seconds) ||
    seconds < EXT_MIN_MAX_AGE_SECONDS ||
    seconds > EXT_MAX_MAX_AGE_SECONDS
  ) {
    throw new ExtConfigError(
      'TIICOHOME_EXT_MAX_AGE_SECONDS must be between 60 and 3600.',
    );
  }

  return seconds;
}

export function loadExtConfig(
  env: NodeJS.ProcessEnv = process.env,
): ExtModuleConfig {
  const enabled = parseEnabled(
    env.TIICOHOME_EXT_ENABLED,
  );

  if (!enabled) {
    return {
      enabled: false,
      snapshotFile: null,
      maxAgeSeconds:
        EXT_SNAPSHOT_MAX_AGE_SECONDS,
      maxSnapshotSizeBytes:
        EXT_MAX_SNAPSHOT_SIZE_BYTES,
    };
  }

  return {
    enabled: true,
    snapshotFile: parseSnapshotFile(
      env.TIICOHOME_EXT_SNAPSHOT_FILE,
    ),
    maxAgeSeconds: parseMaxAge(
      env.TIICOHOME_EXT_MAX_AGE_SECONDS,
    ),
    maxSnapshotSizeBytes:
      EXT_MAX_SNAPSHOT_SIZE_BYTES,
  };
}
