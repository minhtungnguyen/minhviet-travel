'use client'

import { useActionState } from 'react'
import { submitLeadAction, type LeadActionState } from '@/lib/actions/lead-action'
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

  const formAction = (formData: FormData) => {
    const attribution = getAttribution()
    if (attribution) formData.set('attribution', JSON.stringify(attribution))
    formData.set('pageUrl', getPageUrl())
    formData.set('pageTitle', getPageTitle())
    const sessionId = getSessionId()
    if (sessionId) formData.set('sessionId', sessionId)
    dispatch(formData)
  }

  return { state, formAction, isPending }
}
