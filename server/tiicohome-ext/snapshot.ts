/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Secure Snapshot Reader
 * ============================================================================
 *
 * File          : snapshot.ts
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
 * Read and validate EXT collector snapshots through a bounded,
 * read-only filesystem interface.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Reject oversized or malformed snapshots.
 * - Reject symbolic links and non-regular files.
 * - Validate collector status and snapshot freshness.
 * - Recalculate synchronization freshness at read time.
 * - Return normalized availability states.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Node.js standard library.
 * EXT configuration and runtime validator.
 * Shared EXT data contracts.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Invoked by the authenticated EXT API endpoint.
 * No background scheduler or persistent cache.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Reports normalized availability states.
 * Internal filesystem errors and paths are not exposed.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Read-only file descriptor.
 * Bounded file reads.
 * No database access.
 * No network access.
 * No RouterOS operations.
 * No writes to collector data.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep availability behavior compatible with the frontend.
 * Review read limits and timestamp handling as schemas evolve.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial secure snapshot reader.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { constants } from 'node:fs';

import {
  open,
  type FileHandle,
} from 'node:fs/promises';

import {
  type ExtApiResponse,
  type ExtAvailability,
  type ExtValidSnapshot,
} from '../../shared/tiicohome-ext-types';

import {
  type ExtModuleConfig,
} from './config';

import {
  validateExtSnapshot,
} from './validator';

const FUTURE_TOLERANCE_SECONDS = 5;

const READ_CHUNK_SIZE = 64 * 1024;

class InvalidSnapshotFileError extends Error {
  constructor() {
    super('Invalid snapshot file');
    this.name = 'InvalidSnapshotFileError';
  }
}

function response(
  config: ExtModuleConfig,
  availability: ExtAvailability,
  ageSeconds: number | null = null,
  snapshot: ExtValidSnapshot | null = null,
): ExtApiResponse {
  return {
    enabled: config.enabled,
    availability,
    snapshot_age_seconds: ageSeconds,
    snapshot_max_age_seconds:
      config.maxAgeSeconds,
    snapshot,
  };
}

function errorCode(
  error: unknown,
): string | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    return error.code;
  }

  return undefined;
}

async function readBoundedFile(
  path: string,
  maxBytes: number,
): Promise<string> {
  let handle: FileHandle | undefined;

  try {
    handle = await open(
      path,
      constants.O_RDONLY |
      constants.O_NOFOLLOW |
      constants.O_NONBLOCK,
    );

    const stat = await handle.stat();

    if (
      !stat.isFile() ||
      stat.size <= 0 ||
      stat.size > maxBytes
    ) {
      throw new InvalidSnapshotFileError();
    }

    const chunks: Buffer[] = [];

    let totalBytes = 0;

    while (true) {
      const remaining =
        maxBytes + 1 - totalBytes;

      if (remaining <= 0) {
        throw new InvalidSnapshotFileError();
      }

      const buffer = Buffer.allocUnsafe(
        Math.min(
          READ_CHUNK_SIZE,
          remaining,
        ),
      );

      const { bytesRead } = await handle.read(
        buffer,
        0,
        buffer.length,
        null,
      );

      if (bytesRead === 0) {
        break;
      }

      totalBytes += bytesRead;

      if (totalBytes > maxBytes) {
        throw new InvalidSnapshotFileError();
      }

      chunks.push(
        buffer.subarray(0, bytesRead),
      );
    }

    if (totalBytes === 0) {
      throw new InvalidSnapshotFileError();
    }

    const finalStat = await handle.stat();

    if (
      finalStat.size !== totalBytes ||
      finalStat.size !== stat.size ||
      finalStat.mtimeMs !== stat.mtimeMs
    ) {
      throw new InvalidSnapshotFileError();
    }

    try {
      return new TextDecoder(
        'utf-8',
        { fatal: true },
      ).decode(
        Buffer.concat(chunks, totalBytes),
      );
    } catch {
      throw new InvalidSnapshotFileError();
    }
  } finally {
    if (handle) {
      await handle.close();
    }
  }
}

function refreshSynchronization(
  snapshot: ExtValidSnapshot,
  nowEpoch: number,
): ExtValidSnapshot {
  const threshold =
    snapshot.synchronization.threshold_seconds;

  const sources =
    snapshot.synchronization.sources.map(
      source => {
        const syncedAt = Math.floor(
          Date.parse(source.synced_at) / 1000,
        );

        const age = nowEpoch - syncedAt;

        const validTime =
          Number.isFinite(age) &&
          age >= -FUTURE_TOLERANCE_SECONDS;

        const ageSeconds = validTime
          ? Math.max(0, age)
          : null;

        return {
          ...source,
          age_seconds: ageSeconds,
          fresh:
            ageSeconds !== null &&
            ageSeconds <= threshold,
        };
      },
    );

  return {
    ...snapshot,
    synchronization: {
      ...snapshot.synchronization,
      sources,
      fresh:
        sources.length > 0 &&
        sources.every(source => source.fresh),
    },
  };
}

export async function readExtSnapshot(
  config: ExtModuleConfig,
  nowEpoch?: number,
): Promise<ExtApiResponse> {
  if (!config.enabled) {
    return response(config, 'DISABLED');
  }

  let raw: string;

  try {
    raw = await readBoundedFile(
      config.snapshotFile,
      config.maxSnapshotSizeBytes,
    );
  } catch (error) {
    const code = errorCode(error);

    if (code === 'ENOENT') {
      return response(config, 'MISSING');
    }

    if (
      error instanceof InvalidSnapshotFileError ||
      code === 'ELOOP' ||
      code === 'EISDIR'
    ) {
      return response(config, 'INVALID');
    }

    return response(config, 'UNAVAILABLE');
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    return response(config, 'INVALID');
  }

  if (!validateExtSnapshot(parsed)) {
    return response(config, 'INVALID');
  }

  const currentEpoch =
    nowEpoch ??
    Math.floor(Date.now() / 1000);

  if (!Number.isSafeInteger(currentEpoch)) {
    return response(config, 'UNAVAILABLE');
  }

  const rawAge =
    currentEpoch - parsed.timestamp_epoch;

  if (rawAge < -FUTURE_TOLERANCE_SECONDS) {
    return response(config, 'INVALID');
  }

  const ageSeconds = Math.max(0, rawAge);

  if (parsed.valid === 0) {
    return response(
      config,
      'UNAVAILABLE',
      ageSeconds,
    );
  }

  if (
    parsed.database.valid !== 1 ||
    parsed.database.integrity_ok !== 1
  ) {
    return response(
      config,
      'UNAVAILABLE',
      ageSeconds,
    );
  }

  if (ageSeconds > config.maxAgeSeconds) {
    return response(
      config,
      'STALE',
      ageSeconds,
    );
  }

  const snapshot = refreshSynchronization(
    parsed,
    currentEpoch,
  );

  return response(
    config,
    'AVAILABLE',
    ageSeconds,
    snapshot,
  );
}
