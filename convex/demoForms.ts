import type { FieldMapping, RawAnswer } from './classification'
import type { SignalDomain, SourceProvider, TouchpointKey } from './constants'

export interface DemoStudent {
  studentNumber: string
  fullName: string
  email: string
}

export interface DemoTemplate {
  key: string
  name: string
  provider: SourceProvider
  description: string
  touchpoint: TouchpointKey
  defaultDomain: SignalDomain
  formTitle: string
  formUrl: string
  fieldMapping: FieldMapping[]
  buildAnswers: (student: DemoStudent, random: () => number) => RawAnswer[]
}

function pick<T>(random: () => number, values: T[]): T {
  return values[Math.floor(random() * values.length)]
}

function severityBand(random: () => number): 'low' | 'medium' | 'high' | 'critical' {
  const roll = random()
  if (roll < 0.58) return 'low'
  if (roll < 0.8) return 'medium'
  if (roll < 0.93) return 'high'
  return 'critical'
}

function scaleFor(random: () => number, inverted: boolean): string {
  const band = severityBand(random)
  const value = inverted
    ? { low: '2', medium: '3', high: '4', critical: '5' }[band]
    : { low: '5', medium: '3', high: '2', critical: '1' }[band]
  return value
}

const WELLBEING_NARRATIVE: Record<string, string[]> = {
  critical: [
    'I have been having thoughts of self-harm and I do not feel safe.',
    'I am struggling with abuse at home and cannot cope on my own.',
    'I have been thinking about ending my life and I need help today.',
    'I do not feel safe going back to my room and I have nowhere else to stay.',
  ],
  high: [
    'I feel depressed and anxious most days and I cannot cope with the workload.',
    'My anxiety is overwhelming and I barely sleep.',
    'I cannot sleep and my panic attacks are getting worse every week.',
    'I am falling behind because I cannot concentrate and I cry most days.',
  ],
  medium: [
    'I am stressed about the workload and feel lonely on campus.',
    'I have low mood and find it hard to stay motivated.',
    'I am homesick and it is hard to make friends here.',
    'I worry about my grades all the time and it is wearing me down.',
  ],
  low: [
    'I am doing fine this semester and settling into campus life.',
    'Classes are going well and I feel supported.',
    'I have settled in well and my study routine is working.',
    'I feel better than last semester and I know where to get help.',
  ],
}

const FINANCIAL_NARRATIVE: Record<string, string[]> = {
  critical: [
    'My family cannot pay the fees and I have no money for food.',
    'I may be evicted from my accommodation because of unpaid rent.',
    'I have not eaten properly for a week because I have no money left.',
    'The fees are unpaid and I have been told I cannot sit the examinations.',
  ],
  high: [
    'I cannot afford my transport and I am in debt.',
    'I am the only one paying my way and I cannot pay the tuition.',
    'I cannot buy the textbooks and my laptop has stopped working.',
    'I owe the hostel and the money for transport is gone.',
  ],
  medium: [
    'I need help with school fees and would like to apply for a scholarship.',
    'I want to apply for financial aid or a work-study placement.',
    'I need help with the balance on my fees before registration closes.',
    'I would like a work-study place to cover my daily costs.',
  ],
  low: [
    'I have a payment plan in place and it is manageable.',
    'My bursary covered the fees this semester.',
    'I paid the fees in instalments and I am on track.',
    'My family support covers what I need this semester.',
  ],
}

const RESIDENCE_NARRATIVE: Record<string, string[]> = {
  critical: [
    'There is no water in the hostel and it is a health risk.',
    'We had a break-in and the room is unsafe.',
    'The ceiling is falling in and we have been moved out of the room.',
    'There is no water and no power, and the hall is unsafe at night.',
  ],
  high: [
    'There is no electricity in the hostel and the flood damaged my things.',
    'The room is unsafe and the security guard is never on duty.',
    'The generator has been down for two weeks and I cannot study.',
    'My roommate threatens me and I do not feel safe in the room.',
  ],
  medium: [
    'The maintenance team has not fixed a leaking pipe and there is a bad noise at night.',
    'My roommate conflict has escalated and I need a room allocation change.',
    'The tap in the bathroom has been leaking for a month.',
    'The noise from the common room makes it impossible to sleep.',
  ],
  low: [
    'The hostel is clean and the facilities are working well.',
    'No issues to report from my room.',
    'The hall is quiet and everything is in order.',
    'Maintenance fixed the light quickly and I have no complaints.',
  ],
}

const WORKSTUDY_NARRATIVE: Record<string, string[]> = {
  critical: [
    'I worked every night this week and I am falling behind in my courses.',
    'The hours are far beyond what I agreed and I cannot keep up with classes.',
  ],
  high: [
    'The shift ran late most nights and my grades are slipping.',
    'I am covering another student shift as well as my own.',
  ],
  medium: [
    'The hours were longer than usual but the work was manageable.',
    'A busy week, and my supervisor was fair about the timetable.',
  ],
  low: [
    'Quiet week at the desk and I kept up with my reading.',
    'Normal hours and the work went well.',
  ],
}

const FINANCIAL_SCALE: Record<string, string> = {
  critical: 'No, and I have no support at all',
  high: 'No, I am struggling',
  medium: 'Sometimes, it is difficult',
  low: 'Yes, I am able to meet them',
}

export const DEMO_TEMPLATES: DemoTemplate[] = [
  {
    key: 'welfare-checkin',
    name: 'Student Welfare Check-in',
    provider: 'microsoft_forms',
    description: 'Monthly welfare check run by Student Affairs for every registered student.',
    touchpoint: 'student_affairs',
    defaultDomain: 'support',
    formTitle: 'Student Welfare Check-in',
    formUrl: 'https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=welfare-checkin',
    fieldMapping: [
      { question: 'Student ID', field: 'studentNumber' },
      { question: 'Full name', field: 'name' },
      { question: 'What is worrying you most right now?', field: 'narrative' },
    ],
    buildAnswers: (student, random) => {
      const band = severityBand(random)
      return [
        { question: 'Student ID', answer: student.studentNumber },
        { question: 'Full name', answer: student.fullName },
        { question: 'Over the last month, how often have you felt stressed?', answer: scaleFor(random, true) },
        { question: 'What is worrying you most right now?', answer: pick(random, WELLBEING_NARRATIVE[band]) },
      ]
    },
  },
  {
    key: 'wellbeing-pulse',
    name: 'ISS Wellbeing Pulse',
    provider: 'microsoft_forms',
    description: 'Short fortnightly wellbeing pulse run by the ISS office.',
    touchpoint: 'guidance_counselling',
    defaultDomain: 'wellbeing',
    formTitle: 'ISS Wellbeing Pulse',
    formUrl: 'https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=wellbeing-pulse',
    fieldMapping: [
      { question: 'Student number', field: 'studentNumber' },
      { question: 'Email address', field: 'email' },
      { question: 'What would help you most right now?', field: 'narrative' },
    ],
    buildAnswers: (student, random) => {
      const band = severityBand(random)
      return [
        { question: 'Student number', answer: student.studentNumber },
        { question: 'Email address', answer: student.email },
        { question: 'Over the last two weeks, how often have you felt low or hopeless?', answer: scaleFor(random, true) },
        { question: 'What would help you most right now?', answer: pick(random, WELLBEING_NARRATIVE[band]) },
      ]
    },
  },
  {
    key: 'hostel-report',
    name: 'Hostel Maintenance Report',
    provider: 'microsoft_forms',
    description: 'Residence Life issue log raised by students from their hostel.',
    touchpoint: 'residence_life',
    defaultDomain: 'residence',
    formTitle: 'Hostel Maintenance Report',
    formUrl: 'https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=hostel-report',
    fieldMapping: [
      { question: 'Student ID', field: 'studentNumber' },
      { question: 'Describe the issue you are facing', field: 'narrative' },
    ],
    buildAnswers: (student, random) => {
      const band = severityBand(random)
      return [
        { question: 'Student ID', answer: student.studentNumber },
        { question: 'Which hostel do you stay in?', answer: pick(random, ['St Augustine Hall', 'St Monica Hall', 'St Paul Hall']) },
        { question: 'Describe the issue you are facing', answer: pick(random, RESIDENCE_NARRATIVE[band]) },
      ]
    },
  },
  {
    key: 'financial-aid',
    name: 'Financial Aid Application',
    provider: 'microsoft_forms',
    description: 'Financial hardship and aid request form from Student Affairs.',
    touchpoint: 'student_affairs',
    defaultDomain: 'financial',
    formTitle: 'Financial Aid Application',
    formUrl: 'https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=financial-aid',
    fieldMapping: [
      { question: 'Student number', field: 'studentNumber' },
      { question: 'Tell us about your financial situation', field: 'narrative' },
    ],
    buildAnswers: (student, random) => {
      const band = severityBand(random)
      return [
        { question: 'Student number', answer: student.studentNumber },
        { question: 'Are you able to meet your financial obligations this semester?', answer: FINANCIAL_SCALE[band] },
        { question: 'Tell us about your financial situation', answer: pick(random, FINANCIAL_NARRATIVE[band]) },
      ]
    },
  },
  {
    key: 'experience-survey',
    name: 'Student Experience Survey',
    provider: 'microsoft_forms',
    description: 'Termly institutional experience survey from the feedback office.',
    touchpoint: 'feedback_surveys',
    defaultDomain: 'engagement',
    formTitle: 'Student Experience Survey',
    formUrl: 'https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=experience-survey',
    fieldMapping: [
      { question: 'Matric number', field: 'studentNumber' },
      { question: 'What should the university improve?', field: 'narrative' },
    ],
    buildAnswers: (student, random) => {
      const band = severityBand(random)
      return [
        { question: 'Matric number', answer: student.studentNumber },
        { question: 'How satisfied are you with your overall student experience?', answer: scaleFor(random, false) },
        { question: 'What should the university improve?', answer: pick(random, WELLBEING_NARRATIVE[band]) },
      ]
    },
  },
  {
    key: 'workstudy-hours',
    name: 'Work-Study Timesheet',
    provider: 'power_automate',
    description: 'Weekly hours pushed in by a Power Automate flow when a supervisor closes the timesheet.',
    touchpoint: 'work_study',
    defaultDomain: 'engagement',
    formTitle: 'Work-Study Timesheet',
    formUrl: 'https://make.powerautomate.com/flows/workstudy-timesheet',
    fieldMapping: [
      { question: 'Student number', field: 'studentNumber' },
      { question: 'How did the week go?', field: 'narrative' },
    ],
    buildAnswers: (student, random) => {
      const band = severityBand(random)
      return [
        { question: 'Student number', answer: student.studentNumber },
        { question: 'Hours worked this week', answer: String(2 + Math.floor(random() * 14)) },
        { question: 'How did the week go?', answer: pick(random, WORKSTUDY_NARRATIVE[band]) },
      ]
    },
  },
]

export function findTemplate(key: string): DemoTemplate | undefined {
  return DEMO_TEMPLATES.find((template) => template.key === key)
}

export function buildDemoResponses(
  template: DemoTemplate,
  students: DemoStudent[],
  count: number,
  seed: number,
): Array<{ externalId: string; submittedAt: number; answers: RawAnswer[]; responderName: string; responderEmail?: string }> {
  const now = Date.now()
  const responses: Array<{ externalId: string; submittedAt: number; answers: RawAnswer[]; responderName: string; responderEmail?: string }> = []
  if (students.length === 0) return responses
  for (let i = 0; i < count; i++) {
    let state = (seed + i * 2654435761) >>> 0
    const random = () => {
      state = (state + 0x6d2b79f5) >>> 0
      let t = state
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const student = students[(i * 7 + seed) % students.length]
    const answers = template.buildAnswers(student, random)
    const numberQuestion = template.fieldMapping.find((entry) => entry.field === 'studentNumber')?.question
    const mistyped = Boolean(numberQuestion) && random() < 0.08
    if (mistyped && numberQuestion) {
      const index = answers.findIndex((entry) => entry.question === numberQuestion)
      if (index >= 0) answers[index] = { ...answers[index], answer: `${answers[index].answer}X` }
    }
    responses.push({
      externalId: `${template.key}-${seed}-${i}`,
      submittedAt: now - Math.floor(random() * 45 * 86_400_000),
      answers,
      responderName: student.fullName,
      responderEmail: mistyped ? undefined : student.email,
    })
  }
  return responses
}
