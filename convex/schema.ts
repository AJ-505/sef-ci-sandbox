import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import {
  actionStatus,
  alertStatus,
  clubCategory,
  councilPosition,
  electionStatus,
  eventType,
  gender,
  housingIssueStatus,
  housingIssueType,
  mentorStatus,
  mentorshipRequestStatus,
  residenceType,
  riskType,
  severity,
  signalDomain,
  studentStatus,
  supportUnit,
  touchpointKey,
} from './constants'

export default defineSchema({
  students: defineTable({
    studentNumber: v.string(),
    fullName: v.string(),
    email: v.string(),
    school: v.string(),
    programme: v.string(),
    yearOfStudy: v.number(),
    cohort: v.string(),
    enrolledAt: v.number(),
    status: studentStatus,
    residence: residenceType,
    gender,
    onFinancialAid: v.boolean(),
    gpa: v.number(),
    avatarSeed: v.string(),
  })
    .index('by_student_number', ['studentNumber'])
    .index('by_school', ['school'])
    .index('by_status', ['status'])
    .index('by_cohort', ['cohort']),

  signals: defineTable({
    studentId: v.id('students'),
    source: touchpointKey,
    domain: signalDomain,
    title: v.string(),
    detail: v.string(),
    value: v.optional(v.number()),
    severity,
    occurredAt: v.number(),
  })
    .index('by_student', ['studentId'])
    .index('by_source', ['source'])
    .index('by_domain', ['domain'])
    .index('by_occurred_at', ['occurredAt'])
    .index('by_student_occurred', ['studentId', 'occurredAt'])
    .index('by_source_occurred', ['source', 'occurredAt']),

  riskIndicators: defineTable({
    studentId: v.id('students'),
    type: riskType,
    level: severity,
    score: v.number(),
    rationale: v.string(),
    detectedAt: v.number(),
    active: v.boolean(),
  })
    .index('by_student', ['studentId'])
    .index('by_level', ['level'])
    .index('by_type', ['type'])
    .index('by_active', ['active']),

  alerts: defineTable({
    studentId: v.id('students'),
    indicatorId: v.id('riskIndicators'),
    type: riskType,
    severity,
    status: alertStatus,
    assignedUnit: supportUnit,
    summary: v.string(),
    createdAt: v.number(),
    resolvedAt: v.optional(v.number()),
  })
    .index('by_student', ['studentId'])
    .index('by_status', ['status'])
    .index('by_unit', ['assignedUnit'])
    .index('by_created_at', ['createdAt']),

  supportActions: defineTable({
    studentId: v.id('students'),
    alertId: v.id('alerts'),
    unit: supportUnit,
    title: v.string(),
    status: actionStatus,
    notes: v.string(),
    outcome: v.optional(v.string()),
    openedAt: v.number(),
    closedAt: v.optional(v.number()),
  })
    .index('by_student', ['studentId'])
    .index('by_alert', ['alertId'])
    .index('by_unit', ['unit'])
    .index('by_status', ['status']),

  mentors: defineTable({
    fullName: v.string(),
    email: v.string(),
    department: v.string(),
    role: v.string(),
    expertise: v.array(v.string()),
    capacity: v.number(),
    status: mentorStatus,
    joinedAt: v.number(),
    avatarSeed: v.string(),
  })
    .index('by_status', ['status'])
    .index('by_department', ['department']),

  mentorAssignments: defineTable({
    studentId: v.id('students'),
    mentorId: v.id('mentors'),
    status: mentorshipRequestStatus,
    focus: v.string(),
    notes: v.string(),
    sessions: v.number(),
    requestedAt: v.number(),
    lastSessionAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
  })
    .index('by_student', ['studentId'])
    .index('by_mentor', ['mentorId'])
    .index('by_status', ['status']),

  mentorRequests: defineTable({
    studentId: v.id('students'),
    requestedFocus: v.string(),
    reason: v.string(),
    status: mentorshipRequestStatus,
    createdAt: v.number(),
  })
    .index('by_student', ['studentId'])
    .index('by_status', ['status']),

  hostels: defineTable({
    name: v.string(),
    gender: v.string(),
    capacity: v.number(),
    location: v.string(),
    amenities: v.array(v.string()),
  }).index('by_name', ['name']),

  residenceAssignments: defineTable({
    studentId: v.id('students'),
    hostelId: v.id('hostels'),
    room: v.string(),
    bedSpace: v.number(),
    checkInAt: v.number(),
    active: v.boolean(),
  })
    .index('by_student', ['studentId'])
    .index('by_hostel', ['hostelId'])
    .index('by_active', ['active']),

  housingIssues: defineTable({
    studentId: v.id('students'),
    hostelId: v.id('hostels'),
    type: housingIssueType,
    severity,
    status: housingIssueStatus,
    title: v.string(),
    detail: v.string(),
    reportedAt: v.number(),
    resolvedAt: v.optional(v.number()),
  })
    .index('by_student', ['studentId'])
    .index('by_hostel', ['hostelId'])
    .index('by_status', ['status'])
    .index('by_type', ['type']),

  clubs: defineTable({
    name: v.string(),
    category: clubCategory,
    email: v.string(),
    description: v.string(),
    foundedAt: v.number(),
    memberCount: v.number(),
    active: v.boolean(),
  }).index('by_category', ['category']),

  elections: defineTable({
    title: v.string(),
    academicYear: v.string(),
    status: electionStatus,
    nominationsOpenAt: v.number(),
    votingOpensAt: v.number(),
    votingClosesAt: v.number(),
    eligibleVoters: v.number(),
    ballotsCast: v.number(),
  }).index('by_status', ['status']),

  candidates: defineTable({
    electionId: v.id('elections'),
    studentId: v.id('students'),
    position: councilPosition,
    manifesto: v.string(),
    votes: v.number(),
    approved: v.boolean(),
  })
    .index('by_election', ['electionId'])
    .index('by_position', ['position']),

  studentEvents: defineTable({
    title: v.string(),
    type: eventType,
    host: v.string(),
    location: v.string(),
    startsAt: v.number(),
    capacity: v.number(),
    registered: v.number(),
    status: v.string(),
  })
    .index('by_type', ['type'])
    .index('by_starts_at', ['startsAt']),
})
