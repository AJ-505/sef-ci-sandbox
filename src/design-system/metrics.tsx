import { ArrowDownRight, ArrowUpRight } from '@phosphor-icons/react'
import { cx } from './ui'

export function MetricCard({
  label,
  value,
  unit,
  caption,
  delta,
  tone = 'default',
}: {
  label: string
  value: string
  unit?: string
  caption?: string
  delta?: { value: string; direction: 'up' | 'down'; good?: boolean }
  tone?: 'default' | 'accent' | 'warn' | 'danger'
}) {
  const valueTone = {
    default: 'text-ink',
    accent: 'text-accent',
    warn: 'text-risk-medium',
    danger: 'text-risk-critical',
  }[tone]

  return (
    <div className="rounded-panel border border-border bg-panel px-4 py-3.5 shadow-panel">
      <p className="text-[11px] font-medium tracking-wide text-muted uppercase">{label}</p>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className={cx('numeric text-2xl font-semibold tracking-tight', valueTone)}>{value}</span>
        {unit ? <span className="text-xs text-muted">{unit}</span> : null}
        {delta ? (
          <span
            className={cx(
              'numeric ml-auto inline-flex items-center gap-0.5 text-[11px] font-medium',
              delta.good === false ? 'text-risk-high' : 'text-risk-low',
            )}
          >
            {delta.direction === 'up' ? <ArrowUpRight size={13} weight="bold" /> : <ArrowDownRight size={13} weight="bold" />}
            {delta.value}
          </span>
        ) : null}
      </div>
      {caption ? <p className="mt-1.5 text-[11px] text-muted">{caption}</p> : null}
    </div>
  )
}
