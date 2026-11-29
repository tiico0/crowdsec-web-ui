/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Frontend API Client
 * ============================================================================
 *
 * File          : tiicohomeExtApi.ts
 * Location      : client/src/lib/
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
 * Read-only HTTP client for the authenticated EXT snapshot API.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Reuse native session management.
 * - Respect the application base path.
 * - Normalize HTTP and protocol errors.
 * - Prevent reuse of cached security information.
 * - Support cancellation of pending requests.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Native CrowdSec Web UI sessionFetch and apiUrl.
 * Shared EXT TypeScript contracts.
 * Browser Fetch API.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Invoked by the EXT React data hook.
 * GET /api/tiicohome/ext
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Normalized error codes for frontend rendering.
 * No logging of snapshot contents.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Read-only same-origin requests.
 * No browser persistent storage.
 * No external API calls.
 * No credentials or private infrastructure configuration.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep API responses synchronized with backend contracts.
 * Preserve native authentication invalidation behavior.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial EXT frontend API client.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  EXT_SCHEMA_VERSION,
  type ExtApiResponse,
  type ExtAvailability,
} from '../../../shared/tiicohome-ext-types';

import { apiUrl } from './basePath';

import { sessionFetch } from './sessionFetch';

export const EXT_API_PATH =
  '/api/tiicohome/ext';

export type ExtApiErrorCode =
  | 'UNAUTHORIZED'
  | 'AUTH_REQUIRED'
  | 'PASSWORD_CHANGE_REQUIRED'
  | 'FORBIDDEN'
  | 'CONFIGURATION_INVALID'
  | 'SERVER_ERROR'
  | 'HTTP_ERROR'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE';

export class ExtApiError extends Error {
  constructor(
    public readonly code: ExtApiErrorCode,
    public readonly status: number | null = null,
  ) {
    super(code);
    this.name = 'ExtApiError';
  }
}

const AVAILABILITY_STATES:
  readonly ExtAvailability[] = [
    'AVAILABLE',
    'DISABLED',
    'MISSING',
    'INVALID',
    'STALE',
    'UNAVAILABLE',
  ];

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isNonNegativeInteger(
  value: unknown,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

export function isExtApiResponse(
  value: unknown,
): value is ExtApiResponse {
  if (!isRecord(value)) {
    return false;
  }

  if (
    typeof value.enabled !== 'boolean' ||
    typeof value.availability !== 'string' ||
    !AVAILABILITY_STATES.includes(
      value.availability as ExtAvailability,
    ) ||
    !isNonNegativeInteger(
      value.snapshot_max_age_seconds,
    ) ||
    value.snapshot_max_age_seconds === 0 ||
    (
      value.snapshot_age_seconds !== null &&
      !isNonNegativeInteger(
        value.snapshot_age_seconds,
      )
    )
  ) {
    return false;
  }

  if (value.availability === 'DISABLED') {
    return (
      value.enabled === false &&
      value.snapshot === null &&
      value.snapshot_age_seconds === null
    );
  }

  if (!value.enabled) {
    return false;
  }

  if (value.availability !== 'AVAILABLE') {
    return value.snapshot === null;
  }

  if (
    value.snapshot_age_seconds === null ||
    value.snapshot_age_seconds >
      value.snapshot_max_age_seconds
  ) {
    return false;
  }

  if (!isRecord(value.snapshot)) {
    return false;
  }

  const snapshot = value.snapshot;

  return (
    snapshot.valid === 1 &&
    snapshot.schema_version ===
      EXT_SCHEMA_VERSION &&
    typeof snapshot.version === 'string' &&
    isNonNegativeInteger(
      snapshot.timestamp_epoch,
    ) &&
    typeof snapshot.timestamp_iso === 'string' &&
    Number.isFinite(
      Date.parse(snapshot.timestamp_iso),
    ) &&
    isRecord(snapshot.database) &&
    isRecord(snapshot.synchronization) &&
    isRecord(snapshot.summary) &&
    isRecord(snapshot.services) &&
    Array.isArray(snapshot.sanctions) &&
    Array.isArray(snapshot.operations) &&
    Array.isArray(snapshot.operation_counts) &&
    isNonNegativeInteger(
      snapshot.operations_exported,
    ) &&
    snapshot.operations_exported ===
      snapshot.operations.length &&
    typeof snapshot.operations_truncated ===
      'boolean'
  );
}

async function getHttpError(
  response: Response,
): Promise<ExtApiError> {
  let code: unknown;

  try {
    const payload: unknown =
      await response.json();

    if (isRecord(payload)) {
      code = payload.code;
    }
  } catch {
    // HTTP status remains sufficient.
  }

  if (response.status === 401) {
    return new ExtApiError(
      'UNAUTHORIZED',
      401,
    );
  }

  if (response.status === 403) {
    if (code === 'EXT_AUTH_REQUIRED') {
      return new ExtApiError(
        'AUTH_REQUIRED',
        403,
      );
    }

    if (
      code === 'PASSWORD_CHANGE_REQUIRED'
    ) {
      return new ExtApiError(
        'PASSWORD_CHANGE_REQUIRED',
        403,
      );
    }

    return new ExtApiError(
      'FORBIDDEN',
      403,
    );
  }

  if (
    response.status === 503 &&
    code === 'EXT_CONFIGURATION_INVALID'
  ) {
    return new ExtApiError(
      'CONFIGURATION_INVALID',
      503,
    );
  }

  if (response.status >= 500) {
    return new ExtApiError(
      'SERVER_ERROR',
      response.status,
    );
  }

  return new ExtApiError(
    'HTTP_ERROR',
    response.status,
  );
}

export async function fetchExtSnapshot(
  signal?: AbortSignal,
): Promise<ExtApiResponse> {
  let response: Response;

  try {
    response = await sessionFetch(
      apiUrl(EXT_API_PATH),
      {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        headers: {
          Accept: 'application/json',
        },
        signal,
      },
    );
  } catch (error) {
    if (
      signal?.aborted ||
      (
        error instanceof Error &&
        error.name === 'AbortError'
      )
    ) {
      throw error;
    }

    throw new ExtApiError(
      'NETWORK_ERROR',
    );
  }

  if (!response.ok) {
    throw await getHttpError(response);
  }

  const contentType =
    response.headers.get('Content-Type') ?? '';

  if (
    !contentType
      .toLowerCase()
      .includes('application/json')
  ) {
    throw new ExtApiError(
      'INVALID_RESPONSE',
      response.status,
    );
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    throw new ExtApiError(
      'INVALID_RESPONSE',
      response.status,
    );
  }

  if (!isExtApiResponse(payload)) {
    throw new ExtApiError(
      'INVALID_RESPONSE',
      response.status,
    );
  }

  return payload;
}
