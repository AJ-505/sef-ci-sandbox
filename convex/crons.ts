import { cronJobs } from 'convex/server'
import { internal } from './_generated/api'

const crons = cronJobs()

crons.daily(
  'check that sources are still sending',
  { hourUTC: 5, minuteUTC: 30 },
  internal.housekeeping.daily,
  {},
)

export default crons
