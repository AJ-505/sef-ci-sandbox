import { describe, expect, it } from 'vitest'
import { employersFor, feedFor } from './feeds'
import type { StudentFacts } from './feeds'

const DAY = Date.UTC(2026, 11, 12)
const SCHOOLS = ['School of Management and Social Sciences', 'School of Media and Communication', 'School of Science and Technology']

function student(index: number): StudentFacts {
  return {
    studentNumber: `PAU/${String(index).padStart(4, '0')}`,
    fullName: `Student ${index}`,
    school: SCHOOLS[index % SCHOOLS.length],
    programme: 'B.Sc Accounting',
    yearOfStudy: 1 + (index % 5),
    gpa: 2 + (index % 30) / 10,
    residence: index % 3 === 0 ? 'off_campus' : 'on_campus',
    onFinancialAid: index % 4 === 0,
    status: 'active',
    gender: index % 2 === 0 ? 'female' : 'male',
  }
}

const cohort = Array.from({ length: 600 }, (_, index) => student(index))
const records = cohort.map((facts) => ({ facts, careers: feedFor(facts, DAY).careers }))

describe('career records', () => {
  it('are the same every time for the same student', () => {
    expect(feedFor(cohort[7], DAY)).toEqual(feedFor(cohort[7], DAY))
  })

  it('never show applications without a CV', () => {
    for (const { careers } of records) if (careers.cv === 'none') expect(careers.applications).toBe(0)
  })

  it('only give offers to final years who applied', () => {
    for (const { facts, careers } of records) {
      if (careers.offers === 0) continue
      expect(facts.yearOfStudy).toBeGreaterThanOrEqual(4)
      expect(careers.applications).toBeGreaterThan(3)
    }
  })

  it('keep SIWES for year 3 and up, with an employer only once placed', () => {
    for (const { facts, careers } of records) {
      expect(careers.siwes === 'not_due').toBe(facts.yearOfStudy < 3)
      expect(careers.employer !== null).toBe(careers.siwes === 'confirmed' || careers.siwes === 'completed')
      if (careers.employer) expect(employersFor(facts.school)).toContain(careers.employer)
    }
  })

  it('favour the large employers without giving every placement to one', () => {
    const counts = new Map<string, number>()
    for (const { careers } of records) if (careers.employer) counts.set(careers.employer, (counts.get(careers.employer) ?? 0) + 1)
    const sorted = [...counts.values()].sort((a, b) => b - a)
    const placed = sorted.reduce((sum, count) => sum + count, 0)
    expect(sorted[0]).toBeGreaterThan(sorted[sorted.length - 1] * 2)
    expect(sorted[0] / placed).toBeLessThan(0.35)
  })
})
