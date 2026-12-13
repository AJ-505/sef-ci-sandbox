import type { CvStage, Feed, Placement, StudentFacts } from './feeds'
import { employersFor } from './feeds'

export type DimensionKey = 'academic' | 'experience' | 'leadership' | 'service' | 'readiness' | 'network'

export type Band = 'ahead' | 'on_track' | 'nudge' | 'support'

export interface Dimension {
  key: DimensionKey
  label: string
  score: number
}

export interface Step {
  key: DimensionKey
  text: string
}

export interface Employability {
  index: number
  expected: number
  band: Band
  dimensions: Dimension[]
  nextSteps: Step[]
}

export const DIMENSION_LABELS: Record<DimensionKey, string> = {
  academic: 'Academic standing',
  experience: 'Work experience',
  leadership: 'Leadership',
  service: 'Service',
  readiness: 'Career readiness',
  network: 'Network',
}

export const BAND_LABELS: Record<Band, string> = {
  ahead: 'Ahead of peers',
  on_track: 'On track',
  nudge: 'Needs a nudge',
  support: 'Needs support',
}

const WEIGHTS: Record<DimensionKey, number> = {
  academic: 0.2,
  experience: 0.22,
  leadership: 0.14,
  service: 0.1,
  readiness: 0.2,
  network: 0.14,
}

const EXPECTED_BY_YEAR = [30, 30, 40, 52, 62, 66]

const PLACEMENT_POINTS: Record<Placement, number> = { not_due: 0, seeking: 5, confirmed: 30, completed: 45 }

const CV_POINTS: Record<CvStage, number> = { none: 0, draft: 25, reviewed: 50, ready: 70 }

function clamp(value: number): number {
  return Math.round(Math.min(100, Math.max(0, value)))
}

function scores(student: StudentFacts, feed: Feed): Record<DimensionKey, number> {
  const { careers } = feed
  const executive = feed.clubs.filter((club) => club.role !== 'Member').length
  return {
    academic: clamp(((student.gpa - 1) / 3.5) * 100),
    experience: clamp(PLACEMENT_POINTS[careers.siwes] + careers.internships * 20 + (feed.workStudyHours / feed.workStudyTarget) * 25),
    leadership: clamp(executive * 35 + (feed.councilRole ? 45 : 0) + (feed.clubs.length - executive) * 10),
    service: clamp((feed.serviceHours / feed.serviceTarget) * 100),
    readiness: clamp(CV_POINTS[careers.cv] + (careers.linkedIn ? 15 : 0) + careers.mockInterviews * 8),
    network: clamp(feed.mentorSessions * 12 + careers.employerEvents * 10 + careers.applications * 2 + careers.offers * 15),
  }
}

function bandOf(index: number, expected: number): Band {
  const gap = index - expected
  if (gap >= 10) return 'ahead'
  if (gap >= -5) return 'on_track'
  if (gap >= -15) return 'nudge'
  return 'support'
}

function stepFor(key: DimensionKey, student: StudentFacts, feed: Feed): string {
  const { careers } = feed
  switch (key) {
    case 'academic':
      return 'Book an academic support session. A CGPA above 3.50 keeps a Second Class Upper in reach.'
    case 'experience':
      if (careers.siwes === 'seeking') return `Secure a SIWES placement. Career Services has open slots with ${employersFor(student.school)[0]}.`
      return 'Apply for a holiday internship, or a work-study placement on campus.'
    case 'leadership':
      return 'Take an executive role in a club, or stand for class representative.'
    case 'service':
      return `Log ${Math.max(0, feed.serviceTarget - feed.serviceHours)} more community service hours before the semester ends.`
    case 'readiness':
      if (careers.cv === 'none') return 'Start a CV with the Career Services template.'
      if (careers.cv === 'draft') return 'Book a CV review with Career Services.'
      if (!careers.linkedIn) return 'Complete the LinkedIn profile and add it to the CV.'
      return 'Book a mock interview with the Career Services panel.'
    case 'network':
      if (feed.mentorSessions === 0) return 'Ask Student Affairs for a mentor match.'
      return 'Attend the next employer talk at the PAU Career Fair.'
  }
}

export function employabilityOf(student: StudentFacts, feed: Feed): Employability {
  const byKey = scores(student, feed)
  const keys = Object.keys(WEIGHTS) as DimensionKey[]
  const index = clamp(keys.reduce((sum, key) => sum + byKey[key] * WEIGHTS[key], 0))
  const expected = EXPECTED_BY_YEAR[Math.min(EXPECTED_BY_YEAR.length - 1, student.yearOfStudy)]
  const gain = (key: DimensionKey) => (100 - byKey[key]) * WEIGHTS[key]
  const weakest = [...keys].sort((a, b) => gain(b) - gain(a)).slice(0, 3)
  return {
    index,
    expected,
    band: bandOf(index, expected),
    dimensions: keys.map((key) => ({ key, label: DIMENSION_LABELS[key], score: byKey[key] })),
    nextSteps: weakest.map((key) => ({ key, text: stepFor(key, student, feed) })),
  }
}
