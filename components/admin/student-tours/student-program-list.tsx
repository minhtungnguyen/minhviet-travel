'use client'

import Link from 'next/link'
import { ProgramTableList, type ProgramListRow } from '@/components/admin/programs/program-list'
import { loadStudentProgramsAction, moveStudentProgramAction, pinStudentProgramAction, removeStudentProgramAction, setStudentProgramVisibleAction } from '@/app/admin/tour-hoc-sinh/actions'
import { STUDENT_PROGRAMS_ADMIN_PATH, STUDENT_TONE_NAMES, STUDENT_TOURS_PATH, studentProgramPath } from '@/lib/student-tours/student-tours-content'

const ACTIONS = { loadBuiltIns: loadStudentProgramsAction, setVisible: setStudentProgramVisibleAction, pin: pinStudentProgramAction, move: moveStudentProgramAction, remove: removeStudentProgramAction }
const TONES = Object.entries(STUDENT_TONE_NAMES).map(([value, label]) => ({ value, label }))

export function StudentProgramList({ rows, levels, missingBuiltIns, canUpdate, canPublish, canImport }: {
  rows: ProgramListRow[]
  /** Cấp học from Nội dung trang, in the order of the website. */
  levels: { id: string; label: string }[]
  missingBuiltIns: number
  canUpdate: boolean
  canPublish: boolean
  canImport: boolean
}) {
  return (
    <ProgramTableList
      heading="Tour học sinh, sinh viên"
      rows={rows}
      groups={levels}
      filters={[
        { key: 'level', label: 'Cấp học', all: 'Mọi cấp học', options: levels.map((l) => ({ value: l.id, label: l.label })) },
        { key: 'tone', label: 'Mạch nội dung', all: 'Mọi mạch nội dung', options: TONES },
      ]}
      searchHint="Tìm theo tên, điểm đến, lớp, tên trường"
      clientLabel="Trường thật"
      missingBuiltIns={missingBuiltIns}
      pinLabels={{ pin: 'Hiện thành thẻ ảnh lớn', unpin: 'Bỏ thẻ ảnh lớn, chỉ hiện trong dòng chương trình khác' }}
      adminPath={STUDENT_PROGRAMS_ADMIN_PATH}
      webPath={STUDENT_TOURS_PATH}
      publicPath={studentProgramPath}
      trashKind="tour-hoc-sinh"
      importHref={canImport ? '/admin/nhap-ai?loai=student_tour' : undefined}
      actions={ACTIONS}
      canUpdate={canUpdate}
      canPublish={canPublish}
      footer={
        <>
          Đầu trang, các cấp học, hỏi đáp, biểu mẫu và các phần khác của trang:{' '}
          <Link href="/admin/noi-dung/tour-hoc-sinh-sinh-vien" className="text-mv-journey-blue hover:underline">Nội dung trang → Tour học sinh, sinh viên</Link>.
        </>
      }
    />
  )
}
