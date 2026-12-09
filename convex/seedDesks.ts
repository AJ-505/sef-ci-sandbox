import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { internalMutation } from './_generated/server'
import { DUE_DAYS } from './constants'
import type { StaffLayer, SupportUnit } from './constants'

const DAY = 86_400_000
const BACKFILL_BATCH = 500
const CLOSE_BATCH = 400
const ESCALATE_EVERY = 7
const ARRIVAL_SPREAD_DAYS = 7

const STAFF: Array<{ fullName: string; title: string; layer: StaffLayer; unit?: SupportUnit }> = [
  { fullName: 'Prof. Adaeze Okonkwo', title: 'Vice-Chancellor', layer: 'vc' },
  { fullName: 'Dr. Tunde Bakare', title: 'Deputy Vice-Chancellor, Academic', layer: 'vc' },
  { fullName: 'Mrs. Folake Adeyemi', title: 'Director of Student Affairs', layer: 'director' },
  { fullName: 'Mr. Chidi Nwosu', title: 'Deputy Director of Student Affairs', layer: 'director' },
  { fullName: 'Ms. Ifeoma Eze', title: 'Counsellor', layer: 'officer', unit: 'guidance_counselling' },
  { fullName: 'Mr. Segun Afolabi', title: 'Counsellor', layer: 'officer', unit: 'guidance_counselling' },
  { fullName: 'Dr. Ngozi Okafor', title: 'Medical Officer', layer: 'officer', unit: 'medical_centre' },
  { fullName: 'Mr. Emeka Obi', title: 'Hall Warden', layer: 'officer', unit: 'residence_life' },
  { fullName: 'Mrs. Bisi Lawal', title: 'Hall Warden', layer: 'officer', unit: 'residence_life' },
  { fullName: 'Ms. Amaka Uche', title: 'Academic Advisor', layer: 'officer', unit: 'academic_support' },
  { fullName: 'Mr. Kunle Ojo', title: 'Academic Advisor', layer: 'officer', unit: 'academic_support' },
  { fullName: 'Mrs. Halima Bello', title: 'Mentorship Coordinator', layer: 'officer', unit: 'mentoring' },
  { fullName: 'Mr. Yemi Alade', title: 'Student Affairs Officer', layer: 'officer', unit: 'student_affairs' },
  { fullName: 'Ms. Zainab Musa', title: 'Student Affairs Officer', layer: 'officer', unit: 'student_affairs' },
  { fullName: 'Mr. Ibrahim Salami', title: 'Finance Officer', layer: 'officer', unit: 'finance' },
]

function emailFor(fullName: string) {
  const [first, last] = fullName.replace(/^(Prof|Dr|Mrs|Mr|Ms)\.\s+/, '').toLowerCase().split(/\s+/)
  return `${first}.${last}@pau.edu.ng`
}

async function upsertStaff(ctx: MutationCtx) {
  const ids: Id<'staff'>[] = []
  for (const member of STAFF) {
    const email = emailFor(member.fullName)
    const existing = await ctx.db
      .query('staff')
      .withIndex('by_email', (q) => q.eq('email', email))
      .unique()
    const fields = { ...member, email, active: true }
    if (existing) {
      await ctx.db.replace(existing._id, fields)
      ids.push(existing._id)
    } else {
      ids.push(await ctx.db.insert('staff', fields))
    }
  }
  return ids
}

function placement(alert: Doc<'alerts'>, index: number, officersByUnit: Map<SupportUnit, Id<'staff'>[]>) {
  const officers = officersByUnit.get(alert.assignedUnit) ?? []
  const officer = officers[index % Math.max(officers.length, 1)]
  if (alert.status !== 'open' && officer) return { layer: 'officer' as const, staffId: officer }
  if (alert.status === 'open' && index % ESCALATE_EVERY === 0) return { layer: 'vc' as const, staffId: undefined }
  return { layer: 'director' as const, staffId: undefined }
}

async function closeFinished(ctx: MutationCtx) {
  const actions = await ctx.db
    .query('supportActions')
    .withIndex('by_status', (q) => q.eq('status', 'completed'))
    .take(CLOSE_BATCH)
  let closed = 0
  for (const action of actions) {
    const alert = await ctx.db.get(action.alertId)
    if (!alert || alert.status === 'resolved') continue
    const closedAt = action.closedAt ?? alert.dueAt
    await ctx.db.patch(alert._id, { status: 'resolved', resolvedAt: closedAt })
    await ctx.db.insert('issueEvents', {
      alertId: alert._id,
      kind: 'resolved',
      actorId: alert.assignedStaffId,
      note: action.outcome ?? 'Solved by the office that took it on.',
      at: closedAt,
    })
    closed += 1
  }
  return closed
}

export const run = internalMutation({
  args: {},
  returns: v.object({ staff: v.number(), placed: v.number(), closed: v.number() }),
  handler: async (ctx) => {
    const staffIds = await upsertStaff(ctx)
    const members = await Promise.all(staffIds.map((id) => ctx.db.get(id)))
    const director = members.find((member) => member?.layer === 'director')
    if (!director) throw new ConvexError('Seed data needs a director.')

    const officersByUnit = new Map<SupportUnit, Id<'staff'>[]>()
    for (const member of members) {
      if (!member?.unit) continue
      officersByUnit.set(member.unit, [...(officersByUnit.get(member.unit) ?? []), member._id])
    }

    const alerts = await ctx.db.query('alerts').withIndex('by_created_at').take(BACKFILL_BATCH)
    const unplaced: Doc<'alerts'>[] = []
    for (const alert of alerts) {
      if (alert.status === 'resolved' || alert.assignedStaffId) continue
      const touched = await ctx.db
        .query('issueEvents')
        .withIndex('by_alert_and_at', (q) => q.eq('alertId', alert._id))
        .first()
      if (!touched) unplaced.push(alert)
    }
    const now = Date.now()
    for (const [index, alert] of unplaced.entries()) {
      const { layer, staffId } = placement(alert, index, officersByUnit)
      const arrivedAt = Math.max(alert.createdAt, now - ((index * 37) % ARRIVAL_SPREAD_DAYS) * DAY - DAY / 3)
      const dueAt = arrivedAt + DUE_DAYS[alert.severity] * DAY
      await ctx.db.patch(alert._id, { layer, assignedStaffId: staffId, dueAt })
      if (staffId) {
        await ctx.db.insert('issueEvents', {
          alertId: alert._id,
          kind: 'assigned',
          actorId: director._id,
          staffId,
          layer,
          note: '',
          at: arrivedAt,
        })
      }
      if (layer === 'vc') {
        await ctx.db.insert('issueEvents', {
          alertId: alert._id,
          kind: 'escalated',
          actorId: director._id,
          layer,
          note: 'Support so far has not helped. A decision on funding or a policy exception is needed.',
          at: arrivedAt,
        })
      }
    }

    return { staff: staffIds.length, placed: unplaced.length, closed: await closeFinished(ctx) }
  },
})
