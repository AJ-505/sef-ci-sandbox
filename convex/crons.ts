import { cronJobs } from 'convex/server'
import { internal } from './_generated/api'

const crons = cronJobs()

crons.daily(
  'check that sources are still sending',
  { hourUTC: 5, minuteUTC: 30 },
  internal.housekeeping.daily,
  {},
)

crons.hourly(
  'close syncs that stopped without finishing',
  { minuteUTC: 10 },
  internal.housekeeping.sweepRuns,
  {},
)

crons.daily(
  'remove sessions that have expired',
  { hourUTC: 3, minuteUTC: 15 },
  internal.housekeeping.sweepSessions,
  {},
)

export default crons
