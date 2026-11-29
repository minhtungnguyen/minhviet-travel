# CONTENT HUB AUDIT — Phase 0 (chỉ đọc)

- Ngày: 2026-11-29
- Phạm vi: repo `minhtungnguyen/minhviet-travel`, commit `0a223b2` (main), production `https://www.minhviettravel.com`
- Tính chất: **read-only**. Không thay đổi code, database, Vercel hay production.
- Trạng thái: **DỪNG chờ Project Owner/CTO duyệt** trước khi sang Phase 1.

> Ví von chung: Phase 0 giống khảo sát hiện trạng trước khi sửa nhà. Ta đo móng, dò đường điện nước, chụp các vết nứt, rồi mới đưa bản vẽ. Đổ bê tông trước khi khảo sát là cách nhanh nhất để phải đập đi làm lại.

---

## 0. Tóm tắt điều hành

1. **Website chưa có module tin tức.** Không có route `/tin-tuc`, không có bảng `articles` trong DB. Chỉ có 6 bài "Kiến thức bảo hiểm" viết cứng trong code (`/insurance/kien-thuc`).
2. **Có link hỏng ngay trên trang chủ.** Menu header, footer và khối "Năng lực & uy tín" đều trỏ tới `/brand/news`, `/brand/news/fdi-alliance`, `/brand/news/japan-group`, `/brand/leadership`. Các route này không tồn tại nên trả 404 (đã xác nhận `/brand/news` trên production bằng ảnh chụp của anh/chị).
3. **Nền móng tái sử dụng được khá tốt.** Đã có sẵn bảng `seo_metadata` (gắn với mọi loại nội dung), `redirect_rules`, `slug_history`, `media_assets`, `audit_logs`, RBAC theo permission key và mô hình đa website. Content Hub nên **cắm vào** các phần này, không xây hệ thống song song.
4. **Có 4 lỗ hổng phải vá trước khi mở cho biên tập viên** (chi tiết ở mục 7): lỗi leo thang quyền RBAC (đang sửa ở nhánh khác), RLS cho phép bỏ qua bước duyệt bài, `seo_metadata` lộ tiêu đề/slug bài nháp, và chỉ có một Supabase project (dev = prod).
5. **Media Library chưa upload được file thật.** Hiện chỉ lưu metadata, chưa có luồng upload lên Supabase Storage. "Tái sử dụng Media Library" thực chất là phải **hoàn thiện** nó.
6. **Khuyến nghị:** cắt Phase 1 còn khoảng 40% spec (bài viết, chuyên mục, tác giả, SEO cốt lõi, `/tin-tuc`, đưa tin lên trang chủ). Phân phối mạng xã hội, GA4/GSC và lead attribution để Phase 4 (xem mục 9).

---

## 1. Chức năng hiện có

### 1.1 Nội dung dạng bài viết (đều là dữ liệu tĩnh trong code)

| Khu vực | Vị trí | Nguồn dữ liệu | Trạng thái production |
|---|---|---|---|
| Kiến thức bảo hiểm (6 bài) | `app/insurance/kien-thuc/`, `[slug]` | `lib/insurance/insurance-articles-seed.ts` | 200, có canonical, OG, JSON-LD `Article`. **Không có trong sitemap.** |
| Cẩm nang bay (4 thẻ) | `components/flight/flight-travel-guide-section.tsx` | `lib/flight/flight-data-seed.ts` | Thẻ link tới `/cam-nang-bay/*`, **route không tồn tại (404)** |
| Bài viết combo | `components/combo/combo-articles-section.tsx` | `lib/combo/combo-data-seed.ts` | Chỉ là thẻ trên trang |
| Khối "Năng lực & uy tín" trang chủ (3 tin) | `sections/brand-center-section.tsx` | `lib/cms/content/homepage.seed.ts` | Link tới `/brand/news/*`, `/brand/leadership` → **404** |
| Travel Inspiration Hub | `components/homepage/travel-inspiration-hub.tsx` | `lib/inspiration/inspiration-demo-data.ts` (mock) | Đã có type `TravelInspirationItem` 30+ trường gần giống một bài viết |
| `NewsCard` | `design-system/components/card/NewsCard.tsx` | — | Component có sẵn nhưng chưa được dùng ở đâu |

### 1.2 CMS (backend có thật, kết nối Supabase)

- Bảng: `cms_pages`, `cms_page_versions` (DRAFT → IN_REVIEW → APPROVED → SCHEDULED → PUBLISHED → ARCHIVED), `cms_sections`, `cms_blocks` (JSON có schema, **cấm HTML/script thô**), `cms_block_definitions`, `announcements`, `faqs`.
- Enum `cms_page_type` đã có `ARTICLE_INDEX`, nhưng chưa có loại `ARTICLE`.
- 79 API route dưới `/api/v1/*` theo chuẩn envelope `{ success, data, meta, requestId }`, Zod `.strict()`, `requirePermission` + `requireWebsiteAccess`, có ghi audit log.
- Admin: `/admin/cms` (danh sách trang, sửa block chỉ dưới dạng JSON), `/admin/media`, `/admin/roles`, `/admin/audit-logs`.
- Trang chủ public **vẫn đọc seed tĩnh**, chưa đọc CMS (đang sửa ở nhánh `claude/project-thread-531xta`, có cờ `CMS_HOMEPAGE_SOURCE`).

### 1.3 SEO

| Hạng mục | Hiện trạng |
|---|---|
| Metadata | 47 route có `metadata`/`generateMetadata`. Root layout có `metadataBase`. |
| Canonical | Có ở các trang chính (dạng đường dẫn tương đối, resolve qua `metadataBase`). |
| JSON-LD | Tập trung một chỗ ở `components/seo/json-ld.tsx` (Homepage, TourDetail, Flight, Insurance, InsuranceArticle). Tốt, tránh lặp schema. |
| Sitemap | `app/sitemap.ts`, production có **34 URL**: 12 trang tĩnh, 6 tour, 16 trang vé vui chơi. Không có bài viết nào. |
| robots.txt | `Allow: /` cho tất cả và trỏ tới sitemap. **Chưa chặn `/admin`, `/api`, `/login`.** |
| Redirect | `next.config.mjs` có duy nhất `/tickets → /ve-vui-choi`. Bảng `redirect_rules` có API CRUD **nhưng không được áp dụng khi người dùng truy cập** (không có code đọc bảng này ở proxy/route). |
| noindex | Có ở trang đặt vé, kết quả vé. |
| Twitter card, IndexNow, hreflang | Chưa có (cột `twitter_card_type`, `hreflang_group_id` có sẵn trong DB nhưng chưa dùng). |

### 1.4 Media Library

- Bảng `media_assets` có sẵn `alt_text`, `caption`, `credit`, `width`, `height`, `visibility PUBLIC/PRIVATE`. Bucket dự kiến `media-public`, `media-private`.
- **Chưa có luồng upload file.** `storagePath` do client tự truyền vào ("future real upload flow" theo comment trong `media.schema.ts`). Admin chỉ xem và sửa metadata.
- Ảnh responsive/AVIF/WebP: `next.config.mjs` đã bật `formats: ['image/avif','image/webp']`. `next/image` tự tạo nhiều kích thước, **không cần pipeline thumbnail riêng**. Còn thiếu `images.remotePatterns` cho domain Supabase Storage.

### 1.5 RBAC liên quan

Permission hiện có: `cms.page.read/create/update/delete/publish`, `cms.faq.update`, `cms.navigation.update`, `media.asset.upload/read`, `seo.metadata.update`, `seo.redirect.update`. Vai trò MARKETING và MANAGER có đủ bộ CMS + SEO + media. Chưa có permission riêng cho bài viết, chuyên mục hay tác giả.

---

## 2. Chức năng còn thiếu (so với spec)

| Module spec | Có sẵn để tái dùng | Thiếu |
|---|---|---|
| M1 Quản lý bài viết | Vòng đời trạng thái, versioning pattern, audit log, block JSON | Bảng bài viết, editor, auto-save, preview (draftMode), duplicate, revision, TOC, FAQ/CTA block cho bài, related |
| M2 Taxonomy | `destinations`, `product_types`, `customer_types` (master data) | Chuyên mục phân cấp, tag, bảng nối |
| M3 Tác giả | `user_profiles` (có avatar) | Hồ sơ tác giả công khai (bio, chuyên môn), reviewer, trang tác giả |
| M4 Media | Bảng + RLS + bucket | **Upload thật**, chọn ảnh trong editor, `remotePatterns` |
| M5 SEO Center | `seo_metadata`, `redirect_rules`, `slug_history` | Focus/secondary keyword, schema type, áp dụng redirect khi truy cập, 301 tự động khi đổi slug, Twitter card, IndexNow, sitemap bài viết |
| M6 Phân phối | — | Toàn bộ |
| M7 Analytics | `@vercel/analytics` | GA4, GSC, CTA/hotline tracking, lead attribution. Lưu ý: lead hiện **chỉ ghi log** khi chưa cấu hình `LEADS_WEBHOOK_URL`, nên chưa có gì để gắn nguồn. |
| M8 Public | `NewsCard`, breadcrumb pattern, `SiteChrome` | `/tin-tuc`, 8 chuyên mục, chi tiết bài, tìm kiếm, phân trang, khối tin trên trang chủ |

---

## 3. Schema hiện tại (phần liên quan)

```
websites (id, brand_id, domain, status)  ── 00000000-…-0003 = minhviettravel.com (ACTIVE)
                                          ── 00000000-…-0004 = vemaybay.minhviettravel.com (PLANNED)
cms_pages ─< cms_page_versions ─< cms_sections ─< cms_blocks >─ cms_block_definitions
                 └─ seo_metadata_id ─> seo_metadata (entity_type, entity_id, slug, canonical, og_*, is_indexed, structured_data)
redirect_rules (website_id, locale, source_path, destination_url, 301/302)
slug_history  (entity_type, entity_id, old_slug)
media_assets  (storage_path, visibility, alt_text, caption, width, height)
destinations / product_types / customer_types  (master data)
audit_logs / audit_log_changes  (append-only)
permissions / roles / role_permissions / user_roles
```

Thứ tự migration trong repo: `0001…0013`, **thiếu `0014`, `0015`** (đã chạy trên DB live nhưng chưa commit), rồi `0016…0019`. Policy: `0001…0006`, nhánh sửa RBAC đã dùng `0007`.

---

## 4. Đề xuất thay đổi schema (chưa thực thi, cần duyệt)

Nguyên tắc: **cộng thêm, không phá**. Không xóa hay đổi tên bảng cũ. Không tạo hệ media hay RBAC thứ hai. Đánh số tiếp `0020_…` (không lấp `0014/0015` vì đó là migration đã chạy trên live). Policy mới là `0008_…`, sau nhánh RBAC.

> Ví von: giống mở thêm một quầy "Báo chí" trong cùng siêu thị. Dùng chung kho (Media), chung bảo vệ (RBAC/RLS), chung sổ nhập xuất (audit log), chỉ đóng thêm kệ mới.

### 4.1 Vì sao bảng riêng thay vì nhét vào `cms_pages`

| Phương án | Ưu | Nhược |
|---|---|---|
| A. Thêm `page_type = 'ARTICLE'` vào `cms_pages` | Không bảng mới | Bài viết cần tác giả, chuyên mục, tag, excerpt, ảnh đại diện, ngày đăng. Nhồi vào JSON block thì không lọc, không phân trang, không index được. Trang tĩnh và bài viết vòng đời khác nhau. |
| **B. Bảng `content_articles` riêng (khuyến nghị)** | Truy vấn danh sách/chuyên mục nhanh, RLS rõ ràng, tái dùng `seo_metadata`, `media_assets`, `audit_logs`, enum `cms_lifecycle_status` | Thêm khoảng 8 bảng |

### 4.2 Bảng đề xuất

```sql
-- 0020_content_hub.sql (đề xuất)
content_categories (
  id, website_id → websites, parent_id → content_categories null,
  locale, slug, name, description, position, status entity_status,
  is_indexable boolean default false,   -- chuyên mục rỗng: noindex cho tới khi đủ bài
  created_at, updated_at, deleted_at,
  unique (website_id, locale, lower(slug)) where deleted_at is null
)
content_tags (id, website_id, locale, slug, name, unique(website_id, locale, lower(slug)))

content_authors (
  id, website_id null, user_id → auth.users null,   -- tác giả có thể không phải user hệ thống
  slug, display_name, avatar_media_id → media_assets, position_title, bio,
  expertise text[], same_as text[],  -- LinkedIn… phục vụ E-E-A-T
  status entity_status, created_at, updated_at
)

content_articles (
  id, website_id, locale,
  slug,                                   -- duy nhất theo (website, locale), kiểm tra không trùng slug chuyên mục
  primary_category_id → content_categories,
  author_id → content_authors, reviewer_id → content_authors null,
  status cms_lifecycle_status default 'DRAFT',
  title, excerpt,
  body jsonb,                             -- mảng block có Zod schema: paragraph, heading, image, quote, faq, cta, table, embed. KHÔNG HTML thô.
  featured_media_id → media_assets,
  schema_type text check in ('Article','BlogPosting','NewsArticle') default 'Article',
  is_featured boolean, reading_minutes int,
  scheduled_publish_at, published_at, content_modified_at,
  created_by, updated_by, created_at, updated_at, deleted_at
)
content_article_revisions (id, article_id, revision_number, snapshot jsonb, created_by, created_at)
content_article_categories (article_id, category_id)   -- chuyên mục phụ
content_article_tags       (article_id, tag_id)
content_article_destinations (article_id, destination_id → destinations)
content_article_services     (article_id, product_type_id → product_types)
content_article_related      (article_id, related_article_id, position)
```

SEO dùng lại `seo_metadata` với `entity_type = 'content_article' | 'content_category' | 'content_author'`. Bổ sung cột (alter, không phá):

```sql
alter table seo_metadata add column focus_keyword text, add column secondary_keywords text[] default '{}';
```

Phân khúc khách (`customer_types`) và chiến dịch: **hoãn**, xem mục 9.

### 4.3 RBAC đề xuất (thêm permission, không thêm vai trò)

| Key | MARKETING | MANAGER | SALES/VIEWER |
|---|---|---|---|
| `content.article.read` | ✓ | ✓ | ✓ |
| `content.article.create` / `update` | ✓ | ✓ | |
| `content.article.review` | | ✓ | |
| `content.article.publish` | ✓ (cần chốt) | ✓ | |
| `content.article.delete` (soft) | | ✓ | |
| `content.taxonomy.manage`, `content.author.manage` | ✓ | ✓ | |

Cần chốt: MARKETING có được tự publish không, hay bắt buộc MANAGER duyệt?

### 4.4 RLS đề xuất (nguyên tắc)

- `anon` chỉ đọc bài `status = 'PUBLISHED' and published_at <= now() and deleted_at is null` của website ACTIVE.
- Ghi bài nháp bằng `content.article.update`, nhưng **không được tự đổi `status` sang PUBLISHED** (dùng trigger hoặc tách cột trạng thái chỉ cho phép đổi qua hàm `SECURITY DEFINER` kiểm tra `content.article.publish`). Đây là bài học từ lỗi ở mục 7.2.
- `seo_metadata` của bài chưa publish: không cho `anon` đọc.
- Revision chỉ INSERT, không UPDATE/DELETE.

---

## 5. Đề xuất API contract (theo `docs/api/api-conventions.md`)

Mọi route dùng envelope chuẩn, Zod `.strict()`, `requirePermission` + `requireWebsiteAccess`, ghi audit (`content.article.published`…).

### 5.1 Admin

| Method | Path | Permission |
|---|---|---|
| GET/POST | `/api/v1/content/articles` (lọc: status, category, author, search, page) | read / create |
| GET/PATCH/DELETE | `/api/v1/content/articles/{id}` (PATCH dùng `If-Match: updated_at` chống ghi đè khi 2 người cùng sửa) | read / update / delete |
| POST | `/api/v1/content/articles/{id}/autosave` | update |
| POST | `…/{id}/submit-review`, `…/approve`, `…/publish` (body: `scheduledAt?`), `…/unpublish`, `…/archive`, `…/duplicate` | theo bước |
| GET | `…/{id}/revisions`, POST `…/revisions/{rev}/restore` | read / update |
| GET | `…/{id}/preview-token` (bật Next `draftMode`, hết hạn 15 phút) | read |
| PUT | `/api/v1/seo/metadata/content_article/{id}` (route có sẵn) | seo.metadata.update |
| CRUD | `/api/v1/content/categories`, `/tags`, `/authors` | taxonomy / author.manage |
| POST | `/api/v1/media/uploads` (cấp signed upload URL, giới hạn MIME và dung lượng theo setting `storage.max_upload_size_mb`) | media.asset.upload |

### 5.2 Public (ẩn danh, RLS là chốt chặn chính)

| Method | Path |
|---|---|
| GET | `/api/v1/public/sites/{websiteKey}/articles?category=&tag=&page=&q=` |
| GET | `/api/v1/public/sites/{websiteKey}/articles/{slug}` (trả thêm `redirectTo` nếu slug cũ nằm trong `slug_history`) |
| GET | `/api/v1/public/sites/{websiteKey}/content-categories` |

Trang public nên gọi thẳng service ở server component (như vé vui chơi), dùng `revalidateTag('articles')` khi publish. API public chủ yếu phục vụ app hoặc bên thứ ba sau này.

### 5.3 Lên lịch đăng

Spec có trạng thái "scheduled" nhưng chưa có gì kích hoạt đúng giờ. Đề xuất: Vercel Cron mỗi 5 phút gọi `/api/v1/internal/content/publish-due` (có secret), hoặc dùng `pg_cron` trên Supabase. Đây là một quyết định hạ tầng cần duyệt.

---

## 6. Kế hoạch URL và redirect

### 6.1 Hiện trạng URL (kiểm tra production ngày 2026-11-29)

| URL | Production | Nguồn link | Đề xuất |
|---|---|---|---|
| `/brand/news` | **404** (ảnh chụp) | Header, footer | 301 → `/tin-tuc` |
| `/brand/news/fdi-alliance` | 404 (route không tồn tại) | Khối "Năng lực" trang chủ | Viết thành bài thật rồi 301 → `/tin-tuc/<slug>`. Trước đó 301 → `/tin-tuc` |
| `/brand/news/japan-group` | 404 | Khối "Năng lực" trang chủ | Như trên |
| `/brand/leadership` | 404 (route không tồn tại, fetch lỗi) | Footer, trang chủ | Ngoài phạm vi. Tạm 301 → `/about` |
| `/cam-nang-bay/*` (4 URL) | 404 (route không tồn tại) | Trang vé máy bay | Viết thành bài chuyên mục Vé máy bay, sau đó trỏ link thẳng tới bài |
| `/insurance/kien-thuc` và 6 bài | **200** | Trang bảo hiểm | **Giữ nguyên ở Phase 1–2.** Bổ sung vào sitemap ngay. Chỉ chuyển sang `/tin-tuc/<slug>` + 301 khi CMS chạy ổn định, và chỉ khi có lý do (gom thẩm quyền chủ đề) |
| `/tin-tuc` | Chưa có (fetch lỗi) | — | Xây mới |
| `/sitemap.xml`, `/robots.txt` | 200 | — | Bổ sung bài viết; chặn `/admin`, `/api`, `/login` |

Link hỏng khác thấy trong footer (ngoài phạm vi, ghi lại để xử lý riêng): `/careers`, `/services`, `/faq`, `/policy/*`, `/destinations/*`. Trong code không có route nào cho các URL này.

### 6.2 Cấu trúc URL mới

```
/tin-tuc                              trang tổng
/tin-tuc/tin-minh-viet                ← spec quên chuyên mục số 1 "Tin tức Minh Việt"
/tin-tuc/du-lich-viet-nam
/tin-tuc/du-lich-quoc-te
/tin-tuc/doanh-nghiep-mice
/tin-tuc/ve-may-bay
/tin-tuc/khach-san-du-thuyen
/tin-tuc/visa
/tin-tuc/bao-hiem-du-lich
/tin-tuc/[slug]                       chi tiết bài
/tin-tuc/tac-gia/[slug]               trang tác giả (tùy chọn)
```

**Xung đột cần quyết định:** chuyên mục và bài viết dùng chung tầng `/tin-tuc/[x]`. Nếu một bài có slug `visa` sẽ đè lên chuyên mục.

| Phương án | Ưu | Nhược |
|---|---|---|
| **A. Giữ URL phẳng như spec + cấm slug trùng chuyên mục (khuyến nghị)** | URL ngắn. Đổi chuyên mục không làm đổi URL bài nên không cần 301 | Cần kiểm tra slug ở cả DB lẫn app. Một route resolver xử lý cả hai loại. |
| B. `/tin-tuc/[chuyen-muc]/[slug]` | Không bao giờ trùng | URL dài hơn. Chuyển bài sang chuyên mục khác là phải 301 |

### 6.3 Cơ chế redirect

1. Redirect cố định (`/brand/news…`) đặt trong `next.config.mjs` (đã có tiền lệ `/tickets`). Rẻ, chạy tại edge, không tốn truy vấn DB.
2. Đổi slug bài đã publish: ghi `slug_history`. Resolver `/tin-tuc/[slug]` không tìm thấy bài thì tra `slug_history` rồi `permanentRedirect()`.
3. `redirect_rules` do admin nhập: Phase 3 mới áp dụng runtime, tra cứu ở `proxy.ts` có cache, chỉ cho các tiền tố được khai báo để không làm chậm mọi request.

---

## 7. Rủi ro bảo mật và phân quyền

| # | Rủi ro | Mức độ | Bằng chứng | Xử lý |
|---|---|---|---|---|
| 7.1 | Lỗi leo thang quyền: user có `user.manage`/`role.manage` tự gán quyền qua PostgREST | **Nghiêm trọng** | Audit trước. Bản sửa ở nhánh `claude/project-thread-v4lstm`, chưa push được (403) | Merge bản sửa **trước** khi tạo quyền content mới |
| 7.2 | RLS `staff_write_versions` là `for all` với `cms.page.update`. Người chỉ có quyền sửa có thể tự set `status = 'PUBLISHED'` qua PostgREST, bỏ qua bước duyệt và quyền `cms.page.publish` | Cao | `database/policies/0002_public_content_policies.sql` (policy `staff_write_versions` + `staff_publish_versions` cộng dồn theo OR) | Không lặp lại ở bảng bài viết (mục 4.4). Vá luôn cho CMS page |
| 7.3 | `seo_metadata` cho `anon` đọc toàn bộ (`using (true)`). Tiêu đề, slug, mô tả của bài **nháp** sẽ bị lộ cho bất kỳ ai gọi API | Cao khi có bài nháp | Cùng file, policy `public_read_seo_metadata` | Giới hạn đọc ẩn danh theo trạng thái publish của entity |
| 7.4 | Chỉ một Supabase project (dev). Migration Content Hub sẽ chạy thẳng lên DB đang phục vụ production | Cao | Audit trước | Tách dev/prod theo plan đã có, hoặc ít nhất backup và chạy thử trên DB tạm |
| 7.5 | Thiếu migration `0014/0015` trong repo. Viết policy mới có thể trùng tên hoặc xung đột policy live | Trung bình | Audit trước | Khôi phục 0014/0015 từ `supabase_migrations.schema_migrations` trước |
| 7.6 | Body bài viết: nguy cơ XSS nếu render HTML | Cao nếu dùng HTML | Quy ước CMS hiện cấm HTML thô | Lưu block JSON có schema, render bằng component cố định, không dùng `dangerouslySetInnerHTML` |
| 7.7 | Upload media: chưa giới hạn MIME/size, SVG có thể chứa script | Trung bình | Chưa có luồng upload | Signed upload URL, whitelist `image/jpeg,png,webp,avif`, chặn SVG từ người dùng |
| 7.8 | `robots.txt` không chặn `/admin`, `/api` | Thấp (đã có auth) | `app/robots.ts` | Thêm `Disallow` |
| 7.9 | Hardcode `WEBSITE_ID` ở 5 file vé vui chơi và sitemap | Thấp | `grep 00000000-0000-4000-8000-000000000003` | Content Hub tra website theo domain, không hardcode (đúng yêu cầu spec) |
| 7.10 | GitHub App chưa có quyền push (403) | Chặn quy trình | Thread trước | Cấp quyền cho Claude GitHub App |

---

## 8. Lộ trình sprint đề xuất

| Sprint | Nội dung | Ai | Điều kiện xong |
|---|---|---|---|
| **S0 — Dọn móng** (2–3 ngày) | Merge sửa RBAC, khôi phục 0014/0015, chốt dev/prod, cấp quyền GitHub, vá 7.2/7.3, thêm `/insurance/kien-thuc` vào sitemap, 301 `/brand/news` → `/tin-tuc` khi trang tổng đã lên | Claude | Test RLS xanh, không còn link 404 ở header/footer |
| **S1 — Backend lõi** (khoảng 1,5 tuần) | Migration 0020 + policy 0008, service, API mục 5, upload media, revision, lên lịch, test RLS (dùng `database/tests/run.sh` của nhánh RBAC) + unit test | Claude | 14 tiêu chí của spec ở phần backend |
| **S2 — Giao diện** (khoảng 2 tuần) | Admin editor (block), chuyên mục, tác giả, SEO panel. Public `/tin-tuc`, chuyên mục, chi tiết, tìm kiếm, phân trang. **Khối tin trên trang chủ**: thay dữ liệu cứng của "Năng lực & uy tín" bằng 3 bài mới nhất chuyên mục Tin Minh Việt | Codex theo contract | Mobile/desktop, typecheck, build |
| **S3 — SEO kỹ thuật** (khoảng 1 tuần) | JSON-LD Article/BreadcrumbList, sitemap bài viết, RSS, IndexNow, redirect runtime, kiểm tra Rich Results | Claude | Validator sạch, không trùng URL trong sitemap |
| **S4 — Phân phối và đo lường** | Export nội dung mạng xã hội, GSC/GA4 (cần credential), lead attribution (cần lưu lead vào DB trước) | Claude + Codex | Số liệu thật, không ước đoán |

Về khối tin trên trang chủ: nên **thay dữ liệu** của khối "Năng lực & uy tín" (đang có 3 tin cứng link 404) thay vì thêm section mới. Như vậy không đụng bố cục mà các nhánh UI trang chủ/giới thiệu đang sửa, chỉ đổi nguồn dữ liệu.

---

## 9. Phản biện và bổ sung cho spec

### 9.1 Nên cắt khỏi Phase 1

| Hạng mục | Lý do |
|---|---|
| M6 Phân phối 6 nền tảng | Chưa có bài nào để phân phối. Khi có, chỉ cần 1 nút "copy caption + tải ảnh" là đủ cho giai đoạn đầu |
| M7 GA4/GSC/lead attribution | Lead hiện chỉ ghi log, chưa lưu DB, nên chưa có gì để gắn nguồn. GSC cần 2–4 tuần dữ liệu mới có ý nghĩa |
| Campaign association, audience segments | Chưa có quy trình chiến dịch nào dùng tới. Thêm cột sau rất rẻ |
| Pipeline thumbnail/AVIF riêng | `next/image` + `formats` đã làm việc này. Tự xây là trùng lặp |
| Auto-save liên tục | Phase 1 dùng lưu nháp thủ công + cảnh báo khi rời trang. Auto-save thêm sau |
| Trang tác giả | Chỉ làm khi có ít nhất 2–3 tác giả thật với bio thật |

> Ví von: mở nhà hàng thì nấu ngon vài món trước. Chưa có món nào ra lò mà đã thuê shipper cho 6 ứng dụng giao đồ ăn thì chỉ tốn tiền.

### 9.2 Spec còn thiếu

1. **Chuyên mục "Tin tức Minh Việt" không có URL** trong danh sách Module 8. Đề xuất `/tin-tuc/tin-minh-viet`.
2. **Xung đột slug chuyên mục và bài viết** (mục 6.2).
3. **Cơ chế chạy lịch đăng bài** (cron) chưa được nhắc tới.
4. **Chuyên mục rỗng**: 8 chuyên mục mở cùng lúc mà ít bài thì Google coi là "thin content". Đề xuất noindex chuyên mục cho tới khi có từ 3 bài.
5. **RSS feed** (`/tin-tuc/rss.xml`): rẻ, giúp các trình tổng hợp tin và công cụ AI tìm thấy bài.
6. **Liên kết nội bộ sang sản phẩm**: block "Sản phẩm liên quan" trỏ tới tour hoặc vé vui chơi. Đây mới là chỗ SEO ra tiền.
7. **Quy chuẩn biên tập**: bài viết cần số liệu thật (Minh Việt 13 năm, thương hiệu Minh Việt Travel 5 năm, 50+ doanh nghiệp). Khối trang chủ đang ghi "14+ năm", **cần sửa cho đúng**. Tránh văn phong "AI".
8. **Tìm kiếm tiếng Việt**: cần `unaccent` để tìm "da nang" ra "Đà Nẵng".
9. **Khóa khi sửa đồng thời** (2 biên tập viên cùng sửa 1 bài).

### 9.3 Điểm cần điều chỉnh kỳ vọng

- **FAQ schema**: từ 2023 Google chỉ hiện rich result FAQ cho trang chính phủ và y tế. Vẫn nên giữ block FAQ cho người đọc và AI search, nhưng đừng kỳ vọng hiện FAQ trên Google.
- **NewsArticle**: chỉ dùng cho chuyên mục Tin Minh Việt (thông cáo, sự kiện). Bài kinh nghiệm du lịch dùng `Article`/`BlogPosting`, đúng như spec đã lưu ý.
- **IndexNow** chỉ có tác dụng với Bing, Yandex, Naver, Seznam. Google không dùng. Rẻ nên vẫn làm ở Phase 3.
- **"Cỗ máy SEO"** đến từ nội dung đều đặn và chất lượng nhiều hơn từ tính năng. Kỹ thuật chỉ là đường ống, nước vẫn phải là nội dung tốt. Nên kèm kế hoạch khoảng 8–12 bài/tháng cho 2–3 chuyên mục ưu tiên (gợi ý: Doanh nghiệp & MICE, Du lịch quốc tế, Visa), thay vì rải đều 8 chuyên mục.

### 9.4 Trùng lặp cần tránh

`TravelInspirationItem` (`types/inspiration.ts`) đã định nghĩa gần như một bài viết. Đề xuất: khi Content Hub chạy, Inspiration Hub đọc từ `content_articles` (lọc theo tag hoặc chuyên mục), **không** tạo bảng `travel_inspiration_items` riêng.

---

## 10. Câu hỏi cần Project Owner/CTO chốt trước Phase 1

1. Duyệt phạm vi Phase 1 rút gọn (mục 9.1)?
2. URL phẳng (A) hay lồng chuyên mục (B), xem mục 6.2?
3. MARKETING được tự publish hay phải qua MANAGER duyệt?
4. Migration Content Hub chạy trên project hiện tại (dev = prod) hay đợi tách prod?
5. Lên lịch đăng: Vercel Cron hay `pg_cron`?
6. Có muốn làm ngay một **hotfix nhỏ, tách riêng** là 301 `/brand/news` → `/about` hoặc ẩn link Tin tức, để hết 404 trong lúc chờ Content Hub không? (Thay đổi production, cần anh/chị duyệt.)

---

## Phụ lục: phương pháp kiểm tra

- Đọc code tại commit `0a223b2`: `app/`, `modules/{cms,seo,media}`, `database/{migrations,policies,seeds}`, `components/seo/json-ld.tsx`, `next.config.mjs`, `proxy.ts`.
- Production: fetch `/`, `/sitemap.xml`, `/robots.txt`, `/insurance/kien-thuc` (200). `/brand/news`, `/brand/leadership`, `/tin-tuc` fetch lỗi và trong code không có route tương ứng; `/brand/news` có ảnh chụp 404 của chủ dự án. Không đăng nhập admin, không truy vấn DB live.
- Không chạy migration, không đổi biến môi trường, không deploy.
