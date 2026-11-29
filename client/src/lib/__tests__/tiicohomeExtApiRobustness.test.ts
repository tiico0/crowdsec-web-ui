/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - API Robustness Tests
 * ============================================================================
 *
 * File          : tiicohomeExtApiRobustness.test.ts
 * Location      : client/src/lib/__tests__/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec EXT GUI qualification
 * Target        : V0.1.0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Extended frontend API protocol and error qualification.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Validate HTTP error normalization.
 * - Validate request and response body cancellation.
 * - Reject incompatible response envelopes.
 * - Verify available snapshot response handling.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest.
 * Native Fetch API.
 * EXT frontend API client.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Run with vitest.client.config.ts.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Explicit assertions for protocol and error handling.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic responses only.
 * No external network or production data.
 * No credentials or infrastructure access.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep envelope tests aligned with shared API contracts.
 * Preserve authentication and cancellation semantics.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial API robustness qualification.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  fetchExtSnapshot,
  isExtApiResponse,
} from '../tiicohomeExtApi';

import {
  sessionFetch,
} from '../sessionFetch';

vi.mock('../sessionFetch', () => ({
  sessionFetch: vi.fn(),
}));

vi.mock('../basePath', () => ({
  apiUrl: (path: string) => `/test-base${path}`,
}));

const mockedFetch = vi.mocked(sessionFetch);

function jsonResponse(
  body: unknown,
  status = 200,
): Response {
  return new Response(
    JSON.stringify(body),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
      },
    },
  );
}

function availableResponse() {
  return {
    enabled: true,
    availability: 'AVAILABLE',
    snapshot_age_seconds: 30,
    snapshot_max_age_seconds: 180,

    snapshot: {
      version: '1.0.0',
      schema_version: 1,
      timestamp_epoch: 1795953600,
      timestamp_iso: '2026-11-29T12:00:00Z',
      valid: 1,

      database: {
        valid: 1,
        integrity_ok: 1,
        size_bytes: 49152,
      },

      synchronization: {
        threshold_seconds: 600,
        sources: [],
        fresh: false,
      },

      summary: {
        sanctions_total: 0,
        sanctions_active: 0,
        sanctions_expired: 0,
        sanctions_revoked: 0,
        sanctions_unknown: 0,
        active_ips: 0,
        active_ips_without_verified_add: 0,
        operations_total: 0,
        operations_verified_add: 0,
        operations_unresolved: 0,
        routeros_current_ips: null,
      },

      sanctions: [],
      operations: [],
      operation_counts: [],
      operations_exported: 0,
      operations_truncated: false,

      services: {
        sync: {
          valid: 1,
          unit: 'example-sync.service',
        },
        apply: {
          valid: 1,
          unit: 'example-apply.service',
        },
        sync_timer: {
          valid: 1,
          unit: 'example-sync.timer',
        },
        apply_timer: {
          valid: 1,
          unit: 'example-apply.timer',
        },
        qualification: {
          valid: 1,
          unit: 'example-qualification.timer',
        },
      },
    },
  };
}

beforeEach(() => {
  mockedFetch.mockReset();
});

describe('EXT API HTTP robustness', () => {
  it.each([
    [403, 'FORBIDDEN'],
    [404, 'HTTP_ERROR'],
    [429, 'HTTP_ERROR'],
    [503, 'SERVER_ERROR'],
  ])(
    'normalizes HTTP %i to %s',
    async (status, code) => {
      mockedFetch.mockResolvedValueOnce(
        jsonResponse({}, status),
      );

      await expect(
        fetchExtSnapshot(),
      ).rejects.toMatchObject({
        code,
        status,
      });
    },
  );

  it('normalizes non-JSON HTTP errors', async () => {
    mockedFetch.mockResolvedValueOnce(
      new Response('Synthetic gateway failure', {
        status: 502,
        headers: {
          'Content-Type': 'text/plain',
        },
      }),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'SERVER_ERROR',
      status: 502,
    });
  });

  it('normalizes HTTP errors with primitive JSON bodies', async () => {
    mockedFetch.mockResolvedValueOnce(
      jsonResponse('Synthetic error', 403),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
      status: 403,
    });
  });

  it('preserves AbortError without an explicit signal', async () => {
    const error = new Error('Synthetic cancellation');

    error.name = 'AbortError';

    mockedFetch.mockRejectedValueOnce(error);

    await expect(
      fetchExtSnapshot(),
    ).rejects.toBe(error);
  });

  it('preserves cancellation during JSON body reading', async () => {
    const controller = new AbortController();

    const error = new DOMException(
      'Synthetic cancellation',
      'AbortError',
    );

    const response = jsonResponse(
      availableResponse(),
    );

    vi.spyOn(
      response,
      'json',
    ).mockImplementationOnce(async () => {
      controller.abort();
      throw error;
    });

    mockedFetch.mockResolvedValueOnce(response);

    await expect(
      fetchExtSnapshot(controller.signal),
    ).rejects.toBe(error);

    expect(controller.signal.aborted).toBe(true);
  });

  it('rejects a successful response without content type', async () => {
    mockedFetch.mockResolvedValueOnce(
      new Response(
        new TextEncoder().encode('{}'),
        { status: 200 },
      ),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status: 200,
    });
  });

  it('rejects valid JSON with an incompatible envelope', async () => {
    mockedFetch.mockResolvedValueOnce(
      jsonResponse({
        enabled: true,
        availability: 'UNSUPPORTED',
      }),
    );

    await expect(
      fetchExtSnapshot(),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status: 200,
    });
  });

  it('accepts a valid available snapshot response', async () => {
    const data = availableResponse();

    mockedFetch.mockResolvedValueOnce(
      jsonResponse(data),
    );

    await expect(
      fetchExtSnapshot(),
    ).resolves.toEqual(data);
  });
});

describe('EXT API envelope robustness', () => {
  it.each([
    null,
    [],
    'invalid',
    42,
  ])(
    'rejects a non-object envelope: %j',
    value => {
      expect(
        isExtApiResponse(value),
      ).toBe(false);
    },
  );

  it.each([
    { enabled: 'true' },
    { enabled: false },
    { availability: 42 },
    { snapshot_max_age_seconds: 0 },
    { snapshot_max_age_seconds: -1 },
    { snapshot_max_age_seconds: 1.5 },
    { snapshot_max_age_seconds: '180' },
    { snapshot_age_seconds: -1 },
    { snapshot_age_seconds: null },
    { snapshot_age_seconds: 181 },
    { snapshot: [] },
  ])(
    'rejects invalid envelope fields: %j',
    override => {
      expect(
        isExtApiResponse({
          ...availableResponse(),
          ...override,
        }),
      ).toBe(false);
    },
  );

  it.each([
    { valid: 0 },
    { schema_version: 99 },
    { version: null },
    { timestamp_epoch: -1 },
    { timestamp_iso: 'invalid-date' },
    { database: null },
    { synchronization: null },
    { summary: null },
    { services: null },
    { sanctions: null },
    { operations: null },
    { operation_counts: null },
    { operations_exported: -1 },
    { operations_exported: 1 },
    { operations_truncated: 'false' },
  ])(
    'rejects incompatible snapshot fields: %j',
    override => {
      const data = availableResponse();

      expect(
        isExtApiResponse({
          ...data,
          snapshot: {
            ...data.snapshot,
            ...override,
          },
        }),
      ).toBe(false);
    },
  );

  it('accepts the exact maximum snapshot age', () => {
    const data = availableResponse();

    data.snapshot_age_seconds = 180;

    expect(
      isExtApiResponse(data),
    ).toBe(true);
  });
});
