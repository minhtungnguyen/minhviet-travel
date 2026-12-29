#!/usr/bin/env node
// Nối một Fanpage với web, chạy trên VPS bằng user minhviet:
//   node ~/current/scripts/vps/noi-fanpage.mjs          nối, hoặc đổi Page
//   node ~/current/scripts/vps/noi-fanpage.mjs --thu    kiểm tra kết nối, không đăng gì
//   node ~/current/scripts/vps/noi-fanpage.mjs --go     gỡ
// Hỏi mã ngay trên màn hình (không hiện chữ khi dán), đổi lấy chìa khóa dài hạn
// của Page rồi ghi vào ~/shared/.env.production.local. Không in chìa khóa ra,
// không lưu App Secret, không đăng bài nào. Hướng dẫn: docs/van-hanh/noi-fanpage.md
import { chmodSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

export const GRAPH = 'https://graph.facebook.com/v27.0'
const NEED = ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts']
const KEYS = ['FACEBOOK_PAGE_ID', 'FACEBOOK_PAGE_ACCESS_TOKEN']
const RESTART = 'sudo systemctl restart minhviet-web'

/**
 * The env file with these values set (null = line removed); other lines untouched.
 * @param {string} text
 * @param {Record<string, string | null>} values
 */
export function setEnv(text, values) {
  const kept = text.split('\n').filter((line) => !Object.keys(values).some((k) => line.startsWith(`${k}=`)))
  while (kept.length && kept.at(-1) === '') kept.pop()
  for (const [k, v] of Object.entries(values)) if (v !== null) kept.push(`${k}=${v}`)
  return kept.join('\n') + '\n'
}

/**
 * What is wrong with a Page key, from Meta's debug_token answer; [] = good.
 * @param {{ is_valid?: boolean, expires_at?: number, scopes?: string[] }} info
 */
export function keyProblems(info) {
  if (!info.is_valid) return ['Facebook báo chìa khóa không dùng được.']
  const out = []
  const lacks = NEED.filter((s) => !(info.scopes ?? []).includes(s))
  if (lacks.length) out.push(`Thiếu quyền: ${lacks.join(', ')}. Tạo lại mã trong Graph API Explorer và tick đủ quyền.`)
  if (info.expires_at) out.push(`Chìa khóa này hết hạn ngày ${new Date(info.expires_at * 1000).toLocaleDateString('vi-VN')}, không phải loại dài hạn.`)
  return out
}

/**
 * What was pasted, cleaned: nothing shows while pasting, so people paste twice.
 * @param {string} answer
 */
export function pasted(answer) {
  const text = answer.replace(/\s+/g, '')
  const half = text.slice(0, text.length / 2)
  return half.length >= 8 && half + half === text ? half : text
}

/**
 * Page ID typed by a person: the number, or a link that contains it.
 * @param {string} answer
 */
export const pageIdOf = (answer) => /(?:^|[/=])(\d{5,30})(?:[/?&#]|$)/.exec(answer.trim())?.[1] ?? ''

async function graph(path, { token, form } = {}) {
  const res = await fetch(`${GRAPH}/${path}`, {
    ...(form ? { method: 'POST', body: new URLSearchParams(form) } : {}),
    headers: token ? { authorization: `Bearer ${token}` } : {},
    signal: AbortSignal.timeout(20_000),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json || json.error) throw new Error(`Facebook trả lời: ${json?.error?.message ?? `lỗi ${res.status}`}`)
  return json
}

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    rl.question(question, (answer) => {
      rl.close()
      const text = pasted(answer)
      if (hidden) process.stdout.write(`\n  (đã nhận ${text.length} ký tự)\n`)
      resolve(text)
    })
    if (hidden) rl._writeToOutput = () => {}
  })
}

const envFile = () => process.env.ENV_FILE || `${homedir()}/shared/.env.production.local`

function save(values) {
  const file = envFile()
  const next = setEnv(readFileSync(file, 'utf8'), values)
  // Written beside, then swapped: a cut connection cannot leave half a file.
  writeFileSync(`${file}.moi`, next, { mode: 0o600 })
  chmodSync(`${file}.moi`, 0o600)
  renameSync(`${file}.moi`, file)
}

async function canRead(pageId, token) {
  const r = await graph(`${pageId}/published_posts?fields=id&limit=1`, { token })
  if (!Array.isArray(r.data)) throw new Error('Không đọc được danh sách bài của Page.')
}

async function check() {
  const env = Object.fromEntries(readFileSync(envFile(), 'utf8').split('\n').flatMap((l) => KEYS.filter((k) => l.startsWith(`${k}=`)).map((k) => [k, l.slice(k.length + 1).trim()])))
  if (!env.FACEBOOK_PAGE_ID || !env.FACEBOOK_PAGE_ACCESS_TOKEN) return console.log('Chưa nối Fanpage nào.')
  const page = await graph(`${env.FACEBOOK_PAGE_ID}?fields=name`, { token: env.FACEBOOK_PAGE_ACCESS_TOKEN })
  await canRead(env.FACEBOOK_PAGE_ID, env.FACEBOOK_PAGE_ACCESS_TOKEN)
  console.log(`Đang nối với Page "${page.name}". Kết nối tốt.`)
}

async function connect() {
  console.log('Chữ sẽ không hiện khi dán. Dán xong bấm Enter.\n')
  const appId = await ask('App ID (số, không bí mật): ')
  const secret = await ask('App Secret: ', true)
  const short = await ask('Mã truy cập từ Graph API Explorer: ', true)
  if (!/^\d+$/.test(appId) || !secret || !short) throw new Error('Thiếu hoặc sai một trong ba mục trên.')

  const long = await graph('oauth/access_token', { form: { grant_type: 'fb_exchange_token', client_id: appId, client_secret: secret, fb_exchange_token: short } })
  const { data: pages = [] } = await graph('me/accounts?fields=id,name,access_token&limit=100', { token: long.access_token })
  // Meta leaves out Pages held by a business account, though the key may use them.
  if (pages.length) console.log('\nCác Page mã này dùng được:')
  else console.log('\nFacebook không đưa danh sách Page (hay gặp khi Page thuộc tài khoản doanh nghiệp).')
  pages.forEach((p, i) => console.log(`  ${i + 1}. ${p.name} (${p.id})`))
  const choice = await ask(pages.length ? '\nGõ số thứ tự, hoặc dán ID của Page nếu không có trong danh sách: ' : 'Dán ID của Page: ')
  let page = pages[Number(choice) - 1]
  if (!page) {
    const id = pageIdOf(choice)
    if (!id) throw new Error('Không đúng số thứ tự, cũng không phải ID của Page.')
    page = await graph(`${id}?fields=id,name,access_token`, { token: long.access_token })
  }
  if (!page.access_token) throw new Error('Facebook không cấp chìa khóa cho Page này. Tạo lại mã trong Graph API Explorer, chọn đúng Page và đúng doanh nghiệp.')
  if (!pages.includes(page) && (await ask(`Nối với Page "${page.name}"? Gõ co để đồng ý: `)).toLowerCase() !== 'co') throw new Error('Đã dừng theo ý anh/chị.')

  const checked = await graph(`debug_token?input_token=${encodeURIComponent(page.access_token)}`, { token: `${appId}|${secret}` })
  const problems = keyProblems(checked.data ?? {})
  if (problems.length) throw new Error(problems.join('\n'))
  await canRead(page.id, page.access_token)

  save({ FACEBOOK_PAGE_ID: page.id, FACEBOOK_PAGE_ACCESS_TOKEN: page.access_token })
  console.log(`\nĐã nối với Page "${page.name}". Chưa đăng bài nào.\nChạy lệnh sau để web nhận kết nối mới:\n  ${RESTART}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const mode = process.argv[2]
  try {
    if (mode === '--thu') await check()
    else if (mode === '--go') {
      save({ FACEBOOK_PAGE_ID: null, FACEBOOK_PAGE_ACCESS_TOKEN: null })
      console.log(`Đã gỡ. Chạy: ${RESTART}`)
    } else await connect()
  } catch (e) {
    console.error(`\nChưa xong, chưa đổi gì trên máy chủ.\n${e instanceof Error ? e.message : e}`)
    process.exitCode = 1
  }
}
