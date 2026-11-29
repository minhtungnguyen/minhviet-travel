import { Search } from 'lucide-react'

/** Plain GET form: works without JavaScript, results are server-rendered. */
export function ArticleSearchForm({ action, defaultValue }: { action: string; defaultValue?: string }) {
  return (
    <form action={action} method="get" role="search" className="relative w-full sm:max-w-sm">
      <label htmlFor="content-search" className="sr-only">
        Tìm bài viết
      </label>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        id="content-search"
        name="q"
        type="search"
        defaultValue={defaultValue}
        maxLength={100}
        placeholder="Tìm bài viết, điểm đến…"
        className="h-11 w-full rounded-full border border-mv-border-soft bg-background pl-10 pr-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-mv-journey-blue focus-visible:ring-2 focus-visible:ring-mv-journey-blue/30"
      />
    </form>
  )
}
