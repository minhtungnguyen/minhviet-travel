import { ListPager } from '@/components/admin/list/list-pager'
import { ListStats } from '@/components/admin/list/list-stats'
import { ListToolbar, type ListSelect } from '@/components/admin/list/list-toolbar'
import { AddWorkItem, type WorkFormContext } from '@/components/admin/work-items/work-item-form'
import { WorkItemRow } from '@/components/admin/work-items/work-item-row'
import { listHref, pageOf } from '@/lib/admin-list/core'
import type { AssigneeNames } from '@/lib/leads/admin-leads'
import { filterWorkItems, sortWorkItems, WORK_KIND_LABEL, WORK_KINDS, WORK_PATH, workDue, workQuery, workStats, type WorkFilters, type WorkItem } from '@/lib/work-items/work-items'

type Props = WorkFormContext & {
  /** null: migration 0082 is not on the database yet. */
  items: WorkItem[] | null
  truncated: boolean
  filters: WorkFilters
  names: AssigneeNames
  now: Date
}

/** Admin → Lời hứa & việc cần làm (render only; data and permission check in app/admin/viec/page.tsx). */
export function WorkBoard({ items, truncated, filters, names, now, ...form }: Props) {
  const { me, assignees } = form
  const all = items ?? []
  const stats = workStats(all, me, now)
  const found = sortWorkItems(filterWorkItems(all, filters, me, now))
  const paged = pageOf(found, filters.page)
  const query = workQuery({ ...filters, page: paged.page })
  const only = (change: Record<string, string>) => listHref(WORK_PATH, {}, change)
  const plain = !filters.q && !filters.kind && !filters.status
  const selects: ListSelect[] = [
    { param: 'phu_trach', label: 'Phụ trách', allLabel: 'Mọi người phụ trách', options: [{ value: 'me', label: 'Tôi' }, { value: 'none', label: 'Chưa giao' }, ...assignees.filter((a) => a.id !== me).map((a) => ({ value: a.id, label: a.name }))] },
    { param: 'loai', label: 'Loại', allLabel: 'Mọi loại', options: WORK_KINDS.map((k) => ({ value: k, label: WORK_KIND_LABEL[k] })), pills: true },
    { param: 'han', label: 'Hạn', allLabel: 'Mọi hạn', options: [{ value: 'qua-han', label: 'Quá hạn' }, { value: 'hom-nay', label: 'Đến hạn hôm nay' }], pills: true, phoneOnly: true },
    { param: 'tt', label: 'Trạng thái', allLabel: 'Đang chờ làm', options: [{ value: 'xong', label: 'Đã xong' }, { value: 'bo', label: 'Đã bỏ' }], pills: true },
  ]

  return (
    <div className="max-w-5xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Lời hứa &amp; việc cần làm</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Hứa gì với khách thì ghi vào đây kèm hạn. Đến hạn, việc hiện ở “Việc của tôi” và nhóm Telegram được nhắc. Nhân viên kinh doanh chỉ thấy việc của mình và của khách mình phụ trách.
        </p>
      </div>
      {items === null ? (
        <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">Bảng việc chưa được bật trên cơ sở dữ liệu. Báo đội kỹ thuật chạy bước cập nhật 0082.</p>
      ) : (
        <>
          <ListStats
            stats={[
              { key: 'qua-han', label: 'Quá hạn', value: stats.overdue, href: only({ han: 'qua-han' }), active: plain && filters.due === 'qua-han' && !filters.assignee, warn: true },
              { key: 'hom-nay', label: 'Đến hạn hôm nay', value: stats.today, href: only({ han: 'hom-nay' }), active: plain && filters.due === 'hom-nay' && !filters.assignee },
              { key: 'me', label: 'Việc của tôi', value: stats.mine, href: only({ phu_trach: 'me' }), active: plain && !filters.due && filters.assignee === 'me' },
              { key: 'none', label: 'Chưa giao', value: stats.unassigned, href: only({ phu_trach: 'none' }), active: plain && !filters.due && filters.assignee === 'none', warn: true },
              { key: 'open', label: 'Tất cả đang chờ', value: stats.open, href: WORK_PATH, active: plain && !filters.due && !filters.assignee },
            ]}
          />
          <AddWorkItem {...form} />
          <ListToolbar basePath={WORK_PATH} query={query} placeholder="Tìm việc, câu gốc, tên khách, nhóm…" selects={selects} sheetTitle="Lọc việc" />
          {truncated && <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">Đang có hơn 1.000 việc chờ làm, chỉ hiện 1.000 việc hạn sớm nhất.</p>}
          {paged.total === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              {all.length === 0 ? 'Chưa có việc nào. Bấm “Ghi lời hứa hoặc việc” để thêm việc đầu tiên.' : 'Không có việc nào khớp bộ lọc.'}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {paged.rows.map((item) => (
                <WorkItemRow key={item.id} item={item} due={workDue(item, now)} names={names} {...form} />
              ))}
            </ul>
          )}
          <ListPager basePath={WORK_PATH} query={query} page={paged.page} pages={paged.pages} total={paged.total} noun="việc" />
        </>
      )}
    </div>
  )
}
