import { ConvexError, v } from 'convex/values'
import { staffMutation, staffQuery } from './access'
import type { Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { columnIndex, normaliseStudentNumber, parseCsv, readCount, readPercent } from './csv'
import { ATTENDANCE_CRITICAL_BELOW, ATTENDANCE_FLOOR, ATTENDANCE_HIGH_BELOW, ATTENDANCE_MIN_CLASSES } from './constants'
import type { Severity } from './constants'
import { audit } from './audit'
import { notifyOffice } from './inbox'
import { recordFinding } from './findings'

const MAX_ROWS = 4000

export const rules = staffQuery({
  args: {},
  returns: v.object({ floor: v.number(), minClasses: v.number(), highBelow: v.number(), criticalBelow: v.number() }),
  handler: async () => ({
    floor: ATTENDANCE_FLOOR,
    minClasses: ATTENDANCE_MIN_CLASSES,
    highBelow: ATTENDANCE_HIGH_BELOW,
    criticalBelow: ATTENDANCE_CRITICAL_BELOW,
  }),
})

export const recentImports = staffQuery({
  args: {},
  returns: v.array(
    v.object({
      id: v.id('importBatches'),
      fileName: v.string(),
      rows: v.number(),
      applied: v.number(),
      skipped: v.number(),
      at: v.number(),
    }),
  ),
  handler: async (ctx) => {
    const batches = await ctx.db.query('importBatches').withIndex('by_started_at').order('desc').take(8)
    return batches.map((batch) => ({
      id: batch._id,
      fileName: batch.fileName,
      rows: batch.rows,
      applied: batch.applied,
      skipped: batch.skipped,
      at: batch.startedAt,
    }))
  },
})

const matchedRow = v.object({
  studentId: v.id('students'),
  studentNumber: v.string(),
  fullName: v.string(),
  attended: v.number(),
  total: v.number(),
  percentage: v.number(),
  belowFloor: v.boolean(),
})

type Mapping = { studentNumber: string; attended: string; total: string; percentage: string }

type Reading = { attended: number; total: number; percentage: number }

export function attendanceLevel(row: Reading): Severity | null {
  if (row.percentage >= ATTENDANCE_FLOOR) return null
  if (row.total > 0 && row.total < ATTENDANCE_MIN_CLASSES) return null
  if (row.percentage < ATTENDANCE_CRITICAL_BELOW) return 'critical'
  if (row.percentage < ATTENDANCE_HIGH_BELOW) return 'high'
  return 'medium'
}

function attendanceSummary(row: Reading, period: string) {
  if (row.total === 0) return `Attended ${row.percentage}% of classes in ${period}.`
  return `Attended ${row.attended} of ${row.total} classes in ${period} (${row.percentage}%).`
}

type Prepared = {
  rows: Array<{
    studentId: Id<'students'>
    studentNumber: string
    fullName: string
    attended: number
    total: number
    percentage: number
  }>
  unmatched: string[]
  totalRows: number
}

async function prepare(ctx: MutationCtx, csv: string, mapping: Mapping) {
  const table = parseCsv(csv)
  if (table.header.length === 0) throw new ConvexError('That file has no header row.')
  if (table.rows.length === 0) throw new ConvexError('That file has no data rows.')
  if (table.rows.length > MAX_ROWS) throw new ConvexError(`That file has ${table.rows.length} rows. The limit is ${MAX_ROWS}.`)

  const numberAt = columnIndex(table.header, mapping.studentNumber)
  if (numberAt === -1) throw new ConvexError(`There is no column called "${mapping.studentNumber}".`)
  const attendedAt = mapping.attended ? columnIndex(table.header, mapping.attended) : -1
  const totalAt = mapping.total ? columnIndex(table.header, mapping.total) : -1
  const percentAt = mapping.percentage ? columnIndex(table.header, mapping.percentage) : -1
  if (percentAt === -1 && (attendedAt === -1 || totalAt === -1)) {
    throw new ConvexError('Give either a percentage column, or both an attended and a total column.')
  }

  const students = await ctx.db.query('students').collect()
  const byNumber = new Map(students.map((student) => [normaliseStudentNumber(student.studentNumber), student]))

  const prepared: Prepared['rows'] = []
  const unmatched: string[] = []
  const seen = new Set<string>()

  for (const row of table.rows) {
    const raw = row[numberAt] ?? ''
    const key = normaliseStudentNumber(raw)
    if (!key) continue
    if (seen.has(key)) continue
    seen.add(key)

    const student = byNumber.get(key)
    if (!student) {
      unmatched.push(raw)
      continue
    }

    let attended = attendedAt === -1 ? 0 : readCount(row[attendedAt] ?? '')
    let total = totalAt === -1 ? 0 : readCount(row[totalAt] ?? '')
    let percentage = percentAt === -1 ? null : readPercent(row[percentAt] ?? '')

    if (percentage === null) {
      if (attended === null || total === null || total <= 0) {
        unmatched.push(raw)
        continue
      }
      percentage = Math.round((attended / total) * 1000) / 10
    }
    if (attended === null || attended < 0) attended = 0
    if (total === null || total < 0) total = 0

    prepared.push({
      studentId: student._id,
      studentNumber: student.studentNumber,
      fullName: student.fullName,
      attended,
      total,
      percentage,
    })
  }

  return { rows: prepared, unmatched, totalRows: table.rows.length }
}

export const preview = staffMutation({
  args: {
    csv: v.string(),
    studentNumberColumn: v.string(),
    attendedColumn: v.optional(v.string()),
    totalColumn: v.optional(v.string()),
    percentageColumn: v.optional(v.string()),
  },
  returns: v.object({
    totalRows: v.number(),
    headers: v.array(v.string()),
    matched: v.array(matchedRow),
    unmatched: v.array(v.string()),
    belowFloor: v.number(),
  }),
  handler: async (ctx, args) => {
    const table = parseCsv(args.csv)
    const prepared = await prepare(
      ctx,
      args.csv,
      {
        studentNumber: args.studentNumberColumn,
        attended: args.attendedColumn ?? '',
        total: args.totalColumn ?? '',
        percentage: args.percentageColumn ?? '',
      },
    )
    const matched = prepared.rows
      .map((row) => ({
        studentId: row.studentId,
        studentNumber: row.studentNumber,
        fullName: row.fullName,
        attended: row.attended,
        total: row.total,
        percentage: row.percentage,
        belowFloor: attendanceLevel(row) !== null,
      }))
      .sort((a, b) => a.percentage - b.percentage)
    return {
      totalRows: prepared.totalRows,
      headers: table.header,
      matched: matched.slice(0, 400),
      unmatched: prepared.unmatched.slice(0, 50),
      belowFloor: matched.filter((row) => row.belowFloor).length,
    }
  },
})

export const commit = staffMutation({
  args: {
    csv: v.string(),
    period: v.string(),
    studentNumberColumn: v.string(),
    attendedColumn: v.optional(v.string()),
    totalColumn: v.optional(v.string()),
    percentageColumn: v.optional(v.string()),
  },
  returns: v.object({
    saved: v.number(),
    updated: v.number(),
    belowFloor: v.number(),
    opened: v.number(),
    unmatched: v.number(),
  }),
  handler: async (ctx, args) => {
    const { actor } = ctx
    const period = args.period.trim()
    if (!period) throw new ConvexError('Name the period this export covers, for example 2026-1.')

    const prepared = await prepare(
      ctx,
      args.csv,
      {
        studentNumber: args.studentNumberColumn,
        attended: args.attendedColumn ?? '',
        total: args.totalColumn ?? '',
        percentage: args.percentageColumn ?? '',
      },
    )

    const batchId = `${period}-${Date.now()}`
    let saved = 0
    let updated = 0
    let opened = 0
    const below: Array<{ fullName: string; percentage: number }> = []

    for (const row of prepared.rows) {
      const existing = await ctx.db
        .query('attendance')
        .withIndex('by_student_period', (q) => q.eq('studentId', row.studentId).eq('period', period))
        .first()
      const fields = {
        studentId: row.studentId,
        period,
        attended: row.attended,
        total: row.total,
        percentage: row.percentage,
        source: 'sims' as const,
        recordedBy: actor._id,
        recordedAt: Date.now(),
        batchId,
      }
      if (existing) {
        await ctx.db.patch(existing._id, fields)
        updated += 1
      } else {
        await ctx.db.insert('attendance', fields)
        saved += 1
      }

      const level = attendanceLevel(row)
      if (level) {
        below.push({ fullName: row.fullName, percentage: row.percentage })
        const concern = await recordFinding(ctx, {
          studentId: row.studentId,
          type: 'attendance',
          severity: level,
          summary: attendanceSummary(row, period),
          at: Date.now(),
          raisedByStaffId: actor._id,
          raisedByNote: `SIMS attendance import for ${period}.`,
          source: 'attendance',
        })
        if (concern.opened) opened += 1
      }
    }

    await ctx.db.insert('importBatches', {
      fileName: `SIMS attendance ${period}`,
      status: 'processed',
      rows: prepared.totalRows,
      applied: saved + updated,
      skipped: prepared.unmatched.length,
      startedAt: Date.now(),
      finishedAt: Date.now(),
    })

    await audit(ctx, {
      actorId: actor._id,
      action: 'import_attendance',
      subject: 'attendance',
      subjectId: period,
      detail: `${actor.fullName} imported ${saved + updated} attendance rows for ${period}. ${below.length} students are below ${ATTENDANCE_FLOOR}%.`,
    })

    if (opened > 0) {
      const worst = [...below].sort((a, b) => a.percentage - b.percentage)[0]
      await notifyOffice(ctx, 'director', {
        kind: 'source_synced',
        title: `${opened} student${opened === 1 ? '' : 's'} fell below ${ATTENDANCE_FLOOR}% attendance`,
        body: `The ${period} SIMS export put ${below.length} students under the floor. The worst is ${worst?.fullName ?? 'a student'} at ${worst?.percentage ?? 0}%.`,
      })
    }

    return {
      saved,
      updated,
      belowFloor: below.length,
      opened,
      unmatched: prepared.unmatched.length,
    }
  },
})
