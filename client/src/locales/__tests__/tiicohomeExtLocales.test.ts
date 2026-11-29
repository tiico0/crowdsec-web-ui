/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Localization Tests
 * ============================================================================
 *
 * File          : tiicohomeExtLocales.test.ts
 * Location      : client/src/locales/__tests__/
 * Version       : 0.1.0
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec EXT GUI qualification
 * Target        : V0.1.0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Verify consistency of native English and French EXT translations.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Verify EXT navigation translations.
 * - Detect missing or empty translation entries.
 * - Ensure English and French translation key parity.
 * - Preserve interpolation variables between languages.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * Vitest and native localization JSON files.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Run with vitest.client.config.ts.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Explicit assertions for translation completeness.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Static translation data only.
 * No network access or production configuration.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Update both languages when introducing new EXT labels.
 * Preserve native localization conventions.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.0 - 2026-11-29
 * Initial EXT localization consistency tests.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  describe,
  expect,
  it,
} from 'vitest';

import english from '../en.json';
import french from '../fr.json';

const prefix = 'pages.tiicohomeExt.';

const navigationKey =
  'components.sidebar.nav.tiicohomeExt';

function extEntries(
  locale: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(locale).filter(
      ([key]) =>
        key.startsWith(prefix) ||
        key === navigationKey,
    ),
  );
}

function placeholders(value: string): string[] {
  return Array.from(
    value.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g),
    match => match[1].trim(),
  ).sort();
}

const en = extEntries(english);
const fr = extEntries(french);

describe('EXT native localization', () => {
  it('provides English navigation text', () => {
    expect(en[navigationKey]).toBe(
      'CrowdSec EXT',
    );
  });

  it('provides French navigation text', () => {
    expect(fr[navigationKey]).toBe(
      'CrowdSec EXT',
    );
  });

  it('contains the EXT English translation catalogue', () => {
    expect(
      Object.keys(en).length,
    ).toBeGreaterThan(100);
  });

  it('contains the EXT French translation catalogue', () => {
    expect(
      Object.keys(fr).length,
    ).toBeGreaterThan(100);
  });

  it('has identical English and French translation keys', () => {
    expect(
      Object.keys(fr).sort(),
    ).toEqual(
      Object.keys(en).sort(),
    );
  });

  it('has no empty English translations', () => {
    for (const [key, value] of Object.entries(en)) {
      expect(
        typeof value,
        key,
      ).toBe('string');

      expect(
        String(value).trim(),
        key,
      ).not.toBe('');
    }
  });

  it('has no empty French translations', () => {
    for (const [key, value] of Object.entries(fr)) {
      expect(
        typeof value,
        key,
      ).toBe('string');

      expect(
        String(value).trim(),
        key,
      ).not.toBe('');
    }
  });

  it('preserves interpolation variables between languages', () => {
    for (const [key, value] of Object.entries(en)) {
      expect(
        placeholders(String(fr[key])),
        key,
      ).toEqual(
        placeholders(String(value)),
      );
    }
  });

  it('distinguishes unknown and unmeasured English values', () => {
    expect(
      en[`${prefix}ui.unknown`],
    ).toBeDefined();

    expect(
      en[`${prefix}ui.not_measured`],
    ).toBeDefined();

    expect(
      en[`${prefix}ui.unknown`],
    ).not.toBe(
      en[`${prefix}ui.not_measured`],
    );
  });

  it('distinguishes unknown and unmeasured French values', () => {
    expect(
      fr[`${prefix}ui.unknown`],
    ).toBeDefined();

    expect(
      fr[`${prefix}ui.not_measured`],
    ).toBeDefined();

    expect(
      fr[`${prefix}ui.unknown`],
    ).not.toBe(
      fr[`${prefix}ui.not_measured`],
    );
  });
});
