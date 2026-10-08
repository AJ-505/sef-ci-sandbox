import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Severity } from '@convex/constants'
import { DOMAIN_LABELS, RISK_LABELS, SEVERITIES } from '@convex/constants'
import { formatMonth } from '@/lib/format'
import { DOMAIN_COLOR_VAR, RISK_BG } from '@/lib/risk'
import { cx } from './ui'

const AXIS_TICK = { fontSize: 11, fill: 'var(--muted)' }

interface TooltipPayloadItem {
  name?: string
  value?: number | string
  color?: string
  dataKey?: string | number
}

function ChartTooltip({
  active,
  payload,
  label,
  labelFormatter,
  valueFormatter,
}: {
  active?: boolean
  payload?: TooltipPayloadItem[]
  label?: string
  labelFormatter?: (label: string) => string
  valueFormatter?: (value: number) => string
}) {
  if (!active || !payload?.length) return null
  const rows = payload.filter((item) => Number(item.value) > 0)
  if (!rows.length) return null
  return (
    <div className="rounded-panel border border-border bg-panel px-3 py-2 shadow-raised">
      {label ? (
        <p className="mb-1.5 text-[11px] font-semibold text-ink">{labelFormatter ? labelFormatter(label) : label}</p>
      ) : null}
      <div className="flex flex-col gap-1">
        {rows.map((item) => (
          <div key={String(item.dataKey ?? item.name)} className="flex items-center gap-2 text-[11px]">
            <span className="size-2 rounded-full" style={{ background: item.color }} />
            <span className="text-muted">{item.name}</span>
            <span className="numeric ml-auto font-medium text-ink">
              {valueFormatter ? valueFormatter(Number(item.value)) : item.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export interface TrendPoint {
  month: string
  academic: number
  engagement: number
  wellbeing: number
  support: number
  financial: number
  residence: number
  co_curricular: number
}

const DOMAIN_ORDER = ['academic', 'wellbeing', 'engagement', 'financial', 'support', 'residence', 'co_curricular'] as const

export function SignalTrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
          <defs>
            {DOMAIN_ORDER.map((domain) => (
              <linearGradient key={domain} id={`fill-${domain}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={DOMAIN_COLOR_VAR[domain]} stopOpacity={0.5} />
                <stop offset="100%" stopColor={DOMAIN_COLOR_VAR[domain]} stopOpacity={0.06} />
              </linearGradient>
            ))}
          </defs>
          <XAxis dataKey="month" tickFormatter={formatMonth} tick={AXIS_TICK} tickLine={false} axisLine={false} />
          <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} width={40} />
          <Tooltip
            content={
              <ChartTooltip
                labelFormatter={(label) => formatMonth(label)}
                valueFormatter={(value) => `${value} signals`}
              />
            }
          />
          {DOMAIN_ORDER.map((domain) => (
            <Area
              key={domain}
              type="monotone"
              dataKey={domain}
              name={DOMAIN_LABELS[domain]}
              stackId="signals"
              stroke={DOMAIN_COLOR_VAR[domain]}
              fill={`url(#fill-${domain})`}
              strokeWidth={1.5}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function DomainLegend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
      {DOMAIN_ORDER.map((domain) => (
        <span key={domain} className="flex items-center gap-1.5 text-[11px] text-muted">
          <span className="size-2 rounded-full" style={{ background: DOMAIN_COLOR_VAR[domain] }} />
          {DOMAIN_LABELS[domain]}
        </span>
      ))}
    </div>
  )
}

export interface RiskDistributionRow {
  type: keyof typeof RISK_LABELS
  low: number
  medium: number
  high: number
  critical: number
  total: number
}

export function RiskDistributionChart({ data }: { data: RiskDistributionRow[] }) {
  const rows = [...data].sort((a, b) => b.total - a.total).filter((row) => row.total > 0)
  const max = Math.max(...rows.map((row) => row.total), 1)
  return (
    <div className="flex flex-col gap-3">
      {rows.map((row) => (
        <div key={row.type} className="flex items-center gap-3">
          <span className="w-28 shrink-0 text-xs text-ink-soft">{RISK_LABELS[row.type]}</span>
          <div className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-panel-muted">
            {SEVERITIES.map((level) => {
              const value = row[level]
              if (!value) return null
              return (
                <span
                  key={level}
                  className={cx('h-full', RISK_BG[level])}
                  style={{ width: `${(value / max) * 100}%` }}
                  title={`${RISK_LABELS[row.type]} · ${level}: ${value}`}
                />
              )
            })}
          </div>
          <span className="numeric w-8 shrink-0 text-right text-xs font-medium text-ink">{row.total}</span>
        </div>
      ))}
    </div>
  )
}

export interface DonutSlice {
  name: string
  value: number
  color: string
}

export function DonutChart({ data, centerLabel, centerValue }: { data: DonutSlice[]; centerLabel: string; centerValue: string }) {
  const total = data.reduce((sum, slice) => sum + slice.value, 0)
  return (
    <div className="relative h-48 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="66%"
            outerRadius="92%"
            paddingAngle={2}
            stroke="var(--panel)"
            strokeWidth={2}
          >
            {data.map((slice) => (
              <Cell key={slice.name} fill={slice.color} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip valueFormatter={(value) => `${value} students`} />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="numeric text-2xl font-semibold text-ink">{centerValue}</span>
        <span className="text-[11px] text-muted">{centerLabel}</span>
      </div>
      {total === 0 ? <span className="sr-only">No data</span> : null}
    </div>
  )
}

export interface SupportPipelineRow {
  unit: string
  label: string
  pending: number
  active: number
  completed: number
  declined: number
}

export function SupportPipelineChart({ data }: { data: SupportPipelineRow[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 8, bottom: 0, left: 8 }} barSize={14}>
          <XAxis type="number" tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} />
          <YAxis type="category" dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={false} width={96} />
          <Tooltip content={<ChartTooltip valueFormatter={(value) => `${value}`} />} cursor={{ fill: 'var(--panel-muted)' }} />
          <Bar dataKey="active" name="Active" stackId="a" fill="var(--accent)" />
          <Bar dataKey="pending" name="Pending" stackId="a" fill="var(--risk-medium)" />
          <Bar dataKey="completed" name="Completed" stackId="a" fill="var(--risk-low)" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function RiskMixDonut({ counts }: { counts: Record<Severity, number> }) {
  const data = SEVERITIES.map((level) => ({
    name: level,
    value: counts[level],
    color: `var(--risk-${level})`,
  }))
  const total = SEVERITIES.reduce((sum, level) => sum + counts[level], 0)
  return <DonutChart data={data} centerLabel="students" centerValue={String(total)} />
}
