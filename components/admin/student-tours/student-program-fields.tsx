'use client'

import type { ProgramFieldsProps } from '@/components/admin/programs/program-editor'
import { SchemaField } from '@/components/admin/content-editor/schema-form'
import { studentProgramSchema, type StudentProgram, type StudentProgramContent } from '@/lib/student-tours/student-tours-content'
import { cn } from '@/lib/utils'

export type LevelOption = { id: string; label: string }
type Field = Exclude<keyof StudentProgramContent, 'level'>
type Group = { id: string; title: string; hint?: string; columns?: boolean; fields: [Field, string][] }

const GROUPS: Group[] = [
  {
    id: 'thong-tin', title: 'Thông tin chung', columns: true,
    fields: [
      ['title', 'Tên chương trình'], ['subtitle', 'Dòng phụ dưới tên'], ['grades', 'Lớp phù hợp, vd: Lớp 6 – 9'],
      ['duration', 'Thời lượng, vd: 1 ngày, 2 ngày 1 đêm'], ['route', 'Tuyến điểm, vd: Hải Phòng – Ninh Bình'], ['tone', 'Mạch nội dung chính (màu viền thẻ)'],
    ],
  },
  { id: 'gioi-thieu', title: 'Giới thiệu và nhãn', fields: [['summary', 'Đoạn giới thiệu'], ['tags', 'Nhãn trên thẻ']] },
  { id: 'bai-hoc', title: 'Mục tiêu bài học và điểm nhấn', fields: [['goals', 'Mục tiêu bài học (tối đa 8)'], ['highlights', 'Điểm nhấn (tối đa 8)']] },
  { id: 'anh', title: 'Ảnh và tờ giới thiệu', hint: 'Ảnh chụp đúng đoàn thật thì chọn "Ảnh đoàn thật", không lộ tên trường trên ảnh. Các ảnh khác chọn "Ảnh minh họa", web tự gắn nhãn.', fields: [['coverKind', 'Loại ảnh bìa'], ['cover', 'Ảnh bìa'], ['gallery', 'Ảnh trong trang chi tiết'], ['posterUrl', 'Tờ giới thiệu để nhà trường tải về: đường dẫn ảnh hoặc PDF (để trống = ẩn nút)']] },
  { id: 'lich-trinh', title: 'Lịch trình', hint: 'Đi từ 2 ngày: ghi "N1 · 06:30", "N2 · 08:00" ở ô Giờ, web tự tách thành từng ngày.', fields: [['schedule', 'Hoạt động']] },
  { id: 'dich-vu', title: 'Dịch vụ', fields: [['services', 'Dịch vụ kèm theo (tối đa 12)']] },
]
const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground disabled:opacity-60'

/** Every box of a student programme: used by Tour học sinh, sinh viên and by the review page of AI Import (`review`: no photos). */
export function StudentProgramFields({ value, onChange, errors, readOnly, clientName, onClientName, levels, review = false, idPrefix = '' }: ProgramFieldsProps<StudentProgram> & {
  levels: LevelOption[]
  review?: boolean
  /** Keeps section links apart when several programmes are on one page. */
  idPrefix?: string
}) {
  const groups = review ? GROUPS.filter((g) => g.id !== 'anh') : GROUPS
  const change = (field: Field, next: unknown) => {
    if (field !== 'cover') return onChange(field, next)
    const cover = (next as StudentProgram['cover'] | undefined) ?? { src: '', alt: 'Ảnh chương trình' }
    onChange('cover', cover)
    // A picture never goes on the web as a real group's photo unless someone says so.
    if (cover.src && value.coverKind === 'none') onChange('coverKind', 'illustration')
    if (!cover.src && value.coverKind !== 'none') onChange('coverKind', 'none')
  }
  return (
    <>
      <nav aria-label="Các phần của chương trình" className="flex flex-wrap gap-2">
        {groups.map((g) => (
          <a key={g.id} href={`#${idPrefix}${g.id}`} className="rounded-full border border-border bg-card px-3 py-1.5 text-sm text-foreground hover:bg-secondary">{g.title}</a>
        ))}
      </nav>

      {groups.map((g) => (
        <section key={g.id} id={`${idPrefix}${g.id}`} className="scroll-mt-20 rounded-xl border border-border bg-card p-4 sm:p-5">
          <h2 className="font-display text-lg font-semibold text-foreground">{g.title}</h2>
          {g.hint && <p className="mt-0.5 text-sm text-muted-foreground">{g.hint}</p>}
          <div className={cn('mt-4 space-y-4', g.columns && 'grid gap-4 space-y-0 sm:grid-cols-2')}>
            {g.id === 'thong-tin' && (
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-foreground">Cấp học</span>
                <select className={INPUT} disabled={readOnly} value={value.level} onChange={(e) => onChange('level', e.target.value)}>
                  {!levels.some((l) => l.id === value.level) && <option value={value.level}>{value.level ? `${value.level} (cấp học đang tắt)` : 'Chọn cấp học'}</option>}
                  {levels.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                </select>
                {errors.get('level') && <span className="mt-1 block text-xs text-destructive">Chọn cấp học.</span>}
              </label>
            )}
            {g.fields.map(([field, label]) => (
              <SchemaField key={field} schema={studentProgramSchema.shape[field]} value={value[field]} onChange={(v) => change(field, v)} path={[field]} label={label} errors={errors} readOnly={readOnly} />
            ))}
          </div>
          {g.id === 'thong-tin' && (
            <label className="mt-4 block rounded-lg border border-dashed border-border bg-secondary/40 p-3 text-sm font-medium text-foreground">
              <span className="mb-1.5 block">Trường, đoàn thật (chỉ nội bộ xem, không bao giờ lên web)</span>
              <input className={INPUT} maxLength={200} disabled={readOnly} placeholder="vd tên trường, ngày đi" value={clientName} onChange={(e) => onClientName(e.target.value)} />
            </label>
          )}
        </section>
      ))}
    </>
  )
}
