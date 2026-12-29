import Link from 'next/link'
import { Trash2 } from 'lucide-react'
import { trashHref, type TrashKind } from '@/lib/trash/kinds'

/** Shortcut from an Admin list to its own part of the shared trash. */
export function TrashLink({ kind }: { kind: TrashKind }) {
  return (
    <Link href={trashHref(kind)} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-3 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground">
      <Trash2 className="size-4" /> Thùng rác
    </Link>
  )
}
