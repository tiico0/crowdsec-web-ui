/**
 * ============================================================================
 * TiicoHome - CrowdSec EXT - Service Monitoring
 * ============================================================================
 *
 * File          : ExtServices.tsx
 * Location      : client/src/components/tiicohome-ext/
 * Version       : 0.1.3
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
 * 0.1.3 - 2026-11-29
 * Localize valid ISO systemd timestamps.
 *
 * 0.1.2 - 2026-11-29
 * Integrate native i18n and presentation settings.
 *
 * 0.1.1 - 2026-11-29
 * Separate React components and utility exports.
 * Resolve React Fast Refresh lint violations.
 *
 * 0.1.0 - 2026-11-29 - Initial systemd presentation.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 * ============================================================================
 */

import { useTiicoHomeExtPresentation } from "../../hooks/useTiicoHomeExtPresentation";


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
    title: "pages.tiicohomeExt.ui.ext_synchronization_service",
    kind: 'oneshot',
  },
  {
    key: 'apply',
    title: "pages.tiicohomeExt.ui.routeros_enforcement_service",
    kind: 'oneshot',
  },
  {
    key: 'sync_timer',
    title: "pages.tiicohomeExt.ui.synchronization_timer",
    kind: 'timer',
  },
  {
    key: 'apply_timer',
    title: "pages.tiicohomeExt.ui.enforcement_timer",
    kind: 'timer',
  },
  {
    key: 'qualification',
    title: "pages.tiicohomeExt.ui.qualification_timer",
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
  const { t, formatExtDate } = useTiicoHomeExtPresentation();

  const lastExit = service.last_exit;

  const isIsoTimestamp = Boolean(
    lastExit &&
    /^\d{4}-\d{2}-\d{2}T/.test(lastExit) &&
    /(?:Z|[+-]\d{2}:\d{2})$/.test(lastExit) &&
    Number.isFinite(Date.parse(lastExit))
  );

  const formattedLastExit =
    lastExit && isIsoTimestamp
      ? formatExtDate(lastExit)
      : lastExit;

  const health = evaluateExtService(
    service,
    definition.kind,
  );

  const details = [
    [t("pages.tiicohomeExt.ui.load_state"), service.load_state],
    [t("pages.tiicohomeExt.ui.active_state"), service.active_state],
    [t("pages.tiicohomeExt.ui.sub_state"), service.sub_state],
    [t("pages.tiicohomeExt.ui.boot_activation"), service.enabled_state],
    [t("pages.tiicohomeExt.ui.result"), service.result],
    [t("pages.tiicohomeExt.ui.exit_status"), service.exit_status],
    [t("pages.tiicohomeExt.ui.last_execution_exit"), formattedLastExit],
  ];

  return (
    <Card>
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-semibold">
              {t(definition.title)}
            </h3>

            <p className="break-all font-mono text-xs text-gray-500">
              {service.unit}
            </p>
          </div>

          <ExtStatus tone={health.tone}>
            {t(health.label)}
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
  const { t } = useTiicoHomeExtPresentation();

  return (
    <div className="space-y-5">
      <ExtNotice
        title={t("pages.tiicohomeExt.ui.service_lifecycle")}
        tone="info"
      >
        {t("pages.tiicohomeExt.ui.an_inactive_oneshot_service_is_not_necessarily_unhealthy_its_last_execution_result_and_scheduling_timer_must_also_be_considered")}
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
