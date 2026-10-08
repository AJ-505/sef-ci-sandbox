import type { RiskType, Severity, SignalDomain, SupportUnit, TouchpointKey } from '@convex/constants'

export const LEVEL_RANK: Record<Severity, number> = { low: 0, medium: 1, high: 2, critical: 3 }

export const RISK_CHIP: Record<Severity, string> = {
  low: 'bg-risk-low-soft text-risk-low',
  medium: 'bg-risk-medium-soft text-risk-medium',
  high: 'bg-risk-high-soft text-risk-high',
  critical: 'bg-risk-critical-soft text-risk-critical',
}

export const RISK_TEXT: Record<Severity, string> = {
  low: 'text-risk-low',
  medium: 'text-risk-medium',
  high: 'text-risk-high',
  critical: 'text-risk-critical',
}

export const RISK_BG: Record<Severity, string> = {
  low: 'bg-risk-low',
  medium: 'bg-risk-medium',
  high: 'bg-risk-high',
  critical: 'bg-risk-critical',
}

export const RISK_STROKE: Record<Severity, string> = {
  low: 'stroke-risk-low',
  medium: 'stroke-risk-medium',
  high: 'stroke-risk-high',
  critical: 'stroke-risk-critical',
}

export const DOMAIN_COLOR_VAR: Record<SignalDomain, string> = {
  academic: 'var(--accent)',
  engagement: 'var(--risk-low)',
  wellbeing: 'var(--risk-medium)',
  support: '#6366f1',
  financial: 'var(--risk-high)',
  residence: '#0ea5e9',
  co_curricular: '#a855f7',
}

export const RISK_COLOR_VAR: Record<RiskType, string> = {
  attendance: 'var(--accent)',
  academic: '#0ea5e9',
  wellbeing: 'var(--risk-medium)',
  financial: 'var(--risk-high)',
  residence: '#a855f7',
  engagement: 'var(--risk-low)',
}

export const UNIT_COLOR_VAR: Record<SupportUnit, string> = {
  guidance_counselling: 'var(--accent)',
  medical_centre: '#0ea5e9',
  residence_life: '#a855f7',
  academic_support: '#6366f1',
  mentoring: 'var(--risk-low)',
  student_affairs: 'var(--risk-medium)',
}

export const TOUCHPOINT_GROUP: Record<TouchpointKey, SignalDomain> = {
  sis: 'academic',
  student_affairs: 'support',
  medical_centre: 'wellbeing',
  guidance_counselling: 'wellbeing',
  chaplaincy: 'wellbeing',
  museum_arts: 'co_curricular',
  residence_life: 'residence',
  student_clubs: 'co_curricular',
  student_council: 'engagement',
  sports_rec: 'engagement',
  work_study: 'financial',
  community_service: 'co_curricular',
  mentoring: 'support',
  feedback_surveys: 'engagement',
}

export function isAtRisk(level: Severity): boolean {
  return level === 'high' || level === 'critical'
}

export function compareLevel(a: Severity, b: Severity): number {
  return LEVEL_RANK[b] - LEVEL_RANK[a]
}
