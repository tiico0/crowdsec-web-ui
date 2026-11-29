/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Presentation Utility Tests
 * ============================================================================
 *
 * File          : extUtils.test.ts
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec EXT GUI qualification
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Validate localized number, date, duration and size formatting.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * Preserve unknown values and distinguish unmeasured data from zero.
 * Verify French and English presentation.
 * Verify native date formatter delegation.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest and JavaScript Intl.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Run with the native client Vitest configuration.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Deterministic formatting assertions.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * No network access or production data.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Avoid assumptions about host timezone and localized whitespace.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial presentation utility tests.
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
  formatExtNumber,
  formatExtDate,
  formatExtAge,
  formatExtBytes,
} from './extUtils';

describe('EXT number formatting', () => {
  it('distinguishes unmeasured data from zero', () => {
    expect(formatExtNumber(null)).toBe('Not measured');
    expect(formatExtNumber(0)).toBe('0');
  });

  it('supports localized unknown values', () => {
    expect(
      formatExtNumber(null, 'fr', 'Non mesuré'),
    ).toBe('Non mesuré');
  });

  it.each(['en', 'fr'])(
    'uses locale %s for numbers',
    language => {
      expect(
        formatExtNumber(12345, language),
      ).toBe(
        new Intl.NumberFormat(language).format(12345),
      );
    },
  );
});

describe('EXT date formatting', () => {
  it('preserves missing dates', () => {
    const formatter = vi.fn();

    expect(formatExtDate(null, formatter)).toBe('—');
    expect(formatter).not.toHaveBeenCalled();
  });

  it('rejects invalid dates', () => {
    const formatter = vi.fn();

    expect(
      formatExtDate(
        'invalid',
        formatter,
        'Inconnu',
      ),
    ).toBe('Inconnu');

    expect(formatter).not.toHaveBeenCalled();
  });

  it('delegates valid ISO dates to the native formatter', () => {
    const formatter = vi.fn(() => 'native-date');

    expect(
      formatExtDate(
        '2026-01-01T12:00:00Z',
        formatter,
      ),
    ).toBe('native-date');

    expect(formatter).toHaveBeenCalledWith(
      new Date('2026-01-01T12:00:00Z'),
    );
  });

  it('accepts epoch milliseconds', () => {
    expect(
      formatExtDate(
        0,
        date => date.toISOString(),
      ),
    ).toBe('1970-01-01T00:00:00.000Z');
  });

  it('has a default date formatter', () => {
    expect(formatExtDate(0)).toBe(
      new Date(0).toLocaleString(),
    );
  });
});

describe('EXT duration formatting', () => {
  it.each([
    null,
    -1,
    NaN,
    Infinity,
    -Infinity,
  ])('preserves unknown duration %j', value => {
    expect(
      formatExtAge(value, 'fr', 'Inconnu'),
    ).toBe('Inconnu');
  });

  it.each(['en', 'fr'])(
    'formats seconds, minutes and hours in %s',
    language => {
      const unit = (
        value: number,
        name: 'second' | 'minute' | 'hour',
      ) => new Intl.NumberFormat(language, {
        style: 'unit',
        unit: name,
        unitDisplay: 'short',
      }).format(value);

      expect(formatExtAge(0, language))
        .toBe(unit(0, 'second'));

      expect(formatExtAge(59.9, language))
        .toBe(unit(59, 'second'));

      expect(formatExtAge(60, language))
        .toBe(
          `${unit(1, 'minute')} ${unit(0, 'second')}`,
        );

      expect(formatExtAge(3599, language))
        .toBe(
          `${unit(59, 'minute')} ${unit(59, 'second')}`,
        );

      expect(formatExtAge(3660, language))
        .toBe(
          `${unit(1, 'hour')} ${unit(1, 'minute')}`,
        );
    },
  );

  it('provides a default unknown value', () => {
    expect(formatExtAge(null)).toBe('Unknown');
  });
});

describe('EXT byte formatting', () => {
  it.each([
    [0, '0 B'],
    [1023, '1,023 B'],
    [1024, '1 KiB'],
    [1536, '1.5 KiB'],
    [49152, '48 KiB'],
    [1048576, '1 MiB'],
  ])('formats %d bytes', (value, expected) => {
    expect(formatExtBytes(value)).toBe(expected);
  });

  it('uses the French decimal separator', () => {
    expect(formatExtBytes(1536, 'fr'))
      .toBe('1,5 KiB');
  });
});
