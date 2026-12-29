'use client'

import { ProgramEditorShell, type ProgramEditorProps } from '@/components/admin/programs/program-editor'
import { StudentProgramFields, type LevelOption } from '@/components/admin/student-tours/student-program-fields'
import { publishStudentProgramAction, removeStudentProgramAction, saveStudentProgramAction, setStudentProgramVisibleAction } from '@/app/admin/tour-hoc-sinh/actions'
import { STUDENT_PROGRAMS_ADMIN_PATH, studentProgramPath, type StudentProgram } from '@/lib/student-tours/student-tours-content'

const ACTIONS = { save: saveStudentProgramAction, publish: publishStudentProgramAction, setVisible: setStudentProgramVisibleAction, remove: removeStudentProgramAction }

export function StudentProgramEditor({ levels, ...props }: ProgramEditorProps<StudentProgram> & { levels: LevelOption[] }) {
  return (
    <ProgramEditorShell
      {...props}
      listLabel="Tour học sinh, sinh viên"
      adminPath={STUDENT_PROGRAMS_ADMIN_PATH}
      publicPath={studentProgramPath}
      rules="Không ghi giá (web ghi “Báo giá theo đoàn”), tên trường, tên lớp, tên giáo viên, ngày đi cụ thể, hay câu chưa có căn cứ như “an toàn tuyệt đối”."
      actions={ACTIONS}
      fields={(f) => <StudentProgramFields {...f} levels={levels} />}
    />
  )
}
