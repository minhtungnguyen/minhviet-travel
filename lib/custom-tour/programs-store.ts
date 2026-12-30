import { programContentSchema, type ProgramContent, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'
import { programTable } from '@/lib/programs/program-table'

/** Rows of `custom_tour_programs` (migration 0078). How a row works: lib/programs/program-table.ts. */
export const customTourPrograms = programTable<SampleProgram, ProgramContent>({
  table: 'custom_tour_programs',
  contentSchema: programContentSchema,
  toProgram: (content, row) => ({ ...content, slug: row.slug, show: row.visible, featured: row.featured }),
})

export const PROGRAMS_TABLE = customTourPrograms.table
export const contentOf = customTourPrograms.contentOf
export const createProgramDraft = customTourPrograms.createDraft

export const LOAD_BUILT_INS_FIRST = 'Hãy bấm "Nạp chương trình có sẵn" ở trang Tour đoàn thiết kế riêng trước, rồi mới thêm chương trình mới.'
