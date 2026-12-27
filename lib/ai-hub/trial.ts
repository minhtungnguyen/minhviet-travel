/**
 * A run made only to try an AI out. It costs money like any other, but says
 * nothing about how often staff use the results. ai_runs has no column for it,
 * so the title carries the mark, which also shows it to people in the log.
 */
const TRIAL = 'Chạy thử: '
export const trialTitle = (title: string) => (isTrial(title) ? title : `${TRIAL}${title}`)
export const isTrial = (title: string) => title.startsWith(TRIAL)
