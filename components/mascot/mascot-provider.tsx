'use client'

import { createContext, useContext } from 'react'
import { mascotContentSeed, type MascotContent } from '@/lib/mascot/mascot-content'

const MascotContext = createContext<MascotContent>(mascotContentSeed)

/** Hands the mascot content read once in the root layout to the button, empty lists and form success states. */
export function MascotProvider({ value, children }: { value: MascotContent; children: React.ReactNode }) {
  return <MascotContext.Provider value={value}>{children}</MascotContext.Provider>
}

export function useMascot(): MascotContent {
  return useContext(MascotContext)
}
