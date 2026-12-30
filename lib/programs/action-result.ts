/** Answer of the programme actions to the Admin screens. */
export type ProgramActionResult =
  | { ok: true; message: string; id?: string; slug?: string; version?: number }
  | { ok: false; message: string; errors?: { path: string; message: string }[] }
