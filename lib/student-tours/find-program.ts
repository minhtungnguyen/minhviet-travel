import type { StudentToursContent } from '@/lib/student-tours/student-tours-content'

/** Chương trình đang hiện theo slug, kèm chặng của nó; null nếu tắt, không có hoặc chặng bị tắt. */
export function findStudentProgram(c: StudentToursContent, slug: string) {
  const program = c.programs.items.find((p) => p.slug === slug && p.published)
  if (!program) return null
  const level = c.levels.items.find((l) => l.id === program.level && l.enabled)
  if (!level) return null
  return { program, level }
}
