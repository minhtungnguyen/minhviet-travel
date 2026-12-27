import { categoryName, categoryTone, type SupplierCategory } from '@/lib/suppliers/groups'
import { cn } from '@/lib/utils'

/** Colored tags of supplier groups. */
export function GroupTags({ keys, categories, empty = 'Chưa phân nhóm' }: { keys: string[]; categories: SupplierCategory[]; empty?: string }) {
  if (keys.length === 0) return <span className="text-xs font-semibold text-amber-700">{empty}</span>
  return (
    <span className="flex flex-wrap gap-1">
      {keys.map((key) => (
        <span key={key} className={cn('whitespace-nowrap rounded-full px-2 py-0.5 text-xs', categoryTone(key))}>
          {categoryName(categories, key)}
        </span>
      ))}
    </span>
  )
}
