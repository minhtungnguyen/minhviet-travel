-- 0023_content_deals.sql
-- Purpose: Ưu đãi board (/uu-dai). A promotion is a normal Content Hub
-- article in the `uu-dai` category plus a small JSON "deal sticker"
-- (badge, deadline, conditions...). Additive only: two nullable columns,
-- no table is dropped or renamed, existing rows are untouched.
--
-- Shape of both JSON values is validated by Zod in
-- modules/content/schemas/deal.schema.ts (same rule as article body).
-- The DB only checks the type and that a deal has a parseable deadline,
-- so the public page can sort and expire deals safely.
--
-- Reads and writes reuse the content_articles / content_categories RLS
-- from policies/0008. policies/0010 extends the workflow guard so that
-- changing the deal of a live article is a publish action too.
--
-- Numbering: 0022 is the showroom (PR #10). Apply after 0020 + 0021.

alter table content_articles
  add column if not exists deal jsonb
  check (
    deal is null
    or (jsonb_typeof(deal) = 'object' and coalesce(jsonb_typeof(deal->'endsAt'), '') = 'string')
  );

create index if not exists content_articles_deal_ends_at_idx
  on content_articles ((deal->>'endsAt'))
  where deal is not null and deleted_at is null;

alter table content_categories
  add column if not exists landing jsonb
  check (landing is null or jsonb_typeof(landing) = 'object');
