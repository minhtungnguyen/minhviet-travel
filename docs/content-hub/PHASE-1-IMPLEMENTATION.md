# Content Hub — Phase 1 (rút gọn ~40%)

Phạm vi đã duyệt theo `docs/audit/CONTENT-HUB-AUDIT.md` §9.1. Không có thay đổi nào được chạy lên database hay production.

## Đã làm

| Phần | File |
|---|---|
| Schema (cộng thêm, không phá) | `database/migrations/0020_content_hub.sql` |
| RLS + chốt chặn quy trình duyệt ở DB | `database/policies/0008_content_hub_policies.sql` |
| Quyền `content.*`, 8 chuyên mục, tác giả "Ban biên tập" | `database/seeds/0012_content_hub.sql` |
| Test RLS (36 ca) | `database/tests/content_hub.test.sql` |
| Domain, schema Zod, repository, service + unit test | `modules/content/**` |
| API admin | `app/api/v1/content/**` |
| API public | `app/api/v1/public/sites/[websiteKey]/articles/**` |
| Trang public | `app/tin-tuc/page.tsx`, `app/tin-tuc/[slug]/page.tsx`, `components/content/**` |
| JSON-LD | `components/seo/content-json-ld.tsx` |
| Khối tin trên trang chủ | `sections/latest-news-section.tsx` |
| Sitemap, robots, redirect `/brand/news*` | `app/sitemap.ts`, `app/robots.ts`, `next.config.mjs` |

## Thứ tự áp dụng lên database

Người dùng duyệt đưa lên production ngày 29/11/2026. Đã chạy trên `mv-travel-os-prod` cùng ngày: 0020, policies_0008 (+ policies_0008b thu hồi EXECUTE của hàm trigger), 0021, seeds 0012 và 0013 (8 bài, đã đối chiếu md5 nội dung với file TS). `search_text` của 8 bài được tính bằng SQL; lần lưu đầu tiên trong CMS sẽ ghi lại theo hàm của app.

1. Bản sửa RBAC (`policies/0007`, PR #3): chạy riêng khi PR #3 được duyệt.
2. `migrations/0020_content_hub.sql` (đã chạy trên production 29/11/2026)
3. `policies/0008_content_hub_policies.sql` (thay policy `public_read_seo_metadata`: chỉ ẩn SEO của bài/chuyên mục chưa công khai, các loại khác giữ nguyên)
4. `migrations/0021_content_article_cover_path.sql` (ảnh bìa lấy từ `/public` khi chưa có Media upload)
5. `seeds/0012_content_hub.sql`
6. `seeds/0013_content_hub_articles.sql`: 8 bài ra mắt, SINH TỰ ĐỘNG từ `lib/content/seed-articles.ts`. Sửa file TS rồi chạy `UPDATE_ARTICLE_SEED=1 pnpm vitest run lib/content/seed-articles.test.ts`. Seed chỉ thêm slug chưa có, không ghi đè bài đã sửa trong CMS.
7. Chạy lại `supabase gen types` rồi bỏ cast `untyped()` trong `content.repository.ts`.

Chạy test RLS: `database/tests/run.sh` (đi kèm nhánh RBAC) dựng Postgres tạm, không chạm DB thật.

## Khi DB chưa có bảng content_*

`lib/content/content-public.ts` tự rơi về chế độ an toàn: `/tin-tuc` vẫn hiện 8 chuyên mục và 6 bài "Kiến thức bảo hiểm" (link về URL cũ `/insurance/kien-thuc/...`, không nhân bản nội dung).

## Quyết định mặc định (đổi được)

- URL phẳng `/tin-tuc/[slug]`, DB cấm slug bài trùng slug chuyên mục.
- MARKETING soạn và gửi duyệt, MANAGER duyệt và đăng. ADMIN/SUPER_ADMIN có toàn quyền.
- Chuyên mục `noindex` cho tới khi có từ 3 bài.
- Không phát FAQPage schema (Google chỉ hiện cho trang chính phủ/y tế).
- `/brand/news` → 301 `/tin-tuc`; `/brand/news/*` và `/brand/leadership` → 307 (tạm thời).

## Chưa làm (Phase 2+)

Giao diện soạn bài trong admin, upload ảnh thật vào Media Library, preview bản nháp, tự đăng theo lịch (cron), IndexNow, phân phối mạng xã hội, GA4/GSC, lead attribution.
