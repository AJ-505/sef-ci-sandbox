import type { Severity } from './constants'

const RANK: Record<Severity, number> = { low: 0, medium: 1, high: 2, critical: 3 }

export function rankSeverity(level: Severity) {
  return RANK[level]
}

export function worseSeverity(a: Severity, b: Severity): Severity {
  return RANK[b] > RANK[a] ? b : a
}

export function mostSevereFirst(a: Severity, b: Severity) {
  return RANK[b] - RANK[a]
}

export function isSerious(level: Severity | undefined) {
  return level !== undefined && RANK[level] >= RANK.high
}
