/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Abortable Promise Tests
 * ============================================================================
 *
 * File          : extAbortable.test.ts
 * Location      : client/src/lib/__tests__/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec EXT GUI qualification
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Validate independent asynchronous cancellation.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * Verify successful resolution, rejection and cancellation.
 * Verify late settlement and listener cleanup.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest and browser AbortController.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Run with vitest.client.config.ts.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Explicit promise settlement assertions.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic promises only.
 * No network or production data.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Preserve abort semantics and listener cleanup.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial abortable promise qualification.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  awaitExtAbortable,
} from '../extAbortable';

describe('EXT abortable promises', () => {
  it('preserves successful promise resolution', async () => {
    const controller = new AbortController();

    await expect(
      awaitExtAbortable(
        Promise.resolve('success'),
        controller.signal,
      ),
    ).resolves.toBe('success');
  });

  it('preserves underlying promise rejection', async () => {
    const controller = new AbortController();

    const error = new Error('Synthetic failure');

    await expect(
      awaitExtAbortable(
        Promise.reject(error),
        controller.signal,
      ),
    ).rejects.toBe(error);
  });

  it('rejects an already aborted signal', async () => {
    const controller = new AbortController();

    controller.abort();

    await expect(
      awaitExtAbortable(
        Promise.resolve('obsolete'),
        controller.signal,
      ),
    ).rejects.toMatchObject({
      name: 'AbortError',
    });
  });

  it('rejects immediately when the underlying promise never settles', async () => {
    const controller = new AbortController();

    const pending = new Promise<never>(() => {});

    const result = awaitExtAbortable(
      pending,
      controller.signal,
    );

    const assertion = expect(result)
      .rejects.toMatchObject({
        name: 'AbortError',
      });

    controller.abort();

    await assertion;
  });

  it('ignores late resolution after cancellation', async () => {
    const controller = new AbortController();

    let resolve!: (value: string) => void;

    const pending = new Promise<string>(complete => {
      resolve = complete;
    });

    const result = awaitExtAbortable(
      pending,
      controller.signal,
    );

    const assertion = expect(result)
      .rejects.toMatchObject({
        name: 'AbortError',
      });

    controller.abort();

    await assertion;

    resolve('obsolete');

    await expect(result)
      .rejects.toMatchObject({
        name: 'AbortError',
      });
  });

  it('handles late rejection after cancellation', async () => {
    const controller = new AbortController();

    let reject!: (error: Error) => void;

    const pending = new Promise<string>(
      (_resolve, fail) => {
        reject = fail;
      },
    );

    const result = awaitExtAbortable(
      pending,
      controller.signal,
    );

    const assertion = expect(result)
      .rejects.toMatchObject({
        name: 'AbortError',
      });

    controller.abort();

    await assertion;

    reject(new Error('Late synthetic failure'));

    await Promise.resolve();

    await expect(result)
      .rejects.toMatchObject({
        name: 'AbortError',
      });
  });

  it('removes the abort listener after resolution', async () => {
    const controller = new AbortController();

    const remove = vi.spyOn(
      controller.signal,
      'removeEventListener',
    );

    await awaitExtAbortable(
      Promise.resolve('success'),
      controller.signal,
    );

    expect(remove).toHaveBeenCalledWith(
      'abort',
      expect.any(Function),
    );

    remove.mockRestore();
  });

  it('removes the abort listener after rejection', async () => {
    const controller = new AbortController();

    const remove = vi.spyOn(
      controller.signal,
      'removeEventListener',
    );

    await expect(
      awaitExtAbortable(
        Promise.reject(new Error('Synthetic failure')),
        controller.signal,
      ),
    ).rejects.toThrow('Synthetic failure');

    expect(remove).toHaveBeenCalledWith(
      'abort',
      expect.any(Function),
    );

    remove.mockRestore();
  });

  it('removes the abort listener after cancellation', async () => {
    const controller = new AbortController();

    const remove = vi.spyOn(
      controller.signal,
      'removeEventListener',
    );

    const result = awaitExtAbortable(
      new Promise<never>(() => {}),
      controller.signal,
    );

    const assertion = expect(result)
      .rejects.toMatchObject({
        name: 'AbortError',
      });

    controller.abort();

    await assertion;

    expect(remove).toHaveBeenCalledWith(
      'abort',
      expect.any(Function),
    );

    remove.mockRestore();
  });
});
