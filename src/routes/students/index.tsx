import { createFileRoute } from '@tanstack/react-router'
import { StudentDirectoryPage } from '@/students/StudentDirectoryPage'

export const Route = createFileRoute('/students/')({
  validateSearch: (search: Record<string, unknown>): { school?: string } => ({
    school: typeof search.school === 'string' ? search.school : undefined,
  }),
  component: StudentDirectoryPage,
})
