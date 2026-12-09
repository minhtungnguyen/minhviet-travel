'use client'

import { useSyncExternalStore } from 'react'
import { useMascot } from '@/components/mascot/mascot-provider'

/** Visitor chose "Ẩn Phượng": remembered on this device. */
export const MASCOT_HIDDEN_KEY = 'mv-phuong-an'
const CHANGE_EVENT = 'mv-phuong-change'
/** Set when storage is blocked, so "Ẩn" still works for this page view. */
let hiddenInMemory = false

function readVisibility(): 'shown' | 'hidden' {
  if (hiddenInMemory) return 'hidden'
  try {
    return window.localStorage.getItem(MASCOT_HIDDEN_KEY) === '1' ? 'hidden' : 'shown'
  } catch {
    return 'shown'
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

/** "Ẩn Phượng" on this device. */
export function hideMascotOnThisDevice() {
  try {
    window.localStorage.setItem(MASCOT_HIDDEN_KEY, '1')
  } catch {
    hiddenInMemory = true
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** 'ssr' until hydrated (localStorage unknown), then whether this visitor hid Phượng. */
export function useMascotVisibility(): 'ssr' | 'shown' | 'hidden' {
  return useSyncExternalStore(subscribe, readVisibility, () => 'ssr' as const)
}

/**
 * True while the round Phượng button stands in for the floating Zalo button
 * on computers (Admin → Trợ lý Phượng → "Thay nút Zalo nổi trên máy tính").
 * Before hydration it assumes Phượng is shown, so the Zalo button does not
 * flash in and out; a visitor who hid Phượng gets the Zalo button back.
 */
export function useMascotReplacesDesktopZalo(): boolean {
  const { settings } = useMascot()
  const visibility = useMascotVisibility()
  return settings.showButton && settings.replaceDesktopZalo && visibility !== 'hidden'
}
