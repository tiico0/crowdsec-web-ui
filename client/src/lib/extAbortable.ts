/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Abortable Promise Utility
 * ============================================================================
 *
 * File          : extAbortable.ts
 * Location      : client/src/lib/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 * Upstream      : CrowdSec Web UI 2026.11.12
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Settle asynchronous waits independently of underlying abort compliance.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Immediately reject an aborted asynchronous wait.
 * - Prevent late responses from restoring obsolete data.
 * - Handle late promise rejection safely.
 * - Remove abort listeners after settlement.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * JavaScript Promise and browser AbortSignal.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Used by EXT availability and snapshot data hooks.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Abort failures are handled by the calling hook.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * No network, filesystem or persistent storage access.
 * Does not expose production data or credentials.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Preserve listener cleanup and late rejection handling.
 * Timeout policy remains the responsibility of the caller.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial abortable promise utility.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

export function awaitExtAbortable<T>(
  work: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    function cleanup(): void {
      signal.removeEventListener(
        'abort',
        onAbort,
      );
    }

    function onAbort(): void {
      cleanup();

      reject(
        new DOMException(
          'EXT request aborted',
          'AbortError',
        ),
      );
    }

    signal.addEventListener(
      'abort',
      onAbort,
      { once: true },
    );

    work.then(
      value => {
        cleanup();

        if (signal.aborted) {
          onAbort();
          return;
        }

        resolve(value);
      },
      error => {
        cleanup();
        reject(error);
      },
    );

    if (signal.aborted) {
      onAbort();
    }
  });
}
