/**
 * Bot trap for the lead forms (lib/leads/spam-guard.ts): a "website" box
 * people never see or reach with Tab, but form-filling bots fill in. A
 * filled box files the request under Spam, with no Telegram/email.
 */
export function LeadTrapField() {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  )
}
