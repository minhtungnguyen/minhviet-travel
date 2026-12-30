'use server'

import { customTourAdmin } from '@/app/admin/tour-doan/admin'
import type { ProgramActionResult } from '@/lib/programs/action-result'

/** What the browser may call. Rights, checks and wording: lib/programs/admin.ts. */

export async function saveProgramAction(id: string | null, value: unknown, clientName: string, version: number): Promise<ProgramActionResult> {
  return customTourAdmin.save(id, value, clientName, version)
}

export async function loadBuiltInProgramsAction(): Promise<ProgramActionResult> {
  return customTourAdmin.loadBuiltIns()
}

export async function publishProgramAction(id: string, version: number): Promise<ProgramActionResult> {
  return customTourAdmin.publish(id, version)
}

export async function setProgramVisibleAction(id: string, visible: boolean): Promise<ProgramActionResult> {
  return customTourAdmin.setVisible(id, visible)
}

export async function pinProgramAction(id: string, pinned: boolean): Promise<ProgramActionResult> {
  return customTourAdmin.pin(id, pinned)
}

export async function moveProgramAction(id: string, step: -1 | 1): Promise<ProgramActionResult> {
  return customTourAdmin.move(id, step)
}

export async function removeProgramAction(id: string): Promise<ProgramActionResult> {
  return customTourAdmin.remove(id)
}
