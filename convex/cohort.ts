import type { Doc, Id } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'
import { riskByStudent } from './analytics'
import type { Severity } from './constants'
import { employabilityOf } from './employability'
import type { Employability } from './employability'
import { feedFor } from './feeds'
import type { Feed } from './feeds'

export const COHORT_LIMIT = 3000

export interface Member {
  student: Doc<'students'>
  risk: Severity
  feed: Feed
  employability: Employability
}

export async function loadCohort(ctx: QueryCtx, day: number): Promise<Member[]> {
  const students = await ctx.db.query('students').take(COHORT_LIMIT)
  const risk: Map<Id<'students'>, Severity> = await riskByStudent(ctx)
  return students.map((student) => {
    const feed = feedFor(student, day)
    return { student, risk: risk.get(student._id) ?? 'low', feed, employability: employabilityOf(student, feed) }
  })
}
