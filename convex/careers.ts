import { v } from 'convex/values'
import { staffQuery } from './access'
import { loadCohort } from './cohort'
import type { Member } from './cohort'
import { BAND_LABELS, DIMENSION_LABELS } from './employability'
import type { Band, DimensionKey } from './employability'
import type { Placement } from './feeds'

const BINS = 10
const NUDGE_LIMIT = 8
const EVENT_LIMIT = 5
const STAGES = ['seeking', 'confirmed', 'completed'] as const

function average(values: number[]): number {
  return values.length === 0 ? 0 : Math.round(values.reduce((total, value) => total + value, 0) / values.length)
}

function share(members: Member[], keep: (member: Member) => boolean): number {
  return members.length === 0 ? 0 : members.filter(keep).length / members.length
}

function groupBy<K>(members: Member[], key: (member: Member) => K): Map<K, Member[]> {
  const groups = new Map<K, Member[]>()
  for (const member of members) {
    const list = groups.get(key(member)) ?? []
    list.push(member)
    groups.set(key(member), list)
  }
  return groups
}

const placed = (member: Member) => member.feed.careers.offers > 0

export const overview = staffQuery({
  args: { day: v.number() },
  handler: async (ctx, { day }) => {
    const cohort = await loadCohort(ctx, day)
    const years = [...groupBy(cohort, (member) => member.student.yearOfStudy).entries()].sort(([a], [b]) => a - b)
    const schools = [...groupBy(cohort, (member) => member.student.school).entries()]
    const eligible = cohort.filter((member) => member.student.yearOfStudy >= 3)
    const finalYears = cohort.filter((member) => member.student.yearOfStudy >= 4)

    const histogram = new Array<number>(BINS).fill(0)
    for (const member of cohort) histogram[Math.min(BINS - 1, Math.floor(member.employability.index / (100 / BINS)))] += 1

    const employers = new Map<string, number>()
    for (const member of cohort) {
      const employer = member.feed.careers.employer
      if (employer) employers.set(employer, (employers.get(employer) ?? 0) + 1)
    }

    const siwes: Record<Placement, number> = { not_due: 0, seeking: 0, confirmed: 0, completed: 0 }
    for (const member of eligible) siwes[member.feed.careers.siwes] += 1

    const bands: Record<Band, number> = { ahead: 0, on_track: 0, nudge: 0, support: 0 }
    for (const member of cohort) bands[member.employability.band] += 1

    const events = await ctx.db
      .query('studentEvents')
      .withIndex('by_type', (q) => q.eq('type', 'career'))
      .take(50)

    return {
      students: cohort.length,
      finalYears: finalYears.length,
      eligible: eligible.length,
      unreviewed: finalYears.filter((member) => member.feed.careers.applications > 0 && member.feed.careers.cv === 'draft').length,
      average: average(cohort.map((member) => member.employability.index)),
      bands: (Object.keys(bands) as Band[]).map((band) => ({ band, label: BAND_LABELS[band], count: bands[band] })),
      histogram,
      dimensions: (Object.keys(DIMENSION_LABELS) as DimensionKey[]).map((key) => ({
        key,
        label: DIMENSION_LABELS[key],
        score: average(cohort.map((member) => member.employability.dimensions.find((dimension) => dimension.key === key)?.score ?? 0)),
      })),
      byYear: years.map(([year, members]) => ({
        year,
        students: members.length,
        average: average(members.map((member) => member.employability.index)),
        expected: members[0]?.employability.expected ?? 0,
        cvReady: share(members, (member) => member.feed.careers.cv === 'ready' || member.feed.careers.cv === 'reviewed'),
        experience: share(members, (member) => member.feed.careers.siwes !== 'not_due' && member.feed.careers.siwes !== 'seeking'),
        placed: share(members, placed),
      })),
      bySchool: schools
        .map(([school, members]) => ({
          school,
          students: members.length,
          average: average(members.map((member) => member.employability.index)),
          placed: share(members.filter((member) => member.student.yearOfStudy >= 4), placed),
        }))
        .sort((a, b) => b.average - a.average),
      milestones: [
        { stage: 'CV started', count: finalYears.filter((member) => member.feed.careers.cv !== 'none').length },
        { stage: 'CV reviewed', count: finalYears.filter((member) => member.feed.careers.cv === 'reviewed' || member.feed.careers.cv === 'ready').length },
        { stage: 'Applied', count: finalYears.filter((member) => member.feed.careers.applications > 0).length },
        { stage: 'Interview practice', count: finalYears.filter((member) => member.feed.careers.mockInterviews > 0).length },
        { stage: 'Job offer', count: finalYears.filter(placed).length },
      ],
      siwes: STAGES.map((status) => ({ status, count: siwes[status] })),
      employers: [...employers.entries()]
        .map(([name, students]) => ({ name, students }))
        .sort((a, b) => b.students - a.students || a.name.localeCompare(b.name))
        .slice(0, 10),
      events: events
        .filter((event) => event.startsAt >= day)
        .sort((a, b) => a.startsAt - b.startsAt)
        .slice(0, EVENT_LIMIT)
        .map(({ _id, title, host, location, startsAt, capacity, registered }) => ({ _id, title, host, location, startsAt, capacity, registered })),
      nudges: eligible
        .filter((member) => member.employability.band === 'support' || member.employability.band === 'nudge')
        .sort((a, b) => a.employability.index - a.employability.expected - (b.employability.index - b.employability.expected))
        .slice(0, NUDGE_LIMIT)
        .map((member) => ({
          _id: member.student._id,
          fullName: member.student.fullName,
          programme: member.student.programme,
          yearOfStudy: member.student.yearOfStudy,
          index: member.employability.index,
          expected: member.employability.expected,
          band: member.employability.band,
          steps: member.employability.nextSteps.slice(0, 2),
        })),
    }
  },
})
