'use client'

import { useActionState, useEffect, useRef } from 'react'
import { submitLeadAction, type LeadActionState } from '@/lib/actions/lead-action'
import { trackEvent } from '@/lib/analytics/events'
import { getAttribution, getPageTitle, getPageUrl, getSessionId } from '@/lib/attribution/browser'

const INITIAL_STATE: LeadActionState = { status: 'idle' }

/**
 * Shared by every inquiry form (`LeadForm`, `ContactForm`) — one hook, one
 * action — so the forms don't diverge into separate submit/error/success
 * implementations.
 *
 * Before submitting it adds what the visitor cannot type: the page they
 * are on (title + URL) and where they came from (first/last touch), so
 * sales sees "Tour X, from TikTok" instead of a bare phone number.
 */
export function useLeadForm() {
  const [state, dispatch, isPending] = useActionState(submitLeadAction, INITIAL_STATE)
  /** What the last submit was about, for the GA4 event (no name, email or phone). */
  const lastSubmit = useRef<{ formId: string; intent: string; service: string } | null>(null)
  const reported = useRef<LeadActionState | null>(null)
  /** When the form appeared (monotonic clock): bots press Gửi about 1 second later. */
  const shownAt = useRef<number | null>(null)
  useEffect(() => {
    shownAt.current = performance.now()
  }, [])

  // GA4 `generate_lead`: once per successful submission (each submit returns a new state object).
  useEffect(() => {
    if (state.status !== 'success' || reported.current === state) return
    reported.current = state
    const attribution = getAttribution()
    trackEvent('generate_lead', {
      form_id: lastSubmit.current?.formId,
      lead_intent: lastSubmit.current?.intent,
      service_interest: lastSubmit.current?.service,
      lead_source: attribution?.last.channel,
      lead_campaign: attribution?.last.campaign,
    })
  }, [state])

  const formAction = (formData: FormData) => {
    const text = (key: string) => {
      const v = formData.get(key)
      return typeof v === 'string' ? v : ''
    }
    lastSubmit.current = {
      formId: text('source') || text('serviceType') || 'homepage',
      intent: text('intent'),
      service: text('serviceInterest'),
    }
    const attribution = getAttribution()
    if (attribution) formData.set('attribution', JSON.stringify(attribution))
    formData.set('pageUrl', getPageUrl())
    formData.set('pageTitle', getPageTitle())
    const sessionId = getSessionId()
    if (sessionId) formData.set('sessionId', sessionId)
    if (shownAt.current !== null) formData.set('fillMs', String(Math.round(performance.now() - shownAt.current)))
    dispatch(formData)
  }

  return { state, formAction, isPending }
}
