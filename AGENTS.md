# Agent Notes

## Project Structure

- `app/` contains the Next.js App Router pages and API routes.
- `components/` contains shared UI components.
- `sections/` contains larger homepage and page sections.
- `constants/` contains static content data such as FAQ entries, side events, workshops, and sponsors.
- `content/cms/` contains the committed static JSON snapshots of the frozen 2025 conference CMS data (speakers, agenda, side events, workshops); see `docs/cms-snapshot.md`.
- `public/` contains static assets served by Next.js, including snapshot images under `public/speakers2/`, `public/side-events25/`, and `public/workshops25/`.
- `scripts/snapshot-cms.mjs` is a manual-only script to regenerate `content/cms/` and snapshot images from the read-only Supabase CMS archive.
- `docs/` contains agent-facing notes about changes and operational context.

## Tooling

- Use `pnpm` for Node.js dependency installation and scripts.
- Use a Python virtual environment for any Python work.
- This is a Next.js and React project styled with Tailwind CSS.
- Storybook is available through the package scripts.

## Conventions

- Keep route-level changes in `app/` and shared UI changes in `components/`.
- Prefer existing components and section patterns before introducing new abstractions.
- Use `next/script` for third-party scripts in App Router layouts.
- Document meaningful changes in Markdown under `docs/`.
- Deployments run through Vercel's Git integration (the `c25-website` Vercel project is linked to this repository): pushes to `main` deploy production and other branches get previews. Do not add GitHub Actions workflows that deploy with a personal `VERCEL_TOKEN`, and never trigger deployments from `repository_dispatch`, which can feed Vercel deployment events back into deployment loops.
