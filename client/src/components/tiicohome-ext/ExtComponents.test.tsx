/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Component Qualification Tests
 * ============================================================================
 *
 * File          : ExtComponents.test.tsx
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.1
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec EXT GUI qualification
 * Target        : V0.1.0
 *
 * DESCRIPTION
 * ----------------------------------------------------------------------------
 * Validate essential EXT dashboard rendering and user interactions.
 *
 * OBJECTIVES
 * ----------------------------------------------------------------------------
 * - Verify summary metrics and operational warnings.
 * - Verify sanction filtering, search and pagination.
 * - Verify transaction filtering and truncated history.
 * - Verify systemd health and timestamp presentation.
 * - Verify page navigation and unavailable snapshot handling.
 * - Preserve read-only presentation.
 *
 * DEPENDENCIES
 * ----------------------------------------------------------------------------
 * React, Testing Library, Vitest.
 * Shared EXT contracts and presentation utilities.
 *
 * EXECUTION
 * ----------------------------------------------------------------------------
 * Run with vitest.client.config.ts.
 *
 * SUPERVISION
 * ----------------------------------------------------------------------------
 * Validate rendered DOM content and user interactions.
 *
 * SECURITY
 * ----------------------------------------------------------------------------
 * Synthetic snapshots and RFC 5737 documentation addresses.
 * No production data, credentials or network access.
 * No operational or enforcement actions.
 *
 * MAINTENANCE
 * ----------------------------------------------------------------------------
 * Keep fixtures aligned with schema version 1.
 * Keep assertions aligned with native translation keys.
 *
 * HISTORY
 * ----------------------------------------------------------------------------
 * 0.1.1 - 2026-11-29
 * Isolate numeric identifier search from IP matching.
 * Preserve all graphical qualification assertions.
 *
 * 0.1.0 - 2026-11-29
 * Initial automated graphical qualification.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import type {
  ReactNode,
} from 'react';

import type {
  ExtApiResponse,
  ExtAvailability,
  ExtOperation,
  ExtSanction,
  ExtSystemdStatus,
  ExtValidSnapshot,
} from '../../../../shared/tiicohome-ext-types';

import type {
  ExtHookResult,
} from '../../hooks/useTiicoHomeExt';

import {
  formatExtNumber,
  formatExtDate,
  formatExtAge,
  formatExtBytes,
} from './extUtils';

const mocks = vi.hoisted(() => ({
  useData: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('../../hooks/useTiicoHomeExt', () => ({
  useTiicoHomeExt: mocks.useData,
}));

vi.mock('../ui/Card', () => ({
  Card: ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock(
  '../../hooks/useTiicoHomeExtPresentation',
  () => ({
    useTiicoHomeExtPresentation: () => ({
      t: (key: string) => key,

      formatExtNumber: (
        value: number | null,
      ) => formatExtNumber(
        value,
        'en',
        'Not measured',
      ),

      formatExtDate: (
        value: string | number | null,
      ) => formatExtDate(
        value,
        date => date.toISOString(),
      ),

      formatExtAge: (
        value: number | null,
      ) => formatExtAge(value, 'en'),

      formatExtBytes: (
        value: number,
      ) => formatExtBytes(value, 'en'),
    }),
  }),
);

import {
  ExtSummary,
} from './ExtSummary';

import {
  ExtSanctions,
} from './ExtSanctions';

import {
  ExtOperations,
} from './ExtOperations';

import {
  ExtServices,
} from './ExtServices';

import {
  ExtMetric,
} from './ExtUi';

import {
  TiicoHomeExt,
} from '../../pages/TiicoHomeExt';

const timestamp = '2026-01-01T12:00:00Z';

const translation = (key: string) =>
  `pages.tiicohomeExt.ui.${key}`;

function makeSanction(
  id: number,
  overrides: Partial<ExtSanction> = {},
): ExtSanction {
  return {
    sanction_id: `qualification-${id}`,
    revision: 1,
    source_ip: `192.0.2.${id}`,
    action: 'BAN',
    status: 'ACTIVE',
    effective_status: 'ACTIVE',
    expires_at: '2026-01-02T12:00:00Z',
    received_at: new Date(
      Date.parse(timestamp) + id * 1000,
    ).toISOString(),
    source_generation: 1,
    historical_add_verified: true,
    ...overrides,
  };
}

function makeOperation(
  id: number,
  overrides: Partial<ExtOperation> = {},
): ExtOperation {
  return {
    id,
    ip: `192.0.2.${id}`,
    action: 'ADD',
    status: 'VERIFIED',
    desired_expiry: '2026-01-02T12:00:00Z',
    source_generation: 1,
    created_at: timestamp,
    updated_at: timestamp,
    ...overrides,
  };
}

function makeService(
  unit: string,
  overrides: Partial<ExtSystemdStatus> = {},
): ExtSystemdStatus {
  return {
    valid: 1,
    unit,
    load_state: 'loaded',
    active_state: 'inactive',
    sub_state: 'dead',
    enabled_state: 'static',
    result: 'success',
    exit_status: '0',
    last_exit: timestamp,
    ...overrides,
  };
}

function makeSnapshot(): ExtValidSnapshot {
  return {
    version: '1.0.0',
    schema_version: 1,
    timestamp_epoch:
      Math.floor(Date.parse(timestamp) / 1000),
    timestamp_iso: timestamp,
    valid: 1,

    database: {
      valid: 1,
      integrity_ok: 1,
      size_bytes: 49152,
    },

    synchronization: {
      threshold_seconds: 600,
      fresh: true,
      sources: [{
        source_name: 'qualification',
        generation: 1,
        snapshot_time: timestamp,
        synced_at: timestamp,
        age_seconds: 10,
        fresh: true,
      }],
    },

    summary: {
      sanctions_total: 1,
      sanctions_active: 1,
      sanctions_expired: 0,
      sanctions_revoked: 0,
      sanctions_unknown: 0,
      active_ips: 1,
      active_ips_without_verified_add: 0,
      operations_total: 1,
      operations_verified_add: 1,
      operations_unresolved: 0,
      routeros_current_ips: null,
    },

    sanctions: [
      makeSanction(1),
    ],

    operations: [
      makeOperation(1),
    ],

    operation_counts: [{
      action: 'ADD',
      status: 'VERIFIED',
      count: 1,
    }],

    operations_exported: 1,
    operations_truncated: false,

    services: {
      sync: makeService('example-sync.service'),

      apply: makeService('example-apply.service'),

      sync_timer: makeService(
        'example-sync.timer',
        {
          active_state: 'active',
          sub_state: 'waiting',
          enabled_state: 'enabled',
        },
      ),

      apply_timer: makeService(
        'example-apply.timer',
        {
          active_state: 'active',
          sub_state: 'waiting',
          enabled_state: 'enabled',
        },
      ),

      qualification: makeService(
        'example-qualification.timer',
        {
          enabled_state: 'disabled',
        },
      ),
    },
  };
}

function makeResponse(
  snapshot: ExtValidSnapshot | null,
  availability: ExtAvailability = 'AVAILABLE',
): ExtApiResponse {
  return {
    enabled: availability !== 'DISABLED',
    availability,
    snapshot_age_seconds: snapshot ? 10 : null,
    snapshot_max_age_seconds: 180,
    snapshot,
  };
}

function setHook(
  overrides: Partial<ExtHookResult> = {},
): void {
  mocks.useData.mockReturnValue({
    response: makeResponse(makeSnapshot()),
    loading: false,
    refreshing: false,
    error: null,
    lastFetchedAt: Date.parse(timestamp),
    refresh: mocks.refresh,
    ...overrides,
  });
}

function tableRows() {
  return within(
    screen.getByRole('table'),
  ).getAllByRole('row');
}

function assertPaginationButtons(): void {
  const buttons = screen.getAllByRole('button');

  expect(
    buttons.map(button => button.textContent),
  ).toEqual([
    translation('previous'),
    translation('next'),
  ]);
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.refresh.mockResolvedValue(undefined);
  setHook();
});

afterEach(() => {
  cleanup();
});

describe('EXT summary rendering', () => {
  it('distinguishes zero from unmeasured values', () => {
    const { rerender } = render(
      <ExtMetric label="Example metric" value={null}/>,
    );

    expect(
      screen.getByText('Not measured'),
    ).toBeInTheDocument();

    rerender(
      <ExtMetric label="Example metric" value={0}/>,
    );

    expect(
      screen.getByText('0'),
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Not measured'),
    ).not.toBeInTheDocument();
  });

  it('preserves the distinction between historical ADD and RouterOS state', () => {
    render(
      <ExtSummary snapshot={makeSnapshot()}/>,
    );

    expect(
      screen.getByText('Not measured'),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        translation('historical_records_only'),
      ),
    ).toBeInTheDocument();
  });

  it('displays stale synchronization warnings', () => {
    const snapshot = makeSnapshot();

    snapshot.synchronization.fresh = false;
    snapshot.synchronization.sources[0].fresh = false;
    snapshot.synchronization.sources[0].age_seconds = 1200;

    render(
      <ExtSummary snapshot={snapshot}/>,
    );

    expect(
      screen.getByText(
        translation('ext_synchronization_is_stale'),
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('meter'),
    ).toHaveAttribute('aria-valuenow', '600');
  });

  it('displays unresolved enforcement and missing ADD warnings', () => {
    const snapshot = makeSnapshot();

    snapshot.summary.operations_unresolved = 1;
    snapshot.summary.operations_verified_add = 0;
    snapshot.summary.active_ips_without_verified_add = 1;

    snapshot.sanctions[0].historical_add_verified = false;
    snapshot.operations[0].status = 'UNCERTAIN';
    snapshot.operation_counts[0].status = 'UNCERTAIN';

    render(
      <ExtSummary snapshot={snapshot}/>,
    );

    expect(
      screen.getByText(
        translation('unresolved_enforcement_operations'),
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        translation('active_ip_addresses_without_verified_add'),
      ),
    ).toBeInTheDocument();
  });

  it('handles a missing synchronization source', () => {
    const snapshot = makeSnapshot();

    snapshot.synchronization.sources = [];
    snapshot.synchronization.fresh = false;

    render(
      <ExtSummary snapshot={snapshot}/>,
    );

    expect(
      screen.getByText(
        translation('no_synchronization_source_reported'),
      ),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('meter'),
    ).not.toBeInTheDocument();
  });
});

describe('EXT sanction registry', () => {
  it('shows an empty registry without modification actions', () => {
    render(
      <ExtSanctions sanctions={[]}/>,
    );

    expect(
      screen.getByText(
        translation('no_matching_records'),
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        translation('0_records'),
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: translation('previous'),
      }),
    ).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: translation('next'),
      }),
    ).toBeDisabled();

    assertPaginationButtons();
  });

  it('searches sanctions by IP and identifier', () => {
    render(
      <ExtSanctions sanctions={[
        makeSanction(1),
        makeSanction(2),
      ]}/>,
    );

    const search = screen.getByRole('searchbox');

    fireEvent.change(search, {
      target: {
        value: '192.0.2.2',
      },
    });

    expect(
      screen.getByText('192.0.2.2'),
    ).toBeInTheDocument();

    expect(
      screen.queryByText('192.0.2.1'),
    ).not.toBeInTheDocument();

    fireEvent.change(search, {
      target: {
        value: ' QUALIFICATION-1 ',
      },
    });

    expect(
      screen.getByText('192.0.2.1'),
    ).toBeInTheDocument();

    expect(
      screen.queryByText('192.0.2.2'),
    ).not.toBeInTheDocument();
  });

  it('filters by effective sanction status', () => {
    render(
      <ExtSanctions sanctions={[
        makeSanction(1),
        makeSanction(2, {
          effective_status: 'EXPIRED',
          expires_at: '2025-12-31T12:00:00Z',
        }),
      ]}/>,
    );

    fireEvent.change(
      screen.getByRole('combobox', {
        name: translation('sanction_status'),
      }),
      {
        target: {
          value: 'EXPIRED',
        },
      },
    );

    expect(
      screen.getByText('192.0.2.2'),
    ).toBeInTheDocument();

    expect(
      screen.queryByText('192.0.2.1'),
    ).not.toBeInTheDocument();
  });

  it('paginates sanctions and resets page after search', () => {
    const sanctions = Array.from(
      { length: 30 },
      (_, index) => makeSanction(index + 1),
    );

    render(
      <ExtSanctions sanctions={sanctions}/>,
    );

    expect(tableRows()).toHaveLength(26);

    expect(
      screen.getByText('192.0.2.30'),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: translation('next'),
      }),
    );

    expect(tableRows()).toHaveLength(6);

    expect(
      screen.getByText('192.0.2.1'),
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByRole('searchbox'),
      {
        target: {
          value: 'qualification-30',
        },
      },
    );

    expect(tableRows()).toHaveLength(2);

    expect(
      screen.getByText('192.0.2.30'),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: translation('previous'),
      }),
    ).toBeDisabled();

    assertPaginationButtons();
  });
});

describe('EXT transaction registry', () => {
  it('displays truncated history warnings', () => {
    const snapshot = makeSnapshot();

    snapshot.operations_truncated = true;
    snapshot.summary.operations_total = 30;
    snapshot.summary.operations_verified_add = 30;
    snapshot.operation_counts[0].count = 30;

    render(
      <ExtOperations snapshot={snapshot}/>,
    );

    expect(
      screen.getByText(
        translation('transaction_history_is_truncated'),
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        translation('read_only_transaction_history'),
      ),
    ).toBeInTheDocument();

    assertPaginationButtons();
  });

  it('handles an empty transaction registry', () => {
    const snapshot = makeSnapshot();

    snapshot.operations = [];
    snapshot.operation_counts = [];
    snapshot.operations_exported = 0;
    snapshot.summary.operations_total = 0;
    snapshot.summary.operations_verified_add = 0;

    render(
      <ExtOperations snapshot={snapshot}/>,
    );

    expect(
      screen.getByText(
        translation('no_recorded_transactions'),
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        translation('no_matching_records'),
      ),
    ).toBeInTheDocument();

    assertPaginationButtons();
  });

  it('combines transaction action and status filters', () => {
    const snapshot = makeSnapshot();

    snapshot.operations = [
      makeOperation(1),
      makeOperation(2, {
        action: 'UPDATE',
        status: 'UNCERTAIN',
      }),
      makeOperation(3, {
        action: 'UPDATE',
        status: 'VERIFIED',
      }),
    ];

    snapshot.operations_exported = 3;
    snapshot.summary.operations_total = 3;
    snapshot.summary.operations_unresolved = 1;

    snapshot.operation_counts = [
      {
        action: 'ADD',
        status: 'VERIFIED',
        count: 1,
      },
      {
        action: 'UPDATE',
        status: 'UNCERTAIN',
        count: 1,
      },
      {
        action: 'UPDATE',
        status: 'VERIFIED',
        count: 1,
      },
    ];

    render(
      <ExtOperations snapshot={snapshot}/>,
    );

    fireEvent.change(
      screen.getByRole('combobox', {
        name: translation('operation_action'),
      }),
      {
        target: {
          value: 'UPDATE',
        },
      },
    );

    fireEvent.change(
      screen.getByRole('combobox', {
        name: translation('operation_status'),
      }),
      {
        target: {
          value: 'UNCERTAIN',
        },
      },
    );

    expect(tableRows()).toHaveLength(2);

    expect(
      screen.getByText('#2'),
    ).toBeInTheDocument();

    expect(
      screen.queryByText('#1'),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText('#3'),
    ).not.toBeInTheDocument();
  });

  it('searches transactions by exact numeric identifier', () => {
    const snapshot = makeSnapshot();

    snapshot.operations = [
      makeOperation(7, { ip: '192.0.2.2' }),
      makeOperation(70, { ip: '192.0.2.3' }),
    ];

    snapshot.operations_exported = 2;
    snapshot.summary.operations_total = 2;
    snapshot.summary.operations_verified_add = 2;
    snapshot.operation_counts[0].count = 2;

    render(
      <ExtOperations snapshot={snapshot}/>,
    );

    fireEvent.change(
      screen.getByRole('searchbox'),
      {
        target: {
          value: '7',
        },
      },
    );

    expect(
      screen.getByText('#7'),
    ).toBeInTheDocument();

    expect(
      screen.queryByText('#70'),
    ).not.toBeInTheDocument();

    assertPaginationButtons();
  });
});

describe('EXT service monitoring', () => {
  it('displays healthy oneshot services and active timers', () => {
    render(
      <ExtServices services={makeSnapshot().services}/>,
    );

    expect(
      screen.getAllByText(
        translation('last_execution_successful'),
      ),
    ).toHaveLength(2);

    expect(
      screen.getAllByText(
        translation('active'),
      ),
    ).toHaveLength(2);

    expect(
      screen.getByText(
        translation('intentionally_disabled'),
      ),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button'),
    ).not.toBeInTheDocument();
  });

  it('displays failed enforcement services', () => {
    const snapshot = makeSnapshot();

    snapshot.services.apply.active_state = 'failed';
    snapshot.services.apply.result = 'exit-code';
    snapshot.services.apply.exit_status = '1';

    render(
      <ExtServices services={snapshot.services}/>,
    );

    expect(
      screen.getByText(
        translation('failed'),
      ),
    ).toBeInTheDocument();
  });

  it('formats ISO timestamps and preserves raw systemd dates', () => {
    const snapshot = makeSnapshot();

    snapshot.services.apply.last_exit =
      'Thu 2026-01-01 12:00:00 UTC';

    render(
      <ExtServices services={snapshot.services}/>,
    );

    expect(
      screen.getAllByText(
        '2026-01-01T12:00:00.000Z',
      ).length,
    ).toBeGreaterThan(0);

    expect(
      screen.getByText(
        'Thu 2026-01-01 12:00:00 UTC',
      ),
    ).toBeInTheDocument();
  });
});

describe('EXT dashboard page', () => {
  it('renders the four read-only navigation sections', () => {
    render(<TiicoHomeExt/>);

    const navigation = screen.getByRole(
      'navigation',
      {
        name: translation('ext_dashboard_sections'),
      },
    );

    expect(
      within(navigation).getAllByRole('button'),
    ).toHaveLength(4);

    expect(
      within(navigation).getByRole('button', {
        name: translation('summary'),
      }),
    ).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(
      within(navigation).getByRole('button', {
        name: translation('sanctions'),
      }),
    );

    expect(
      screen.getByRole('table'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('qualification-1'),
    ).toBeInTheDocument();

    fireEvent.click(
      within(navigation).getByRole('button', {
        name: translation('transactions'),
      }),
    );

    expect(
      screen.getByText('#1'),
    ).toBeInTheDocument();

    fireEvent.click(
      within(navigation).getByRole('button', {
        name: translation('services'),
      }),
    );

    expect(
      screen.getByText('example-sync.service'),
    ).toBeInTheDocument();
  });

  it('supports manual refresh', () => {
    render(<TiicoHomeExt/>);

    fireEvent.click(
      screen.getByRole('button', {
        name: translation('refresh'),
      }),
    );

    expect(
      mocks.refresh,
    ).toHaveBeenCalledTimes(1);
  });

  it('disables manual refresh during initial loading', () => {
    setHook({
      response: null,
      loading: true,
      lastFetchedAt: null,
    });

    render(<TiicoHomeExt/>);

    expect(
      screen.getByRole('status'),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: translation('refresh'),
      }),
    ).toBeDisabled();

    expect(
      screen.queryByRole('navigation'),
    ).not.toBeInTheDocument();
  });

  it('disables manual refresh while refreshing', () => {
    setHook({
      refreshing: true,
    });

    render(<TiicoHomeExt/>);

    expect(
      screen.getByRole('button', {
        name: translation('refreshing'),
      }),
    ).toBeDisabled();
  });

  const unavailableStates: ExtAvailability[] = [
    'DISABLED',
    'MISSING',
    'INVALID',
    'STALE',
    'UNAVAILABLE',
  ];

  it.each(unavailableStates)(
    'does not display operational data for %s',
    availability => {
      setHook({
        response: makeResponse(null, availability),
      });

      render(<TiicoHomeExt/>);

      expect(
        screen.queryByRole('navigation'),
      ).not.toBeInTheDocument();

      expect(
        screen.queryByRole('table'),
      ).not.toBeInTheDocument();

      expect(
        screen.queryByText(
          translation('received_sanctions'),
        ),
      ).not.toBeInTheDocument();
    },
  );

  it('removes previous data after an authentication error', () => {
    const { rerender } = render(<TiicoHomeExt/>);

    expect(
      screen.getByRole('navigation'),
    ).toBeInTheDocument();

    setHook({
      error: 'UNAUTHORIZED',
    });

    rerender(<TiicoHomeExt/>);

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      translation('your_session_is_no_longer_valid'),
    );

    expect(
      screen.queryByRole('navigation'),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText(
        translation('received_sanctions'),
      ),
    ).not.toBeInTheDocument();
  });
});
