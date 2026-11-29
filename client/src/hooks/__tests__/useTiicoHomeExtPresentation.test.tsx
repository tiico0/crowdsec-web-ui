/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Native Presentation Hook Tests
 * ============================================================================
 *
 * File          : useTiicoHomeExtPresentation.test.tsx
 * Location      : client/src/hooks/__tests__/
 * Version       : 0.1.1
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec EXT GUI qualification
 * Target        : V0.1.0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Validate the native EXT presentation adapter independently
 * of dashboard components.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Verify native translation integration.
 * - Verify English and French numeric formatting.
 * - Verify native date and time formatting delegation.
 * - Preserve unknown and unmeasured values.
 * - Verify localized age and byte formatting.
 * - Verify presentation updates after language changes.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * React Testing Library.
 * Vitest.
 * Native localization and date/time adapters.
 * EXT formatting utilities.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Run with vitest.client.config.ts.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Explicit assertions for formatting and dependency integration.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic presentation values only.
 * No network, storage, credentials or infrastructure access.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Preserve native localization conventions.
 * Keep assertions independent of environment-specific whitespace.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.1 - 2026-11-29
 * Distinguish absent and invalid dates.
 * Verify localized invalid date presentation.
 *
 * 0.1.0 - 2026-11-29
 * Initial native presentation adapter qualification.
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
  renderHook,
} from '@testing-library/react';

import {
  formatExtAge,
  formatExtBytes,
} from '../../components/tiicohome-ext/extUtils';

const mocks = vi.hoisted(() => ({
  language: 'en',
  t: vi.fn(),
  formatDateTime: vi.fn(),
}));

vi.mock('../../lib/i18n', () => ({
  useI18n: () => ({
    t: mocks.t,
    language: mocks.language,
  }),
}));

vi.mock('../../lib/dateTime', () => ({
  useDateTime: () => ({
    formatDateTime: mocks.formatDateTime,
  }),
}));

import {
  useTiicoHomeExtPresentation,
} from '../useTiicoHomeExtPresentation';

const NOT_MEASURED =
  'pages.tiicohomeExt.ui.not_measured';

const UNKNOWN =
  'pages.tiicohomeExt.ui.unknown';

const TIMESTAMP =
  '2026-11-29T12:00:00Z';

beforeEach(() => {
  vi.resetAllMocks();

  mocks.language = 'en';

  mocks.t.mockImplementation(
    (key: string) => {
      if (key === NOT_MEASURED) {
        return mocks.language === 'fr'
          ? 'Non mesuré'
          : 'Not measured';
      }

      if (key === UNKNOWN) {
        return mocks.language === 'fr'
          ? 'Inconnu'
          : 'Unknown';
      }

      return key;
    },
  );

  mocks.formatDateTime.mockImplementation(
    (date: Date) => date.toISOString(),
  );
});

describe('EXT native presentation adapter', () => {
  it('exposes the native translation function', () => {
    const { result } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(result.current.t).toBe(mocks.t);

    expect(
      result.current.t('example.translation'),
    ).toBe('example.translation');
  });

  it('formats English numeric values', () => {
    const { result } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(
      result.current.formatExtNumber(1234567),
    ).toBe(
      new Intl.NumberFormat('en').format(1234567),
    );
  });

  it('formats French numeric values', () => {
    mocks.language = 'fr';

    const { result } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(
      result.current.formatExtNumber(1234567),
    ).toBe(
      new Intl.NumberFormat('fr').format(1234567),
    );
  });

  it('distinguishes unmeasured values from zero', () => {
    const { result } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(
      result.current.formatExtNumber(null),
    ).toBe('Not measured');

    expect(
      result.current.formatExtNumber(0),
    ).toBe('0');
  });

  it('translates unmeasured values into French', () => {
    mocks.language = 'fr';

    const { result } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(
      result.current.formatExtNumber(null),
    ).toBe('Non mesuré');
  });

  it('delegates date formatting to native settings', () => {
    const { result } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(
      result.current.formatExtDate(TIMESTAMP),
    ).toBe('2026-11-29T12:00:00.000Z');

    expect(
      mocks.formatDateTime,
    ).toHaveBeenCalledWith(
      new Date(TIMESTAMP),
    );
  });

  it('preserves the native date formatter output', () => {
    mocks.formatDateTime.mockReturnValue(
      '29/11/2026 13:00:00',
    );

    const { result } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(
      result.current.formatExtDate(TIMESTAMP),
    ).toBe('29/11/2026 13:00:00');
  });

  it('handles unknown and invalid dates', () => {
    const { result } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(
      result.current.formatExtDate(null),
    ).toBe('—');

    expect(
      result.current.formatExtDate('invalid-date'),
    ).toBe('Unknown');

    expect(
      mocks.formatDateTime,
    ).not.toHaveBeenCalled();
  });

  it('handles unknown synchronization age', () => {
    mocks.language = 'fr';

    const { result } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(
      result.current.formatExtAge(null),
    ).toBe('Inconnu');
  });

  it('delegates localized age formatting', () => {
    mocks.language = 'fr';

    const { result } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(
      result.current.formatExtAge(3665),
    ).toBe(
      formatExtAge(3665, 'fr', 'Inconnu'),
    );
  });

  it('delegates localized byte formatting', () => {
    mocks.language = 'fr';

    const { result } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(
      result.current.formatExtBytes(49152),
    ).toBe(
      formatExtBytes(49152, 'fr'),
    );
  });

  it('updates presentation after a language change', () => {
    const { result, rerender } = renderHook(
      useTiicoHomeExtPresentation,
    );

    expect(
      result.current.formatExtNumber(null),
    ).toBe('Not measured');

    mocks.language = 'fr';

    rerender();

    expect(
      result.current.formatExtNumber(null),
    ).toBe('Non mesuré');

    expect(
      result.current.formatExtDate(null),
    ).toBe('—');

    expect(
      result.current.formatExtDate('invalid-date'),
    ).toBe('Inconnu');

    expect(
      result.current.formatExtNumber(1234567),
    ).toBe(
      new Intl.NumberFormat('fr').format(1234567),
    );
  });
});
