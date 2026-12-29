import JSZip from 'jszip'
import { AI_IMPORT_MAX_FILE_MB } from '@/lib/ai-import/limits'

/**
 * A heavy Office file is heavy because of its photos, and the reader takes only
 * its text. Over the upload limit, the photos are taken out in the browser
 * before sending (owner's Ninh Bình file: 33 MB → under 1 MB). Like posting the
 * pages of an album without the prints. The uploader keeps the original.
 */

const MEDIA = /^(word|ppt|xl)\/(media|embeddings)\//
const MIN_LETTERS = 200

export type LightFile = { file: File; removed: boolean }

export async function lightenOfficeFile(file: File, limitMb = AI_IMPORT_MAX_FILE_MB): Promise<LightFile> {
  if (file.size <= limitMb * 1024 * 1024 || !/\.(docx|docm|pptx|xlsx|xlsm)$/i.test(file.name)) return { file, removed: false }
  const zip = await JSZip.loadAsync(await file.arrayBuffer()).catch(() => null)
  if (!zip) return { file, removed: false }
  const main = Object.keys(zip.files).filter((path) => /^(word\/document|ppt\/slides\/slide\d+|xl\/sharedStrings)\.xml$/.test(path))
  let letters = 0
  for (const path of main) letters += (await zip.files[path].async('string')).replace(/<[^>]+>|\s/g, '').length
  // Photos of text: taking them out would leave nothing to read.
  if (letters < MIN_LETTERS) return { file, removed: false }
  const media = Object.keys(zip.files).filter((path) => MEDIA.test(path))
  if (!media.length) return { file, removed: false }
  for (const path of media) zip.remove(path)
  const data = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })
  return { file: new File([data], file.name, { type: file.type }), removed: true }
}
