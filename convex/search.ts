import { v } from 'convex/values'
import { staffQuery } from './access'
import { loadCohort } from './cohort'
import { allOpen } from './issues'

const STAFF_LIMIT = 300
const FACT_LIMIT = 8

export const corpus = staffQuery({
  args: { day: v.number() },
  handler: async (ctx, { day }) => {
    const cohort = await loadCohort(ctx, day)
    const names = new Map(cohort.map(({ student }) => [student._id, student.fullName]))
    const open = await allOpen(ctx)
    const staff = await ctx.db.query('staff').take(STAFF_LIMIT)
    return {
      students: cohort.map(({ student, risk, feed }) => ({
        _id: student._id,
        fullName: student.fullName,
        studentNumber: student.studentNumber,
        programme: student.programme,
        school: student.school,
        yearOfStudy: student.yearOfStudy,
        risk,
        facts: [...new Set(feed.views.filter((view) => !view.confidential).flatMap((view) => view.facts))].slice(0, FACT_LIMIT),
      })),
      issues: open.map((alert) => ({
        _id: alert._id,
        summary: alert.summary,
        severity: alert.severity,
        layer: alert.layer,
        type: alert.type,
        studentName: names.get(alert.studentId) ?? '',
      })),
      staff: staff
        .filter((member) => member.active)
        .map(({ _id, fullName, title, layer, unit }) => ({ _id, fullName, title, layer, unit: unit ?? null })),
    }
  },
})
