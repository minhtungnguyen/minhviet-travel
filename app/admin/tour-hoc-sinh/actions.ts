'use server'

import { studentTourAdmin } from '@/app/admin/tour-hoc-sinh/admin'
import type { ProgramActionResult } from '@/lib/programs/action-result'

/** What the browser may call. Rights, checks and wording: lib/programs/admin.ts. */

export async function saveStudentProgramAction(id: string | null, value: unknown, clientName: string, version: number): Promise<ProgramActionResult> {
  return studentTourAdmin.save(id, value, clientName, version)
}

export async function loadStudentProgramsAction(): Promise<ProgramActionResult> {
  return studentTourAdmin.loadBuiltIns()
}

export async function publishStudentProgramAction(id: string, version: number): Promise<ProgramActionResult> {
  return studentTourAdmin.publish(id, version)
}

export async function setStudentProgramVisibleAction(id: string, visible: boolean): Promise<ProgramActionResult> {
  return studentTourAdmin.setVisible(id, visible)
}

export async function pinStudentProgramAction(id: string, pinned: boolean): Promise<ProgramActionResult> {
  return studentTourAdmin.pin(id, pinned)
}

export async function moveStudentProgramAction(id: string, step: -1 | 1): Promise<ProgramActionResult> {
  return studentTourAdmin.move(id, step)
}

export async function removeStudentProgramAction(id: string): Promise<ProgramActionResult> {
  return studentTourAdmin.remove(id)
}
