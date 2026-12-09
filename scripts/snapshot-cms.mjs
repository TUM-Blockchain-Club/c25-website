#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

const PAGE_SIZE = 1000;
const DOWNLOAD_CONCURRENCY = 2;
const MAX_FETCH_RETRIES = 6;

async function fetchWithRetry(url, options = {}) {
  let lastError;
  for (let attempt = 1; attempt <= MAX_FETCH_RETRIES; attempt += 1) {
    try {
      const response = await fetch(url, options);
      if (
        (response.status === 429 || response.status >= 500) &&
        attempt < MAX_FETCH_RETRIES
      ) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const delayMs =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? retryAfter * 1000
            : 1000 * attempt;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < MAX_FETCH_RETRIES) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }
  }
  throw lastError;
}

const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing required environment variables: SUPABASE_URL and SUPABASE_ANON_KEY must both be set.",
  );
}

const repoRoot = process.cwd();
const contentDir = path.join(repoRoot, "content", "cms");

async function fetchAllRows(table, query) {
  const rows = [];
  let offset = 0;

  while (true) {
    const url = `${supabaseUrl}/rest/v1/${table}?${query}&limit=${PAGE_SIZE}&offset=${offset}`;
    const response = await fetchWithRetry(url, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(
        `Supabase REST query failed for ${table} (HTTP ${response.status})`,
      );
    }

    const page = await response.json();
    if (!Array.isArray(page)) {
      throw new Error(`Unexpected non-array response for ${table}`);
    }

    rows.push(...page);
    if (page.length < PAGE_SIZE) {
      break;
    }
    offset += PAGE_SIZE;
  }

  return rows;
}

async function mapWithConcurrency(items, concurrency, fn) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await fn(items[current], current);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

function buildMediaObject(media, publicUrl) {
  const createdAt = media.strapi_created_at ?? "";
  return {
    id: media.id,
    documentId: String(media.id),
    name: media.name ?? "",
    alternativeText: media.alternative_text ?? null,
    caption: media.caption ?? null,
    width: media.width ?? 0,
    height: media.height ?? 0,
    formats: {},
    hash: "",
    ext: media.ext ?? "",
    mime: media.mime ?? "",
    size: media.size_kb ?? 0,
    url: publicUrl,
    previewUrl: null,
    provider: "local",
    provider_metadata: null,
    createdat: createdAt,
    updatedat: createdAt,
    publishedat: createdAt,
  };
}

async function ensureLocalMedia(media, documentId, publicSubdir, stats) {
  if (!media || !media.storage_path) {
    return null;
  }

  const ext = media.ext || ".webp";
  const fileName = `${documentId}${ext}`;
  const targetDir = path.join(repoRoot, "public", publicSubdir);
  const filePath = path.join(targetDir, fileName);
  const publicUrl = `/${publicSubdir}/${fileName}`;

  fs.mkdirSync(targetDir, { recursive: true });

  if (fs.existsSync(filePath) && fs.statSync(filePath).size > 0) {
    stats.reused += 1;
    return buildMediaObject(media, publicUrl);
  }

  const encodedPath = media.storage_path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const assetUrl = `${supabaseUrl}/storage/v1/object/public/cms-archive/${encodedPath}`;
  const response = await fetchWithRetry(assetUrl);

  if (!response.ok) {
    throw new Error(
      `Failed to download media id=${media.id} into ${publicSubdir}/${fileName} (HTTP ${response.status})`,
    );
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length === 0) {
    throw new Error(
      `Downloaded empty media file for id=${media.id} (${publicSubdir}/${fileName})`,
    );
  }

  fs.writeFileSync(filePath, buffer);
  stats.downloaded += 1;
  return buildMediaObject(media, publicUrl);
}

function writeSnapshotJson(fileName, data) {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(`Refusing to write empty CMS snapshot: ${fileName}`);
  }
  fs.mkdirSync(contentDir, { recursive: true });
  const targetPath = path.join(contentDir, fileName);
  fs.writeFileSync(targetPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function main() {
  const [speakerRows, sessionRows, sideEventRows, workshopRows, mediaRows] =
    await Promise.all([
      fetchAllRows(
        "cms_speakers",
        "strapi_collection=eq.speaker25&published=eq.true&select=*&order=name.asc,document_id.asc",
      ),
      fetchAllRows(
        "cms_agenda_sessions",
        "strapi_collection=eq.agenda-25&published=eq.true&select=*&order=start_time.asc,document_id.asc",
      ),
      fetchAllRows(
        "cms_side_events",
        "strapi_collection=eq.side-event-25&published=eq.true&select=*&order=start_time.asc,document_id.asc",
      ),
      fetchAllRows(
        "cms_workshops",
        "strapi_collection=eq.workshop-25&published=eq.true&select=*&order=start_time.asc,document_id.asc",
      ),
      fetchAllRows("cms_media", "select=*&order=id.asc"),
    ]);

  const mediaById = new Map(mediaRows.map((row) => [row.id, row]));

  const speakerImageStats = { downloaded: 0, reused: 0 };
  const speakers = await mapWithConcurrency(
    speakerRows,
    DOWNLOAD_CONCURRENCY,
    async (row, index) => {
      const media =
        row.profile_photo_media_id != null
          ? mediaById.get(row.profile_photo_media_id)
          : null;
      if (row.profile_photo_media_id != null && !media) {
        throw new Error(
          `Missing cms_media row id=${row.profile_photo_media_id} for speaker ${row.document_id}`,
        );
      }
      const profilePhoto = await ensureLocalMedia(
        media,
        row.document_id,
        "speakers2",
        speakerImageStats,
      );
      return {
        id: index + 1,
        documentId: row.document_id,
        name: row.name ?? "",
        company_name: row.company_name ?? "",
        url: row.url ?? "",
        priority: row.priority ?? 0,
        createdAt: row.strapi_created_at ?? "",
        updatedAt: row.strapi_updated_at ?? "",
        publishedAt: row.strapi_published_at ?? "",
        position: row.position ?? "",
        profile_photo: profilePhoto,
      };
    },
  );

  const sessions = sessionRows.map((row, index) => ({
    id: index + 1,
    documentId: row.document_id,
    title: row.title ?? "",
    track: row.track ?? null,
    type: row.type ?? null,
    startTime: row.start_time ?? "",
    endTime: row.end_time ?? "",
    room: row.room ?? "",
    description: row.description ?? null,
    speakers: row.speakers ?? null,
    isSpecialSession: row.is_special_session ?? null,
    registrationLink: row.registration_link ?? null,
    createdAt: row.strapi_created_at ?? "",
    updatedAt: row.strapi_updated_at ?? "",
    publishedAt: row.strapi_published_at ?? "",
  }));

  const sideEventImageStats = { downloaded: 0, reused: 0 };
  const sideEvents = await mapWithConcurrency(
    sideEventRows,
    DOWNLOAD_CONCURRENCY,
    async (row, index) => {
      const media =
        row.image_media_id != null ? mediaById.get(row.image_media_id) : null;
      if (row.image_media_id != null && !media) {
        throw new Error(
          `Missing cms_media row id=${row.image_media_id} for side event ${row.document_id}`,
        );
      }
      const image = await ensureLocalMedia(
        media,
        row.document_id,
        "side-events25",
        sideEventImageStats,
      );
      return {
        id: index + 1,
        documentId: row.document_id,
        title: row.title ?? "",
        description: row.description ?? "",
        link: row.link ?? "",
        startTime: row.start_time ?? "",
        endTime: row.end_time ?? "",
        createdAt: row.strapi_created_at ?? "",
        updatedAt: row.strapi_updated_at ?? "",
        publishedAt: row.strapi_published_at ?? "",
        image,
      };
    },
  );

  const workshopImageStats = { downloaded: 0, reused: 0 };
  const workshops = await mapWithConcurrency(
    workshopRows,
    DOWNLOAD_CONCURRENCY,
    async (row, index) => {
      const media =
        row.background_media_id != null
          ? mediaById.get(row.background_media_id)
          : null;
      if (row.background_media_id != null && !media) {
        throw new Error(
          `Missing cms_media row id=${row.background_media_id} for workshop ${row.document_id}`,
        );
      }
      const backgroundImg = await ensureLocalMedia(
        media,
        row.document_id,
        "workshops25",
        workshopImageStats,
      );
      return {
        id: index + 1,
        documentId: row.document_id,
        title: row.title ?? "",
        description: row.description ?? "",
        url: row.url ?? "",
        backgroundImg,
        room: row.room ?? "",
        starttime: row.start_time ?? "",
        endtime: row.end_time ?? "",
        createdAt: row.strapi_created_at ?? "",
        updatedAt: row.strapi_updated_at ?? "",
        publishedAt: row.strapi_published_at ?? "",
      };
    },
  );

  writeSnapshotJson("speakers25.json", speakers);
  writeSnapshotJson("agenda25.json", sessions);
  writeSnapshotJson("side-events25.json", sideEvents);
  writeSnapshotJson("workshops25.json", workshops);

  const sessionsByDay = {};
  for (const session of sessions) {
    const day = new Date(session.startTime).toLocaleDateString("en-CA", {
      timeZone: "Europe/Berlin",
    });
    sessionsByDay[day] = (sessionsByDay[day] || 0) + 1;
  }

  console.log("CMS snapshot completed:");
  console.log(
    `  speakers25: ${speakers.length} (images downloaded: ${speakerImageStats.downloaded}, reused: ${speakerImageStats.reused})`,
  );
  console.log(
    `  agenda25: ${sessions.length} (${Object.entries(sessionsByDay)
      .map(([day, count]) => `${day}: ${count}`)
      .join(", ")})`,
  );
  console.log(
    `  side-events25: ${sideEvents.length} (images downloaded: ${sideEventImageStats.downloaded}, reused: ${sideEventImageStats.reused})`,
  );
  console.log(
    `  workshops25: ${workshops.length} (images downloaded: ${workshopImageStats.downloaded}, reused: ${workshopImageStats.reused})`,
  );
}

main().catch((error) => {
  console.error(
    "CMS snapshot failed:",
    error.message,
    error.cause ? `(${error.cause.code || error.cause.message || error.cause})` : "",
  );
  process.exit(1);
});
