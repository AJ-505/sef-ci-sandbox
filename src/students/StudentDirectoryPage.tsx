import { useMemo, useState } from 'react'
import { Link, useSearch } from '@tanstack/react-router'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { MagnifyingGlass } from '@phosphor-icons/react'
import { SEVERITIES, STUDENT_STATUS_LABELS, STUDENT_STATUSES } from '@convex/constants'
import { api, convexQuery } from '@/lib/queries'
import { formatDecimal } from '@/lib/format'
import { PageBody, PageHeader } from '@/shell/AppShell'
import { Avatar, Badge, EmptyState, Panel, RiskBadge, Select, Skeleton, cx } from '@/design-system/ui'

const ANY = 'all'

export function StudentDirectoryPage() {
  const { data: facets } = useSuspenseQuery(convexQuery(api.analytics.facets, {}))
  const { data: summary } = useSuspenseQuery(convexQuery(api.analytics.directorySummary, {}))
  const { school: schoolParam } = useSearch({ from: '/students/' })

  const [search, setSearch] = useState('')
  const [school, setSchool] = useState(schoolParam ?? ANY)
  const [status, setStatus] = useState(ANY)
  const [riskLevel, setRiskLevel] = useState(ANY)

  const filters = useMemo(
    () => ({
      search: search.trim() || undefined,
      school: school === ANY ? undefined : school,
      status: status === ANY ? undefined : status,
      riskLevel: riskLevel === ANY ? undefined : riskLevel,
    }),
    [search, school, status, riskLevel],
  )

  const { data: students, isPending } = useQuery(convexQuery(api.analytics.studentDirectory, filters))

  const schoolOptions = [{ value: ANY, label: 'All schools' }, ...facets.schools.map((s) => ({ value: s, label: s }))]
  const statusOptions = [
    { value: ANY, label: 'Any status' },
    ...STUDENT_STATUSES.map((value) => ({ value, label: STUDENT_STATUS_LABELS[value] })),
  ]
  const riskOptions = [
    { value: ANY, label: 'Any risk' },
    ...SEVERITIES.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) })),
  ]

  return (
    <>
      <PageHeader
        title="Student directory"
        description={`${summary.low + summary.medium + summary.high + summary.critical} records across every touchpoint.`}
      />
      <PageBody className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <MagnifyingGlass size={15} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-faint" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, number or programme"
              aria-label="Search students"
              className="h-9 w-full rounded-md border border-border bg-panel pr-3 pl-8 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
          </div>
          <Select ariaLabel="Filter by school" value={school} onChange={setSchool} options={schoolOptions} className="h-9" />
          <Select ariaLabel="Filter by status" value={status} onChange={setStatus} options={statusOptions} className="h-9" />
          <Select ariaLabel="Filter by risk level" value={riskLevel} onChange={setRiskLevel} options={riskOptions} className="h-9" />
        </div>

        <div className="flex flex-wrap gap-2">
          {SEVERITIES.map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setRiskLevel(riskLevel === level ? ANY : level)}
              className={cx(
                'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors',
                riskLevel === level ? 'border-accent bg-accent-soft text-accent' : 'border-border bg-panel text-muted hover:text-ink',
              )}
            >
              <span className="size-2 rounded-full" style={{ background: `var(--risk-${level})` }} />
              <span className="capitalize">{level}</span>
              <span className="numeric font-medium text-ink">{summary[level]}</span>
            </button>
          ))}
        </div>

        <Panel>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[11px] tracking-wide text-muted uppercase">
                  <th className="px-4 py-2.5 font-medium">Student</th>
                  <th className="px-4 py-2.5 font-medium">School &amp; programme</th>
                  <th className="px-4 py-2.5 font-medium">Year</th>
                  <th className="px-4 py-2.5 text-right font-medium">GPA</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Risk</th>
                </tr>
              </thead>
              <tbody>
                {isPending
                  ? Array.from({ length: 8 }).map((_, index) => (
                      <tr key={index} className="border-b border-border">
                        <td colSpan={6} className="px-4 py-3">
                          <Skeleton className="h-5 w-full" />
                        </td>
                      </tr>
                    ))
                  : students?.map((student) => (
                      <tr key={student._id} className="border-b border-border last:border-0 hover:bg-panel-muted">
                        <td className="px-4 py-2.5">
                          <Link
                            to="/students/$studentId"
                            params={{ studentId: student._id }}
                            className="flex items-center gap-2.5"
                          >
                            <Avatar name={student.fullName} size={30} />
                            <span className="flex flex-col">
                              <span className="font-medium text-ink">{student.fullName}</span>
                              <span className="numeric text-[11px] text-muted">{student.studentNumber}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="flex flex-col">
                            <span className="text-ink-soft">{student.school}</span>
                            <span className="text-[11px] text-muted">{student.programme}</span>
                          </span>
                        </td>
                        <td className="numeric px-4 py-2.5 text-ink-soft">{student.yearOfStudy}</td>
                        <td className="numeric px-4 py-2.5 text-right text-ink-soft">{formatDecimal(student.gpa)}</td>
                        <td className="px-4 py-2.5">
                          <Badge tone={student.status === 'at_risk' ? 'accent' : 'neutral'}>
                            {STUDENT_STATUS_LABELS[student.status]}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5">
                          <RiskBadge level={student.riskLevel} />
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          {!isPending && students?.length === 0 ? (
            <div className="p-5">
              <EmptyState title="No students match these filters" description="Try clearing a filter or changing the search term." />
            </div>
          ) : null}
        </Panel>
      </PageBody>
    </>
  )
}
