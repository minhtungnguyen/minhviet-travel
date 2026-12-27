'use client'

import { useId, useMemo, useRef, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { findCountry, searchCountries, type SharedCountry } from '@/lib/countries/model'
import { cn } from '@/lib/utils'

const MAX_RESULTS = 8

/**
 * Pick countries from the shared list (Admin → Danh mục nước). The value is the
 * shared Vietnamese names, in order: the first one is the main country. A name
 * that is not on the list is kept and flagged, never dropped.
 */
export function CountryPicker({
  label,
  countries,
  value,
  onChange,
  disabled = false,
  hint = 'Chọn từ danh sách, gõ không dấu cũng được. Nước đầu tiên là nước chính.',
  placeholder = 'Gõ tên nước, vd nhat',
}: {
  label: string
  countries: SharedCountry[]
  value: string[]
  onChange: (names: string[]) => void
  disabled?: boolean
  hint?: string
  placeholder?: string
}) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const chosen = value.map((name) => ({ name, country: findCountry(countries, name) }))
  const results = useMemo(() => {
    const taken = new Set(value.map((name) => findCountry(countries, name)?.code))
    return searchCountries(countries.filter((c) => c.active && !taken.has(c.code)), query).slice(0, MAX_RESULTS)
  }, [countries, query, value])
  const showList = open && !disabled && query.trim() !== ''

  function add(country: SharedCountry) {
    onChange([...value, country.name])
    setQuery('')
    setActive(0)
    inputRef.current?.focus()
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      // Never submit the tour form from the search box.
      e.preventDefault()
      if (showList && results[active]) add(results[active])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Escape') {
      setOpen(false)
    } else if (e.key === 'Backspace' && query === '' && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  const unknown = chosen.filter((c) => !c.country)
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <div
          className={cn(
            'flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-border bg-background px-2 py-1.5 focus-within:border-primary',
            disabled && 'opacity-70',
          )}
        >
          {chosen.map(({ name, country }, i) => (
            <span
              key={name}
              className={cn(
                'inline-flex items-center gap-1 rounded-md py-0.5 pl-2 pr-1 text-sm',
                country ? 'bg-primary/10 text-foreground' : 'bg-amber-100 text-amber-900',
              )}
            >
              {country ? country.name : name}
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Bỏ ${name}`}
                  onClick={() => onChange(value.filter((_, x) => x !== i))}
                  className="rounded p-1 hover:bg-black/10"
                >
                  <X className="size-3" />
                </button>
              )}
            </span>
          ))}
          <input
            ref={inputRef}
            id={id}
            role="combobox"
            aria-expanded={showList}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={showList && results[active] ? `${id}-${results[active].code}` : undefined}
            autoComplete="off"
            className="h-7 min-w-24 flex-1 bg-transparent px-1 text-sm outline-none"
            placeholder={value.length ? 'Thêm...' : placeholder}
            value={query}
            disabled={disabled}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
          />
        </div>
        {showList && (
          <ul id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 min-w-56 overflow-auto rounded-lg border border-border bg-card p-1 shadow-lg">
            {results.map((c, i) => (
              <li
                key={c.code}
                id={`${id}-${c.code}`}
                role="option"
                aria-selected={i === active}
                // mousedown, so the choice lands before the input loses focus.
                onMouseDown={(e) => {
                  e.preventDefault()
                  add(c)
                }}
                onMouseEnter={() => setActive(i)}
                className={cn('flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 text-sm', i === active && 'bg-primary/10')}
              >
                <span>{c.name}</span>
                <span className="text-xs text-muted-foreground">{c.region}</span>
              </li>
            ))}
            {results.length === 0 && <li className="px-2.5 py-2 text-sm text-muted-foreground">Không thấy nước này. Thêm ở Admin → Danh mục nước.</li>}
          </ul>
        )}
      </div>
      {unknown.length > 0 ? (
        <p className="flex gap-1.5 text-xs text-amber-900">
          <AlertTriangle className="mt-px size-3.5 shrink-0" />
          {unknown.map((c) => c.name).join(', ')} chưa có trong Danh mục nước. Bỏ đi rồi chọn lại từ danh sách.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}
