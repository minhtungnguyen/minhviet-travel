// Copies every file uploaded in Admin (Supabase Storage) into a local folder,
// downloading only what is new or changed. Used by sao-luu.sh.
//
//   node tai-anh.mjs <list.jsonl> <folder>
//
// list.jsonl: one {"b":bucket,"n":name,"s":bytes,"t":updated ms} per line.
// SUPABASE_URL and SUPABASE_KEY come from the environment.
import { createWriteStream } from 'node:fs'
import { mkdir, readFile, readdir, rename, rm, stat, utimes } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const [listFile, folder] = process.argv.slice(2)
const { SUPABASE_URL, SUPABASE_KEY } = process.env
if (!listFile || !folder || !SUPABASE_URL || !SUPABASE_KEY) throw new Error('Thiếu tham số')
const root = path.resolve(folder)
const files = (await readFile(listFile, 'utf8')).split('\n').filter(Boolean).map((l) => JSON.parse(l))

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(full)
    else yield full
  }
}

const local = []
for await (const file of walk(root)) local.push(file)
// An empty list while we hold copies means the listing went wrong: keep them.
if (files.length === 0 && local.length > 0) throw new Error('Danh sách ảnh rỗng bất thường, giữ nguyên bản cũ')

const wanted = new Set()
let downloaded = 0
const failed = []

async function fetchOne({ b, n, s, t }) {
  const target = path.resolve(root, b, n)
  if (!target.startsWith(root + path.sep)) throw new Error('đường dẫn lạ')
  wanted.add(target)
  const seconds = Math.floor(Number(t) / 1000)
  const have = await stat(target).catch(() => null)
  if (have && (s === null || have.size === Number(s)) && Math.floor(have.mtimeMs / 1000) === seconds) return

  const url = `${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/authenticated/${[b, ...n.split('/')].map(encodeURIComponent).join('/')}`
  const part = `${target}.dang-tai`
  await mkdir(path.dirname(target), { recursive: true })
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}` },
        signal: AbortSignal.timeout(180_000),
      })
      if (!res.ok || !res.body) throw new Error(`mã ${res.status}`)
      await pipeline(Readable.fromWeb(res.body), createWriteStream(part))
      const size = (await stat(part)).size
      if (s !== null && size !== Number(s)) throw new Error(`thiếu dữ liệu (${size}/${s})`)
      await utimes(part, seconds, seconds)
      await rename(part, target)
      downloaded++
      return
    } catch (error) {
      if (attempt === 3) throw error
      await new Promise((r) => setTimeout(r, attempt * 2000))
    }
  }
}

const queue = [...files]
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      await fetchOne(file).catch((error) => failed.push(`${file.b}/${file.n}: ${error.message}`))
    }
  }),
)

// Files removed in Admin leave the local copy too (Drive keeps them 35 more
// days, see sao-luu.sh). Skipped when anything failed.
let removed = 0
if (failed.length === 0) {
  for (const file of local) {
    if (!wanted.has(file)) {
      await rm(file)
      removed++
    }
  }
}

console.log(`Tệp: ${files.length}, tải mới ${downloaded}, bỏ ${removed}, lỗi ${failed.length}`)
if (failed.length > 0) {
  console.error(failed.slice(0, 10).join('\n'))
  process.exit(1)
}
