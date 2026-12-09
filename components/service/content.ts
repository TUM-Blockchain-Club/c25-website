import speakersSnapshot from "@/content/cms/speakers25.json";
import sideEventsSnapshot from "@/content/cms/side-events25.json";
import workshopsSnapshot from "@/content/cms/workshops25.json";

export interface SpeakerItem {
  name: string;
  profile_photo: string;
  description: string;
  company_name: string;
  url: string;
  priority: number;
}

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

export interface SideEvent {
  id: number;
  documentId: string;
  title: string;
  description: string;
  link: string;
  startTime: string;
  endTime: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  image?: ProfilePicture | null;
}

export interface Workshop {
  id: number;
  documentId: string;
  title: string;
  description: string;
  url: string;
  backgroundImg: ProfilePicture | null;
  room: string;
  starttime: string;
  endtime: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
}

export default Speaker;

function assertNonEmptySnapshot<T>(data: unknown, snapshotPath: string): T[] {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(
      `CMS snapshot "${snapshotPath}" is missing or empty. Run scripts/snapshot-cms.mjs to regenerate it.`,
    );
  }
  return data as T[];
}

export const fetchSpeakers = async (): Promise<Speaker[]> => {
  return assertNonEmptySnapshot<Speaker>(
    speakersSnapshot,
    "content/cms/speakers25.json",
  );
};

export const fetchSideEvents = async (): Promise<SideEvent[]> => {
  return assertNonEmptySnapshot<SideEvent>(
    sideEventsSnapshot,
    "content/cms/side-events25.json",
  );
};

export const fetchWorkshops = async (): Promise<Workshop[]> => {
  return assertNonEmptySnapshot<Workshop>(
    workshopsSnapshot,
    "content/cms/workshops25.json",
  );
};
