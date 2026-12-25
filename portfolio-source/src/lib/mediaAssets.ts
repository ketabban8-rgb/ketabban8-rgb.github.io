export const MEDIA_DRAFT_BUCKET = "media-drafts";
export const MEDIA_PUBLIC_BUCKET = "media-public";
// Supabase Free permits at most 50 MB (decimal) per file globally.
export const MAX_MEDIA_FILE_BYTES = 50_000_000;
export const TUS_CHUNK_BYTES = 6 * 1024 * 1024;

export type MediaKind = "image" | "video" | "document" | "archive";
export type MediaStatus = "draft" | "published";

export interface MediaAsset {
  id: string;
  original_name: string;
  display_name: string;
  mime_type: string;
  file_size_bytes: number;
  file_type: MediaKind;
  draft_path: string;
  public_path: string | null;
  status: MediaStatus;
  tags: string[];
  created_at: string;
  published_at: string | null;
}

interface AllowedFile {
  kind: MediaKind;
  mime: string;
  aliases?: string[];
}

const ALLOWED_EXTENSIONS: Record<string, AllowedFile> = {
  jpg: { kind: "image", mime: "image/jpeg", aliases: ["image/pjpeg"] },
  jpeg: { kind: "image", mime: "image/jpeg", aliases: ["image/pjpeg"] },
  png: { kind: "image", mime: "image/png" },
  webp: { kind: "image", mime: "image/webp" },
  mp4: { kind: "video", mime: "video/mp4" },
  webm: { kind: "video", mime: "video/webm" },
  pdf: { kind: "document", mime: "application/pdf" },
  docx: { kind: "document", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  xlsx: { kind: "document", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  pptx: { kind: "document", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  csv: { kind: "document", mime: "text/csv", aliases: ["application/csv", "application/vnd.ms-excel"] },
  apk: { kind: "archive", mime: "application/vnd.android.package-archive", aliases: ["application/octet-stream"] },
  zip: { kind: "archive", mime: "application/zip", aliases: ["application/x-zip-compressed", "application/octet-stream"] },
};

export const ACCEPTED_MIME_TYPES = [...new Set(
  Object.values(ALLOWED_EXTENSIONS).flatMap(({ mime, aliases = [] }) => [mime, ...aliases]),
)];

export function validateMediaFile(file: File): { kind: MediaKind; mimeType: string } | { error: string } {
  const extension = file.name.split(".").pop()?.trim().toLowerCase() ?? "";
  const definition = ALLOWED_EXTENSIONS[extension];
  if (!definition) return { error: "نوع این فایل در فهرست مجاز نیست." };
  if (!file.size) return { error: "فایل خالی است." };
  if (file.size > MAX_MEDIA_FILE_BYTES) return { error: "اندازهٔ فایل از سقف ۵۰ مگابایت بیشتر است." };

  const declared = file.type.trim().toLowerCase();
  const accepted = [definition.mime, ...(definition.aliases ?? []), "application/octet-stream"];
  if (declared && !accepted.includes(declared)) {
    return { error: "نوع اعلام‌شده با پسوند فایل سازگار نیست." };
  }
  return { kind: definition.kind, mimeType: definition.mime };
}

export function safeObjectFileName(name: string): string {
  const lastDot = name.lastIndexOf(".");
  const rawExtension = lastDot > 0 ? name.slice(lastDot + 1).toLowerCase() : "";
  const extension = Object.hasOwn(ALLOWED_EXTENSIONS, rawExtension) ? rawExtension : "bin";
  const rawBase = lastDot > 0 ? name.slice(0, lastDot) : name;
  const base = rawBase
    .normalize("NFKC")
    .replace(/[\\/\u0000-\u001f\u007f]/g, "-")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 100);
  return `${base || "file"}.${extension}`;
}

export function formatFileSize(bytes: number, locale: "fa" | "en"): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  const digits = index === 0 ? 0 : 1;
  return `${new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US", { maximumFractionDigits: digits }).format(value)} ${units[index]}`;
}

export function mediaKindLabel(kind: MediaKind, locale: "fa" | "en"): string {
  const labels: Record<MediaKind, Record<"fa" | "en", string>> = {
    image: { fa: "تصویر", en: "Image" },
    video: { fa: "ویدئو", en: "Video" },
    document: { fa: "سند", en: "Document" },
    archive: { fa: "آرشیو / نصب", en: "Archive / installer" },
  };
  return labels[kind][locale];
}
