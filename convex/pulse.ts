import { v } from 'convex/values'
import { staffQuery } from './access'
import { loadCohort } from './cohort'
import type { Severity, TouchpointKey } from './constants'
import { FEED_TOUCHPOINTS, WEEKS } from './feeds'
import { isSerious } from './severity'

const DAY = 86_400_000
const SIGNAL_LIMIT = 20_000
const RECENT_WEEKS = 4

function percentChange(now: number, before: number): number | null {
  if (before === 0) return now === 0 ? 0 : null
  return Math.round(((now - before) / before) * 100)
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

export const pulse = staffQuery({
  args: { day: v.number() },
  handler: async (ctx, { day }) => {
    const cohort = await loadCohort(ctx, day)
    const signals = await ctx.db
      .query('signals')
      .withIndex('by_occurred_at', (q) => q.gte('occurredAt', day - 30 * DAY))
      .take(SIGNAL_LIMIT)

    const position = new Map(cohort.map((member, index) => [member.student._id, index]))
    const recorded = new Map<TouchpointKey, { count: number; flagged: number; students: Set<number> }>()
    for (const signal of signals) {
      const entry = recorded.get(signal.source) ?? { count: 0, flagged: 0, students: new Set<number>() }
      entry.count += 1
      if (isSerious(signal.severity)) entry.flagged += 1
      const index = position.get(signal.studentId)
      if (index !== undefined) entry.students.add(index)
      recorded.set(signal.source, entry)
    }

    const touchpoints = FEED_TOUCHPOINTS.map((key, slot) => {
      const weekly = new Array<number>(WEEKS).fill(0)
      const touched = new Set<number>(recorded.get(key)?.students)
      let contacts = 0
      cohort.forEach((member, index) => {
        const view = member.feed.views[slot]
        contacts += view.contacts
        for (let week = 0; week < WEEKS; week++) weekly[week] += view.weekly[week]
        if (sum(view.weekly.slice(-RECENT_WEEKS)) > 0) touched.add(index)
      })
      const latest = sum(weekly.slice(-RECENT_WEEKS))
      const before = sum(weekly.slice(-RECENT_WEEKS * 2, -RECENT_WEEKS))
      const records = recorded.get(key)
      return {
        key,
        contacts,
        weekly,
        students: touched.size,
        touched: [...touched].sort((a, b) => a - b),
        change: percentChange(latest, before),
        records30: records?.count ?? 0,
        flagged30: records?.flagged ?? 0,
      }
    })

    const indexes = cohort.map((member) => member.employability.index)
    const finalYears = cohort.filter((member) => member.student.yearOfStudy >= 4)
    return {
      day,
      week: cohort[0]?.feed.week ?? 1,
      students: cohort.map(({ student, risk, employability }) => ({
        _id: student._id,
        fullName: student.fullName,
        school: student.school,
        yearOfStudy: student.yearOfStudy,
        risk: risk as Severity,
        employability: employability.index,
      })),
      touchpoints,
      employability: {
        average: indexes.length ? Math.round(sum(indexes) / indexes.length) : 0,
        onTrack: cohort.filter((member) => member.employability.band === 'ahead' || member.employability.band === 'on_track').length,
        finalYears: finalYears.length,
        finalYearsPlaced: finalYears.filter((member) => member.feed.careers.offers > 0).length,
      },
    }
  },
})
