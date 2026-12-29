import type { AiImportItem } from '@/lib/ai-import/item-model'
import type { AiImportJob } from '@/lib/ai-import/job-model'

/**
 * The two kinds of sample programme AI Import writes: Tour thiết kế riêng
 * (0079) and Tour học sinh (0081). One review page and one set of actions serve
 * both; what differs is listed here and, for the server, in program-actions.ts.
 */
export type ProgramProduct = 'custom_tour' | 'student_tour'
export const isProgramProduct = (type: string): type is ProgramProduct => type === 'custom_tour' || type === 'student_tour'

export const PROGRAM_KINDS = {
  custom_tour: {
    sql: 'SQL 0079',
    targetColumn: 'target_program_id',
    adminPath: '/admin/tour-doan',
    adminName: 'Tour đoàn thiết kế riêng',
    next: 'thêm ảnh và giá tham khảo rồi bấm Đăng',
    nextLink: 'Thêm ảnh, giá tham khảo và đăng',
    hiddenLabel: 'Tên khách, đối tác cần ẩn (cách nhau bằng dấu phẩy)',
  },
  student_tour: {
    sql: 'SQL 0081',
    targetColumn: 'target_student_program_id',
    adminPath: '/admin/tour-hoc-sinh',
    adminName: 'Tour học sinh, sinh viên',
    next: 'thêm ảnh rồi bấm Đăng',
    nextLink: 'Thêm ảnh và đăng',
    hiddenLabel: 'Tên trường, giáo viên, đối tác cần ẩn (cách nhau bằng dấu phẩy)',
  },
} as const

export const programTarget = (product: ProgramProduct, item: AiImportItem) => (product === 'student_tour' ? item.targetStudentProgramId : item.targetProgramId)
export const programChecksOf = (job: AiImportJob) => (job.productType === 'student_tour' ? job.studentChecks : job.programChecks)
export const programExtractionOf = (job: AiImportJob) => (job.productType === 'student_tour' ? job.studentExtraction : job.programExtraction)
