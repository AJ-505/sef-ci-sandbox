import { v } from 'convex/values'
import type { Infer } from 'convex/values'

export const touchpointKey = v.union(
  v.literal('sis'),
  v.literal('student_affairs'),
  v.literal('guidance_counselling'),
  v.literal('medical_centre'),
  v.literal('chaplaincy'),
  v.literal('residence_life'),
  v.literal('student_clubs'),
  v.literal('student_council'),
  v.literal('sports_rec'),
  v.literal('work_study'),
  v.literal('community_service'),
  v.literal('mentoring'),
  v.literal('museum_arts'),
  v.literal('feedback_surveys'),
  v.literal('careers'),
)

export const signalDomain = v.union(
  v.literal('academic'),
  v.literal('engagement'),
  v.literal('wellbeing'),
  v.literal('support'),
  v.literal('financial'),
  v.literal('residence'),
  v.literal('co_curricular'),
)

export const riskType = v.union(
  v.literal('attendance'),
  v.literal('academic'),
  v.literal('wellbeing'),
  v.literal('financial'),
  v.literal('residence'),
  v.literal('engagement'),
)

export const severity = v.union(v.literal('low'), v.literal('medium'), v.literal('high'), v.literal('critical'))

export const supportUnit = v.union(
  v.literal('guidance_counselling'),
  v.literal('medical_centre'),
  v.literal('residence_life'),
  v.literal('academic_support'),
  v.literal('mentoring'),
  v.literal('student_affairs'),
  v.literal('finance'),
)

export const alertStatus = v.union(v.literal('open'), v.literal('assigned'), v.literal('in_progress'), v.literal('resolved'))

export const staffLayer = v.union(v.literal('vc'), v.literal('director'), v.literal('officer'))

export const issueEventKind = v.union(
  v.literal('assigned'),
  v.literal('reassigned'),
  v.literal('started'),
  v.literal('escalated'),
  v.literal('returned'),
  v.literal('resolved'),
  v.literal('note'),
)

export const actionStatus = v.union(v.literal('pending'), v.literal('active'), v.literal('completed'), v.literal('declined'))

export const studentStatus = v.union(v.literal('active'), v.literal('at_risk'), v.literal('on_leave'), v.literal('graduated'))

export const residenceType = v.union(v.literal('on_campus'), v.literal('off_campus'), v.literal('commuter'))

export const gender = v.union(v.literal('male'), v.literal('female'))

export const hubKey = v.union(v.literal('mentorship'), v.literal('residence'), v.literal('student_life'))

export const mentorshipRequestStatus = v.union(
  v.literal('pending'),
  v.literal('matched'),
  v.literal('active'),
  v.literal('completed'),
  v.literal('declined'),
)

export const mentorStatus = v.union(v.literal('available'), v.literal('at_capacity'), v.literal('inactive'))

export const housingIssueType = v.union(
  v.literal('maintenance'),
  v.literal('noise'),
  v.literal('roommate'),
  v.literal('security'),
  v.literal('utility'),
  v.literal('welfare'),
  v.literal('facilities'),
)

export const housingIssueStatus = v.union(v.literal('open'), v.literal('in_progress'), v.literal('resolved'))

export const electionStatus = v.union(
  v.literal('upcoming'),
  v.literal('nominations'),
  v.literal('voting'),
  v.literal('closed'),
)

export const ingestionRunStatus = v.union(
  v.literal('running'),
  v.literal('complete'),
  v.literal('error'),
  v.literal('timeout'),
)

export const importBatchStatus = v.union(
  v.literal('running'),
  v.literal('processed'),
  v.literal('error'),
)

export const councilPosition = v.union(
  v.literal('president'),
  v.literal('vice_president'),
  v.literal('general_secretary'),
  v.literal('financial_secretary'),
  v.literal('social_director'),
  v.literal('sports_director'),
  v.literal('public_relations_officer'),
)

export const clubCategory = v.union(
  v.literal('academic'),
  v.literal('arts'),
  v.literal('enterprise'),
  v.literal('service'),
  v.literal('technology'),
  v.literal('leadership'),
)

export const eventType = v.union(
  v.literal('social'),
  v.literal('sports'),
  v.literal('cultural'),
  v.literal('career'),
  v.literal('community'),
  v.literal('spiritual'),
)

export const sourceProvider = v.union(
  v.literal('microsoft_forms'),
  v.literal('power_automate'),
  v.literal('csv_upload'),
  v.literal('manual'),
)

export const sourceStatus = v.union(
  v.literal('connected'),
  v.literal('syncing'),
  v.literal('needs_attention'),
  v.literal('error'),
  v.literal('paused'),
)

export const responseStatus = v.union(v.literal('classified'), v.literal('needs_review'), v.literal('ignored'))

export const ruleKind = v.union(v.literal('keyword'), v.literal('scale'), v.literal('field'))

export const mappedField = v.union(
  v.literal('studentNumber'),
  v.literal('email'),
  v.literal('name'),
  v.literal('programme'),
  v.literal('yearOfStudy'),
  v.literal('narrative'),
  v.literal('ignore'),
)

export const logCategory = v.union(
  v.literal('mentor_meeting'),
  v.literal('fig_orientation'),
  v.literal('clinic_visit'),
  v.literal('counselling_session'),
  v.literal('residence_visit'),
  v.literal('hall_welfare_check'),
  v.literal('sports_participation'),
  v.literal('club_activity'),
  v.literal('community_service'),
  v.literal('work_study_shift'),
  v.literal('chaplaincy_session'),
  v.literal('museum_visit'),
  v.literal('career_guidance'),
  v.literal('conduct_note'),
  v.literal('attendance'),
  v.literal('registration'),
)

export const logVisibility = v.union(v.literal('team'), v.literal('restricted'))

export const notificationKind = v.union(
  v.literal('concern_received'),
  v.literal('concern_picked_up'),
  v.literal('concern_resolved'),
  v.literal('concern_decided'),
  v.literal('concern_returned'),
  v.literal('source_synced'),
)

export const auditAction = v.union(
  v.literal('sign_in'),
  v.literal('raise_concern'),
  v.literal('reveal_restricted'),
  v.literal('import_attendance'),
  v.literal('housing_issue'),
  v.literal('housing_issue_status'),
)

export const attendanceSource = v.union(v.literal('sims'), v.literal('check_in'), v.literal('spreadsheet'))

export type TouchpointKey = Infer<typeof touchpointKey>
export type SignalDomain = Infer<typeof signalDomain>
export type RiskType = Infer<typeof riskType>
export type Severity = Infer<typeof severity>
export type SupportUnit = Infer<typeof supportUnit>
export type AlertStatus = Infer<typeof alertStatus>
export type StaffLayer = Infer<typeof staffLayer>
export type IssueEventKind = Infer<typeof issueEventKind>
export type ActionStatus = Infer<typeof actionStatus>
export type StudentStatus = Infer<typeof studentStatus>
export type Residence = Infer<typeof residenceType>
export type Gender = Infer<typeof gender>
export type HubKey = Infer<typeof hubKey>
export type MentorshipRequestStatus = Infer<typeof mentorshipRequestStatus>
export type MentorStatus = Infer<typeof mentorStatus>
export type HousingIssueType = Infer<typeof housingIssueType>
export type HousingIssueStatus = Infer<typeof housingIssueStatus>
export type ElectionStatus = Infer<typeof electionStatus>
export type IngestionRunStatus = Infer<typeof ingestionRunStatus>
export type ImportBatchStatus = Infer<typeof importBatchStatus>
export type CouncilPosition = Infer<typeof councilPosition>
export type ClubCategory = Infer<typeof clubCategory>
export type EventType = Infer<typeof eventType>
export type SourceProvider = Infer<typeof sourceProvider>
export type SourceStatus = Infer<typeof sourceStatus>
export type ResponseStatus = Infer<typeof responseStatus>
export type RuleKind = Infer<typeof ruleKind>
export type MappedField = Infer<typeof mappedField>
export type LogCategory = Infer<typeof logCategory>
export type LogVisibility = Infer<typeof logVisibility>
export type NotificationKind = Infer<typeof notificationKind>
export type AttendanceSource = Infer<typeof attendanceSource>
export type AuditAction = Infer<typeof auditAction>

export const TOUCHPOINT_KEYS = touchpointKey.members.map((member) => member.value) as TouchpointKey[]
export const SIGNAL_DOMAINS = signalDomain.members.map((member) => member.value) as SignalDomain[]
export const RISK_TYPES = riskType.members.map((member) => member.value) as RiskType[]
export const SEVERITIES = severity.members.map((member) => member.value) as Severity[]
export const SUPPORT_UNITS = supportUnit.members.map((member) => member.value) as SupportUnit[]
export const ALERT_STATUSES = alertStatus.members.map((member) => member.value) as AlertStatus[]
export const STAFF_LAYERS = staffLayer.members.map((member) => member.value) as StaffLayer[]
export const OPEN_ALERT_STATUSES: AlertStatus[] = ['open', 'assigned', 'in_progress']

export const ATTENDANCE_FLOOR = 85
export const ATTENDANCE_MIN_CLASSES = 10
export const ATTENDANCE_HIGH_BELOW = 80
export const ATTENDANCE_CRITICAL_BELOW = 70
export const ESCALATES_TO: Record<StaffLayer, StaffLayer | null> = {
  officer: 'director',
  director: 'vc',
  vc: null,
}
export const UNIT_FOR_RISK: Record<RiskType, SupportUnit> = {
  attendance: 'academic_support',
  academic: 'academic_support',
  wellbeing: 'guidance_counselling',
  financial: 'finance',
  residence: 'residence_life',
  engagement: 'mentoring',
}
export const DUE_DAYS: Record<Severity, number> = {
  critical: 2,
  high: 5,
  medium: 10,
  low: 20,
}
export const ACTION_STATUSES = actionStatus.members.map((member) => member.value) as ActionStatus[]
export const STUDENT_STATUSES = studentStatus.members.map((member) => member.value) as StudentStatus[]
export const GENDERS = gender.members.map((member) => member.value) as Gender[]
export const HUB_KEYS = hubKey.members.map((member) => member.value) as HubKey[]
export const MENTORSHIP_REQUEST_STATUSES = mentorshipRequestStatus.members.map((member) => member.value) as MentorshipRequestStatus[]
export const HOUSING_ISSUE_TYPES = housingIssueType.members.map((member) => member.value) as HousingIssueType[]
export const HOUSING_ISSUE_STATUSES = housingIssueStatus.members.map((member) => member.value) as HousingIssueStatus[]
export const ELECTION_STATUSES = electionStatus.members.map((member) => member.value) as ElectionStatus[]
export const INGESTION_RUN_STATUSES = ingestionRunStatus.members.map((member) => member.value) as IngestionRunStatus[]
export const IMPORT_BATCH_STATUSES = importBatchStatus.members.map((member) => member.value) as ImportBatchStatus[]
export const COUNCIL_POSITIONS = councilPosition.members.map((member) => member.value) as CouncilPosition[]
export const CLUB_CATEGORIES = clubCategory.members.map((member) => member.value) as ClubCategory[]
export const EVENT_TYPES = eventType.members.map((member) => member.value) as EventType[]
export const SOURCE_PROVIDERS = sourceProvider.members.map((member) => member.value) as SourceProvider[]
export const SOURCE_STATUSES = sourceStatus.members.map((member) => member.value) as SourceStatus[]
export const RESPONSE_STATUSES = responseStatus.members.map((member) => member.value) as ResponseStatus[]
export const RULE_KINDS = ruleKind.members.map((member) => member.value) as RuleKind[]
export const MAPPED_FIELDS = mappedField.members.map((member) => member.value) as MappedField[]

export const TOUCHPOINT_LABELS: Record<TouchpointKey, string> = {
  sis: 'Student Information System',
  student_affairs: 'Student Affairs',
  guidance_counselling: 'Guidance and Counselling',
  medical_centre: 'Medical Centre',
  chaplaincy: 'Chaplaincy',
  residence_life: 'Residence Life',
  student_clubs: 'Student Clubs',
  student_council: 'Student Council',
  sports_rec: 'Sports and Recreation',
  work_study: 'Work-Study',
  community_service: 'Community Service',
  mentoring: 'Mentorship',
  museum_arts: 'Yemisi Shyllon Museum of Art',
  feedback_surveys: 'Student Feedback Surveys',
  careers: 'Careers and Employability',
}

export const TOUCHPOINT_SHORT: Record<TouchpointKey, string> = {
  sis: 'SIS',
  student_affairs: 'Affairs',
  guidance_counselling: 'Counselling',
  medical_centre: 'Medical',
  chaplaincy: 'Chaplaincy',
  residence_life: 'Residence',
  student_clubs: 'Clubs',
  student_council: 'Council',
  sports_rec: 'Sports',
  work_study: 'Work-Study',
  community_service: 'Service',
  mentoring: 'Mentorship',
  museum_arts: 'Museum',
  feedback_surveys: 'Surveys',
  careers: 'Careers',
}

export const TOUCHPOINT_DESCRIPTIONS: Record<TouchpointKey, string> = {
  sis: 'Registration, continuous assessment, attendance and academic standing from the student record.',
  student_affairs: 'Contact records, conduct matters and general student welfare administration.',
  guidance_counselling: 'Confidential guidance sessions, wellbeing concerns and clinical referrals.',
  medical_centre: 'Clinic visits, chronic care follow-up and appointment adherence.',
  chaplaincy: 'Pastoral care, faith formation and the Personal Development Series.',
  residence_life: 'Hostel occupancy, room allocation, hall incidents and welfare checks.',
  student_clubs: 'Membership of the approved clubs and participation in club activities.',
  student_council: 'Elections, council sessions and student representation.',
  sports_rec: 'Intramural fixtures, inter-hostel competitions and recreation use.',
  work_study: 'Work-study shifts, hours logged and stipend administration.',
  community_service: 'Volunteer hours and community engagement placements.',
  mentoring: 'Mentor matching, one-to-one sessions and engagement flags.',
  museum_arts: 'Learning visits and programmes at the Yemisi Shyllon Museum of Art.',
  feedback_surveys: 'Institutional experience surveys and the wellbeing pulse.',
  careers: 'Career guidance, CV reviews, SIWES and internship placements, employer events and graduate outcomes.',
}

export const TOUCHPOINT_HUB: Partial<Record<TouchpointKey, HubKey>> = {
  mentoring: 'mentorship',
  residence_life: 'residence',
  student_council: 'student_life',
  student_clubs: 'student_life',
  sports_rec: 'student_life',
}

export const HUB_LABELS: Record<HubKey, string> = {
  mentorship: 'Mentorship',
  residence: 'Residence Life',
  student_life: 'Student Life and Council',
}

export const HUB_DESCRIPTIONS: Record<HubKey, string> = {
  mentorship: 'Keep mentor details, match mentors to students and follow every pairing.',
  residence: 'See every resident, their hall allocation and every open housing issue.',
  student_life: 'Run council elections, manage the approved clubs and plan campus events.',
}

export const DOMAIN_LABELS: Record<SignalDomain, string> = {
  academic: 'Academic',
  engagement: 'Engagement',
  wellbeing: 'Wellbeing',
  support: 'Support',
  financial: 'Financial',
  residence: 'Residence',
  co_curricular: 'Co-curricular',
}

export const RISK_LABELS: Record<RiskType, string> = {
  attendance: 'Attendance',
  academic: 'Academic',
  wellbeing: 'Wellbeing',
  financial: 'Financial',
  residence: 'Residence',
  engagement: 'Engagement',
}

export const RISK_DESCRIPTIONS: Record<RiskType, string> = {
  attendance: 'Attendance and academic risk',
  academic: 'Academic performance below band',
  wellbeing: 'Health and mental wellbeing concern',
  financial: 'Financial challenges',
  residence: 'Residence issues and low engagement',
  engagement: 'Low campus engagement',
}

export const STAFF_LAYER_RANK: Record<StaffLayer, number> = { officer: 0, director: 1, vc: 2 }

export const UNIT_LABELS: Record<SupportUnit, string> = {
  guidance_counselling: 'Guidance and Counselling',
  medical_centre: 'Medical Centre',
  residence_life: 'Residence Life',
  academic_support: 'Academic Support',
  mentoring: 'Mentorship',
  student_affairs: 'Student Affairs',
  finance: 'Finance and Bursary',
}

export const LOG_CATEGORY_LABELS: Record<LogCategory, string> = {
  mentor_meeting: 'Met my mentee',
  fig_orientation: 'FIG orientation',
  clinic_visit: 'Clinic visit',
  counselling_session: 'Counselling session',
  residence_visit: 'Visited a student in hall',
  hall_welfare_check: 'Hall welfare check',
  sports_participation: 'Sports participation',
  club_activity: 'Club activity',
  community_service: 'Community service',
  work_study_shift: 'Work-study shift',
  chaplaincy_session: 'Chaplaincy session',
  museum_visit: 'Museum visit',
  career_guidance: 'Career guidance',
  conduct_note: 'Conduct note',
  attendance: 'Attendance record',
  registration: 'Course registration',
}

export const LOG_CATEGORY_SHORT: Record<LogCategory, string> = {
  mentor_meeting: 'Mentor meeting',
  fig_orientation: 'FIG',
  clinic_visit: 'Clinic',
  counselling_session: 'Counselling',
  residence_visit: 'Hall visit',
  hall_welfare_check: 'Welfare check',
  sports_participation: 'Sports',
  club_activity: 'Club',
  community_service: 'Service',
  work_study_shift: 'Work-study',
  chaplaincy_session: 'Chaplaincy',
  museum_visit: 'Museum',
  career_guidance: 'Career',
  conduct_note: 'Conduct',
  attendance: 'Attendance',
  registration: 'Registration',
}

export const LOG_CATEGORY_TOUCHPOINT: Record<LogCategory, TouchpointKey> = {
  mentor_meeting: 'mentoring',
  fig_orientation: 'student_affairs',
  clinic_visit: 'medical_centre',
  counselling_session: 'guidance_counselling',
  residence_visit: 'residence_life',
  hall_welfare_check: 'residence_life',
  sports_participation: 'sports_rec',
  club_activity: 'student_clubs',
  community_service: 'community_service',
  work_study_shift: 'work_study',
  chaplaincy_session: 'chaplaincy',
  museum_visit: 'museum_arts',
  career_guidance: 'careers',
  conduct_note: 'student_affairs',
  attendance: 'sis',
  registration: 'sis',
}

export const LOG_CATEGORY_DOMAIN: Record<LogCategory, SignalDomain> = {
  mentor_meeting: 'engagement',
  fig_orientation: 'engagement',
  clinic_visit: 'wellbeing',
  counselling_session: 'wellbeing',
  residence_visit: 'support',
  hall_welfare_check: 'wellbeing',
  sports_participation: 'co_curricular',
  club_activity: 'co_curricular',
  community_service: 'co_curricular',
  work_study_shift: 'financial',
  chaplaincy_session: 'wellbeing',
  museum_visit: 'co_curricular',
  career_guidance: 'support',
  conduct_note: 'support',
  attendance: 'academic',
  registration: 'academic',
}

export const LOG_CATEGORY_UNIT: Record<LogCategory, SupportUnit> = {
  mentor_meeting: 'mentoring',
  fig_orientation: 'student_affairs',
  clinic_visit: 'medical_centre',
  counselling_session: 'guidance_counselling',
  residence_visit: 'residence_life',
  hall_welfare_check: 'residence_life',
  sports_participation: 'student_affairs',
  club_activity: 'student_affairs',
  community_service: 'student_affairs',
  work_study_shift: 'student_affairs',
  chaplaincy_session: 'student_affairs',
  museum_visit: 'student_affairs',
  career_guidance: 'student_affairs',
  conduct_note: 'student_affairs',
  attendance: 'academic_support',
  registration: 'academic_support',
}

/**
 * Categories where the office records only that a student was seen and why,
 * never what was said. The note is dropped on the server, not in the screen.
 */
export const NO_NOTE_CATEGORIES: LogCategory[] = ['clinic_visit', 'counselling_session', 'chaplaincy_session']

export function keepsNote(category: LogCategory) {
  return !NO_NOTE_CATEGORIES.includes(category)
}

/**
 * Categories whose text is sensitive personal data. Queries never return the
 * text. The only way to read it is an audited reveal by the owning unit or
 * the Director's office.
 */
export const RESTRICTED_CATEGORIES: LogCategory[] = [
	'clinic_visit',
	'counselling_session',
	'chaplaincy_session',
	'hall_welfare_check',
	'conduct_note',
]

export const LOG_CATEGORIES = logCategory.members.map((member) => member.value) as LogCategory[]

export const SEVERITY_LABELS: Record<Severity, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
}

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  open: 'Open',
  assigned: 'Assigned',
  in_progress: 'In progress',
  resolved: 'Resolved',
}

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  sign_in: 'Signed in',
  raise_concern: 'Raised a concern',
  reveal_restricted: 'Read a restricted record',
  import_attendance: 'Imported attendance',
  housing_issue: 'Logged a housing issue',
  housing_issue_status: 'Moved a housing issue',
}

export const STAFF_LAYER_LABELS: Record<StaffLayer, string> = {
  vc: "Vice-Chancellor's office",
  director: "Director's office",
  officer: 'Officer',
}


export const ACTION_STATUS_LABELS: Record<ActionStatus, string> = {
  pending: 'Pending',
  active: 'Active',
  completed: 'Completed',
  declined: 'Declined',
}

export const STUDENT_STATUS_LABELS: Record<StudentStatus, string> = {
  active: 'Active',
  at_risk: 'At risk',
  on_leave: 'On leave',
  graduated: 'Graduated',
}

export const RESIDENCE_LABELS: Record<Residence, string> = {
  on_campus: 'On campus',
  off_campus: 'Off campus',
  commuter: 'Commuter',
}

export const MENTORSHIP_REQUEST_STATUS_LABELS: Record<MentorshipRequestStatus, string> = {
  pending: 'Pending',
  matched: 'Matched',
  active: 'Active',
  completed: 'Completed',
  declined: 'Declined',
}

export const MENTOR_STATUS_LABELS: Record<MentorStatus, string> = {
  available: 'Available',
  at_capacity: 'At capacity',
  inactive: 'Inactive',
}

export const HOUSING_ISSUE_TYPE_LABELS: Record<HousingIssueType, string> = {
  maintenance: 'Maintenance',
  noise: 'Noise',
  roommate: 'Roommate',
  security: 'Security',
  utility: 'Utility',
  welfare: 'Welfare',
  facilities: 'Facilities',
}

export const HOUSING_ISSUE_STATUS_LABELS: Record<HousingIssueStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
}

export const ELECTION_STATUS_LABELS: Record<ElectionStatus, string> = {
  upcoming: 'Upcoming',
  nominations: 'Nominations',
  voting: 'Voting',
  closed: 'Closed',
}

export const INGESTION_RUN_STATUS_LABELS: Record<IngestionRunStatus, string> = {
  running: 'Running',
  complete: 'Complete',
  error: 'Error',
  timeout: 'Timed out',
}

export const IMPORT_BATCH_STATUS_LABELS: Record<ImportBatchStatus, string> = {
  running: 'Running',
  processed: 'Processed',
  error: 'Error',
}

export const COUNCIL_POSITION_LABELS: Record<CouncilPosition, string> = {
  president: 'President',
  vice_president: 'Vice President',
  general_secretary: 'General Secretary',
  financial_secretary: 'Financial Secretary',
  social_director: 'Social Director',
  sports_director: 'Sports Director',
  public_relations_officer: 'Public Relations Officer',
}

export const CLUB_CATEGORY_LABELS: Record<ClubCategory, string> = {
  academic: 'Academic',
  arts: 'Arts',
  enterprise: 'Enterprise',
  service: 'Service',
  technology: 'Technology',
  leadership: 'Leadership',
}

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  social: 'Social',
  sports: 'Sports',
  cultural: 'Cultural',
  career: 'Career',
  community: 'Community',
  spiritual: 'Spiritual',
}

export const SOURCE_PROVIDER_LABELS: Record<SourceProvider, string> = {
  microsoft_forms: 'Microsoft Forms',
  power_automate: 'Power Automate webhook',
  csv_upload: 'CSV or Excel export',
  manual: 'Manual entry',
}

export const SOURCE_PROVIDER_DESCRIPTIONS: Record<SourceProvider, string> = {
  microsoft_forms: 'Pull every answer from your Microsoft Forms, on a schedule.',
  power_automate: 'Real time push from a Power Automate flow to a private webhook.',
  csv_upload: 'Upload an export for backfill or for forms with no API access.',
  manual: 'Enter a response by hand when no channel is available.',
}

export const SOURCE_STATUS_LABELS: Record<SourceStatus, string> = {
  connected: 'Connected',
  syncing: 'Syncing',
  needs_attention: 'Needs attention',
  error: 'Error',
  paused: 'Paused',
}

export const RESPONSE_STATUS_LABELS: Record<ResponseStatus, string> = {
  classified: 'Classified',
  needs_review: 'Needs review',
  ignored: 'Ignored',
}

export const MAPPED_FIELD_LABELS: Record<MappedField, string> = {
  studentNumber: 'Student number',
  email: 'Email address',
  name: 'Full name',
  programme: 'Programme',
  yearOfStudy: 'Year of study',
  narrative: 'Open narrative',
  ignore: 'Ignore',
}

export const PAU_SCHOOLS = [
  'School of Management and Social Sciences',
  'School of Media and Communication',
  'School of Science and Technology',
] as const

export type PauSchool = (typeof PAU_SCHOOLS)[number]

export const PAU_PROGRAMMES: { school: PauSchool; name: string; award: string; durationYears: number }[] = [
  { school: 'School of Management and Social Sciences', name: 'Accounting', award: 'B.Sc', durationYears: 4 },
  { school: 'School of Management and Social Sciences', name: 'Business Administration', award: 'B.Sc', durationYears: 4 },
  { school: 'School of Management and Social Sciences', name: 'Economics', award: 'B.Sc', durationYears: 4 },
  { school: 'School of Management and Social Sciences', name: 'Finance', award: 'B.Sc', durationYears: 4 },
  { school: 'School of Media and Communication', name: 'Film Studies', award: 'B.Sc', durationYears: 4 },
  { school: 'School of Media and Communication', name: 'Information Science', award: 'B.Sc', durationYears: 4 },
  { school: 'School of Media and Communication', name: 'Mass Communication', award: 'B.Sc', durationYears: 4 },
  { school: 'School of Media and Communication', name: 'Strategic Communication', award: 'B.Sc', durationYears: 4 },
  { school: 'School of Science and Technology', name: 'Computer Science', award: 'B.Sc', durationYears: 4 },
  { school: 'School of Science and Technology', name: 'Software Engineering', award: 'B.Sc', durationYears: 4 },
  { school: 'School of Science and Technology', name: 'Data Science', award: 'B.Sc', durationYears: 4 },
  { school: 'School of Science and Technology', name: 'Electrical and Electronic Engineering', award: 'B.Eng', durationYears: 5 },
  { school: 'School of Science and Technology', name: 'Mechanical Engineering', award: 'B.Eng', durationYears: 5 },
  { school: 'School of Science and Technology', name: 'Mechatronics Engineering', award: 'B.Eng', durationYears: 5 },
]
