/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Service Monitoring
 * ============================================================================
 *
 * File          : ExtServices.tsx
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.1
 * Date          : 2026-11-29
 * Author        : tiico0
 *
 * Component     : CrowdSec Web UI - EXT integration
 *
 * DESCRIPTION
 * Present collected systemd service and timer states.
 *
 * OBJECTIVES
 * Distinguish oneshot services from continuously running services.
 * Recognize intentionally disabled qualification timers.
 *
 * DEPENDENCIES
 * React and shared EXT contracts.
 *
 * EXECUTION
 * Rendered from collector service metadata.
 *
 * SUPERVISION
 * Display raw systemd state and interpreted health.
 *
 * SECURITY
 * No systemctl calls, service controls or privilege escalation.
 *
 * MAINTENANCE
 * Review expected states when collector architecture changes.
 *
 * HISTORY
 * 0.1.1 - 2026-11-29
 * Separate React components and utility exports.
 * Resolve React Fast Refresh lint violations.
 *
 * 0.1.0 - 2026-11-29 - Initial systemd presentation.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import type {
  ExtServices as ExtServicesData,
  ExtSystemdStatus,
} from '../../../../shared/tiicohome-ext-types';

import { Card } from '../ui/Card';

import {
  ExtStatus,
  ExtNotice,
} from './ExtUi';

import {
  evaluateExtService,
  type ServiceKind,
} from './extServiceHealth';


interface ServiceDefinition {
  key: keyof ExtServicesData;
  title: string;
  kind: ServiceKind;
}

const serviceDefinitions: ServiceDefinition[] = [
  {
    key: 'sync',
    title: 'EXT synchronization service',
    kind: 'oneshot',
  },
  {
    key: 'apply',
    title: 'RouterOS enforcement service',
    kind: 'oneshot',
  },
  {
    key: 'sync_timer',
    title: 'Synchronization timer',
    kind: 'timer',
  },
  {
    key: 'apply_timer',
    title: 'Enforcement timer',
    kind: 'timer',
  },
  {
    key: 'qualification',
    title: 'Qualification timer',
    kind: 'qualification',
  },
];


function ServiceCard({
  definition,
  service,
}: {
  definition: ServiceDefinition;
  service: ExtSystemdStatus;
}) {
  const health = evaluateExtService(
    service,
    definition.kind,
  );

  const details = [
    ['Load state', service.load_state],
    ['Active state', service.active_state],
    ['Sub state', service.sub_state],
    ['Boot activation', service.enabled_state],
    ['Result', service.result],
    ['Exit status', service.exit_status],
    ['Last execution exit', service.last_exit],
  ];

  return (
    <Card>
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-semibold">
              {definition.title}
            </h3>

            <p className="break-all font-mono text-xs text-gray-500">
              {service.unit}
            </p>
          </div>

          <ExtStatus tone={health.tone}>
            {health.label}
          </ExtStatus>
        </div>

        <dl className="space-y-2 text-sm">
          {details.map(([label, value]) => (
            <div
              key={label}
              className="flex flex-wrap justify-between gap-2"
            >
              <dt className="text-gray-500 dark:text-gray-400">
                {label}
              </dt>

              <dd className="font-medium">
                {value || '—'}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}

export function ExtServices({
  services,
}: {
  services: ExtServicesData;
}) {
  return (
    <div className="space-y-5">
      <ExtNotice
        title="Service lifecycle"
        tone="info"
      >
        An inactive oneshot service is not
        necessarily unhealthy. Its last execution
        result and scheduling timer must also
        be considered.
      </ExtNotice>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {serviceDefinitions.map(definition => (
          <ServiceCard
            key={definition.key}
            definition={definition}
            service={services[definition.key]}
          />
        ))}
      </div>
    </div>
  );
}
