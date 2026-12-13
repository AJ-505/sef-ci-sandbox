import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internalAction, internalMutation } from './_generated/server'
import { internal } from './_generated/api'
import {
  actionStatus,
  alertStatus,
  COUNCIL_POSITIONS,
  DUE_DAYS,
  UNIT_FOR_RISK,
  HOUSING_ISSUE_TYPES,
  PAU_PROGRAMMES,
  riskType,
  severity,
  signalDomain,
  studentStatus,
  supportUnit,
  touchpointKey,
} from './constants'
import type { ClubCategory, EventType, HousingIssueType, PauSchool } from './constants'
import { electionPhase } from './states'

type Touchpoint = Infer<typeof touchpointKey>
type Domain = Infer<typeof signalDomain>
type RiskType = Infer<typeof riskType>
type Level = Infer<typeof severity>
type Unit = Infer<typeof supportUnit>
type AlertState = Infer<typeof alertStatus>
type ActionState = Infer<typeof actionStatus>
type StudentState = Infer<typeof studentStatus>
type Gender = 'male' | 'female'

const DAY = 86_400_000
const CHUNK = 20

const FIRST_NAMES_MALE = [
  'Chidi', 'Tunde', 'Emeka', 'Kelechi', 'Yusuf', 'Ibrahim', 'Musa', 'Bashir',
  'Obinna', 'Segun', 'Uche', 'Bilal', 'Sadiq', 'Daniel', 'Michael', 'Samuel',
  'David', 'Peter', 'John', 'Paul', 'James', 'Tobi', 'Kunle', 'Femi', 'Wale',
  'Noah', 'Omar', 'Liam', 'Arjun', 'Tayo', 'Ebube', 'Ifeanyi', 'Nonso', 'Jide',
]

const FIRST_NAMES_FEMALE = [
  'Amina', 'Zainab', 'Ngozi', 'Fatima', 'Adaeze', 'Chiamaka', 'Ifeoma', 'Halima',
  'Aisha', 'Nneka', 'Amara', 'Grace', 'Blessing', 'Esther', 'Ruth', 'Mary',
  'Deborah', 'Hannah', 'Rachel', 'Funmi', 'Bisi', 'Kemi', 'Yetunde', 'Sofia',
  'Mei', 'Leila', 'Priya', 'Ada', 'Chisom', 'Temilade', 'Onyinye', 'Zara',
]

const LAST_NAMES = [
  'Okafor', 'Bello', 'Adeyemi', 'Eze', 'Abubakar', 'Nwosu', 'Lawal', 'Obi',
  'Ibrahim', 'Adeleke', 'Mohammed', 'Okonkwo', 'Ogunleye', 'Chukwu', 'Yusuf',
  'Balogun', 'Nnamdi', 'Salami', 'Afolabi', 'Umeh', 'Oyelaran', 'Danjuma',
  'Achebe', 'Soyinka', 'Onwudiwe', 'Ekwueme', 'Oladipo', 'Nkosi', 'Mbeki',
  'Khan', 'Patel', 'Silva', 'Nguyen', 'Garcia', 'Cohen', 'Ali', 'Mensah',
  'Ojo', 'Ezeani', 'Fashola', 'Ibekwe', 'Adesanya', 'Bankole', 'Chidozie',
]

interface SignalTemplate {
  source: Touchpoint
  domain: Domain
  title: string
  detail: string
  weight: number
  polarity: 'positive' | 'negative'
}

const SIGNAL_TEMPLATES: SignalTemplate[] = [
  { source: 'sis', domain: 'academic', title: 'Semester registration confirmed', detail: 'Course load registered on schedule.', weight: 1, polarity: 'positive' },
  { source: 'sis', domain: 'academic', title: 'Continuous assessment recorded', detail: 'Mid-semester CA score published to the student record.', weight: 2, polarity: 'positive' },
  { source: 'sis', domain: 'academic', title: 'Attendance below threshold', detail: 'Lecture attendance dropped below the 75% faculty benchmark.', weight: 4, polarity: 'negative' },
  { source: 'sis', domain: 'academic', title: 'Carry-over course registered', detail: 'Student re-registered a previously failed course.', weight: 3, polarity: 'negative' },
  { source: 'sis', domain: 'academic', title: 'Dean list eligibility', detail: 'Cumulative GPA qualifies for the Dean list.', weight: 2, polarity: 'positive' },

  { source: 'student_affairs', domain: 'support', title: 'Student record updated', detail: 'Contact and next-of-kin details confirmed.', weight: 1, polarity: 'positive' },
  { source: 'student_affairs', domain: 'support', title: 'Conduct case opened', detail: 'Minor disciplinary matter referred to student affairs.', weight: 3, polarity: 'negative' },
  { source: 'student_affairs', domain: 'support', title: 'Special needs support agreed', detail: 'Accessibility plan recorded with the student.', weight: 1, polarity: 'positive' },

  { source: 'guidance_counselling', domain: 'wellbeing', title: 'Guidance session attended', detail: 'Individual session with the guidance counsellor.', weight: 1, polarity: 'positive' },
  { source: 'guidance_counselling', domain: 'wellbeing', title: 'Wellbeing concern raised', detail: 'Counsellor logged a stress and anxiety concern.', weight: 4, polarity: 'negative' },
  { source: 'guidance_counselling', domain: 'wellbeing', title: 'Clinical referral', detail: 'Urgent referral escalated to the clinical lead.', weight: 5, polarity: 'negative' },

  { source: 'medical_centre', domain: 'wellbeing', title: 'Clinic visit recorded', detail: 'Routine consultation at the campus medical centre.', weight: 1, polarity: 'positive' },
  { source: 'medical_centre', domain: 'wellbeing', title: 'Chronic condition follow-up', detail: 'Scheduled review for an ongoing condition.', weight: 2, polarity: 'positive' },
  { source: 'medical_centre', domain: 'wellbeing', title: 'Missed medical appointment', detail: 'Two consecutive appointments missed.', weight: 3, polarity: 'negative' },

  { source: 'chaplaincy', domain: 'support', title: 'Personal Development Series attended', detail: 'Present at a chaplaincy formation session.', weight: 1, polarity: 'positive' },
  { source: 'chaplaincy', domain: 'support', title: 'Pastoral care session', detail: 'One-to-one pastoral conversation held.', weight: 1, polarity: 'positive' },

  { source: 'residence_life', domain: 'residence', title: 'Residence check-in', detail: 'Hall attendance recorded during a routine check.', weight: 1, polarity: 'positive' },
  { source: 'residence_life', domain: 'residence', title: 'Housing issue reported', detail: 'Maintenance or welfare issue raised in the hall.', weight: 3, polarity: 'negative' },
  { source: 'residence_life', domain: 'residence', title: 'Room allocation changed', detail: 'Student relocated to a different hall.', weight: 1, polarity: 'positive' },

  { source: 'student_clubs', domain: 'co_curricular', title: 'Club membership active', detail: 'Active member of an approved student club.', weight: 1, polarity: 'positive' },
  { source: 'student_clubs', domain: 'co_curricular', title: 'Club event attended', detail: 'Participated in a club-hosted event.', weight: 1, polarity: 'positive' },
  { source: 'student_clubs', domain: 'co_curricular', title: 'Club activity lapsed', detail: 'No club participation in the last 60 days.', weight: 2, polarity: 'negative' },

  { source: 'student_council', domain: 'engagement', title: 'Council meeting attended', detail: 'Present at the student council session.', weight: 1, polarity: 'positive' },
  { source: 'student_council', domain: 'engagement', title: 'Council vote cast', detail: 'Ballot cast in the student council election.', weight: 1, polarity: 'positive' },

  { source: 'sports_rec', domain: 'engagement', title: 'Inter-hostel fixture played', detail: 'Represented a hall team in the intramural league.', weight: 1, polarity: 'positive' },
  { source: 'sports_rec', domain: 'engagement', title: 'Recreation streak', detail: 'Consistent use of campus sports facilities.', weight: 1, polarity: 'positive' },

  { source: 'work_study', domain: 'financial', title: 'Work-study shift completed', detail: 'Hours logged and verified by the supervisor.', weight: 1, polarity: 'positive' },
  { source: 'work_study', domain: 'financial', title: 'Work-study hours reduced', detail: 'Shift allocation cut due to departmental budget.', weight: 3, polarity: 'negative' },

  { source: 'community_service', domain: 'co_curricular', title: 'Volunteer hours logged', detail: 'Community service hours credited to the student record.', weight: 1, polarity: 'positive' },

  { source: 'mentoring', domain: 'support', title: 'Mentor session held', detail: 'One-to-one session with an assigned mentor.', weight: 1, polarity: 'positive' },
  { source: 'mentoring', domain: 'support', title: 'Mentor flag raised', detail: 'Mentor flagged disengagement and low motivation.', weight: 4, polarity: 'negative' },

  { source: 'museum_arts', domain: 'co_curricular', title: 'Museum learning visit', detail: 'Attended a curated programme at the Yemisi Shyllon Museum of Art.', weight: 1, polarity: 'positive' },

  { source: 'feedback_surveys', domain: 'engagement', title: 'Semester feedback submitted', detail: 'Completed the institutional experience survey.', weight: 1, polarity: 'positive' },
  { source: 'feedback_surveys', domain: 'engagement', title: 'Wellbeing pulse below baseline', detail: 'Self-reported wellbeing score fell below the cohort baseline.', weight: 4, polarity: 'negative' },
]

const RISK_RATIONALE: Record<RiskType, string[]> = {
  attendance: [
    'Missing lectures in several courses.',
    'Has stopped coming to most classes this month.',
    'Attendance dropped sharply in the last few weeks.',
  ],
  academic: [
    'Test and assignment scores are below the pass mark.',
    'Failing two or more courses this semester.',
    'Grades have fallen a lot since last semester.',
  ],
  wellbeing: [
    'Seems stressed and low, and asked to see a counsellor.',
    'Showed signs of distress at a recent check-in.',
    'Raised a worry about their health.',
  ],
  financial: [
    'Struggling to pay school fees or living costs.',
    'Asked for help with school fees.',
    'Lost a source of income and may have to leave school.',
  ],
  residence: [
    'Reported repeated problems in the hostel.',
    'In conflict with a roommate.',
    'Hostel room needs urgent repair.',
  ],
  engagement: [
    'Has stopped taking part in clubs and campus life.',
    'Rarely seen at campus activities this semester.',
    'Left student groups and stopped going to events.',
  ],
}

const ACTION_TITLE: Record<Unit, string> = {
  guidance_counselling: 'Counselling referral',
  medical_centre: 'Medical follow-up',
  residence_life: 'Residence intervention',
  academic_support: 'Academic advising',
  mentoring: 'Mentor engagement',
  student_affairs: 'Student affairs review',
  finance: 'Bursary and fees review',
}

const ACTION_NOTE: Record<Unit, string> = {
  guidance_counselling: 'Referred to the guidance and counselling unit for assessment.',
  medical_centre: 'Coordinated a follow-up with the campus medical centre.',
  residence_life: 'Hall superintendent engaged to review welfare and housing needs.',
  academic_support: 'Adviser scheduled a course guidance session.',
  mentoring: 'Mentor assigned for structured weekly contact.',
  student_affairs: 'Student affairs reviewing the welfare and support package.',
  finance: 'Bursary office assessing the fee position and payment plan.',
}

const ACTION_OUTCOME: Record<Unit, string> = {
  guidance_counselling: 'Student attended three sessions and reported improved coping.',
  medical_centre: 'Treatment plan agreed and adherence confirmed.',
  residence_life: 'Housing concern resolved with a room change.',
  academic_support: 'Study plan agreed and attendance recovered.',
  mentoring: 'Weekly contact re-established engagement.',
  student_affairs: 'Support package approved and disbursed.',
  finance: 'Payment plan agreed and the student stayed enrolled.',
}

const HOSTELS: { name: string; gender: Gender; capacity: number; location: string; amenities: string[] }[] = [
  { name: 'Cooperative Hall', gender: 'male', capacity: 220, location: 'Ibeju-Lekki Campus', amenities: ['Air conditioning', 'Wi-Fi', 'Study rooms', 'Gym', 'Cafeteria'] },
  { name: 'Enterprise Hostel', gender: 'male', capacity: 180, location: 'Ibeju-Lekki Campus', amenities: ['Air conditioning', 'Wi-Fi', 'Common room', 'Mini-mart'] },
  { name: 'Beacon Hall', gender: 'male', capacity: 160, location: 'Ajah Campus', amenities: ['Wi-Fi', 'Study rooms', 'Laundry'] },
  { name: 'Redwood House', gender: 'female', capacity: 200, location: 'Ibeju-Lekki Campus', amenities: ['Air conditioning', 'Wi-Fi', 'Study rooms', 'Common room'] },
  { name: 'Rockview Hall', gender: 'female', capacity: 190, location: 'Ibeju-Lekki Campus', amenities: ['Air conditioning', 'Wi-Fi', 'Kitchenette', 'Gym'] },
  { name: 'Ilubirin Hall', gender: 'female', capacity: 170, location: 'Ajah Campus', amenities: ['Wi-Fi', 'Study rooms', 'Cafeteria'] },
]

const MENTOR_FIRST = ['Olu', 'Ngozi', 'Ikechukwu', 'Bisi', 'Adebayo', 'Chioma', 'Femi', 'Halima', 'Emeka', 'Yemi', 'Kemi', 'Segun', 'Amaka', 'Tunde', 'Zainab', 'Peter', 'Grace', 'Sola', 'Nneka', 'Bola']
const MENTOR_LAST = ['Adeyemi', 'Obiaya', 'Ukaoha', 'Bamkole', 'Okekearu', 'Oni', 'Agholor', 'David-West', 'Ogboh', 'Okafor', 'Bello', 'Nwosu', 'Eze', 'Lawal']
const MENTOR_ROLES = ['Faculty', 'Senior Lecturer', 'Lecturer', 'Student Affairs Officer', 'Alumni Mentor', 'Industry Mentor']
const MENTOR_DEPARTMENTS: PauSchool[] | string[] = [
  'School of Management and Social Sciences',
  'School of Media and Communication',
  'School of Science and Technology',
  'Student Affairs',
  'Lagos Business School',
  'Enterprise Development Centre',
]
const MENTOR_EXPERTISE = [
  'Career guidance', 'Academic writing', 'Entrepreneurship', 'Data science',
  'Financial literacy', 'Public speaking', 'Film and media', 'Research methods',
  'Wellbeing and resilience', 'Leadership formation', 'Software engineering', 'Community engagement',
]

const CLUBS: { name: string; category: ClubCategory; email: string; description: string }[] = [
  { name: 'Entrepreneurship Club', category: 'enterprise', email: 'entrepreneurshipclub@pau.edu.ng', description: 'Builds venture skills through pitch events and founder clinics.' },
  { name: 'Euphoria Dance Club', category: 'arts', email: 'euphoria@pau.edu.ng', description: 'Contemporary dance crew performing at campus and inter-university events.' },
  { name: 'Living Green Club', category: 'service', email: 'livinggreen@pau.edu.ng', description: 'Sustainability projects across campus and the host community.' },
  { name: 'Public Speaking Club', category: 'leadership', email: 'publicspeakingclub@pau.edu.ng', description: 'Debate, oratory and presentation coaching.' },
  { name: 'Drama Club', category: 'arts', email: 'dramaclub@pau.edu.ng', description: 'Stage productions and theatre workshops.' },
  { name: 'Film Club', category: 'arts', email: 'filmclub@pau.edu.ng', description: 'Screenings, film critique and student productions.' },
  { name: 'Art Club', category: 'arts', email: 'artclub@pau.edu.ng', description: 'Visual arts practice in partnership with the Yemisi Shyllon Museum of Art.' },
  { name: 'Investment Literacy Club', category: 'enterprise', email: 'ilc@pau.edu.ng', description: 'Markets, personal finance and investment research.' },
  { name: 'Tech-Innovation Club', category: 'technology', email: 'tech.innovation.club@pau.edu.ng', description: 'Hackathons, developer workshops and product building.' },
  { name: 'Book Club', category: 'academic', email: 'paubook.club@pau.edu.ng', description: 'Reading circles and author conversations.' },
  { name: 'Model UN Club', category: 'leadership', email: 'modelun.club@pau.edu.ng', description: 'Diplomacy simulations and Model United Nations conferences.' },
  { name: 'FOCUS Society', category: 'service', email: 'studentaffairs@pau.edu.ng', description: 'Faith-based fellowship and service outreach.' },
  { name: 'Dignity-Hub Club', category: 'service', email: 'studentaffairs@pau.edu.ng', description: 'Human dignity advocacy and community support projects.' },
]

const EVENTS: { title: string; type: EventType; host: string; location: string; daysFromNow: number; capacity: number; registered: number; status: string }[] = [
  { title: 'Freshers Welcome Week', type: 'social', host: 'Student Affairs', location: 'Main Auditorium', daysFromNow: 6, capacity: 800, registered: 612, status: 'open' },
  { title: 'Inter-Hostel Football League', type: 'sports', host: 'Sports and Recreation', location: 'Sports Field', daysFromNow: 3, capacity: 400, registered: 268, status: 'open' },
  { title: 'Yemisi Shyllon Museum Open Day', type: 'cultural', host: 'Museum of Art', location: 'Yemisi Shyllon Museum of Art', daysFromNow: 12, capacity: 300, registered: 141, status: 'open' },
  { title: 'PAU Career Fair', type: 'career', host: 'Career Services', location: 'Lagos Business School', daysFromNow: 20, capacity: 600, registered: 355, status: 'open' },
  { title: 'Community Service Day', type: 'community', host: 'Living Green Club', location: 'Ibeju-Lekki Community', daysFromNow: 15, capacity: 250, registered: 96, status: 'open' },
  { title: 'Personal Development Series', type: 'spiritual', host: 'Chaplaincy', location: 'Chapel', daysFromNow: 2, capacity: 500, registered: 372, status: 'open' },
  { title: 'Entrepreneurship Pitch Night', type: 'career', host: 'Entrepreneurship Club', location: 'Enterprise Development Centre', daysFromNow: 9, capacity: 200, registered: 158, status: 'open' },
  { title: 'Tech-Innovation Hackathon', type: 'career', host: 'Tech-Innovation Club', location: 'Innovation Lab', daysFromNow: 24, capacity: 150, registered: 87, status: 'open' },
  { title: 'Euphoria Dance Showcase', type: 'cultural', host: 'Euphoria Dance Club', location: 'Main Auditorium', daysFromNow: 30, capacity: 500, registered: 214, status: 'open' },
  { title: 'Inter-Hostel Sports Marathon', type: 'sports', host: 'Sports and Recreation', location: 'Ibeju-Lekki Campus', daysFromNow: 45, capacity: 350, registered: 73, status: 'planned' },
]

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(rand: () => number, list: readonly T[]): T {
  return list[Math.floor(rand() * list.length)]
}

function weightedPick(rand: () => number, list: readonly SignalTemplate[]): SignalTemplate {
  const total = list.reduce((sum, item) => sum + item.weight, 0)
  let roll = rand() * total
  for (const item of list) {
    roll -= item.weight
    if (roll <= 0) return item
  }
  return list[list.length - 1]
}

interface Profile {
  level: Level
  attendance: number
  engagement: number
  wellbeing: number
  gpa: number
  financialStress: boolean
}

function profileFor(rand: () => number, roll: number): Profile {
  if (roll < 0.6) {
    return { level: 'low', attendance: 0.82 + rand() * 0.16, engagement: 0.7 + rand() * 0.3, wellbeing: 0.72 + rand() * 0.26, gpa: 3.2 + rand() * 1.4, financialStress: rand() < 0.15 }
  }
  if (roll < 0.83) {
    return { level: 'medium', attendance: 0.62 + rand() * 0.14, engagement: 0.4 + rand() * 0.25, wellbeing: 0.48 + rand() * 0.22, gpa: 2.3 + rand() * 0.8, financialStress: rand() < 0.4 }
  }
  if (roll < 0.95) {
    return { level: 'high', attendance: 0.42 + rand() * 0.16, engagement: 0.18 + rand() * 0.2, wellbeing: 0.28 + rand() * 0.18, gpa: 1.6 + rand() * 0.7, financialStress: rand() < 0.65 }
  }
  return { level: 'critical', attendance: 0.2 + rand() * 0.18, engagement: 0.05 + rand() * 0.15, wellbeing: 0.12 + rand() * 0.15, gpa: 1.0 + rand() * 0.6, financialStress: true }
}

const LEVEL_ORDER: Level[] = ['low', 'medium', 'high', 'critical']

function severityFor(level: Level, offset: number): Level {
  const idx = Math.min(LEVEL_ORDER.length - 1, Math.max(0, LEVEL_ORDER.indexOf(level) + offset))
  return LEVEL_ORDER[idx]
}

interface GeneratedStudent {
  student: {
    studentNumber: string
    fullName: string
    email: string
    school: string
    programme: string
    yearOfStudy: number
    cohort: string
    enrolledAt: number
    status: StudentState
    residence: 'on_campus' | 'off_campus' | 'commuter'
    gender: Gender
    onFinancialAid: boolean
    gpa: number
    avatarSeed: string
  }
  signals: {
    source: Touchpoint
    domain: Domain
    title: string
    detail: string
    value?: number
    severity: Level
    occurredAt: number
  }[]
  indicators: {
    type: RiskType
    level: Level
    score: number
    rationale: string
    detectedAt: number
    active: boolean
  }[]
}

function buildStudent(rand: () => number, index: number, now: number): GeneratedStudent {
  const programme = pick(rand, PAU_PROGRAMMES)
  const gender: Gender = rand() < 0.52 ? 'female' : 'male'
  const first = pick(rand, gender === 'female' ? FIRST_NAMES_FEMALE : FIRST_NAMES_MALE)
  const last = pick(rand, LAST_NAMES)
  const profile = profileFor(rand, rand())
  const startYear = 2021 + Math.floor(rand() * 5)
  const yearsIn = Math.min(programme.durationYears, 2026 - startYear + 1)
  const enrolledAt = Date.UTC(startYear, 8, 1) + Math.floor(rand() * 21) * DAY

  const signals: GeneratedStudent['signals'] = []
  const signalCount = 2 + Math.floor(rand() * 3)
  for (let i = 0; i < signalCount; i++) {
    const template = weightedPick(rand, SIGNAL_TEMPLATES)
    const isNegative = template.polarity === 'negative'
    if (isNegative && profile.level === 'low' && rand() < 0.75) continue
    if (template.polarity === 'positive' && profile.level === 'critical' && rand() < 0.4) continue
    const level = isNegative ? severityFor(profile.level, rand() < 0.3 ? -1 : 0) : 'low'
    const value =
      template.source === 'feedback_surveys' && template.title.includes('pulse')
        ? Math.round(profile.wellbeing * 100)
        : template.source === 'sis' && template.title.includes('Attendance')
          ? Math.round(profile.attendance * 100)
          : undefined
    signals.push({
      source: template.source,
      domain: template.domain,
      title: template.title,
      detail: template.detail,
      value,
      severity: level,
      occurredAt: now - Math.floor(rand() * 88 * DAY),
    })
  }
  signals.sort((a, b) => b.occurredAt - a.occurredAt)

  const candidates: RiskType[] = []
  if (profile.attendance < 0.75) candidates.push('attendance')
  if (profile.gpa < 2.4) candidates.push('academic')
  if (profile.wellbeing < 0.5) candidates.push('wellbeing')
  if (profile.financialStress) candidates.push('financial')
  if (profile.engagement < 0.4) candidates.push('engagement')
  if (signals.some((s) => s.domain === 'residence' && s.severity !== 'low')) candidates.push('residence')

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[candidates[i], candidates[j]] = [candidates[j], candidates[i]]
  }

  const indicatorCount =
    profile.level === 'critical'
      ? Math.min(4, candidates.length)
      : profile.level === 'high'
        ? Math.min(3, candidates.length)
        : profile.level === 'medium'
          ? Math.min(2, candidates.length)
          : 0

  const indicators: GeneratedStudent['indicators'] = candidates.slice(0, Math.max(0, indicatorCount)).map((type) => ({
    type,
    level: severityFor(profile.level, profile.level !== 'medium' && rand() < 0.35 ? -1 : 0),
    score: Math.round(55 + rand() * 45),
    rationale: RISK_RATIONALE[type][Math.floor(rand() * RISK_RATIONALE[type].length)],
    detectedAt: now - Math.floor(rand() * 40 * DAY),
    active: true,
  }))

  const status: StudentState =
    profile.level === 'low' ? 'active' : profile.level === 'critical' ? 'at_risk' : rand() < 0.7 ? 'at_risk' : 'active'
  const residence = rand() < 0.5 ? 'on_campus' : rand() < 0.72 ? 'off_campus' : 'commuter'

  return {
    student: {
      studentNumber: `PAU/${startYear}/${String(index + 1).padStart(4, '0')}`,
      fullName: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}@pau.edu.ng`,
      school: programme.school,
      programme: `${programme.award} ${programme.name}`,
      yearOfStudy: yearsIn,
      cohort: `Cohort ${startYear}`,
      enrolledAt,
      status,
      residence,
      gender,
      onFinancialAid: profile.financialStress || rand() < 0.25,
      gpa: Math.round(profile.gpa * 100) / 100,
      avatarSeed: `${first}${last}`,
    },
    signals,
    indicators,
  }
}

export const clear = internalMutation({
  args: {},
  handler: async (ctx) => {
    const tables = [
      'studentEvents',
      'candidates',
      'elections',
      'clubs',
      'housingIssues',
      'residenceAssignments',
      'hostels',
      'mentorRequests',
      'mentorAssignments',
      'mentors',
      'issueEvents',
      'supportActions',
      'alerts',
      'riskIndicators',
      'signals',
      'sourceResponses',
      'ingestionRuns',
      'classificationRules',
      'dataSources',
      'students',
      'staff',
    ] as const
    for (const table of tables) {
      const rows = await ctx.db.query(table).collect()
      for (const row of rows) await ctx.db.delete(row._id)
    }
  },
})

export const seedReference = internalMutation({
  args: { seed: v.number() },
  handler: async (ctx, { seed }) => {
    const rand = mulberry32(seed >>> 0)
    const now = Date.now()

    for (const hostel of HOSTELS) {
      await ctx.db.insert('hostels', hostel)
    }

    for (const club of CLUBS) {
      await ctx.db.insert('clubs', {
        ...club,
        foundedAt: now - Math.floor((365 + rand() * 2600) * DAY),
        memberCount: 20 + Math.floor(rand() * 160),
        active: true,
      })
    }

    for (let i = 0; i < 12; i++) {
      const first = pick(rand, MENTOR_FIRST)
      const last = pick(rand, MENTOR_LAST)
      const expertise = [...MENTOR_EXPERTISE].sort(() => rand() - 0.5).slice(0, 2 + Math.floor(rand() * 2))
      const capacity = 4 + Math.floor(rand() * 6)
      await ctx.db.insert('mentors', {
        fullName: `${first} ${last}`,
        email: `${first.toLowerCase()}.${last.toLowerCase()}@pau.edu.ng`,
        department: pick(rand, MENTOR_DEPARTMENTS),
        role: pick(rand, MENTOR_ROLES),
        expertise,
        capacity,
        status: rand() < 0.72 ? 'available' : 'inactive',
        joinedAt: now - Math.floor((200 + rand() * 1400) * DAY),
        avatarSeed: `${first}${last}`,
      })
    }

    await ctx.db.insert('elections', {
      title: 'Student Council Election 2025/2026',
      academicYear: '2025/2026',
      nominationsOpenAt: now - 21 * DAY,
      votingOpensAt: now - 2 * DAY,
      votingClosesAt: now + 5 * DAY,
      eligibleVoters: 0,
      ballotsCast: 0,
    })
    await ctx.db.insert('elections', {
      title: 'Student Council Election 2024/2025',
      academicYear: '2024/2025',
      nominationsOpenAt: now - 386 * DAY,
      votingOpensAt: now - 366 * DAY,
      votingClosesAt: now - 360 * DAY,
      eligibleVoters: 280,
      ballotsCast: 161,
    })

    for (const event of EVENTS) {
      await ctx.db.insert('studentEvents', {
        title: event.title,
        type: event.type,
        host: event.host,
        location: event.location,
        startsAt: now + event.daysFromNow * DAY,
        capacity: event.capacity,
        registered: event.registered,
        status: event.status,
      })
    }
  },
})

export const generateChunk = internalMutation({
  args: { start: v.number(), count: v.number(), seed: v.number() },
  handler: async (ctx, { start, count, seed }) => {
    const now = Date.now()
    const hostels = await ctx.db.query('hostels').collect()
    const mentors = await ctx.db.query('mentors').collect()
    const availableMentors = mentors.filter((mentor) => mentor.status !== 'inactive')

    for (let i = 0; i < count; i++) {
      const index = start + i
      const rand = mulberry32((seed + index * 2654435761) >>> 0)
      const generated = buildStudent(rand, index, now)
      const studentId = await ctx.db.insert('students', generated.student)

      for (const signal of generated.signals) {
        await ctx.db.insert('signals', { studentId, ...signal })
      }

      for (const indicator of generated.indicators) {
        const indicatorId = await ctx.db.insert('riskIndicators', { studentId, ...indicator })
        if (indicator.level !== 'high' && indicator.level !== 'critical') continue

        const unit = UNIT_FOR_RISK[indicator.type]
        const status: AlertState = indicator.level === 'critical' ? 'assigned' : 'open'
        const alertId = await ctx.db.insert('alerts', {
          studentId,
          indicatorId,
          type: indicator.type,
          severity: indicator.level,
          status,
          assignedUnit: unit,
          summary: indicator.rationale,
          createdAt: indicator.detectedAt,
          layer: 'director',
          dueAt: indicator.detectedAt + DUE_DAYS[indicator.level] * DAY,
        })

        if (status !== 'assigned') continue

        const resolved = rand() < 0.4
        const closedAt = Math.min(indicator.detectedAt + Math.floor(rand() * 12 * DAY), now)
        const actionState: ActionState = resolved ? 'completed' : 'active'
        await ctx.db.insert('supportActions', {
          studentId,
          alertId,
          unit,
          title: ACTION_TITLE[unit],
          status: actionState,
          notes: ACTION_NOTE[unit],
          outcome: resolved ? ACTION_OUTCOME[unit] : undefined,
          openedAt: indicator.detectedAt,
          closedAt: resolved ? closedAt : undefined,
        })
      }

      if (generated.student.residence === 'on_campus') {
        const matching = hostels.filter((hostel) => hostel.gender === generated.student.gender)
        const hostel = matching[Math.floor(rand() * matching.length)]
        const floor = 1 + Math.floor(rand() * 4)
        const room = `${floor}${String.fromCharCode(65 + Math.floor(rand() * 6))}`
        await ctx.db.insert('residenceAssignments', {
          studentId,
          hostelId: hostel._id,
          room,
          bedSpace: 1 + Math.floor(rand() * 4),
          checkInAt: generated.student.enrolledAt + Math.floor(rand() * 20 * DAY),
          active: true,
        })

        if (rand() < 0.11) {
          const type = pick(rand, HOUSING_ISSUE_TYPES)
          const issueLevel = severityFor('medium', rand() < 0.4 ? -1 : rand() < 0.5 ? 0 : 1)
          const reportedAt = now - Math.floor(rand() * 60 * DAY)
          const resolved = rand() < 0.5
          await ctx.db.insert('housingIssues', {
            studentId,
            hostelId: hostel._id,
            type,
            severity: issueLevel,
            status: resolved ? 'resolved' : rand() < 0.5 ? 'in_progress' : 'open',
            title: HOUSING_ISSUE_TITLE[type],
            detail: HOUSING_ISSUE_DETAIL[type],
            reportedAt,
            resolvedAt: resolved ? reportedAt + Math.floor(rand() * 10 * DAY) : undefined,
          })
        }
      }

      const wantsMentor = generated.indicators.some((indicator) => indicator.type === 'engagement') || rand() < 0.28
      if (wantsMentor) {
        const mentor = availableMentors[Math.floor(rand() * availableMentors.length)]
        const focus = pick(rand, MENTOR_EXPERTISE)
        const requestedAt = now - Math.floor(rand() * 120 * DAY)
        if (rand() < 0.72 && mentor) {
          const sessions = Math.floor(rand() * 8)
          const completed = rand() < 0.3
          await ctx.db.insert('mentorAssignments', {
            studentId,
            mentorId: mentor._id,
            status: completed ? 'completed' : sessions > 0 ? 'active' : 'matched',
            focus,
            notes: MENTOR_NOTE,
            sessions,
            requestedAt,
            lastSessionAt: sessions > 0 ? requestedAt + Math.floor(rand() * 30 * DAY) : undefined,
            completedAt: completed ? requestedAt + Math.floor(rand() * 90 * DAY) : undefined,
          })
        } else {
          await ctx.db.insert('mentorRequests', {
            studentId,
            requestedFocus: focus,
            reason: MENTOR_REQUEST_REASON,
            status: 'pending',
            createdAt: requestedAt,
          })
        }
      }
    }
  },
})

export const seedCandidates = internalMutation({
  args: { seed: v.number() },
  handler: async (ctx, { seed }) => {
    const rand = mulberry32((seed + 991) >>> 0)
    const now = Date.now()
    const election = (await ctx.db.query('elections').collect()).find((row) => electionPhase(row, now) === 'voting')
    if (!election) return
    const students = await ctx.db.query('students').collect()
    const eligible = students.filter((student) => student.yearOfStudy >= 2)
    const pool = [...eligible].sort(() => rand() - 0.5)
    let cursor = 0
    for (const position of COUNCIL_POSITIONS) {
      const contestCount = 2 + Math.floor(rand() * 3)
      for (let i = 0; i < contestCount && cursor < pool.length; i++) {
        const student = pool[cursor++]
        await ctx.db.insert('candidates', {
          electionId: election._id,
          studentId: student._id,
          position,
          manifesto: MANIFESTOS[Math.floor(rand() * MANIFESTOS.length)],
          votes: 40 + Math.floor(rand() * 320),
          approved: rand() < 0.9,
        })
      }
    }
    const ballots = await ctx.db.query('candidates').withIndex('by_election', (q) => q.eq('electionId', election._id)).collect()
    const totalVotes = ballots.reduce((sum, candidate) => sum + candidate.votes, 0)
    await ctx.db.patch(election._id, { eligibleVoters: eligible.length, ballotsCast: Math.round(totalVotes / 1.6) })
  },
})

export const seed = internalAction({
  args: { count: v.optional(v.number()), responses: v.optional(v.number()), seed: v.optional(v.number()) },
  handler: async (ctx, { count, responses, seed }) => {
    const total = count ?? 300
    const baseSeed = seed ?? 20261008
    await ctx.runMutation(internal.seed.clear, {})
    await ctx.runMutation(internal.seed.seedReference, { seed: baseSeed })
    for (let start = 0; start < total; start += CHUNK) {
      await ctx.runMutation(internal.seed.generateChunk, {
        start,
        count: Math.min(CHUNK, total - start),
        seed: baseSeed,
      })
    }
    await ctx.runMutation(internal.seed.seedCandidates, { seed: baseSeed })
    await ctx.runMutation(internal.seedDesks.run, {})
    await ctx.runAction(internal.seedSources.seedSources, { responses })
    return { students: total }
  },
})

const HOUSING_ISSUE_TITLE: Record<HousingIssueType, string> = {
  maintenance: 'Maintenance request raised',
  noise: 'Noise complaint',
  roommate: 'Roommate conflict',
  security: 'Security concern',
  utility: 'Utility fault',
  welfare: 'Welfare check requested',
  facilities: 'Facilities fault',
}

const HOUSING_ISSUE_DETAIL: Record<HousingIssueType, string> = {
  maintenance: 'Reported a fault requiring the maintenance team.',
  noise: 'Complaint about noise levels within the hall.',
  roommate: 'Disagreement with a roommate escalated to the superintendent.',
  security: 'Reported a security concern to the hall superintendent.',
  utility: 'Power or water supply fault reported in the room.',
  welfare: 'Superintendent requested a welfare check on the resident.',
  facilities: 'Shared facility in the hall needs repair.',
}

const MENTOR_NOTE = 'Regular contact agreed with clear goals for the semester.'
const MENTOR_REQUEST_REASON = 'Requested support with direction, motivation and study habits.'

const MANIFESTOS = [
  'A louder student voice in council decisions and open budgets.',
  'Better hostel facilities and a transparent maintenance queue.',
  'More inter-hostel sports and funded club activities.',
  'Career readiness programmes and stronger industry links.',
  'A welfare fund and faster response to student complaints.',
  'Greener campus initiatives and community service days.',
]
