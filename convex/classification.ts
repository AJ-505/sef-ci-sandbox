import type { MappedField, RiskType, Severity, SignalDomain } from './constants'

export interface RawAnswer {
  question: string
  answer: string
}

export interface FieldMapping {
  question: string
  field: MappedField
}

export interface ClassificationRule {
  name: string
  kind: 'keyword' | 'scale'
  targetQuestion?: string
  keywords: string[]
  domain: SignalDomain
  risk?: RiskType
  severity: Severity
  priority: number
}

export interface Classification {
  domain: SignalDomain
  risk?: RiskType
  severity: Severity
  title: string
  detail: string
  value?: number
  confidence: number
  method: string
  ruleName?: string
  matchedTerms: string[]
}

export interface Identity {
  studentNumber?: string
  email?: string
  name?: string
  programme?: string
  yearOfStudy?: number
}

export interface ClassifyContext {
  sourceName: string
  defaultDomain: SignalDomain
}

const SEVERITY_RANK: Record<Severity, number> = { low: 0, medium: 1, high: 2, critical: 3 }

export function rankSeverity(severity: Severity): number {
  return SEVERITY_RANK[severity]
}

export function worseSeverity(a: Severity, b: Severity): Severity {
  return SEVERITY_RANK[b] > SEVERITY_RANK[a] ? b : a
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim()
}

const DOMAIN_TITLE: Record<SignalDomain, string> = {
  academic: 'Academic concern reported',
  engagement: 'Low campus engagement reported',
  wellbeing: 'Wellbeing concern reported',
  support: 'Support need reported',
  financial: 'Financial difficulty reported',
  residence: 'Residence issue reported',
  co_curricular: 'Co-curricular activity recorded',
}

const DOMAIN_POSITIVE_TITLE: Record<SignalDomain, string> = {
  academic: 'Academic progress recorded',
  engagement: 'Campus engagement recorded',
  wellbeing: 'Wellbeing check-in recorded',
  support: 'Routine support contact recorded',
  financial: 'Financial status recorded',
  residence: 'Residence note recorded',
  co_curricular: 'Co-curricular activity recorded',
}

const DOMAIN_RISK: Record<SignalDomain, RiskType | undefined> = {
  academic: 'academic',
  engagement: 'engagement',
  wellbeing: 'wellbeing',
  support: 'wellbeing',
  financial: 'financial',
  residence: 'residence',
  co_curricular: undefined,
}

const IDENTITY_FIELDS: MappedField[] = ['studentNumber', 'email', 'name']

const FIELD_PATTERNS: Array<{ field: MappedField; patterns: RegExp[] }> = [
  { field: 'studentNumber', patterns: [/(student|matric)[\s_-]*(id|no|number|num)?/, /^id$/, /registration number/] },
  { field: 'email', patterns: [/e[-\s]?mail/, /email address/] },
  { field: 'name', patterns: [/full name/, /your name/, /^name$/, /respondent/] },
  { field: 'programme', patterns: [/programme|program\b/, /course of study/, /department/] },
  { field: 'yearOfStudy', patterns: [/year of study/, /level of study/, /^level$/, /^year$/] },
  { field: 'narrative', patterns: [/describe|explain|tell us|comment|concern|reason|experience|story|feedback/] },
]

export function inferField(question: string): MappedField {
  const text = normalize(question)
  for (const entry of FIELD_PATTERNS) {
    if (entry.patterns.some((pattern) => pattern.test(text))) return entry.field
  }
  return 'ignore'
}

function mappedByField(answers: RawAnswer[], mapping: FieldMapping[]): Map<MappedField, string> {
  const out = new Map<MappedField, string>()
  for (const answer of answers) {
    const explicit = mapping.find((entry) => entry.question === answer.question)
    const field = explicit?.field ?? inferField(answer.question)
    if (field === 'ignore' || field === 'narrative') continue
    if (answer.answer.trim().length === 0) continue
    if (!out.has(field)) out.set(field, answer.answer.trim())
  }
  return out
}

export function resolveIdentity(answers: RawAnswer[], mapping: FieldMapping[]): Identity {
  const byField = mappedByField(answers, mapping)
  const identity: Identity = {}

  const number = byField.get('studentNumber')
  if (number) identity.studentNumber = number.replace(/\s+/g, '')
  const email = byField.get('email') ?? answers.map((answer) => answer.answer).find((value) => /@/.test(value) && /\./.test(value))
  if (email) identity.email = email.trim().toLowerCase()
  const name = byField.get('name')
  if (name) identity.name = name.trim()
  const programme = byField.get('programme')
  if (programme) identity.programme = programme.trim()
  const year = byField.get('yearOfStudy')
  if (year) {
    const parsed = Number.parseInt(year.replace(/\D/g, ''), 10)
    if (Number.isFinite(parsed) && parsed > 0 && parsed < 10) identity.yearOfStudy = parsed
  }
  return identity
}

export const DEFAULT_RULES: ClassificationRule[] = [
  {
    name: 'Immediate safety concern',
    kind: 'keyword',
    keywords: ['suicidal', 'suicide', 'self-harm', 'self harm', 'harm myself', 'end my life', 'abuse', 'assault', 'rape', 'harassment'],
    domain: 'wellbeing',
    risk: 'wellbeing',
    severity: 'critical',
    priority: 100,
  },
  {
    name: 'Severe wellbeing distress',
    kind: 'keyword',
    keywords: ['depressed', 'depression', 'anxious', 'anxiety', 'panic attack', 'cannot cope', "can't cope", 'overwhelmed', 'burnout', 'insomnia', "can't sleep", 'eating disorder'],
    domain: 'wellbeing',
    risk: 'wellbeing',
    severity: 'high',
    priority: 90,
  },
  {
    name: 'Wellbeing strain',
    kind: 'keyword',
    keywords: ['stress', 'stressed', 'lonely', 'homesick', 'low mood', 'worried', 'pressure', 'feeling down', 'unmotivated'],
    domain: 'wellbeing',
    risk: 'wellbeing',
    severity: 'medium',
    priority: 50,
  },
  {
    name: 'Financial hardship',
    kind: 'keyword',
    keywords: ['cannot pay', "can't pay", 'cannot afford', "can't afford", 'out of money', 'eviction', 'debt', 'hungry', 'no food', 'homeless'],
    domain: 'financial',
    risk: 'financial',
    severity: 'high',
    priority: 95,
  },
  {
    name: 'Financial aid need',
    kind: 'keyword',
    keywords: ['school fees', 'tuition', 'fee payment', 'scholarship', 'bursary', 'financial aid', 'stipend', 'work study', 'work-study', 'payment plan'],
    domain: 'financial',
    risk: 'financial',
    severity: 'medium',
    priority: 55,
  },
  {
    name: 'Academic crisis',
    kind: 'keyword',
    keywords: ['missed exam', 'failed', 'failing', 'withdraw', 'drop out', 'carry over', 'carry-over', 'expelled', 'suspension'],
    domain: 'academic',
    risk: 'academic',
    severity: 'high',
    priority: 85,
  },
  {
    name: 'Academic strain',
    kind: 'keyword',
    keywords: ['attendance', 'missed class', 'missed lectures', 'late submission', 'registration', 'course load', 'grades', 'gpa', 'study plan'],
    domain: 'academic',
    risk: 'academic',
    severity: 'medium',
    priority: 45,
  },
  {
    name: 'Academic success',
    kind: 'keyword',
    keywords: ["dean's list", 'dean list', 'distinction', 'good grades', 'passed all'],
    domain: 'academic',
    risk: undefined,
    severity: 'low',
    priority: 20,
  },
  {
    name: 'Residence safety',
    kind: 'keyword',
    keywords: ['no water', 'no electricity', 'flood', 'fire', 'break-in', 'theft', 'unsafe', 'gas leak'],
    domain: 'residence',
    risk: 'residence',
    severity: 'high',
    priority: 88,
  },
  {
    name: 'Residence maintenance or conflict',
    kind: 'keyword',
    keywords: ['hostel', 'roommate', 'room mate', 'maintenance', 'leaking', 'noise', 'bed bug', 'facilities', 'room allocation'],
    domain: 'residence',
    risk: 'residence',
    severity: 'medium',
    priority: 48,
  },
  {
    name: 'Support or accessibility need',
    kind: 'keyword',
    keywords: ['disability', 'disabled', 'accessibility', 'special needs', 'counselling', 'counseling', 'medical', 'clinic', 'sick', 'illness', 'injury'],
    domain: 'support',
    risk: undefined,
    severity: 'medium',
    priority: 60,
  },
  {
    name: 'Engagement withdrawal',
    kind: 'keyword',
    keywords: ['not involved', 'no activities', 'disengaged', 'isolated', 'bored', 'nothing to do'],
    domain: 'engagement',
    risk: 'engagement',
    severity: 'medium',
    priority: 40,
  },
  {
    name: 'Co-curricular activity',
    kind: 'keyword',
    keywords: ['club', 'sports', 'society', 'volunteer', 'community service', 'leadership', 'council', 'election'],
    domain: 'co_curricular',
    risk: undefined,
    severity: 'low',
    priority: 25,
  },
]

const SCALE_DIRECTIONS: Array<{ match: string[]; inverted: boolean }> = [
  { match: ['stress', 'anxiety', 'anxious', 'pressure', 'overwhelmed', 'low mood', 'sad', 'lonely', 'depress'], inverted: true },
  { match: ['satisf', 'happy', 'supported', 'safe', 'wellbeing', 'well-being', 'wellness', 'overall', 'experience'], inverted: false },
]

function parseScale(answer: string): number | undefined {
  const cleaned = answer.trim().toLowerCase()
  const match = cleaned.match(/^(\d)(?:\s*(?:out of|\/)\s*5)?$/)
  if (!match) return undefined
  const value = Number.parseInt(match[1], 10)
  if (value < 1 || value > 5) return undefined
  return value
}

function scaleSeverity(value: number, inverted: boolean): Severity {
  if (inverted) {
    if (value <= 1) return 'critical'
    if (value === 2) return 'high'
    if (value === 3) return 'medium'
    return 'low'
  }
  if (value <= 1) return 'high'
  if (value === 2) return 'medium'
  if (value === 3) return 'medium'
  return 'low'
}

function scaleDirectionIsInverted(question: string): boolean {
  const text = normalize(question)
  const negative = SCALE_DIRECTIONS[0].match.some((token) => text.includes(token))
  const positive = SCALE_DIRECTIONS[1].match.some((token) => text.includes(token))
  if (negative && !positive) return true
  if (positive && !negative) return false
  return false
}

export function classify(answers: RawAnswer[], mapping: FieldMapping[], context: ClassifyContext): Classification {
  const matchedTerms: string[] = []
  let best: ClassificationRule | undefined
  let matchedSeverity: Severity | undefined
  let matchedDomain: SignalDomain | undefined
  let matchedRisk: RiskType | undefined
  let bestRank = -1

  const scannable = answers.filter((answer) => {
    const explicit = mapping.find((entry) => entry.question === answer.question)
    const field = explicit?.field ?? inferField(answer.question)
    return !IDENTITY_FIELDS.includes(field)
  })
  const haystack = normalize(scannable.map((answer) => answer.answer).join(' \u0000 '))

  for (const rule of DEFAULT_RULES) {
    if (rule.kind !== 'keyword') continue
    const hits = rule.keywords.filter((keyword) => haystack.includes(normalize(keyword)))
    if (hits.length === 0) continue
    for (const hit of hits) if (!matchedTerms.includes(hit)) matchedTerms.push(hit)
    matchedSeverity = matchedSeverity ? worseSeverity(matchedSeverity, rule.severity) : rule.severity
    const ruleRank = rule.priority + rankSeverity(rule.severity) * 10
    if (ruleRank > bestRank) {
      bestRank = ruleRank
      best = rule
      matchedDomain = rule.domain
      matchedRisk = rule.risk
    }
  }

  let value: number | undefined
  let scaleSeverityValue: Severity | undefined
  let scaleAnswer: RawAnswer | undefined
  for (const answer of scannable) {
    const parsed = parseScale(answer.answer)
    if (parsed === undefined) continue
    const inverted = scaleDirectionIsInverted(answer.question)
    const level = scaleSeverity(parsed, inverted)
    value = value ?? parsed
    if (!scaleSeverityValue || rankSeverity(level) > rankSeverity(scaleSeverityValue)) scaleAnswer = answer
    scaleSeverityValue = scaleSeverityValue ? worseSeverity(scaleSeverityValue, level) : level
  }

  const severity = worseSeverity(matchedSeverity ?? 'low', scaleSeverityValue ?? 'low')
  const domain = matchedDomain ?? context.defaultDomain
  const risk = matchedRisk ?? DOMAIN_RISK[domain]

  const title = severity === 'low' ? DOMAIN_POSITIVE_TITLE[domain] : DOMAIN_TITLE[domain]
  const trigger = scannable.find((answer) => {
    const text = normalize(answer.answer)
    return matchedTerms.some((term) => text.includes(normalize(term)))
  })
  const serious = severity === 'high' || severity === 'critical'
  const detail =
    matchedTerms.length > 0 && trigger
      ? `Wrote in the ${context.sourceName} form: "${trigger.answer.trim()}"`
      : serious && scaleAnswer
        ? `Gave a serious answer to "${scaleAnswer.question.trim()}" in the ${context.sourceName} form.`
        : `Sent in the ${context.sourceName} form. Nothing worrying.`

  const confidence = best ? (matchedTerms.length > 1 ? 0.94 : 0.86) : scaleSeverityValue ? 0.8 : 0.4
  const method = best ? 'keyword' : scaleSeverityValue ? 'scale' : 'default'

  return {
    domain,
    risk,
    severity,
    title,
    detail,
    value,
    confidence,
    method,
    ruleName: best?.name,
    matchedTerms,
  }
}
