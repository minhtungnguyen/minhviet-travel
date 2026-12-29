'use client'

import Link from 'next/link'
import { ProgramTableList, type ProgramListRow } from '@/components/admin/programs/program-list'
import { loadBuiltInProgramsAction, moveProgramAction, pinProgramAction, removeProgramAction, setProgramVisibleAction } from '@/app/admin/tour-doan/actions'
import { SAMPLE_PROGRAM_AUDIENCES, SAMPLE_PROGRAM_REGIONS, SAMPLE_PROGRAMS_ADMIN_PATH, SAMPLE_PROGRAMS_PATH, sampleProgramPath } from '@/lib/custom-tour/sample-programs-content'

const FILTERS = [
  { key: 'region', label: 'Vùng', all: 'Mọi vùng', options: SAMPLE_PROGRAM_REGIONS.map((r) => ({ value: r, label: r })) },
  { key: 'audience', label: 'Nhóm khách', all: 'Mọi nhóm khách', options: SAMPLE_PROGRAM_AUDIENCES.map((a) => ({ value: a, label: a })) },
]
const ACTIONS = { loadBuiltIns: loadBuiltInProgramsAction, setVisible: setProgramVisibleAction, pin: pinProgramAction, move: moveProgramAction, remove: removeProgramAction }

export function ProgramList({ rows, priced, missingBuiltIns, pinnedMode, canUpdate, canPublish, canImport }: {
  rows: ProgramListRow[]
  /** How many have a reference price. */
  priced: number
  missingBuiltIns: number
  /** "Mẫu hành trình" picks pinned programmes; in random mode the pin has no effect, so it is not shown. */
  pinnedMode: boolean
  canUpdate: boolean
  canPublish: boolean
  canImport: boolean
}) {
  return (
    <ProgramTableList
      heading="Tour đoàn thiết kế riêng"
      intro={`${priced} đã điền giá tham khảo`}
      rows={rows}
      filters={FILTERS}
      searchHint="Tìm theo tên, điểm đến, tên khách"
      clientLabel="Khách thật"
      missingBuiltIns={missingBuiltIns}
      pinLabels={pinnedMode ? { pin: 'Ghim lên trang Tour thiết kế', unpin: 'Bỏ ghim khỏi trang Tour thiết kế' } : undefined}
      adminPath={SAMPLE_PROGRAMS_ADMIN_PATH}
      webPath={SAMPLE_PROGRAMS_PATH}
      publicPath={sampleProgramPath}
      importHref={canImport ? '/admin/nhap-ai?loai=custom_tour' : undefined}
      trashKind="tour-doan"
      actions={ACTIONS}
      canUpdate={canUpdate}
      canPublish={canPublish}
      footer={
        <>
          Tiêu đề, bộ lọc, biểu mẫu của trang danh sách và cách chọn &quot;Mẫu hành trình&quot;:{' '}
          <Link href="/admin/noi-dung/chuong-trinh-mau" className="text-mv-journey-blue hover:underline">Nội dung trang → Chương trình mẫu tour đoàn</Link>.
        </>
      }
    />
  )
}
