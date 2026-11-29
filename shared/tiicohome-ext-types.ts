/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Shared Data Contracts
 * ============================================================================
 *
 * File          : tiicohome-ext-types.ts
 * Location      : shared/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 * JSON schema   : 1
 * Collector     : 1.0.0
 *
 * PURPOSE
 * ----------------------------------------------------------------------------
 * Define shared data contracts for EXT snapshots, sanctions,
 * synchronization, service monitoring and enforcement operations.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * TypeScript.
 * Compatible EXT JSON collector implementing schema version 1.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Read-only data contracts.
 * No credentials, certificates or infrastructure configuration.
 * No enforcement or RouterOS write operations.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep contracts synchronized with the collector JSON schema.
 * Breaking schema changes require a new schema version.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial EXT data contracts.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

export const EXT_SCHEMA_VERSION = 1 as const;

export const EXT_SNAPSHOT_MAX_AGE_SECONDS = 180;

export const EXT_REFRESH_INTERVAL_MS = 60_000;

export type ExtSanctionStatus =
  | 'ACTIVE'
  | 'EXPIRED'
  | 'REVOKED';

export type ExtEffectiveStatus =
  | ExtSanctionStatus
  | 'UNKNOWN';

export type ExtSanctionAction = 'BAN';

export type ExtOperationAction =
  | 'ADD'
  | 'UPDATE'
  | 'REMOVE';

export type ExtOperationStatus =
  | 'IN_FLIGHT'
  | 'UNCERTAIN'
  | 'VERIFIED'
  | 'REFUSED';

export interface ExtDatabaseStatus {
  valid: 0 | 1;
  integrity_ok: 0 | 1;
  size_bytes: number;
}

export interface ExtSyncSource {
  source_name: string;
  generation: number;
  snapshot_time: string;
  synced_at: string;
  age_seconds: number | null;
  fresh: boolean;
}

export interface ExtSynchronization {
  threshold_seconds: number;
  sources: ExtSyncSource[];
  fresh: boolean;
}

export interface ExtSanction {
  sanction_id: string;
  revision: number;
  source_ip: string;
  action: ExtSanctionAction;
  status: ExtSanctionStatus;
  effective_status: ExtEffectiveStatus;
  expires_at: string;
  received_at: string;
  source_generation: number;
  historical_add_verified: boolean;
}

export interface ExtOperation {
  id: number;
  ip: string;
  action: ExtOperationAction;
  status: ExtOperationStatus;
  desired_expiry: string | null;
  source_generation: number;
  created_at: string;
  updated_at: string;
}

export interface ExtOperationCount {
  action: ExtOperationAction;
  status: ExtOperationStatus;
  count: number;
}

export interface ExtSummary {
  sanctions_total: number;
  sanctions_active: number;
  sanctions_expired: number;
  sanctions_revoked: number;
  sanctions_unknown: number;
  active_ips: number;
  active_ips_without_verified_add: number;
  operations_total: number;
  operations_verified_add: number;
  operations_unresolved: number;
  routeros_current_ips: number | null;
}

export interface ExtSystemdStatus {
  valid: 0 | 1;
  unit: string;
  load_state?: string | null;
  active_state?: string | null;
  sub_state?: string | null;
  enabled_state?: string | null;
  result?: string | null;
  exit_status?: string | null;
  last_exit?: string | null;
}

export interface ExtServices {
  sync: ExtSystemdStatus;
  apply: ExtSystemdStatus;
  sync_timer: ExtSystemdStatus;
  apply_timer: ExtSystemdStatus;
  qualification: ExtSystemdStatus;
}

export interface ExtSnapshotBase {
  version: string;
  schema_version: typeof EXT_SCHEMA_VERSION;
  timestamp_epoch: number;
  timestamp_iso: string;
}

export interface ExtValidSnapshot
  extends ExtSnapshotBase {
  valid: 1;
  database: ExtDatabaseStatus;
  synchronization: ExtSynchronization;
  summary: ExtSummary;
  sanctions: ExtSanction[];
  operation_counts: ExtOperationCount[];
  operations: ExtOperation[];
  services: ExtServices;
  operations_exported: number;
  operations_truncated: boolean;
}

export interface ExtInvalidSnapshot
  extends ExtSnapshotBase {
  valid: 0;
  error?: string;
}

export type ExtSnapshot =
  | ExtValidSnapshot
  | ExtInvalidSnapshot;

export type ExtAvailability =
  | 'AVAILABLE'
  | 'DISABLED'
  | 'MISSING'
  | 'INVALID'
  | 'STALE'
  | 'UNAVAILABLE';

export interface ExtApiResponse {
  enabled: boolean;
  availability: ExtAvailability;
  snapshot_age_seconds: number | null;
  snapshot_max_age_seconds: number;
  snapshot: ExtValidSnapshot | null;
}

