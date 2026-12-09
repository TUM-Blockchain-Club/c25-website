# Static CMS Snapshot

The 2025 conference archive (`c25-website`) no longer queries Strapi at build time. Instead, all frozen conference content is committed directly in this repository:

- `content/cms/speakers25.json` — speakers (`profile_photo.url` points to `/speakers2/...`)
- `content/cms/agenda25.json` — agenda sessions
- `content/cms/side-events25.json` — side events (`image.url` points to `/side-events25/...`)
- `content/cms/workshops25.json` — workshops (`backgroundImg.url` points to `/workshops25/...`)
- `public/speakers2/`, `public/side-events25/`, `public/workshops25/` — locally committed snapshot images

## Build-Time Behavior

`components/service/content.ts` and `components/service/contentStatic.ts` read only the committed JSON files above. No external CMS request is made during `pnpm build` or at runtime.

If any snapshot JSON file is missing or empty, the build fails with an error rather than publishing empty pages.

## Regenerating the Snapshot (Manual Only)

The snapshot is frozen and normally does not need to be regenerated. If you ever need to refresh it from the read-only Supabase CMS archive, run the manual script locally (never in CI or `next build`):

```bash
SUPABASE_URL="https://<project-ref>.supabase.co" \
SUPABASE_ANON_KEY="<supabase-anon-key>" \
node scripts/snapshot-cms.mjs
```

Commit any updated JSON files under `content/cms/` and any newly downloaded images under `public/` afterward.
