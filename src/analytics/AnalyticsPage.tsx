import { useSuspenseQuery } from '@tanstack/react-query'
import { api, convexQuery } from '@/lib/queries'
import { formatCompact, formatDecimal, formatPercent } from '@/lib/format'
import { DOMAIN_COLOR_VAR, RISK_COLOR_VAR, UNIT_COLOR_VAR } from '@/lib/risk'
import {
  DOMAIN_LABELS,
  RISK_LABELS,
  SEVERITIES,
  SEVERITY_LABELS,
  UNIT_LABELS,
} from '@convex/constants'
import { PageBody, PageHeader } from '@/shell/AppShell'
import { DomainLegend, SignalTrendChart } from '@/design-system/charts'
import { MetricCard } from '@/design-system/metrics'
import { Panel, PanelBody, PanelHeader, cx } from '@/design-system/ui'

export function AnalyticsPage() {
  const { data: overview } = useSuspenseQuery(convexQuery(api.analytics.overview, {}))
  const { data: trend } = useSuspenseQuery(convexQuery(api.analytics.signalTrend, { months: 12 }))
  const { data: riskMix } = useSuspenseQuery(convexQuery(api.analytics.riskDistribution, {}))
  const { data: pipeline } = useSuspenseQuery(convexQuery(api.analytics.supportPipeline, {}))
  const { data: schools } = useSuspenseQuery(convexQuery(api.analytics.schoolBreakdown, {}))

  const domainTotals = trend.reduce<Record<string, number>>((acc, point) => {
    acc.academic = (acc.academic ?? 0) + point.academic
    acc.engagement = (acc.engagement ?? 0) + point.engagement
    acc.wellbeing = (acc.wellbeing ?? 0) + point.wellbeing
    acc.support = (acc.support ?? 0) + point.support
    acc.financial = (acc.financial ?? 0) + point.financial
    acc.residence = (acc.residence ?? 0) + point.residence
    acc.co_curricular = (acc.co_curricular ?? 0) + point.co_curricular
    return acc
  }, {})
  const domainTotal = Object.values(domainTotals).reduce((sum, value) => sum + value, 0) || 1

  const riskTotal = riskMix.reduce((sum, row) => sum + row.total, 0) || 1
  const pipelineTotal = pipeline.reduce((sum, row) => sum + row.total, 0) || 1

  return (
    <>
      <PageHeader
        title="Analytics and dashboards"
        description="Data processing, trends and predictive signals across the whole student experience."
      />
      <PageBody className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <MetricCard label="Students" value={formatCompact(overview.totalStudents)} />
          <MetricCard label="Signals / 30d" value={formatCompact(overview.signalsLast30Days)} />
          <MetricCard label="Wellbeing index" value={String(overview.wellbeingIndex)} unit="/ 100" />
          <MetricCard label="Average GPA" value={formatDecimal(overview.averageGpa)} />
          <MetricCard label="Open alerts" value={String(overview.openAlerts)} tone="warn" />
          <MetricCard label="Resolution rate" value={formatPercent(overview.resolutionRate)} />
        </div>

        <Panel>
          <PanelHeader title="Signal volume by domain" description="Rolling twelve months of captured interactions" />
          <PanelBody>
            <SignalTrendChart data={trend} />
            <div className="mt-3 border-t border-border pt-3">
              <DomainLegend />
            </div>
          </PanelBody>
        </Panel>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <Panel>
            <PanelHeader title="Domain share" description="Proportion of all signals" />
            <PanelBody className="flex flex-col gap-3">
              {Object.entries(domainTotals)
                .sort((a, b) => b[1] - a[1])
                .map(([domain, value]) => (
                  <div key={domain} className="flex items-center gap-3">
                    <span className="w-24 shrink-0 text-xs text-ink-soft">{DOMAIN_LABELS[domain as keyof typeof DOMAIN_LABELS]}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-panel-muted">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${(value / domainTotal) * 100}%`, background: DOMAIN_COLOR_VAR[domain as keyof typeof DOMAIN_COLOR_VAR] }}
                      />
                    </div>
                    <span className="numeric w-10 text-right text-xs font-medium text-ink">{formatPercent(value / domainTotal)}</span>
                  </div>
                ))}
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader title="Risk profile" description="Active indicators by severity" />
            <PanelBody className="flex flex-col gap-3">
              {SEVERITIES.map((level) => {
                const value = riskMix.reduce((sum, row) => sum + row[level], 0)
                return (
                  <div key={level} className="flex items-center gap-3">
                    <span className="flex w-24 shrink-0 items-center gap-2 text-xs text-ink-soft">
                      <span className="size-2 rounded-full" style={{ background: `var(--risk-${level})` }} />
                      {SEVERITY_LABELS[level]}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-panel-muted">
                      <span className={cx('block h-full rounded-full', `bg-risk-${level}`)} style={{ width: `${(value / riskTotal) * 100}%` }} />
                    </div>
                    <span className="numeric w-10 text-right text-xs font-medium text-ink">{value}</span>
                  </div>
                )
              })}
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader title="Support load" description="Interventions by unit" />
            <PanelBody className="flex flex-col gap-3">
              {pipeline
                .filter((row) => row.total > 0)
                .sort((a, b) => b.total - a.total)
                .map((row) => (
                  <div key={row.unit} className="flex items-center gap-3">
                    <span className="flex w-24 shrink-0 items-center gap-2 text-xs text-ink-soft">
                      <span className="size-2 rounded-full" style={{ background: UNIT_COLOR_VAR[row.unit] }} />
                      {UNIT_LABELS[row.unit]}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-panel-muted">
                      <span className="block h-full rounded-full" style={{ width: `${(row.total / pipelineTotal) * 100}%`, background: UNIT_COLOR_VAR[row.unit] }} />
                    </div>
                    <span className="numeric w-10 text-right text-xs font-medium text-ink">{row.total}</span>
                  </div>
                ))}
            </PanelBody>
          </Panel>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <Panel>
            <PanelHeader title="Indicator matrix" description="Every risk type against severity" />
            <PanelBody className="pt-1">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-[11px] tracking-wide text-muted uppercase">
                      <th className="py-2 pr-3 font-medium">Risk type</th>
                      {SEVERITIES.map((level) => (
                        <th key={level} className="px-3 py-2 text-right font-medium">
                          {SEVERITY_LABELS[level]}
                        </th>
                      ))}
                      <th className="pl-3 py-2 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {riskMix
                      .slice()
                      .sort((a, b) => b.total - a.total)
                      .map((row) => (
                        <tr key={row.type} className="border-t border-border">
                          <td className="py-2 pr-3">
                            <span className="flex items-center gap-2 text-ink-soft">
                              <span className="size-2 rounded-full" style={{ background: RISK_COLOR_VAR[row.type] }} />
                              {RISK_LABELS[row.type]}
                            </span>
                          </td>
                          {SEVERITIES.map((level) => (
                            <td key={level} className="numeric px-3 py-2 text-right text-ink-soft">
                              {row[level] || <span className="text-faint">0</span>}
                            </td>
                          ))}
                          <td className="numeric py-2 pl-3 text-right font-semibold text-ink">{row.total}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader title="School comparison" description="At-risk concentration by faculty" />
            <PanelBody className="pt-1">
              <ul className="divide-y divide-border">
                {schools
                  .slice()
                  .sort((a, b) => b.atRiskRate - a.atRiskRate)
                  .map((school) => (
                    <li key={school.school} className="flex items-center gap-3 py-2.5">
                      <span className="min-w-0 flex-1 truncate text-sm text-ink-soft">{school.school}</span>
                      <div className="hidden h-2 w-28 overflow-hidden rounded-full bg-panel-muted sm:block">
                        <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(school.atRiskRate * 100, 3)}%` }} />
                      </div>
                      <span className="numeric w-10 text-right text-xs font-medium text-ink">{formatPercent(school.atRiskRate)}</span>
                      <span className="numeric w-8 text-right text-xs text-muted">{school.students}</span>
                    </li>
                  ))}
              </ul>
            </PanelBody>
          </Panel>
        </div>
      </PageBody>
    </>
  )
}
