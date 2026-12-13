import type { Doc } from './_generated/dataModel'
import type { TouchpointKey } from './constants'

export const CONFIDENTIAL_TOUCHPOINTS: TouchpointKey[] = ['medical_centre', 'guidance_counselling', 'chaplaincy']

export const FEED_TOUCHPOINTS: TouchpointKey[] = [
  'sis',
  'student_affairs',
  'guidance_counselling',
  'medical_centre',
  'chaplaincy',
  'residence_life',
  'student_clubs',
  'student_council',
  'sports_rec',
  'work_study',
  'community_service',
  'mentoring',
  'museum_arts',
  'feedback_surveys',
  'careers',
]

const DAY = 86_400_000
const WEEK = 7 * DAY
export const WEEKS = 12

export type Tone = 'good' | 'warn' | 'bad' | 'neutral'

export interface FeedStat {
  label: string
  value: string
  tone: Tone
}

export interface FeedEvent {
  at: number
  title: string
  detail: string
}

export interface FeedSeries {
  label: string
  unit: string
  points: number[]
}

export interface FeedView {
  key: TouchpointKey
  contacts: number
  weekly: number[]
  headline: string
  stats: FeedStat[]
  events: FeedEvent[]
  series: FeedSeries | null
  facts: string[]
  confidential: boolean
}

export type StudentFacts = Pick<
  Doc<'students'>,
  'studentNumber' | 'fullName' | 'school' | 'programme' | 'yearOfStudy' | 'gpa' | 'residence' | 'onFinancialAid' | 'status' | 'gender'
>

export type Placement = 'not_due' | 'seeking' | 'confirmed' | 'completed'
export type CvStage = 'none' | 'draft' | 'reviewed' | 'ready'

export interface CareerRecord {
  cv: CvStage
  linkedIn: boolean
  mockInterviews: number
  employerEvents: number
  applications: number
  offers: number
  siwes: Placement
  employer: string | null
  internships: number
}

export interface Feed {
  vitality: number
  semesterStart: number
  week: number
  careers: CareerRecord
  clubs: Array<{ name: string; role: string }>
  councilRole: string | null
  serviceHours: number
  serviceTarget: number
  workStudyHours: number
  workStudyTarget: number
  mentorSessions: number
  views: FeedView[]
}

const CLUBS = [
  'Entrepreneurship Club',
  'Euphoria Dance Club',
  'Living Green Club',
  'Public Speaking Club',
  'Drama Club',
  'Film Club',
  'Art Club',
  'Investment Literacy Club',
  'Tech-Innovation Club',
  'Book Club',
  'Model UN Club',
  'FOCUS Society',
  'Dignity-Hub Club',
]

const CLUB_ROLES = ['Member', 'Member', 'Member', 'Member', 'Secretary', 'Treasurer', 'Vice-President', 'President']

const TEAMS = ['Inter-hostel football', 'Basketball', 'Volleyball', 'Table tennis', 'Athletics', 'Chess', 'Badminton']

const HALLS = {
  male: ['Cooperative Hall', 'Enterprise Hostel', 'Beacon Hall'],
  female: ['Redwood House', 'Rockview Hall', 'Ilubirin Hall'],
}

const OFF_CAMPUS = ['Lekki Phase 1', 'Ajah', 'Sangotedo', 'Awoyaya', 'Abraham Adesanya', 'Victoria Island']

const WORK_STUDY_UNITS = ['University Library', 'ICT Helpdesk', 'Museum front desk', 'Student Affairs office', 'Admissions office', 'Sports complex']

const SERVICE_PROJECTS = [
  'Ibeju-Lekki literacy drive',
  'Coastal clean-up at Eleko Beach',
  'Free health outreach in Lakowe',
  'Junior secondary maths tutoring',
  'Orphanage visit with FOCUS Society',
  'Digital skills clinic for market traders',
]

const MENTORS = ['Dr. Olu Adeyemi', 'Mrs. Chioma Obiaya', 'Dr. Femi Ukaoha', 'Ms. Halima Bamkole', 'Mr. Emeka Okekearu', 'Dr. Yemi Oni', 'Mrs. Amaka Agholor']

const MUSEUM_PROGRAMMES = ['Art appreciation workshop', 'Curator walk-through', 'Nigerian modernism lecture', 'Sculpture studio session']

const EMPLOYERS_BY_SCHOOL: Record<string, string[]> = {
  'School of Management and Social Sciences': [
    'Access Bank',
    'GTCO',
    'Stanbic IBTC',
    'PwC Nigeria',
    'KPMG Nigeria',
    'Deloitte Nigeria',
    'Chapel Hill Denham',
    'Nestlé Nigeria',
    'Unilever Nigeria',
    'Leadway Assurance',
  ],
  'School of Media and Communication': [
    'Channels Television',
    'TVC News',
    'Arise News',
    'EbonyLife Films',
    'Mediacraft Associates',
    'Nigerian Breweries',
    'MTN Nigeria',
    'BusinessDay',
  ],
  'School of Science and Technology': [
    'Flutterwave',
    'Paystack',
    'Interswitch',
    'Moniepoint',
    'Andela',
    'MTN Nigeria',
    'Dangote Refinery',
    'TotalEnergies Nigeria',
    'Seplat Energy',
    'Siemens Nigeria',
  ],
}

const ALL_EMPLOYERS = [...new Set(Object.values(EMPLOYERS_BY_SCHOOL).flat())]

export function employersFor(school: string): string[] {
  return EMPLOYERS_BY_SCHOOL[school] ?? ALL_EMPLOYERS
}

interface Rand {
  next: () => number
  int: (min: number, max: number) => number
  pick: <T>(list: readonly T[]) => T
  sample: <T>(list: readonly T[], count: number) => T[]
  chance: (p: number) => boolean
}

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function randFor(seed: string): Rand {
  let a = hash(seed)
  const next = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    sample: (list, count) => {
      const copy = [...list]
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[copy[i], copy[j]] = [copy[j], copy[i]]
      }
      return copy.slice(0, count)
    },
    chance: (p) => next() < p,
  }
}

export function semesterStartOf(day: number): number {
  const date = new Date(day)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()
  if (month >= 8) return Date.UTC(year, 8, 7)
  if (month === 0) return Date.UTC(year - 1, 8, 7)
  return Date.UTC(year, 1, 2)
}

function vitalityOf(student: StudentFacts, rand: Rand): number {
  const academic = Math.min(1, Math.max(0, (student.gpa - 1) / 3.6))
  const base = student.status === 'at_risk' ? 0.22 : student.status === 'on_leave' ? 0.05 : 0.55
  return Math.min(1, Math.max(0.02, base + academic * 0.35 + (rand.next() - 0.5) * 0.3))
}

function rhythm(semesterWeek: number): number {
  if (semesterWeek <= 1) return 0.55
  if (semesterWeek === 2) return 0.85
  if (semesterWeek === 7) return 0.6
  if (semesterWeek >= 13) return 0.8
  return 1
}

function weeklyOf(rand: Rand, total: number, week: number): number[] {
  const weights = Array.from({ length: WEEKS }, (_, i) => {
    const semesterWeek = week - (WEEKS - 1 - i)
    return semesterWeek < 1 ? 0 : rhythm(semesterWeek) * (0.7 + rand.next() * 0.6)
  })
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || 1
  const points = weights.map((weight) => Math.floor((total * weight) / totalWeight))
  let left = total - points.reduce((sum, value) => sum + value, 0)
  while (left > 0) {
    let roll = rand.next() * totalWeight
    let slot = WEEKS - 1
    for (let i = 0; i < WEEKS; i++) {
      roll -= weights[i]
      if (roll <= 0) {
        slot = i
        break
      }
    }
    points[slot] += 1
    left -= 1
  }
  return points
}

function datesOf(rand: Rand, count: number, day: number, start: number): number[] {
  const span = Math.max(DAY, day - start)
  return Array.from({ length: count }, () => day - Math.floor(rand.next() * span))
    .map((at) => at - (at % DAY) + rand.int(8, 17) * 3_600_000)
    .sort((a, b) => b - a)
}

function degreeClass(gpa: number): string {
  if (gpa >= 4.5) return 'First Class'
  if (gpa >= 3.5) return 'Second Class Upper'
  if (gpa >= 2.4) return 'Second Class Lower'
  if (gpa >= 1.5) return 'Third Class'
  return 'Pass'
}

function standing(gpa: number): { label: string; tone: Tone } {
  if (gpa < 1.5) return { label: 'Probation', tone: 'bad' }
  if (gpa < 2.0) return { label: 'Academic warning', tone: 'warn' }
  return { label: 'Good standing', tone: 'good' }
}

function shortDate(at: number): string {
  return new Date(at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'Africa/Lagos' })
}

function naira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`
}

function percentTone(value: number, good: number, warn: number): Tone {
  if (value >= good) return 'good'
  if (value >= warn) return 'warn'
  return 'bad'
}

function careerRecord(rand: Rand, student: StudentFacts, vitality: number): CareerRecord {
  const year = student.yearOfStudy
  const drive = Math.min(1, vitality * 0.8 + (year / 5) * 0.4)
  const cvRoll = rand.next() * drive
  const cv: CvStage = cvRoll > 0.62 ? 'ready' : cvRoll > 0.42 ? 'reviewed' : cvRoll > 0.2 ? 'draft' : 'none'
  const siwesDue = year >= 3
  const siwes: Placement = !siwesDue
    ? 'not_due'
    : year >= 4 && rand.chance(0.55 + drive * 0.4)
      ? 'completed'
      : rand.chance(0.35 + drive * 0.5)
        ? 'confirmed'
        : 'seeking'
  const employers = employersFor(student.school)
  const employer = siwes === 'completed' || siwes === 'confirmed' ? employers[Math.floor(rand.next() ** 1.7 * employers.length)] : null
  const applications = cv === 'none' ? 0 : year >= 3 ? rand.int(0, Math.round(4 + drive * 14)) : rand.int(0, 2)
  return {
    cv,
    linkedIn: rand.chance(0.25 + drive * 0.6),
    mockInterviews: rand.int(0, Math.round(drive * 4)),
    employerEvents: rand.int(0, Math.round(1 + drive * 6)),
    applications,
    offers: year >= 4 && applications > 3 && rand.chance(drive * 0.55) ? rand.int(1, 2) : 0,
    siwes,
    employer,
    internships: rand.int(0, Math.round(drive * 2)),
  }
}

const CV_LABEL: Record<CvStage, string> = {
  none: 'Not started',
  draft: 'Draft',
  reviewed: 'Reviewed by Career Services',
  ready: 'Employer-ready',
}

const SIWES_LABEL: Record<Placement, string> = {
  not_due: 'Not yet due',
  seeking: 'Seeking a placement',
  confirmed: 'Placement confirmed',
  completed: 'Completed (24 weeks)',
}

export function feedFor(student: StudentFacts, day: number): Feed {
  const rand = randFor(`${student.studentNumber}:feed`)
  const vitality = vitalityOf(student, rand)
  const semesterStart = semesterStartOf(day)
  const week = Math.max(1, Math.ceil((day - semesterStart) / WEEK))
  const careers = careerRecord(randFor(`${student.studentNumber}:careers`), student, vitality)

  const clubRand = randFor(`${student.studentNumber}:clubs`)
  const clubCount = clubRand.chance(0.15 + vitality * 0.8) ? clubRand.int(1, vitality > 0.7 ? 3 : 2) : 0
  const clubNames = clubRand.sample(CLUBS, clubCount)
  const clubs = clubNames.map((name) => ({
    name,
    role: student.yearOfStudy >= 2 ? clubRand.pick(CLUB_ROLES) : 'Member',
  }))

  const councilRand = randFor(`${student.studentNumber}:council`)
  const councilRole =
    vitality > 0.75 && councilRand.chance(0.18)
      ? councilRand.pick(['Class representative', 'Hall representative', 'Faculty senator'])
      : null

  const serviceTarget = 40
  const serviceHours = Math.round(Math.min(serviceTarget + 12, vitality * serviceTarget * (0.4 + randFor(`${student.studentNumber}:svc`).next())))
  const workStudyTarget = 60
  const workStudyHours = student.onFinancialAid ? Math.round(workStudyTarget * Math.min(1.1, week / 15) * (0.5 + vitality * 0.6)) : 0
  const mentorSessions = Math.round(vitality * randFor(`${student.studentNumber}:mentor`).int(0, 6))

  const context: ViewContext = {
    student,
    day,
    semesterStart,
    week,
    vitality,
    careers,
    clubs,
    councilRole,
    serviceHours,
    serviceTarget,
    workStudyHours,
    workStudyTarget,
    mentorSessions,
  }

  return {
    vitality,
    semesterStart,
    week,
    careers,
    clubs,
    councilRole,
    serviceHours,
    serviceTarget,
    workStudyHours,
    workStudyTarget,
    mentorSessions,
    views: FEED_TOUCHPOINTS.map((key) => {
      const body = BUILDERS[key](randFor(`${student.studentNumber}:${key}`), context)
      return { key, confidential: CONFIDENTIAL_TOUCHPOINTS.includes(key), ...body }
    }),
  }
}

interface ViewContext {
  student: StudentFacts
  day: number
  semesterStart: number
  week: number
  vitality: number
  careers: CareerRecord
  clubs: Array<{ name: string; role: string }>
  councilRole: string | null
  serviceHours: number
  serviceTarget: number
  workStudyHours: number
  workStudyTarget: number
  mentorSessions: number
}

type ViewBody = Omit<FeedView, 'key' | 'confidential'>
type Builder = (rand: Rand, context: ViewContext) => ViewBody

function quiet(headline: string, facts: string[] = []): ViewBody {
  return { contacts: 0, weekly: new Array<number>(WEEKS).fill(0), headline, stats: [], events: [], series: null, facts }
}

function stat(label: string, value: string, tone: Tone = 'neutral'): FeedStat {
  return { label, value, tone }
}

const BUILDERS: Record<TouchpointKey, Builder> = {
  sis: (rand, { student, day, semesterStart, week, vitality }) => {
    const attendance = Math.round(Math.min(99, 42 + vitality * 56 + rand.int(-4, 4)))
    const semesters = Math.max(1, (student.yearOfStudy - 1) * 2 + 1)
    const span = Math.min(8, semesters)
    const gpaPath = Array.from({ length: span }, (_, i) => {
      const drift = (span - 1 - i) * (rand.next() - 0.45) * 0.18
      return Math.round(Math.min(5, Math.max(0.8, student.gpa + drift)) * 100) / 100
    })
    const units = rand.int(18, 24)
    const carryOvers = student.gpa < 2.4 ? rand.int(1, 3) : student.gpa < 3 && rand.chance(0.3) ? 1 : 0
    const logins = Math.round(week * (1 + vitality * 2.5))
    const status = standing(student.gpa)
    const [registered, test, ca] = datesOf(rand, 3, day, semesterStart).reverse()
    return {
      contacts: logins,
      weekly: weeklyOf(rand, logins, week),
      headline: `CGPA ${student.gpa.toFixed(2)} · ${attendance}% attendance`,
      stats: [
        stat('CGPA', `${student.gpa.toFixed(2)} / 5.00`, percentTone(student.gpa, 3.5, 2.4)),
        stat('Track', degreeClass(student.gpa)),
        stat('Attendance', `${attendance}%`, percentTone(attendance, 85, 75)),
        stat('Registered', `${units} units`),
        stat('Carry-overs', String(carryOvers), carryOvers > 0 ? 'warn' : 'good'),
        stat('Standing', status.label, status.tone),
      ],
      events: [
        { at: ca, title: 'Continuous assessment posted', detail: `${rand.int(3, 6)} of ${rand.int(6, 8)} courses have CA scores.` },
        { at: test, title: 'Mid-semester tests sat', detail: attendance < 75 ? 'Missed one test. Make-up requested.' : 'All tests sat.' },
        { at: registered, title: 'Course registration approved', detail: `${units} units signed off by the level adviser.` },
      ],
      series: { label: 'GPA by semester', unit: '', points: gpaPath },
      facts: [degreeClass(student.gpa), status.label],
    }
  },

  student_affairs: (rand, { day, semesterStart, week, vitality }) => {
    const contacts = rand.int(1, 3 + Math.round((1 - vitality) * 4))
    const requests = [
      ['ID card collected', 'Replacement ID card issued at the Student Affairs desk.'],
      ['Attestation letter issued', 'Letter of studentship for an embassy visa appointment.'],
      ['FIG orientation completed', 'Freshers Integration Group session on campus life.'],
      ['Exeat approved', 'Weekend exeat approved for a family event in Ibadan.'],
      ['Lost property claimed', 'Collected a laptop charger from lost and found.'],
    ] as const
    const dates = datesOf(rand, Math.min(contacts, 4), day, semesterStart)
    const open = rand.chance(0.25) ? 1 : 0
    return {
      contacts,
      weekly: weeklyOf(rand, contacts, week),
      headline: `${contacts} desk contacts this semester`,
      stats: [stat('Contacts', String(contacts)), stat('Open requests', String(open), open ? 'warn' : 'good'), stat('Conduct record', 'Clear', 'good')],
      events: dates.map((at) => {
        const [title, detail] = rand.pick(requests)
        return { at, title, detail }
      }),
      series: null,
      facts: [],
    }
  },

  guidance_counselling: (rand, { day, semesterStart, week, vitality }) => {
    const sessions = vitality < 0.45 ? rand.int(1, 5) : rand.chance(0.2) ? rand.int(1, 2) : 0
    if (sessions === 0) return quiet('No sessions this semester')
    const dates = datesOf(rand, sessions, day, semesterStart)
    const followUp = rand.chance(0.6)
    return {
      contacts: sessions,
      weekly: weeklyOf(rand, sessions, week),
      headline: `${sessions} sessions · ${followUp ? 'follow-up booked' : 'no follow-up'}`,
      stats: [
        stat('Sessions', String(sessions)),
        stat('Last seen', shortDate(dates[0])),
        stat('Follow-up', followUp ? 'Booked' : 'None', followUp ? 'good' : 'neutral'),
        stat('Referred by', rand.pick(['Self', 'Mentor', 'Hall warden', 'Lecturer'])),
      ],
      events: dates.map((at) => ({ at, title: 'Counselling session', detail: '' })),
      series: null,
      facts: [],
    }
  },

  medical_centre: (rand, { day, semesterStart, week, vitality }) => {
    const visits = rand.int(0, vitality < 0.4 ? 4 : 2)
    const insurance = rand.chance(0.92)
    const base = [stat('Medical clearance', 'Complete', 'good'), stat('Health insurance', insurance ? 'Active' : 'Lapsed', insurance ? 'good' : 'warn')]
    if (visits === 0) return { ...quiet('No clinic visits this semester'), stats: base }
    const dates = datesOf(rand, visits, day, semesterStart)
    return {
      contacts: visits,
      weekly: weeklyOf(rand, visits, week),
      headline: `${visits} clinic ${visits === 1 ? 'visit' : 'visits'} this semester`,
      stats: [stat('Visits', String(visits)), stat('Last visit', shortDate(dates[0])), ...base],
      events: dates.map((at) => ({ at, title: 'Clinic visit', detail: '' })),
      series: null,
      facts: [],
    }
  },

  chaplaincy: (rand, { day, semesterStart, week, vitality }) => {
    const pds = Math.min(week, Math.round(week * (0.2 + vitality * 0.7)))
    const pastoral = rand.chance(0.25) ? rand.int(1, 2) : 0
    const dates = datesOf(rand, Math.min(3, pds), day, semesterStart)
    return {
      contacts: pds + pastoral,
      weekly: weeklyOf(rand, pds + pastoral, week),
      headline: `${pds} of ${week} Personal Development Series sessions`,
      stats: [
        stat('PDS attended', `${pds} of ${week}`, percentTone(pds / week, 0.7, 0.4)),
        stat('Pastoral conversations', String(pastoral)),
        stat('Retreat', rand.chance(0.4) ? 'Attended' : 'Not yet'),
      ],
      events: dates.map((at) => ({ at, title: 'Personal Development Series', detail: 'Attendance recorded at the session.' })),
      series: null,
      facts: [],
    }
  },

  residence_life: (rand, { student, day, semesterStart, week }) => {
    if (student.residence !== 'on_campus') {
      const area = rand.pick(OFF_CAMPUS)
      return {
        ...quiet(student.residence === 'commuter' ? `Commutes from ${area}` : `Lives off campus in ${area}`, [area]),
        stats: [stat('Residence', student.residence === 'commuter' ? 'Commuter' : 'Off campus'), stat('Area', area)],
      }
    }
    const hall = rand.pick(HALLS[student.gender])
    const room = `${rand.pick(['A', 'B', 'C'])}-${rand.int(1, 3)}${String(rand.int(1, 24)).padStart(2, '0')}`
    const tickets = rand.int(0, 2)
    const exeats = rand.int(0, 4)
    const contacts = 1 + tickets + exeats + rand.int(0, 3)
    const dates = datesOf(rand, Math.min(4, contacts), day, semesterStart)
    return {
      contacts,
      weekly: weeklyOf(rand, contacts, week),
      headline: `${hall}, room ${room}`,
      stats: [
        stat('Hall', hall),
        stat('Room', room),
        stat('Roommates', String(rand.int(1, 3))),
        stat('Exeats', String(exeats)),
        stat('Maintenance tickets', String(tickets), tickets > 1 ? 'warn' : 'neutral'),
      ],
      events: dates.map((at, i) =>
        i === dates.length - 1
          ? { at: semesterStart + DAY, title: 'Checked in', detail: `${hall}, room ${room}.` }
          : rand.chance(0.5)
            ? { at, title: 'Exeat signed out', detail: 'Weekend exeat, returned before curfew.' }
            : { at, title: 'Maintenance ticket', detail: rand.pick(['Air conditioner not cooling.', 'Shower tap leaking.', 'Reading lamp replaced.']) },
      ),
      series: null,
      facts: [hall],
    }
  },

  student_clubs: (rand, { clubs, day, semesterStart, week }) => {
    if (clubs.length === 0) return quiet('Not in a club yet')
    const sessions = clubs.length * rand.int(2, Math.max(3, week))
    const dates = datesOf(rand, Math.min(4, sessions), day, semesterStart)
    return {
      contacts: sessions,
      weekly: weeklyOf(rand, sessions, week),
      headline: clubs.map((club) => club.name.replace(' Club', '')).join(' · '),
      stats: [
        ...clubs.map((club) => stat(club.name, club.role, club.role === 'Member' ? 'neutral' : 'good')),
        stat('Meetings attended', String(sessions)),
      ],
      events: dates.map((at) => {
        const club = rand.pick(clubs)
        return { at, title: `${club.name} meeting`, detail: rand.pick(['Weekly meeting.', 'Planning session for the next event.', 'Workshop with a guest speaker.']) }
      }),
      series: null,
      facts: clubs.flatMap((club) => (club.role === 'Member' ? [club.name] : [club.name, `${club.role}, ${club.name}`])),
    }
  },

  student_council: (rand, { councilRole, day, semesterStart, week, vitality }) => {
    const voted = rand.chance(0.35 + vitality * 0.55)
    const townHalls = rand.int(0, Math.round(vitality * 3))
    const contacts = (voted ? 1 : 0) + townHalls + (councilRole ? week : 0)
    if (contacts === 0) return { ...quiet('No council activity'), stats: [stat('Voted in the last election', 'No', 'warn')] }
    const dates = datesOf(rand, Math.min(3, contacts), day, semesterStart)
    return {
      contacts,
      weekly: weeklyOf(rand, contacts, week),
      headline: councilRole ?? (voted ? 'Voted in the council election' : 'Attended a town hall'),
      stats: [
        ...(councilRole ? [stat('Role', councilRole, 'good')] : []),
        stat('Voted in the last election', voted ? 'Yes' : 'No', voted ? 'good' : 'warn'),
        stat('Town halls', String(townHalls)),
      ],
      events: dates.map((at) => ({ at, title: councilRole ? 'Council session' : 'Town hall', detail: 'Attendance taken by the council secretary.' })),
      series: null,
      facts: councilRole ? [councilRole] : [],
    }
  },

  sports_rec: (rand, { day, semesterStart, week, vitality }) => {
    const plays = rand.chance(0.25 + vitality * 0.6)
    if (!plays) return quiet('No sports or gym use this semester')
    const team = rand.pick(TEAMS)
    const gym = Math.round(week * vitality * rand.int(1, 3))
    const fixtures = rand.int(0, Math.min(8, week))
    const weekly = weeklyOf(rand, gym + fixtures, week)
    const dates = datesOf(rand, Math.min(3, fixtures), day, semesterStart)
    return {
      contacts: gym + fixtures,
      weekly,
      headline: `${team} · ${gym} gym check-ins`,
      stats: [stat('Team', team), stat('Fixtures played', String(fixtures)), stat('Gym check-ins', String(gym))],
      events: dates.map((at) => ({
        at,
        title: `${team} fixture`,
        detail: rand.pick(['Won against Enterprise Hostel.', 'Drew with Beacon Hall.', 'Lost narrowly in extra time.', 'Inter-faculty friendly.']),
      })),
      series: { label: 'Check-ins per week', unit: '', points: weekly },
      facts: [team],
    }
  },

  work_study: (rand, { student, day, semesterStart, week, workStudyHours, workStudyTarget }) => {
    if (!student.onFinancialAid) return quiet('Not on work-study')
    const unit = rand.pick(WORK_STUDY_UNITS)
    const weekly = weeklyOf(rand, workStudyHours, week)
    const stipend = Math.round((workStudyHours * 750) / 1000) * 1000
    const rating = (3.4 + rand.next() * 1.5).toFixed(1)
    const dates = datesOf(rand, 3, day, semesterStart)
    return {
      contacts: Math.round(workStudyHours / 4),
      weekly,
      headline: `${workStudyHours} of ${workStudyTarget} hours at the ${unit}`,
      stats: [
        stat('Placement', unit),
        stat('Hours', `${workStudyHours} of ${workStudyTarget}`, percentTone(workStudyHours / ((workStudyTarget * week) / 15), 0.9, 0.6)),
        stat('Stipend paid', naira(stipend)),
        stat('Supervisor rating', `${rating} / 5`, Number(rating) >= 4 ? 'good' : 'neutral'),
      ],
      events: dates.map((at) => ({ at, title: 'Shift logged', detail: `${rand.int(3, 6)} hours at the ${unit}.` })),
      series: { label: 'Hours per week', unit: 'h', points: weekly },
      facts: [unit],
    }
  },

  community_service: (rand, { day, semesterStart, week, serviceHours, serviceTarget }) => {
    if (serviceHours === 0) return { ...quiet('No service hours yet'), stats: [stat('Hours', `0 of ${serviceTarget}`, 'warn')] }
    const projects = rand.sample(SERVICE_PROJECTS, rand.int(1, 2))
    const dates = datesOf(rand, Math.min(3, Math.ceil(serviceHours / 6)), day, semesterStart)
    return {
      contacts: Math.ceil(serviceHours / 4),
      weekly: weeklyOf(rand, Math.ceil(serviceHours / 4), week),
      headline: `${serviceHours} of ${serviceTarget} service hours`,
      stats: [stat('Hours', `${serviceHours} of ${serviceTarget}`, percentTone(serviceHours / serviceTarget, 0.75, 0.35)), ...projects.map((project) => stat('Project', project))],
      events: dates.map((at) => ({ at, title: rand.pick(projects), detail: `${rand.int(3, 8)} hours verified by the project lead.` })),
      series: null,
      facts: projects,
    }
  },

  mentoring: (rand, { day, semesterStart, week, mentorSessions }) => {
    if (mentorSessions === 0 && rand.chance(0.5)) return quiet('Not matched with a mentor')
    const mentor = rand.pick(MENTORS)
    const dates = datesOf(rand, Math.max(1, Math.min(4, mentorSessions)), day, semesterStart)
    return {
      contacts: mentorSessions,
      weekly: weeklyOf(rand, mentorSessions, week),
      headline: `${mentor} · ${mentorSessions} sessions`,
      stats: [
        stat('Mentor', mentor),
        stat('Sessions', String(mentorSessions), mentorSessions >= 3 ? 'good' : mentorSessions === 0 ? 'warn' : 'neutral'),
        stat('Focus', rand.pick(['Career direction', 'Study habits', 'Leadership', 'Entrepreneurship', 'Confidence'])),
      ],
      events:
        mentorSessions === 0
          ? [{ at: dates[0], title: 'Matched with a mentor', detail: `${mentor} accepted the pairing. No session yet.` }]
          : dates.map((at) => ({ at, title: 'Mentor session', detail: `One-to-one with ${mentor}.` })),
      series: null,
      facts: [mentor],
    }
  },

  museum_arts: (rand, { day, semesterStart, week, vitality }) => {
    const visits = rand.chance(0.2 + vitality * 0.4) ? rand.int(1, 4) : 0
    if (visits === 0) return quiet('No museum visits this semester')
    const dates = datesOf(rand, visits, day, semesterStart)
    return {
      contacts: visits,
      weekly: weeklyOf(rand, visits, week),
      headline: `${visits} ${visits === 1 ? 'visit' : 'visits'} to the Yemisi Shyllon Museum`,
      stats: [stat('Visits', String(visits)), stat('Last visit', shortDate(dates[0]))],
      events: dates.map((at) => ({ at, title: rand.pick(MUSEUM_PROGRAMMES), detail: 'Signed in at the museum front desk.' })),
      series: null,
      facts: [],
    }
  },

  feedback_surveys: (rand, { day, semesterStart, week, vitality }) => {
    const sent = Math.max(1, Math.floor(week / 4))
    const answered = Math.min(sent, Math.round(sent * (0.2 + vitality * 0.8)))
    const pulse = Array.from({ length: Math.max(answered, 1) }, () => Math.round(Math.min(98, Math.max(18, vitality * 82 + rand.int(-10, 12)))))
    const dates = datesOf(rand, answered, day, semesterStart)
    return {
      contacts: answered,
      weekly: weeklyOf(rand, answered, week),
      headline: answered ? `Wellbeing pulse ${pulse[pulse.length - 1]} / 100` : 'No survey answered yet',
      stats: [
        stat('Answered', `${answered} of ${sent}`, percentTone(answered / sent, 0.7, 0.4)),
        stat('Latest pulse', answered ? `${pulse[pulse.length - 1]} / 100` : 'None', answered ? percentTone(pulse[pulse.length - 1], 65, 45) : 'neutral'),
      ],
      events: dates.map((at, i) => ({ at, title: 'Wellbeing pulse answered', detail: `Score ${pulse[pulse.length - 1 - i] ?? pulse[0]} out of 100.` })),
      series: answered > 1 ? { label: 'Wellbeing pulse', unit: '', points: pulse } : null,
      facts: [],
    }
  },

  careers: (rand, { careers, day, semesterStart, week }) => {
    const contacts = careers.mockInterviews + careers.employerEvents + (careers.cv === 'none' ? 0 : 1) + careers.applications
    const events: FeedEvent[] = []
    const dates = datesOf(rand, 4, day, semesterStart)
    if (careers.employer) {
      events.push({
        at: dates[0],
        title: careers.siwes === 'completed' ? 'SIWES completed' : 'SIWES placement confirmed',
        detail: `${careers.employer}. Logbook ${careers.siwes === 'completed' ? 'signed by the ITF supervisor' : 'issued'}.`,
      })
    }
    if (careers.cv !== 'none') events.push({ at: dates[1], title: 'CV updated', detail: CV_LABEL[careers.cv] })
    if (careers.mockInterviews > 0) events.push({ at: dates[2], title: 'Mock interview', detail: 'Panel feedback filed by Career Services.' })
    if (careers.employerEvents > 0) events.push({ at: dates[3], title: 'Employer talk attended', detail: `${rand.pick(ALL_EMPLOYERS)} on campus.` })
    return {
      contacts,
      weekly: weeklyOf(rand, contacts, week),
      headline: careers.employer ? `SIWES at ${careers.employer}` : `CV: ${CV_LABEL[careers.cv].toLowerCase()}`,
      stats: [
        stat('CV', CV_LABEL[careers.cv], careers.cv === 'ready' ? 'good' : careers.cv === 'none' ? 'warn' : 'neutral'),
        stat('SIWES', careers.employer ? `${SIWES_LABEL[careers.siwes]}: ${careers.employer}` : SIWES_LABEL[careers.siwes], careers.siwes === 'seeking' ? 'warn' : careers.siwes === 'not_due' ? 'neutral' : 'good'),
        stat('Applications', String(careers.applications)),
        stat('Offers', String(careers.offers), careers.offers > 0 ? 'good' : 'neutral'),
        stat('Mock interviews', String(careers.mockInterviews)),
        stat('LinkedIn', careers.linkedIn ? 'Complete' : 'Missing', careers.linkedIn ? 'good' : 'warn'),
      ],
      events: events.sort((a, b) => b.at - a.at),
      series: null,
      facts: careers.employer ? [careers.employer, `SIWES ${careers.employer}`] : [],
    }
  },
}
