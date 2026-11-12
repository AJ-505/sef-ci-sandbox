import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import {
  actionStatus,
  alertStatus,
  clubCategory,
  councilPosition,
  eventType,
  gender,
  housingIssueStatus,
  housingIssueType,
  importBatchStatus,
  ingestionRunStatus,
  issueEventKind,
  logCategory,
  logVisibility,
  mappedField,
  notificationKind,
  attendanceSource,
  mentorStatus,
  mentorshipRequestStatus,
  residenceType,
  responseStatus,
  riskType,
  ruleKind,
  severity,
  signalDomain,
  sourceProvider,
  sourceStatus,
  staffLayer,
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
    .index('by_email', ['email'])
    .index('by_school', ['school'])
    .index('by_status', ['status'])
    .index('by_cohort', ['cohort'])
    .searchIndex('search_name', { searchField: 'fullName', filterFields: ['school', 'yearOfStudy'] }),

  signals: defineTable({
    studentId: v.id('students'),
    source: touchpointKey,
    domain: signalDomain,
    title: v.string(),
    detail: v.string(),
    value: v.optional(v.number()),
    severity,
    occurredAt: v.number(),
    dataSourceId: v.optional(v.id('dataSources')),
    visibility: v.optional(logVisibility),
    recordedBy: v.optional(v.id('staff')),
    logId: v.optional(v.id('logs')),
  })
    .index('by_student', ['studentId'])
    .index('by_source', ['source'])
    .index('by_domain', ['domain'])
    .index('by_occurred_at', ['occurredAt'])
    .index('by_student_occurred', ['studentId', 'occurredAt'])
    .index('by_source_occurred', ['source', 'occurredAt'])
    .index('by_data_source', ['dataSourceId'])
    .index('by_visibility_occurred', ['visibility', 'occurredAt']),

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

  staff: defineTable({
    fullName: v.string(),
    email: v.string(),
    title: v.string(),
    layer: staffLayer,
    unit: v.optional(supportUnit),
    active: v.boolean(),
  })
    .index('by_layer', ['layer'])
    .index('by_email', ['email']),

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
    layer: staffLayer,
    assignedStaffId: v.optional(v.id('staff')),
    dueAt: v.number(),
    raisedByStaffId: v.optional(v.id('staff')),
    raisedByNote: v.optional(v.string()),
    source: v.optional(v.string()),
  })
    .index('by_student', ['studentId'])
    .index('by_status_and_resolved_at', ['status', 'resolvedAt'])
    .index('by_unit', ['assignedUnit'])
    .index('by_created_at', ['createdAt'])
    .index('by_layer_and_status', ['layer', 'status'])
    .index('by_staff_and_status', ['assignedStaffId', 'status'])
    .index('by_raiser_and_created', ['raisedByStaffId', 'createdAt']),

  issueEvents: defineTable({
    alertId: v.id('alerts'),
    kind: issueEventKind,
    actorId: v.optional(v.id('staff')),
    staffId: v.optional(v.id('staff')),
    layer: v.optional(staffLayer),
    note: v.string(),
    at: v.number(),
  }).index('by_alert_and_at', ['alertId', 'at']),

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
    .index('by_status', ['status'])
    .index('by_opened_at', ['openedAt']),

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
    outcome: v.optional(v.string()),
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
    nominationsOpenAt: v.number(),
    votingOpensAt: v.number(),
    votingClosesAt: v.number(),
    eligibleVoters: v.number(),
    ballotsCast: v.number(),
  }),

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

  dataSources: defineTable({
    name: v.string(),
    provider: sourceProvider,
    description: v.string(),
    touchpoint: touchpointKey,
    defaultDomain: signalDomain,
    status: sourceStatus,
    config: v.object({
      tenantId: v.optional(v.string()),
      ownerType: v.optional(v.union(v.literal('user'), v.literal('group'))),
      ownerId: v.optional(v.string()),
      formId: v.optional(v.string()),
      formTitle: v.optional(v.string()),
      formUrl: v.optional(v.string()),
      apiBaseUrl: v.optional(v.string()),
      tokenUrl: v.optional(v.string()),
      clientId: v.optional(v.string()),
      secretRef: v.optional(v.string()),
      webhookSecret: v.optional(v.string()),
    }),
    fieldMapping: v.array(v.object({ question: v.string(), field: mappedField })),
    lastSyncedAt: v.optional(v.number()),
    lastResponseAt: v.optional(v.number()),
    responseCount: v.number(),
    signalCount: v.number(),
    lastError: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index('by_provider', ['provider'])
    .index('by_status', ['status'])
    .index('by_touchpoint', ['touchpoint'])
    .index('by_created_at', ['createdAt']),

  formsConnections: defineTable({
    key: v.string(),
    tenantId: v.string(),
    clientId: v.string(),
    ownerType: v.union(v.literal('user'), v.literal('group')),
    ownerId: v.string(),
    ownerLabel: v.string(),
    secretRef: v.string(),
    apiBaseUrl: v.optional(v.string()),
    tokenUrl: v.optional(v.string()),
    updatedAt: v.number(),
  }).index('by_key', ['key']),

  sourceResponses: defineTable({
    sourceId: v.id('dataSources'),
    externalId: v.string(),
    submittedAt: v.number(),
    responderEmail: v.optional(v.string()),
    responderName: v.optional(v.string()),
    studentNumber: v.optional(v.string()),
    answers: v.array(v.object({ question: v.string(), answer: v.string() })),
    raw: v.optional(v.any()),
    domain: signalDomain,
    risk: v.optional(riskType),
    severity,
    title: v.string(),
    detail: v.string(),
    value: v.optional(v.number()),
    classification: v.object({
      method: v.string(),
      ruleName: v.optional(v.string()),
      confidence: v.number(),
      matchedTerms: v.array(v.string()),
    }),
    matchedStudentId: v.optional(v.id('students')),
    linkedAt: v.optional(v.number()),
    linkedByStaffId: v.optional(v.id('staff')),
    status: responseStatus,
    ingestedAt: v.number(),
  })
    .index('by_source', ['sourceId'])
    .index('by_source_external', ['sourceId', 'externalId'])
    .index('by_status', ['status'])
    .index('by_submitted_at', ['submittedAt'])
    .index('by_source_submitted', ['sourceId', 'submittedAt']),

  classificationRules: defineTable({
    name: v.string(),
    kind: ruleKind,
    targetQuestion: v.optional(v.string()),
    keywords: v.array(v.string()),
    domain: signalDomain,
    risk: v.optional(riskType),
    severity,
    priority: v.number(),
    enabled: v.boolean(),
    builtIn: v.boolean(),
    notes: v.string(),
  })
    .index('by_enabled', ['enabled'])
    .index('by_kind', ['kind'])
    .index('by_priority', ['priority']),

  ingestionRuns: defineTable({
    sourceId: v.id('dataSources'),
    trigger: v.string(),
    status: ingestionRunStatus,
    startedAt: v.number(),
    finishedAt: v.optional(v.number()),
    fetched: v.number(),
    inserted: v.number(),
    skipped: v.number(),
    signals: v.number(),
    needsReview: v.number(),
    error: v.optional(v.string()),
  })
    .index('by_source', ['sourceId'])
    .index('by_started_at', ['startedAt']),

  sessions: defineTable({
    token: v.string(),
    staffId: v.id('staff'),
    via: v.string(),
    createdAt: v.number(),
    lastSeenAt: v.number(),
    expiresAt: v.number(),
  })
    .index('by_token', ['token'])
    .index('by_staff', ['staffId'])
    .index('by_expires_at', ['expiresAt']),

  logs: defineTable({
    studentId: v.id('students'),
    category: logCategory,
    occurredAt: v.number(),
    recordedAt: v.number(),
    recordedBy: v.optional(v.id('staff')),
    unit: supportUnit,
    note: v.string(),
    visibility: logVisibility,
    raisedConcern: v.optional(v.boolean()),
    alertId: v.optional(v.id('alerts')),
    batchId: v.optional(v.string()),
    count: v.optional(v.number()),
  })
    .index('by_student_occurred', ['studentId', 'occurredAt'])
    .index('by_recorded_by_occurred', ['recordedBy', 'occurredAt'])
    .index('by_recorded_at', ['recordedAt'])
    .index('by_category_occurred', ['category', 'occurredAt'])
    .index('by_visibility_occurred', ['visibility', 'occurredAt'])
    .index('by_unit_occurred', ['unit', 'occurredAt'])
    .index('by_batch', ['batchId']),

  attendance: defineTable({
    studentId: v.id('students'),
    period: v.string(),
    attended: v.number(),
    total: v.number(),
    percentage: v.number(),
    source: attendanceSource,
    recordedBy: v.optional(v.id('staff')),
    recordedAt: v.number(),
    batchId: v.optional(v.string()),
  })
    .index('by_student_period', ['studentId', 'period'])
    .index('by_period', ['period'])
    .index('by_recorded_at', ['recordedAt'])
    .index('by_batch', ['batchId']),

  watchRules: defineTable({
    code: v.string(),
    name: v.string(),
    description: v.string(),
    question: v.string(),
    risk: riskType,
    unit: supportUnit,
    threshold: v.number(),
    enabled: v.boolean(),
    builtIn: v.boolean(),
    raised: v.number(),
    lastRaisedAt: v.optional(v.number()),
    lastRunAt: v.optional(v.number()),
  })
    .index('by_enabled', ['enabled'])
    .index('by_code', ['code']),

  notifications: defineTable({
    staffId: v.id('staff'),
    kind: notificationKind,
    title: v.string(),
    body: v.string(),
    alertId: v.optional(v.id('alerts')),
    createdAt: v.number(),
    readAt: v.optional(v.number()),
  })
    .index('by_staff_and_created', ['staffId', 'createdAt']),

  auditLog: defineTable({
    at: v.number(),
    actorId: v.optional(v.id('staff')),
    action: v.string(),
    subject: v.string(),
    subjectId: v.optional(v.string()),
    studentId: v.optional(v.id('students')),
    detail: v.string(),
  })
    .index('by_at', ['at'])
    .index('by_actor_and_at', ['actorId', 'at'])
    .index('by_action_at', ['action', 'at'])
    .index('by_student', ['studentId']),

  importBatches: defineTable({
    sourceId: v.optional(v.id('dataSources')),
    fileName: v.string(),
    status: importBatchStatus,
    rows: v.number(),
    applied: v.number(),
    skipped: v.number(),
    startedAt: v.number(),
    finishedAt: v.optional(v.number()),
    error: v.optional(v.string()),
  })
    .index('by_source', ['sourceId'])
    .index('by_started_at', ['startedAt']),
})
