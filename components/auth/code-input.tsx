'use client'

/** One wide box for the 6-digit code: phones offer the number pad, paste works. */
export function CodeInput({ value, onChange, label, autoFocus }: { value: string; onChange: (value: string) => void; label: string; autoFocus?: boolean }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <input
        required
        autoFocus={autoFocus}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        placeholder="000 000"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d ]/g, ''))}
        className="mt-1.5 h-14 w-full rounded-lg border border-border bg-background px-3.5 text-center font-mono text-2xl tracking-[0.3em] outline-none transition-colors placeholder:text-muted-foreground/40 focus:border-primary"
      />
    </label>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="rounded-lg bg-destructive/10 px-3.5 py-3 text-sm leading-relaxed text-destructive" role="alert">
      {message}
    </p>
  )
}
