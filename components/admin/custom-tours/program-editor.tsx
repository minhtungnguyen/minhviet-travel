'use client'

import { ProgramEditorShell, type ProgramEditorProps } from '@/components/admin/programs/program-editor'
import { ProgramFields } from '@/components/admin/custom-tours/program-fields'
import { publishProgramAction, removeProgramAction, saveProgramAction, setProgramVisibleAction } from '@/app/admin/tour-doan/actions'
import { SAMPLE_PROGRAMS_ADMIN_PATH, sampleProgramPath, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'

const ACTIONS = { save: saveProgramAction, publish: publishProgramAction, setVisible: setProgramVisibleAction, remove: removeProgramAction }

export function ProgramEditor(props: ProgramEditorProps<SampleProgram>) {
  return (
    <ProgramEditorShell
      {...props}
      listLabel="Tour đoàn thiết kế riêng"
      adminPath={SAMPLE_PROGRAMS_ADMIN_PATH}
      publicPath={sampleProgramPath}
      rules="Không ghi giá, tên công ty khách, ngày đi cụ thể, số hiệu chuyến bay hay tên khách sạn, nhà hàng đối tác. Giá chỉ điền ở ô Giá tham khảo."
      actions={ACTIONS}
      fields={(f) => <ProgramFields {...f} />}
    />
  )
}
