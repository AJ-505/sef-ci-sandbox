import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const BASE = process.env.BASE_URL ?? 'http://localhost:3000'
const OUT = process.env.OUT_DIR ?? '/tmp/sef-shots'
const EXECUTABLE =
  process.env.CHROME_PATH ?? `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell`

const ROUTES = [
  { path: '/', name: 'overview', expect: 'Executive overview' },
  { path: '/students', name: 'students', expect: 'Student directory' },
  { path: '/alerts', name: 'alerts', expect: 'Early intervention' },
  { path: '/support', name: 'support', expect: 'Student support actions' },
  { path: '/touchpoints', name: 'touchpoints', expect: 'Student touchpoints' },
  { path: '/schools', name: 'schools', expect: 'Faculty and departmental view' },
  { path: '/analytics', name: 'analytics', expect: 'Analytics and dashboards' },
]

const problems = []

function attachListeners(page, label) {
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`[${label}] console: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`[${label}] pageerror: ${error.message}`))
  page.on('requestfailed', (request) => {
    const url = request.url()
    if (url.includes('/__tsd') || url.includes('favicon')) return
    problems.push(`[${label}] requestfailed: ${url} ${request.failure()?.errorText ?? ''}`)
  })
}

async function run() {
  await mkdir(OUT, { recursive: true })
  const browser = await chromium.launch({ executablePath: EXECUTABLE })
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  attachListeners(page, 'main')

  for (const route of ROUTES) {
    const label = route.name
    await page.goto(`${BASE}${route.path}`, { waitUntil: 'networkidle', timeout: 30_000 })
    await page.waitForSelector(`text=${route.expect}`, { timeout: 20_000 })
    await page.waitForTimeout(900)
    const body = await page.textContent('body')
    const numbers = (body.match(/\d[\d,.]*/g) ?? []).length
    await page.screenshot({ path: `${OUT}/${label}.png`, fullPage: true })
    console.log(`${route.path.padEnd(12)} ok  headings found, ${numbers} numeric tokens`)
  }

  const studentLink = await page.evaluate(() => {
    const anchor = document.querySelector('a[href^="/students/"]')
    return anchor?.getAttribute('href') ?? null
  })

  await page.goto(`${BASE}/students`, { waitUntil: 'networkidle' })
  await page.waitForSelector('text=Student directory')
  const href = await page.evaluate(() => document.querySelector('a[href^="/students/"]')?.getAttribute('href') ?? null)
  if (href) {
    await page.goto(`${BASE}${href}`, { waitUntil: 'networkidle', timeout: 30_000 })
    await page.waitForSelector('text=Experience timeline', { timeout: 20_000 })
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${OUT}/student-profile.png`, fullPage: true })
    console.log(`${href.padEnd(12)} ok  profile rendered`)
  } else {
    problems.push('could not find a student link on the directory page')
  }

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.waitForSelector('text=Executive overview')
  await page.evaluate(() => {
    localStorage.setItem('sef-theme', 'dark')
    document.documentElement.classList.add('dark')
    document.documentElement.dataset.theme = 'dark'
  })
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/overview-dark.png`, fullPage: true })
  console.log('dark mode   ok  overview re-rendered')

  await browser.close()

  if (problems.length) {
    console.log(`\n${problems.length} problem(s):`)
    for (const problem of problems) console.log(`  ${problem}`)
    process.exitCode = 1
  } else {
    console.log('\nno console errors, page errors or failed requests')
  }
}

run().catch((error) => {
  console.error('verification failed:', error.message)
  process.exit(1)
})
