import type { DownloadForm } from '@/modules/group-tours/schemas/group-tour.schema'

/** Bước C (migration 0053): form state + payload for visa / ảnh mẫu hộ chiếu / form tải về. */
export type VisaFormsValue = {
  visaInfo: string
  passportSample: { src: string; alt: string } | null
  downloadForms: DownloadForm[]
}

export function toVisaFormsValue(tour?: { visaInfo?: string; passportSample?: { src: string; alt: string }; downloadForms?: DownloadForm[] }): VisaFormsValue {
  return { visaInfo: tour?.visaInfo ?? '', passportSample: tour?.passportSample ?? null, downloadForms: tour?.downloadForms ?? [] }
}

/** Payload fields; nothing before migration 0053 (visaReady false). */
export function visaFormsPayload(value: VisaFormsValue, visaReady: boolean) {
  if (!visaReady) return {}
  return {
    visaInfo: value.visaInfo.trim() || undefined,
    passportSample: value.passportSample ?? undefined,
    downloadForms: value.downloadForms,
  }
}

/** "Visa: …" lines that AI Import put in Lưu ý (step A rule 14). */
export function splitVisaNotes(notes: string): { visa: string[]; rest: string } {
  const visa: string[] = []
  const rest: string[] = []
  for (const line of notes.split('\n')) {
    const m = line.match(/^\s*visa\s*:\s*(.+)$/i)
    if (m) visa.push(m[1].trim())
    else rest.push(line)
  }
  return { visa, rest: rest.join('\n').trim() }
}

