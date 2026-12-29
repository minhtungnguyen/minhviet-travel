import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { contentOf } from '@/lib/custom-tour/programs-store'
import { sampleProgramsSeed } from '@/lib/custom-tour/sample-programs-seed'

/**
 * database/seeds/0076 is generated from the built-in list, so the table starts
 * with exactly what visitors saw. After editing the list:
 *   UPDATE_SEED_SQL=1 npx vitest run lib/custom-tour/programs-seed-sql.test.ts
 */
const FILE = join(process.cwd(), 'database/seeds/0076_custom_tour_programs.sql')

const sql = () => `-- 0076_custom_tour_programs.sql
-- Chuyển các chương trình mẫu Tour thiết kế riêng từ code (lib/custom-tour/
-- sample-programs-seed.ts) vào bảng custom_tour_programs (migration 0078).
-- Bản nháp = bản trên web, nên khách không thấy gì khác.
--
-- Chạy lại an toàn: chương trình nào đã có trong bảng (kể cả đã xóa) thì giữ
-- nguyên, không ghi đè phần đã sửa trong Admin.
--
-- Rollback: quay lui migration 0078 (xem đầu file đó). Web tự về danh sách
-- dự phòng trong code.

insert into custom_tour_programs (website_id, slug, position, is_visible, is_featured, content, draft)
select w.id, v.slug, v.position, v.is_visible, v.is_featured, v.content, v.content
from websites w
cross join (values
${sampleProgramsSeed.map((p, i) => `  (${i + 1}, '${p.slug}', ${p.show}, ${p.featured}, $j$${JSON.stringify(contentOf(p))}$j$::jsonb)`).join(',\n')}
) as v(position, slug, is_visible, is_featured, content)
where w.id = '00000000-0000-4000-8000-000000000003'
  and not exists (select 1 from custom_tour_programs p where p.website_id = w.id and p.slug = v.slug);
`

it('seed 0076 holds the same programmes as the built-in list', () => {
  if (process.env.UPDATE_SEED_SQL) writeFileSync(FILE, sql())
  expect(readFileSync(FILE, 'utf8') === sql()).toBe(true)
})
