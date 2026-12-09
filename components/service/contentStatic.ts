import agendaSnapshot from "@/content/cms/agenda25.json";

export interface ImageFormat {
  name: string;
  hash: string;
  ext: string;
  mime: string;
  path: string | null;
  width: number;
  height: number;
  size: number;
  sizeInBytes: number;
  url: string;
}

export interface ProfilePicture {
  id: number;
  documentId: string;
  name: string;
  alternativeText: string | null;
  caption: string | null;
  width: number;
  height: number;
  formats: {
    thumbnail?: ImageFormat;
    large?: ImageFormat;
    medium?: ImageFormat;
    small?: ImageFormat;
    [key: string]: ImageFormat | undefined;
  };
  hash: string;
  ext: string;
  mime: string;
  size: number;
  url: string;
  previewUrl: string | null;
  provider: string;
  provider_metadata: never | null;
  createdat: string;
  updatedat: string;
  publishedat: string;
}

export interface Speaker {
  id: number;
  documentId: string;
  name: string;
  company_name: string;
  url: string;
  priority: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  position: string;
  profile_photo?: ProfilePicture | null;
}

export const Tracks = [
  "Application",
  "Ecosystem",
  "Education",
  "Research",
  "Regulation",
  "Workshop",
  "TBC'25",
  "Academic Forum",
] as const;

export const Stages = [
  "Stage 1",
  "Stage 2",
  "Stage 3",
  "Workshop Room",
  "Gern",
  "Lab Lounge",
] as const;

export interface Session {
  id: number;
  documentId: string;
  title: string;
  track?: (typeof Tracks)[number] | null;
  type?: "Workshop" | "Panel Discussion" | "Talk" | null;
  startTime: string;
  endTime: string;
  room: (typeof Stages)[number];
  description?: string | null;
  speakers?: Record<string, string> | null;
  isSpecialSession?: boolean | null;
  registrationLink?: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
}

export const fetchSessions = async (): Promise<Session[]> => {
  if (!Array.isArray(agendaSnapshot) || agendaSnapshot.length === 0) {
    throw new Error(
      'CMS snapshot "content/cms/agenda25.json" is missing or empty. Run scripts/snapshot-cms.mjs to regenerate it.',
    );
  }
  return agendaSnapshot as unknown as Session[];
};
