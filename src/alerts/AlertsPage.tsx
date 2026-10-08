import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { ArrowRight, BellRinging } from '@phosphor-icons/react'
import { ALERT_STATUS_LABELS, RISK_LABELS, SEVERITIES, UNIT_LABELS } from '@convex/constants'
import { api, convexQuery } from '@/lib/queries'
import { formatDate } from '@/lib/format'
import { PageBody, PageHeader } from '@/shell/AppShell'
import { Avatar, Badge, EmptyState, Panel, PanelBody, RiskBadge, Select, Skeleton, cx } from '@/design-system/ui'
import { MetricCard } from '@/design-system/metrics'

const ANY = 'all'

export function AlertsPage() {
  const { data: overview } = useSuspenseQuery(convexQuery(api.analytics.overview, {}))
  const [severity, setSeverity] = useState(ANY)
  const [unit, setUnit] = useState(ANY)
  const [status, setStatus] = useState(ANY)

  const { data: alerts, isPending } = useQuery(
    convexQuery(api.analytics.alertFeed, {
      limit: 80,
      unit: unit === ANY ? undefined : (unit as never),
      status: status === ANY ? undefined : status,
    }),
  )

  const rows = (alerts ?? []).filter((alert) => severity === ANY || alert.severity === severity)

  return (
    <>
      <PageHeader
        title="Early intervention"
        description="Risk indicators generate an alert and route the student to the right support unit."
      />
      <PageBody className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricCard label="Open alerts" value={String(overview.openAlerts)} tone="warn" caption="Awaiting a unit" />
          <MetricCard label="Critical" value={String(overview.criticalAlerts)} tone="danger" caption="Immediate escalation" />
          <MetricCard label="At-risk students" value={String(overview.atRiskStudents)} caption="High or critical" />
          <MetricCard label="Interventions closed" value={`${Math.round(overview.resolutionRate * 100)}%`} caption="Feedback loop closed" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            ariaLabel="Filter by severity"
            value={severity}
            onChange={setSeverity}
            options={[{ value: ANY, label: 'Any severity' }, ...SEVERITIES.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))]}
            className="h-9"
          />
          <Select
            ariaLabel="Filter by support unit"
            value={unit}
            onChange={setUnit}
            options={[{ value: ANY, label: 'All units' }, ...Object.entries(UNIT_LABELS).map(([value, label]) => ({ value, label }))]}
            className="h-9"
          />
          <Select
            ariaLabel="Filter by status"
            value={status}
            onChange={setStatus}
            options={[{ value: ANY, label: 'Any status' }, ...Object.entries(ALERT_STATUS_LABELS).map(([value, label]) => ({ value, label }))]}
            className="h-9"
          />
        </div>

        <Panel>
          <PanelBody className="pt-1">
            {isPending ? (
              <div className="flex flex-col gap-2 py-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <Skeleton key={index} className="h-14 w-full" />
                ))}
              </div>
            ) : rows.length === 0 ? (
              <EmptyState title="No alerts match these filters" description="Try widening the severity or unit." />
            ) : (
              <ul className="divide-y divide-border">
                {rows.map((alert) => (
                  <li key={alert._id} className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap">
                    <span
                      className={cx(
                        'grid size-8 shrink-0 place-items-center rounded-md',
                        alert.severity === 'critical' ? 'bg-risk-critical-soft text-risk-critical' : 'bg-risk-high-soft text-risk-high',
                      )}
                    >
                      <BellRinging size={16} weight="fill" />
                    </span>
                    <Link
                      to="/students/$studentId"
                      params={{ studentId: alert.studentId }}
                      className="flex min-w-0 flex-1 items-center gap-2.5"
                    >
                      <Avatar name={alert.studentName} size={30} />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-medium text-ink">{alert.studentName}</span>
                        <span className="truncate text-xs text-muted">{alert.summary}</span>
                      </span>
                    </Link>
                    <Badge tone="outline">{RISK_LABELS[alert.type]}</Badge>
                    <Badge>{UNIT_LABELS[alert.assignedUnit]}</Badge>
                    <span className="hidden text-xs text-muted lg:block">{formatDate(alert.createdAt)}</span>
                    <Badge tone={alert.status === 'resolved' ? 'accent' : 'neutral'}>{ALERT_STATUS_LABELS[alert.status]}</Badge>
                    <RiskBadge level={alert.severity} />
                    <Link to="/students/$studentId" params={{ studentId: alert.studentId }} className="text-muted hover:text-accent">
                      <ArrowRight size={15} weight="bold" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </PanelBody>
        </Panel>
      </PageBody>
    </>
  )
}
