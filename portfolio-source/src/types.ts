export type Locale = "fa" | "en";
export type Localized = Record<Locale, string>;
export type LocalizedList = Record<Locale, string[]>;

export interface Category {
  id: string;
  label: Localized;
}

export interface Service {
  id: string;
  title: Localized;
  summary: Localized;
  items?: LocalizedList;
}

export interface ProjectAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export interface Project {
  id: string;
  title: Localized;
  summary: Localized;
  category: string;
  tags: string[];
  cover: string;
  video?: string;
  url?: string;
  year: string;
  details: Localized;
  attachments?: ProjectAttachment[];
  isPlaceholder: boolean;
  visible: boolean;
}

export interface Article {
  id: string;
  title: Localized;
  summary: Localized;
  url: string;
}

export interface SiteCopy {
  name: Localized;
  brand: string;
  role: Localized;
  about: Localized;
  email: string;
  phone?: string;
  telegram?: string;
  instagram?: string;
}

export interface ContentData {
  version: 1;
  site: SiteCopy;
  categories: Category[];
  services: Service[];
  projects: Project[];
  articles: Article[];
}

export const blankContent: ContentData = {
  version: 1,
  site: {
    name: { fa: "محمد مهرداد ویسی", en: "Mohammad Mehrdad Veisi" },
    brand: "MV",
    role: { fa: "", en: "" },
    about: { fa: "", en: "" },
    email: "",
    phone: "",
    telegram: "",
    instagram: "",
  },
  categories: [],
  services: [],
  projects: [],
  articles: [],
};

export function isContentData(value: unknown): value is ContentData {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<ContentData>;
  const localized = (item: unknown) =>
    !!item && typeof item === "object" && typeof (item as Localized).fa === "string" && typeof (item as Localized).en === "string";
  const localizedList = (item: unknown) =>
    !!item && typeof item === "object" && Array.isArray((item as LocalizedList).fa) &&
    (item as LocalizedList).fa.every((entry) => typeof entry === "string") &&
    Array.isArray((item as LocalizedList).en) && (item as LocalizedList).en.every((entry) => typeof entry === "string");
  return (
    data.version === 1 &&
    !!data.site && localized(data.site.name) && localized(data.site.role) && localized(data.site.about) &&
    typeof data.site.email === "string" &&
    (data.site.phone === undefined || typeof data.site.phone === "string") &&
    (data.site.telegram === undefined || typeof data.site.telegram === "string") &&
    (data.site.instagram === undefined || typeof data.site.instagram === "string") &&
    Array.isArray(data.categories) && data.categories.every((item) => !!item && typeof item.id === "string" && localized(item.label)) &&
    Array.isArray(data.services) && data.services.every((item) =>
      !!item && typeof item.id === "string" && localized(item.title) && localized(item.summary) &&
      (item.items === undefined || localizedList(item.items))
    ) &&
    Array.isArray(data.projects) && data.projects.every((item) =>
      !!item && typeof item.id === "string" && localized(item.title) && localized(item.summary) && typeof item.category === "string" &&
      Array.isArray(item.tags) && typeof item.cover === "string" &&
      (item.video === undefined || typeof item.video === "string") &&
      (item.url === undefined || (typeof item.url === "string" && (item.url === "" || /^https?:\/\//i.test(item.url)))) &&
      typeof item.year === "string" && localized(item.details) &&
      (item.attachments === undefined || (Array.isArray(item.attachments) && item.attachments.every((attachment) =>
        !!attachment && typeof attachment.id === "string" && typeof attachment.name === "string" &&
        typeof attachment.url === "string" && /^https?:\/\//i.test(attachment.url) && typeof attachment.mimeType === "string" &&
        typeof attachment.sizeBytes === "number" && Number.isFinite(attachment.sizeBytes) && attachment.sizeBytes >= 0
      ))) &&
      typeof item.isPlaceholder === "boolean" && typeof item.visible === "boolean"
    ) &&
    Array.isArray(data.articles)
  );
}
