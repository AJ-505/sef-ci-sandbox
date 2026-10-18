import { v } from 'convex/values'
import { requireUnitOrOffice } from './auth'
import { mutation, query } from './_generated/server'
import type { Id } from './_generated/dataModel'
import { mentorshipRequestStatus } from './constants'

export const hubSummary = query({
  args: {},
  handler: async (ctx) => {
    const mentors = await ctx.db.query('mentors').collect()
    const assignments = await ctx.db.query('mentorAssignments').collect()
    const requests = await ctx.db.query('mentorRequests').collect()

    const activePairings = assignments.filter((assignment) => assignment.status === 'active').length
    const availableMentors = mentors.filter((mentor) => mentor.status === 'available').length
    const waitlist = requests.filter((request) => request.status === 'pending').length
    const totalCapacity = mentors.reduce((sum, mentor) => sum + mentor.capacity, 0)

    return {
      mentors: mentors.length,
      availableMentors,
      activePairings,
      waitlist,
      totalCapacity,
      remainingCapacity: Math.max(0, totalCapacity - activePairings),
      capacityUtilisation: totalCapacity === 0 ? 0 : activePairings / totalCapacity,
    }
  },
})

export const mentorDirectory = query({
  args: {},
  handler: async (ctx) => {
    const mentors = await ctx.db.query('mentors').take(200)
    const assignments = await ctx.db.query('mentorAssignments').collect()

    const activeByMentor = new Map<Id<'mentors'>, number>()
    for (const assignment of assignments) {
      if (assignment.status !== 'active') continue
      activeByMentor.set(assignment.mentorId, (activeByMentor.get(assignment.mentorId) ?? 0) + 1)
    }

    return mentors
      .map((mentor) => {
        const activePairings = activeByMentor.get(mentor._id) ?? 0
        return {
          _id: mentor._id,
          fullName: mentor.fullName,
          email: mentor.email,
          department: mentor.department,
          role: mentor.role,
          expertise: mentor.expertise,
          capacity: mentor.capacity,
          status: mentor.status,
          activePairings,
          remainingCapacity: Math.max(0, mentor.capacity - activePairings),
        }
      })
      .sort((a, b) => b.remainingCapacity - a.remainingCapacity || a.fullName.localeCompare(b.fullName))
  },
})

export const requests = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query('mentorRequests')
      .withIndex('by_status', (q) => q.eq('status', 'pending'))
      .take(200)
    const students = await Promise.all(rows.map((row) => ctx.db.get(row.studentId)))

    return rows
      .map((row, index) => {
        const student = students[index]
        return {
          _id: row._id,
          studentId: row.studentId,
          studentName: student?.fullName ?? 'Unknown',
          studentNumber: student?.studentNumber ?? '',
          programme: student?.programme ?? '',
          requestedFocus: row.requestedFocus,
          reason: row.reason,
          status: row.status,
          createdAt: row.createdAt,
        }
      })
      .sort((a, b) => b.createdAt - a.createdAt)
  },
})

export const assignments = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query('mentorAssignments')
      .withIndex('by_status', (q) => q.eq('status', 'active'))
      .take(200)
    const mentors = await Promise.all(rows.map((row) => ctx.db.get(row.mentorId)))
    const students = await Promise.all(rows.map((row) => ctx.db.get(row.studentId)))

    return rows
      .map((row, index) => ({
        _id: row._id,
        studentId: row.studentId,
        studentName: students[index]?.fullName ?? 'Unknown',
        studentNumber: students[index]?.studentNumber ?? '',
        mentorId: row.mentorId,
        mentorName: mentors[index]?.fullName ?? 'Unknown',
        mentorDepartment: mentors[index]?.department ?? '',
        focus: row.focus,
        notes: row.notes,
        sessions: row.sessions,
        requestedAt: row.requestedAt,
        lastSessionAt: row.lastSessionAt ?? null,
      }))
      .sort((a, b) => b.requestedAt - a.requestedAt)
  },
})

export const assignMentor = mutation({
  args: { token: v.string(), requestId: v.id('mentorRequests'), mentorId: v.id('mentors') },
  handler: async (ctx, { token, requestId, mentorId }) => {
    await requireUnitOrOffice(ctx, token, 'mentoring', 'match a mentor')
    const request = await ctx.db.get(requestId)
    if (!request) throw new Error('Mentor request not found')
    if (request.status !== 'pending') throw new Error('Mentor request is no longer open')

    const mentor = await ctx.db.get(mentorId)
    if (!mentor) throw new Error('Mentor not found')
    if (mentor.status === 'inactive') throw new Error('Mentor is inactive')

    const existing = await ctx.db
      .query('mentorAssignments')
      .withIndex('by_mentor', (q) => q.eq('mentorId', mentorId))
      .collect()
    const activePairings = existing.filter((assignment) => assignment.status === 'active').length
    if (mentor.status === 'at_capacity' || activePairings >= mentor.capacity) {
      throw new Error('Mentor is at capacity')
    }

    await ctx.db.patch(requestId, { status: 'matched' })
    await ctx.db.insert('mentorAssignments', {
      studentId: request.studentId,
      mentorId,
      status: 'active',
      focus: request.requestedFocus,
      notes: '',
      sessions: 0,
      requestedAt: request.createdAt,
    })

    return { requestId, mentorId }
  },
})

export const setAssignmentStatus = mutation({
  args: { token: v.string(), assignmentId: v.id('mentorAssignments'), status: mentorshipRequestStatus },
  handler: async (ctx, { token, assignmentId, status }) => {
    await requireUnitOrOffice(ctx, token, 'mentoring', 'change a mentor match')
    const assignment = await ctx.db.get(assignmentId)
    if (!assignment) throw new Error('Assignment not found')

    await ctx.db.patch(assignmentId, {
      status,
      ...(status === 'completed' ? { completedAt: Date.now() } : {}),
    })

    return { assignmentId, status }
  },
})
