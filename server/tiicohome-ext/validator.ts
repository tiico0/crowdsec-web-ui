/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Snapshot Validator
 * ============================================================================
 *
 * File          : validator.ts
 * Location      : server/tiicohome-ext/
 * Version       : 0.1.1
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 * JSON schema   : 1
 * Collector     : 1.0.0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Runtime validation of untrusted EXT JSON snapshots.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Validate schema version and field types.
 * - Reject unexpected fields.
 * - Validate IP addresses and calendar timestamps.
 * - Normalize IP addresses for consistency checks.
 * - Validate aggregate sanction and operation counters.
 * - Preserve compatibility with truncated operation history.
 * - Prevent exposure of malformed collector data.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Node.js standard library.
 * Shared EXT TypeScript contracts.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Called by the read-only EXT snapshot reader.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Validation failures are reported as boolean results.
 * Snapshot content is never logged.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * No filesystem access.
 * No network access.
 * No database access.
 * No mutation of input data.
 * No RouterOS enforcement operations.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep validation synchronized with the supported JSON schema.
 * Preserve Python collector IP normalization semantics.
 * Never interpret historical ADD as current RouterOS state.
 * Review validation rules when introducing new schema versions.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.1 - 2026-11-29
 * Add strict calendar validation.
 * Normalize IPv4 and IPv6 addresses for aggregate consistency.
 * Verify active unique IP and missing historical ADD counters.
 * Verify historical flags against exported operations.
 * Verify exported operation counts by action and status.
 * Preserve support for truncated histories.
 *
 * 0.1.0 - 2026-11-29
 * Initial runtime snapshot validation.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { isIP } from 'node:net';
import { URL } from 'node:url';

import {
  EXT_SCHEMA_VERSION,
  type ExtSnapshot,
  type ExtValidSnapshot,
  type ExtSanction,
  type ExtOperation,
  type ExtOperationCount,
  type ExtSyncSource,
  type ExtSystemdStatus,
  type ExtSummary,
} from '../../shared/tiicohome-ext-types';

type JsonObject = Record<string, unknown>;

const SANCTION_STATUSES = [
  'ACTIVE',
  'EXPIRED',
  'REVOKED',
];

const EFFECTIVE_STATUSES = [
  ...SANCTION_STATUSES,
  'UNKNOWN',
];

const OPERATION_ACTIONS = [
  'ADD',
  'UPDATE',
  'REMOVE',
];

const OPERATION_STATUSES = [
  'IN_FLIGHT',
  'UNCERTAIN',
  'VERIFIED',
  'REFUSED',
];

function isObject(
  value: unknown,
): value is JsonObject {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

function hasOnlyKeys(
  value: JsonObject,
  allowed: readonly string[],
): boolean {
  return Object.keys(value).every(
    key => allowed.includes(key),
  );
}

function isString(
  value: unknown,
  maxLength = 512,
): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= maxLength
  );
}

function isOptionalString(
  value: unknown,
): boolean {
  return (
    value === undefined ||
    value === null ||
    isString(value)
  );
}

function isInteger(
  value: unknown,
  min = 0,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= min
  );
}

function isFlag(
  value: unknown,
): value is 0 | 1 {
  return value === 0 || value === 1;
}

function isBoolean(
  value: unknown,
): value is boolean {
  return typeof value === 'boolean';
}

function isEnum(
  value: unknown,
  allowed: readonly string[],
): boolean {
  return (
    typeof value === 'string' &&
    allowed.includes(value)
  );
}

function isLeapYear(
  year: number,
): boolean {
  return (
    year % 4 === 0 &&
    (
      year % 100 !== 0 ||
      year % 400 === 0
    )
  );
}

function isDateTime(
  value: unknown,
): value is string {
  if (!isString(value, 64)) {
    return false;
  }

  const pattern =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

  const match = pattern.exec(value);

  if (!match || match[0] !== value) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (
    year < 1 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return false;
  }

  const daysPerMonth = [
    31,
    isLeapYear(year) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];

  if (day > daysPerMonth[month - 1]) {
    return false;
  }

  return Number.isFinite(Date.parse(value));
}

function normalizeIPAddress(
  value: string,
): string | null {
  const family = isIP(value);

  if (family === 4) {
    return value;
  }

  if (family !== 6) {
    return null;
  }

  /*
   * Preserve the scope identifier of scoped IPv6 addresses.
   * Python ipaddress retains this identifier when converting
   * an IPv6Address to its canonical string representation.
   */

  const scopeIndex = value.indexOf('%');

  const address = scopeIndex === -1
    ? value
    : value.slice(0, scopeIndex);

  const scope = scopeIndex === -1
    ? ''
    : value.slice(scopeIndex);

  try {
    const hostname = new URL(
      `http://[${address}]/`,
    ).hostname;

    if (
      !hostname.startsWith('[') ||
      !hostname.endsWith(']')
    ) {
      return null;
    }

    return hostname.slice(1, -1) + scope;
  } catch {
    return null;
  }
}

function isIPAddress(
  value: unknown,
): value is string {
  return (
    typeof value === 'string' &&
    isIP(value) !== 0
  );
}

function isArrayOf<T>(
  value: unknown,
  validator: (item: unknown) => item is T,
): value is T[] {
  return (
    Array.isArray(value) &&
    value.every(validator)
  );
}

function validateSyncSource(
  value: unknown,
): value is ExtSyncSource {
  if (!isObject(value)) {
    return false;
  }

  return (
    hasOnlyKeys(value, [
      'source_name',
      'generation',
      'snapshot_time',
      'synced_at',
      'age_seconds',
      'fresh',
    ]) &&
    isString(value.source_name) &&
    isInteger(value.generation) &&
    isDateTime(value.snapshot_time) &&
    isDateTime(value.synced_at) &&
    (
      value.age_seconds === null ||
      isInteger(value.age_seconds)
    ) &&
    isBoolean(value.fresh)
  );
}

function validateSanction(
  value: unknown,
): value is ExtSanction {
  if (!isObject(value)) {
    return false;
  }

  return (
    hasOnlyKeys(value, [
      'sanction_id',
      'revision',
      'source_ip',
      'action',
      'status',
      'effective_status',
      'expires_at',
      'received_at',
      'source_generation',
      'historical_add_verified',
    ]) &&
    isString(value.sanction_id) &&
    isInteger(value.revision, 1) &&
    isIPAddress(value.source_ip) &&
    value.action === 'BAN' &&
    isEnum(value.status, SANCTION_STATUSES) &&
    isEnum(
      value.effective_status,
      EFFECTIVE_STATUSES,
    ) &&
    isString(value.expires_at, 64) &&
    isDateTime(value.received_at) &&
    isInteger(value.source_generation) &&
    isBoolean(value.historical_add_verified) &&
    (
      isDateTime(value.expires_at) ||
      value.effective_status === 'UNKNOWN'
    )
  );
}

function validateOperation(
  value: unknown,
): value is ExtOperation {
  if (!isObject(value)) {
    return false;
  }

  return (
    hasOnlyKeys(value, [
      'id',
      'ip',
      'action',
      'status',
      'desired_expiry',
      'source_generation',
      'created_at',
      'updated_at',
    ]) &&
    isInteger(value.id, 1) &&
    isIPAddress(value.ip) &&
    isEnum(value.action, OPERATION_ACTIONS) &&
    isEnum(value.status, OPERATION_STATUSES) &&
    (
      value.desired_expiry === null ||
      isDateTime(value.desired_expiry)
    ) &&
    isInteger(value.source_generation) &&
    isDateTime(value.created_at) &&
    isDateTime(value.updated_at)
  );
}

function validateOperationCount(
  value: unknown,
): value is ExtOperationCount {
  if (!isObject(value)) {
    return false;
  }

  return (
    hasOnlyKeys(value, [
      'action',
      'status',
      'count',
    ]) &&
    isEnum(value.action, OPERATION_ACTIONS) &&
    isEnum(value.status, OPERATION_STATUSES) &&
    isInteger(value.count)
  );
}

function validateSystemdStatus(
  value: unknown,
): value is ExtSystemdStatus {
  if (!isObject(value)) {
    return false;
  }

  return (
    hasOnlyKeys(value, [
      'valid',
      'unit',
      'load_state',
      'active_state',
      'sub_state',
      'enabled_state',
      'result',
      'exit_status',
      'last_exit',
    ]) &&
    isFlag(value.valid) &&
    isString(value.unit) &&
    isOptionalString(value.load_state) &&
    isOptionalString(value.active_state) &&
    isOptionalString(value.sub_state) &&
    isOptionalString(value.enabled_state) &&
    isOptionalString(value.result) &&
    isOptionalString(value.exit_status) &&
    isOptionalString(value.last_exit)
  );
}

function validateServices(
  value: unknown,
): boolean {
  if (!isObject(value)) {
    return false;
  }

  return (
    hasOnlyKeys(value, [
      'sync',
      'apply',
      'sync_timer',
      'apply_timer',
      'qualification',
    ]) &&
    validateSystemdStatus(value.sync) &&
    validateSystemdStatus(value.apply) &&
    validateSystemdStatus(value.sync_timer) &&
    validateSystemdStatus(value.apply_timer) &&
    validateSystemdStatus(value.qualification)
  );
}

function validateDatabase(
  value: unknown,
): boolean {
  if (!isObject(value)) {
    return false;
  }

  return (
    hasOnlyKeys(value, [
      'valid',
      'integrity_ok',
      'size_bytes',
    ]) &&
    isFlag(value.valid) &&
    isFlag(value.integrity_ok) &&
    isInteger(value.size_bytes)
  );
}

function validateSynchronization(
  value: unknown,
): boolean {
  if (!isObject(value)) {
    return false;
  }

  return (
    hasOnlyKeys(value, [
      'threshold_seconds',
      'sources',
      'fresh',
    ]) &&
    isInteger(value.threshold_seconds, 1) &&
    isArrayOf(
      value.sources,
      validateSyncSource,
    ) &&
    isBoolean(value.fresh)
  );
}

function validateSummary(
  value: unknown,
): value is ExtSummary {
  if (!isObject(value)) {
    return false;
  }

  const counters = [
    'sanctions_total',
    'sanctions_active',
    'sanctions_expired',
    'sanctions_revoked',
    'sanctions_unknown',
    'active_ips',
    'active_ips_without_verified_add',
    'operations_total',
    'operations_verified_add',
    'operations_unresolved',
  ];

  if (
    !hasOnlyKeys(value, [
      ...counters,
      'routeros_current_ips',
    ])
  ) {
    return false;
  }

  return (
    counters.every(
      key => isInteger(value[key]),
    ) &&
    (
      value.routeros_current_ips === null ||
      isInteger(value.routeros_current_ips)
    )
  );
}

function validateConsistency(
  snapshot: ExtValidSnapshot,
): boolean {
  const summary = snapshot.summary;

  const statusCounters = {
    ACTIVE: 0,
    EXPIRED: 0,
    REVOKED: 0,
    UNKNOWN: 0,
  };

  const sanctionIds = new Set<string>();

  const activeIps = new Set<string>();

  const historicalFlags =
    new Map<string, boolean>();

  /*
   * Sanction counters and historical verification flags.
   */

  for (const sanction of snapshot.sanctions) {
    if (sanctionIds.has(sanction.sanction_id)) {
      return false;
    }

    sanctionIds.add(sanction.sanction_id);

    statusCounters[sanction.effective_status]++;

    const ip = normalizeIPAddress(
      sanction.source_ip,
    );

    if (ip === null) {
      return false;
    }

    const previousFlag = historicalFlags.get(ip);

    if (
      previousFlag !== undefined &&
      previousFlag !== sanction.historical_add_verified
    ) {
      return false;
    }

    historicalFlags.set(
      ip,
      sanction.historical_add_verified,
    );

    if (
      sanction.effective_status === 'ACTIVE' &&
      sanction.action === 'BAN'
    ) {
      activeIps.add(ip);
    }
  }

  if (
    summary.sanctions_total !==
      snapshot.sanctions.length ||
    summary.sanctions_active !==
      statusCounters.ACTIVE ||
    summary.sanctions_expired !==
      statusCounters.EXPIRED ||
    summary.sanctions_revoked !==
      statusCounters.REVOKED ||
    summary.sanctions_unknown !==
      statusCounters.UNKNOWN
  ) {
    return false;
  }

  let activeWithoutVerifiedAdd = 0;

  for (const ip of activeIps) {
    if (historicalFlags.get(ip) === false) {
      activeWithoutVerifiedAdd++;
    }
  }

  if (
    summary.active_ips !== activeIps.size ||
    summary.active_ips_without_verified_add !==
      activeWithoutVerifiedAdd
  ) {
    return false;
  }

  /*
   * Exported operations and historical verified ADD IPs.
   */

  const operationIds = new Set<number>();

  const exportedGroups =
    new Map<string, number>();

  const exportedVerifiedIps =
    new Set<string>();

  for (const operation of snapshot.operations) {
    if (operationIds.has(operation.id)) {
      return false;
    }

    operationIds.add(operation.id);

    const ip = normalizeIPAddress(operation.ip);

    if (ip === null) {
      return false;
    }

    const key =
      `${operation.action}:${operation.status}`;

    exportedGroups.set(
      key,
      (exportedGroups.get(key) ?? 0) + 1,
    );

    if (
      operation.action === 'ADD' &&
      operation.status === 'VERIFIED'
    ) {
      exportedVerifiedIps.add(ip);
    }
  }

  /*
   * Full-history aggregate counters.
   */

  let total = 0;
  let verifiedAdd = 0;
  let unresolved = 0;

  const groups = new Map<string, number>();

  for (const group of snapshot.operation_counts) {
    const key = `${group.action}:${group.status}`;

    if (groups.has(key)) {
      return false;
    }

    groups.set(key, group.count);

    total += group.count;

    if (
      group.action === 'ADD' &&
      group.status === 'VERIFIED'
    ) {
      verifiedAdd += group.count;
    }

    if (
      group.status === 'IN_FLIGHT' ||
      group.status === 'UNCERTAIN'
    ) {
      unresolved += group.count;
    }

    if (
      !Number.isSafeInteger(total) ||
      !Number.isSafeInteger(verifiedAdd) ||
      !Number.isSafeInteger(unresolved)
    ) {
      return false;
    }
  }

  if (
    total !== summary.operations_total ||
    verifiedAdd !== summary.operations_verified_add ||
    unresolved !== summary.operations_unresolved
  ) {
    return false;
  }

  /*
   * Exported history must be compatible with global counters.
   */

  if (
    snapshot.operations_exported !==
      snapshot.operations.length ||
    snapshot.operations_exported >
      summary.operations_total ||
    snapshot.operations_truncated !==
      (
        snapshot.operations_exported <
        summary.operations_total
      )
  ) {
    return false;
  }

  for (const [key, count] of exportedGroups) {
    const globalCount = groups.get(key);

    if (
      globalCount === undefined ||
      count > globalCount
    ) {
      return false;
    }
  }

  if (!snapshot.operations_truncated) {
    for (const [key, count] of groups) {
      if (
        (exportedGroups.get(key) ?? 0) !== count
      ) {
        return false;
      }
    }
  }

  /*
   * Historical flags:
   *
   * A complete export must match the historical ADD flags.
   * A truncated export may omit older verified operations,
   * but cannot contradict a visible verified ADD.
   */

  let historicalIpsMissingFromExport = 0;

  for (const [ip, historical] of historicalFlags) {
    const exported = exportedVerifiedIps.has(ip);

    if (exported && !historical) {
      return false;
    }

    if (!snapshot.operations_truncated) {
      if (historical !== exported) {
        return false;
      }
    }

    if (historical && !exported) {
      historicalIpsMissingFromExport++;
    }
  }

  const exportedVerifiedAdd =
    exportedGroups.get('ADD:VERIFIED') ?? 0;

  const missingVerifiedAdd =
    verifiedAdd - exportedVerifiedAdd;

  if (
    historicalIpsMissingFromExport >
      missingVerifiedAdd
  ) {
    return false;
  }

  return true;
}

export function validateExtSnapshot(
  value: unknown,
): value is ExtSnapshot {
  if (!isObject(value)) {
    return false;
  }

  if (
    value.schema_version !== EXT_SCHEMA_VERSION ||
    !isString(value.version, 64) ||
    !isInteger(value.timestamp_epoch, 1) ||
    !isDateTime(value.timestamp_iso) ||
    !isFlag(value.valid)
  ) {
    return false;
  }

  const timestampSeconds =
    Math.floor(Date.parse(value.timestamp_iso) / 1000);

  if (timestampSeconds !== value.timestamp_epoch) {
    return false;
  }

  const baseKeys = [
    'version',
    'schema_version',
    'timestamp_epoch',
    'timestamp_iso',
    'valid',
  ];

  if (value.valid === 0) {
    return (
      hasOnlyKeys(value, [
        ...baseKeys,
        'error',
      ]) &&
      (
        value.error === undefined ||
        isString(value.error)
      )
    );
  }

  if (
    !hasOnlyKeys(value, [
      ...baseKeys,
      'database',
      'synchronization',
      'summary',
      'sanctions',
      'operation_counts',
      'operations',
      'services',
      'operations_exported',
      'operations_truncated',
    ]) ||
    !validateDatabase(value.database) ||
    !validateSynchronization(value.synchronization) ||
    !validateSummary(value.summary) ||
    !isArrayOf(value.sanctions, validateSanction) ||
    !isArrayOf(
      value.operation_counts,
      validateOperationCount,
    ) ||
    !isArrayOf(value.operations, validateOperation) ||
    !validateServices(value.services) ||
    !isInteger(value.operations_exported) ||
    !isBoolean(value.operations_truncated)
  ) {
    return false;
  }

  return validateConsistency(
    value as unknown as ExtValidSnapshot,
  );
}
