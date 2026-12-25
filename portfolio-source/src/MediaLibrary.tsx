import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  Archive,
  Check,
  CircleAlert,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  LoaderCircle,
  LockKeyhole,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import { Upload as TusUpload } from "tus-js-client";
import type { Locale } from "./types";
import { adminSupabase } from "./adminSupabase";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./lib/supabaseConfig";
import {
  MEDIA_DRAFT_BUCKET,
  MEDIA_PUBLIC_BUCKET,
  TUS_CHUNK_BYTES,
  formatFileSize,
  mediaKindLabel,
  safeObjectFileName,
  validateMediaFile,
  type MediaAsset,
  type MediaKind,
} from "./lib/mediaAssets";
import "./media.css";

interface MediaSelection {
  url: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
}

interface MediaLibraryProps {
  locale: Locale;
  selectionMode?: boolean;
  allowedKinds?: MediaKind[];
  onSelect?: (selection: MediaSelection) => void;
}

interface UploadTask {
  id: string;
  file: File;
  kind: MediaKind;
  mimeType: string;
  objectPath: string;
  progress: number;
  status: "queued" | "uploading" | "done" | "failed" | "cancelled";
  error?: string;
}

const COPY = {
  fa: {
    library: "کتابخانهٔ رسانه",
    explanation: "فایل‌ها ابتدا خصوصی می‌مانند. عمومی‌کردن هر فایل یک اقدام جداگانه است.",
    privateFirst: "بارگذاری خصوصی",
    privacy: "پیش‌نویس خصوصی",
    upload: "افزودن فایل",
    drop: "فایل‌ها را اینجا رها کنید یا برای انتخاب کلیک کنید",
    allowed: "JPG، PNG، WebP، MP4، WebM، PDF، DOCX، XLSX، PPTX، CSV، APK و ZIP",
    maxSize: "حداکثر ۵۰ مگابایت برای هر فایل",
    search: "جست‌وجو در نام، عنوان یا برچسب…",
    allTypes: "همهٔ گروه‌ها",
    allStates: "همهٔ وضعیت‌ها",
    draft: "خصوصی",
    published: "عمومی",
    image: "تصویر",
    video: "ویدئو",
    document: "سند",
    archive: "آرشیو / نصب",
    noAssets: "هنوز فایلی در کتابخانه نیست.",
    noMatches: "فایلی با این فیلتر پیدا نشد.",
    refresh: "بارگیری دوباره",
    loading: "در حال بارگیری…",
    name: "عنوان نمایشی",
    category: "گروه",
    tags: "برچسب‌ها با ویرگول جدا شوند",
    edit: "ویرایش مشخصات",
    save: "ذخیرهٔ مشخصات",
    cancel: "انصراف",
    makePublic: "انتشار در bucket عمومی",
    unpublish: "خصوصی‌کردن",
    copyUrl: "کپی URL عمومی",
    copied: "پیوند عمومی کپی شد.",
    choose: "انتخاب این فایل",
    download: "دریافت فایل",
    delete: "حذف فایل",
    uploadRunning: "در حال بارگذاری…",
    queued: "در صف",
    retry: "تلاش دوباره",
    cancelUpload: "لغو بارگذاری",
    completed: "بارگذاری شد",
    cancelled: "لغو شد",
    failed: "بارگذاری انجام نشد.",
    sessionError: "نشست مدیر معتبر نیست؛ دوباره وارد شوید.",
    configError: "پیکربندی Supabase در دسترس نیست.",
    loadError: "کتابخانه بارگیری نشد. migration، اتصال و نشست مدیر را بررسی کنید.",
    schemaMissing: "جدول کتابخانهٔ رسانه در پایگاه‌داده نصب نشده است (PGRST205). migration کتابخانه را بررسی کنید.",
    uploadError: "آپلود نشد. اتصال، نشست مدیر و محدودیت نوع/اندازهٔ Storage را بررسی کنید.",
    uploadTypeError: "فایل رد شد.",
    tooManyFiles: "هر بار حداکثر ۱۰ فایل انتخاب کنید.",
    metadataError: "تغییر مشخصات ذخیره نشد.",
    publishConfirm: "انتشار یعنی هرکس URL فایل را داشته باشد می‌تواند آن را دریافت کند. محتوای فایل اسکن بدافزار نمی‌شود. ادامه می‌دهید؟",
    unpublishConfirm: "فایل از دسترس عمومی خارج شود؟ اگر به محتوای سایت پیوند داشته باشد، عملیات متوقف می‌شود.",
    deleteConfirm: "فایل خصوصی و نسخهٔ عمومی آن حذف شوند؟ این کار پس از تأیید پیوندها برگشت‌پذیر نیست.",
    referenced: "این فایل هنوز در محتوای سایت استفاده می‌شود. ابتدا پیوند پروژه را تغییر دهید و محتوای سایت را ذخیره کنید.",
    notAdmin: "نشست معتبر مدیر برای این عملیات لازم است.",
    copyError: "کپی پیوند انجام نشد.",
    publishError: "انتشار کامل نشد. وضعیت فایل را تازه‌سازی کنید و در صورت نیاز دوباره تلاش کنید.",
    deleteError: "حذف کامل نشد. کتابخانه را تازه کنید و وضعیت فایل را بررسی کنید.",
    selectHint: "فقط فایل‌های منتشرشده قابل انتخاب‌اند؛ فایل خصوصی به محتوای عمومی راه پیدا نمی‌کند.",
    securityHint: "فایل‌های APK، ZIP و سند فقط برای دریافت پیوند هستند؛ سامانه آن‌ها را اسکن یا اجرا نمی‌کند.",
    emptySelection: "برای استفاده در سایت، ابتدا فایل را عمداً عمومی کنید.",
    selectTitle: "انتخاب از کتابخانهٔ رسانه",
    allStatus: "همه",
  },
  en: {
    library: "Media library",
    explanation: "Files stay private first. Making a file public is a separate, explicit action.",
    privateFirst: "Private uploads",
    privacy: "Private draft",
    upload: "Add files",
    drop: "Drop files here or click to choose",
    allowed: "JPG, PNG, WebP, MP4, WebM, PDF, DOCX, XLSX, PPTX, CSV, APK and ZIP",
    maxSize: "Up to 50 MB per file",
    search: "Search names, titles or tags…",
    allTypes: "All types",
    allStates: "All statuses",
    draft: "Private",
    published: "Public",
    image: "Image",
    video: "Video",
    document: "Document",
    archive: "Archive / installer",
    noAssets: "The library is empty.",
    noMatches: "No files match these filters.",
    refresh: "Refresh",
    loading: "Loading…",
    name: "Display name",
    category: "Type",
    tags: "Tags, separated by commas",
    edit: "Edit details",
    save: "Save details",
    cancel: "Cancel",
    makePublic: "Publish to public bucket",
    unpublish: "Make private",
    copyUrl: "Copy public URL",
    copied: "Public link copied.",
    choose: "Use this file",
    download: "Download file",
    delete: "Delete file",
    uploadRunning: "Uploading…",
    queued: "Queued",
    retry: "Retry",
    cancelUpload: "Cancel upload",
    completed: "Uploaded",
    cancelled: "Cancelled",
    failed: "Upload failed.",
    sessionError: "The administrator session is invalid. Sign in again.",
    configError: "Supabase configuration is unavailable.",
    loadError: "Could not load the library. Check the migration, connection and administrator session.",
    schemaMissing: "The media-library table is missing from the database schema (PGRST205). Check the media-library migration.",
    uploadError: "Upload failed. Check the connection, administrator session, and Storage type/size limits.",
    uploadTypeError: "File rejected.",
    tooManyFiles: "Choose no more than 10 files at a time.",
    metadataError: "Could not save the file details.",
    publishConfirm: "Publishing means anyone with the file URL can download it. Files are not malware-scanned. Continue?",
    unpublishConfirm: "Remove public access? This is blocked if the file is linked from site content.",
    deleteConfirm: "Delete the private file and its public copy? This cannot be undone after reference checks.",
    referenced: "This file is still used in site content. Change the project link and save the content first.",
    notAdmin: "A valid administrator session is required for this action.",
    copyError: "Could not copy the link.",
    publishError: "Publishing did not finish. Refresh the asset status and retry if needed.",
    deleteError: "Deletion did not finish. Refresh the library and check the asset status.",
    selectHint: "Only published files can be selected; a private file cannot be inserted into public content.",
    securityHint: "APK, ZIP and documents are download links only; the system does not scan or execute them.",
    emptySelection: "To use this file on the site, publish it intentionally first.",
    selectTitle: "Choose from media library",
    allStatus: "All",
  },
} as const;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "";
}

function errorCode(error: unknown): string | undefined {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  return undefined;
}

function getAssetUrl(asset: MediaAsset): string | null {
  if (!adminSupabase || !asset.public_path) return null;
  return adminSupabase.storage.from(MEDIA_PUBLIC_BUCKET).getPublicUrl(asset.public_path).data.publicUrl;
}

function formatDate(value: string, locale: Locale): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", { dateStyle: "medium" }).format(date);
}

function iconForKind(kind: MediaKind) {
  if (kind === "image") return ImageIcon;
  if (kind === "video") return Video;
  if (kind === "archive") return Archive;
  return FileText;
}

function getTusEndpoint(): string {
  try {
    const url = new URL(SUPABASE_URL);
    if (url.hostname.endsWith(".supabase.co")) {
      const projectRef = url.hostname.slice(0, -".supabase.co".length);
      return `https://${projectRef}.storage.supabase.co/storage/v1/upload/resumable`;
    }
    return new URL("/storage/v1/upload/resumable", SUPABASE_URL).toString();
  } catch {
    return "";
  }
}

export function MediaLibrary({ locale, selectionMode = false, allowedKinds, onSelect }: MediaLibraryProps) {
  const t = COPY[locale];
  const client = adminSupabase;
  const isFa = locale === "fa";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploaderById = useRef(new Map<string, TusUpload>());
  const cancelledIds = useRef(new Set<string>());
  const queue = useRef<UploadTask[]>([]);
  const processingQueue = useRef(false);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | MediaKind>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "published">("all");
  const [loading, setLoading] = useState(true);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editTags, setEditTags] = useState("");

  const refresh = useCallback(async () => {
    if (!client) {
      setError(t.configError);
      setAssets([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { data, error: listError } = await client
        .from("media_assets")
        .select("id, original_name, display_name, mime_type, file_size_bytes, file_type, draft_path, public_path, status, tags, created_at, published_at")
        .order("created_at", { ascending: false });
      if (listError) throw listError;
      const nextAssets = (data ?? []) as MediaAsset[];
      setAssets(nextAssets);
      const previews: Record<string, string> = {};
      await Promise.all(nextAssets.filter((asset) => asset.status === "draft" && (asset.file_type === "image" || asset.file_type === "video")).map(async (asset) => {
        const result = await client.storage.from(MEDIA_DRAFT_BUCKET).createSignedUrl(asset.draft_path, 900);
        if (!result.error && result.data?.signedUrl) previews[asset.id] = result.data.signedUrl;
      }));
      setPreviewUrls(previews);
    } catch (error) {
      const code = errorCode(error);
      setError(code === "PGRST205" ? t.schemaMissing : code ? `${t.loadError} (${code})` : t.loadError);
    } finally {
      setLoading(false);
    }
  }, [client, t.configError, t.loadError, t.schemaMissing]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const isReferencedInPublicContent = useCallback(async (asset: MediaAsset): Promise<boolean> => {
    if (!client || !asset.public_path) return false;
    const { data, error: readError } = await client.from("site_content").select("content").eq("id", 1).maybeSingle();
    if (readError) throw readError;
    const serialized = JSON.stringify(data?.content ?? {});
    const publicUrl = getAssetUrl(asset);
    return serialized.includes(asset.public_path) || Boolean(publicUrl && serialized.includes(publicUrl));
  }, [client]);

  const uploadOne = useCallback(async (task: UploadTask): Promise<void> => {
    if (!client) {
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: "failed", error: t.configError } : item));
      return;
    }
    if (cancelledIds.current.has(task.id)) return;
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: "uploading", progress: 0, error: undefined } : item));
    try {
      const sessionResult = await client.auth.getSession();
      const session = sessionResult.data.session;
      if (sessionResult.error || !session?.access_token) throw new Error("SESSION_REQUIRED");
      const endpoint = getTusEndpoint();
      if (!endpoint || !SUPABASE_PUBLISHABLE_KEY) throw new Error("SUPABASE_CONFIG_REQUIRED");

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const complete = (run: () => void) => {
          if (settled) return;
          settled = true;
          uploaderById.current.delete(task.id);
          run();
        };
        const uploader = new TusUpload(task.file, {
          endpoint,
          chunkSize: TUS_CHUNK_BYTES,
          retryDelays: [0, 3000, 5000, 10000, 20000],
          uploadDataDuringCreation: true,
          storeFingerprintForResuming: true,
          removeFingerprintOnSuccess: true,
          fingerprint: async () => `veisi-media-${task.id}`,
          headers: {
            authorization: `Bearer ${session.access_token}`,
            apikey: SUPABASE_PUBLISHABLE_KEY,
            "x-upsert": "false",
          },
          metadata: {
            bucketName: MEDIA_DRAFT_BUCKET,
            objectName: task.objectPath,
            contentType: task.mimeType,
            cacheControl: "3600",
            metadata: JSON.stringify({ assetId: task.id, fileType: task.kind }),
          },
          onBeforeRequest: async (request) => {
            const latest = await client.auth.getSession();
            if (latest.error || !latest.data.session?.access_token) throw new Error("SESSION_REQUIRED");
            request.setHeader("authorization", `Bearer ${latest.data.session.access_token}`);
            request.setHeader("apikey", SUPABASE_PUBLISHABLE_KEY);
          },
          onProgress: (uploaded, total) => {
            const progress = total > 0 ? Math.min(100, Math.round(uploaded / total * 100)) : 0;
            setTasks((current) => current.map((item) => item.id === task.id ? { ...item, progress } : item));
          },
          onError: (uploadError) => {
            if (cancelledIds.current.has(task.id)) complete(resolve);
            else complete(() => reject(uploadError));
          },
          onSuccess: () => {
            void (async () => {
              if (cancelledIds.current.has(task.id)) {
                await client.storage.from(MEDIA_DRAFT_BUCKET).remove([task.objectPath]);
                complete(resolve);
                return;
              }
              const { error: insertError } = await client.from("media_assets").insert({
                id: task.id,
                original_name: task.file.name.slice(0, 255),
                display_name: task.file.name.slice(0, 255),
                mime_type: task.mimeType,
                file_size_bytes: task.file.size,
                file_type: task.kind,
                draft_path: task.objectPath,
                status: "draft",
                tags: [],
              });
              if (insertError) {
                await client.storage.from(MEDIA_DRAFT_BUCKET).remove([task.objectPath]);
                throw insertError;
              }
              complete(resolve);
            })().catch((saveError: unknown) => complete(() => reject(saveError)));
          },
        });
        uploaderById.current.set(task.id, uploader);
        void uploader.findPreviousUploads().then((previous) => {
          if (cancelledIds.current.has(task.id)) {
            complete(resolve);
            return;
          }
          if (previous.length) uploader.resumeFromPreviousUpload(previous[0]);
          uploader.start();
        }).catch((uploadError: unknown) => complete(() => reject(uploadError)));
      });
      if (!cancelledIds.current.has(task.id)) {
        setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: "done", progress: 100, error: undefined } : item));
        await refresh();
      }
    } catch (uploadError) {
      if (cancelledIds.current.has(task.id)) return;
      const friendly = errorMessage(uploadError) === "SESSION_REQUIRED" ? t.sessionError : t.uploadError;
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: "failed", error: friendly } : item));
    }
  }, [client, refresh, t.configError, t.sessionError, t.uploadError]);

  const processQueue = useCallback(async () => {
    if (processingQueue.current) return;
    processingQueue.current = true;
    try {
      while (queue.current.length) {
        const task = queue.current.shift();
        if (!task || cancelledIds.current.has(task.id)) continue;
        await uploadOne(task);
      }
    } finally {
      processingQueue.current = false;
      if (queue.current.length) void processQueue();
    }
  }, [uploadOne]);

  const addFiles = (fileList: FileList | File[]) => {
    setError("");
    setNotice("");
    const files = Array.from(fileList);
    if (files.length > 10) {
      setError(t.tooManyFiles);
      return;
    }
    const accepted: UploadTask[] = [];
    const rejected: string[] = [];
    for (const file of files) {
      const result = validateMediaFile(file);
      if ("error" in result) {
        rejected.push(`${file.name}: ${result.error}`);
        continue;
      }
      const id = crypto.randomUUID();
      accepted.push({
        id,
        file,
        kind: result.kind,
        mimeType: result.mimeType,
        objectPath: `${id}/${safeObjectFileName(file.name)}`,
        progress: 0,
        status: "queued",
      });
    }
    if (rejected.length) setError(`${t.uploadTypeError} ${rejected.join(" · ")}`);
    if (!accepted.length) return;
    setTasks((current) => [...accepted, ...current]);
    queue.current.push(...accepted);
    void processQueue();
  };

  const cancelUpload = (task: UploadTask) => {
    cancelledIds.current.add(task.id);
    queue.current = queue.current.filter((queued) => queued.id !== task.id);
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: "cancelled", error: undefined } : item));
    const uploader = uploaderById.current.get(task.id);
    if (uploader) void (async () => {
      try {
        const previous = await uploader.findPreviousUploads();
        await uploader.abort(true);
        for (const upload of previous) await uploader.options.urlStorage?.removeUpload(upload.urlStorageKey);
      } catch {
        // The admin can still retry; the TUS server expires abandoned partial uploads.
      }
    })();
  };

  const publicUrl = (asset: MediaAsset) => getAssetUrl(asset);

  const publishAsset = async (asset: MediaAsset) => {
    if (!client || !window.confirm(t.publishConfirm)) return;
    setBusyId(asset.id);
    setError("");
    setNotice("");
    let copiedPath: string | null = null;
    try {
      const status = await client.rpc("get_admin_session_status");
      const statusRow = Array.isArray(status.data) ? status.data[0] : status.data;
      if (status.error || !statusRow || typeof statusRow !== "object" || !(statusRow as { active?: unknown }).active) throw new Error("NOT_ADMIN");
      const fileName = safeObjectFileName(asset.original_name);
      copiedPath = `${asset.id}/${crypto.randomUUID()}-${fileName}`;
      const { error: copyError } = await client.storage.from(MEDIA_DRAFT_BUCKET).copy(asset.draft_path, copiedPath, { destinationBucket: MEDIA_PUBLIC_BUCKET });
      if (copyError) throw copyError;
      const { data, error: updateError } = await client
        .from("media_assets")
        .update({ public_path: copiedPath, status: "published", published_at: new Date().toISOString() })
        .eq("id", asset.id)
        .eq("status", "draft")
        .select("id")
        .maybeSingle();
      if (updateError || !data) {
        await client.storage.from(MEDIA_PUBLIC_BUCKET).remove([copiedPath]);
        copiedPath = null;
        throw updateError ?? new Error("Asset status changed in another session.");
      }
      setNotice(t.published);
      await refresh();
    } catch (publishError) {
      if (copiedPath) await client.storage.from(MEDIA_PUBLIC_BUCKET).remove([copiedPath]);
      setError(errorMessage(publishError) === "NOT_ADMIN" ? t.notAdmin : t.publishError);
    } finally {
      setBusyId(null);
    }
  };

  const unpublishAsset = async (asset: MediaAsset) => {
    if (!client || !asset.public_path || !window.confirm(t.unpublishConfirm)) return;
    setBusyId(asset.id);
    setError("");
    setNotice("");
    try {
      if (await isReferencedInPublicContent(asset)) {
        setError(t.referenced);
        return;
      }
      const { error: removeError } = await client.storage.from(MEDIA_PUBLIC_BUCKET).remove([asset.public_path]);
      if (removeError) throw removeError;
      const { data, error: updateError } = await client
        .from("media_assets")
        .update({ public_path: null, status: "draft", published_at: null })
        .eq("id", asset.id)
        .eq("public_path", asset.public_path)
        .select("id")
        .maybeSingle();
      if (updateError || !data) throw updateError ?? new Error("Asset status changed in another session.");
      setNotice(t.privacy);
      await refresh();
    } catch {
      setError(t.publishError);
    } finally {
      setBusyId(null);
    }
  };

  const deleteAsset = async (asset: MediaAsset) => {
    if (!client || !window.confirm(t.deleteConfirm)) return;
    setBusyId(asset.id);
    setError("");
    setNotice("");
    try {
      if (asset.public_path && await isReferencedInPublicContent(asset)) {
        setError(t.referenced);
        return;
      }
      if (asset.public_path) {
        const { error: publicDeleteError } = await client.storage.from(MEDIA_PUBLIC_BUCKET).remove([asset.public_path]);
        if (publicDeleteError) throw publicDeleteError;
      }
      const { error: draftDeleteError } = await client.storage.from(MEDIA_DRAFT_BUCKET).remove([asset.draft_path]);
      if (draftDeleteError) throw draftDeleteError;
      const { error: rowDeleteError } = await client.from("media_assets").delete().eq("id", asset.id);
      if (rowDeleteError) throw rowDeleteError;
      setNotice(t.delete);
      await refresh();
    } catch {
      setError(t.deleteError);
    } finally {
      setBusyId(null);
    }
  };

  const saveMetadata = async (asset: MediaAsset) => {
    if (!client) return;
    const displayName = editName.trim().slice(0, 255);
    const tags = [...new Set(editTags.split(",").map((tag) => tag.trim()).filter(Boolean))].slice(0, 30);
    if (!displayName) {
      setError(t.metadataError);
      return;
    }
    setBusyId(asset.id);
    try {
      const { error: updateError } = await client.from("media_assets").update({ display_name: displayName, tags }).eq("id", asset.id);
      if (updateError) throw updateError;
      setEditingId(null);
      setNotice(t.save);
      await refresh();
    } catch {
      setError(t.metadataError);
    } finally {
      setBusyId(null);
    }
  };

  const copyUrl = async (asset: MediaAsset) => {
    const url = publicUrl(asset);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setNotice(t.copied);
      setError("");
    } catch {
      setError(t.copyError);
    }
  };

  const selectAsset = (asset: MediaAsset) => {
    const url = publicUrl(asset);
    if (!url || !onSelect) return;
    onSelect({ url, name: asset.display_name || asset.original_name, mimeType: asset.mime_type, sizeBytes: asset.file_size_bytes });
  };

  const visibleAssets = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase(locale === "fa" ? "fa-IR" : "en-US");
    return assets.filter((asset) => {
      if (selectionMode && (asset.status !== "published" || (allowedKinds && !allowedKinds.includes(asset.file_type)))) return false;
      if (!selectionMode && kindFilter !== "all" && asset.file_type !== kindFilter) return false;
      if (!selectionMode && statusFilter !== "all" && asset.status !== statusFilter) return false;
      if (!normalized) return true;
      return [asset.display_name, asset.original_name, ...asset.tags].some((value) => value.toLocaleLowerCase(locale === "fa" ? "fa-IR" : "en-US").includes(normalized));
    });
  }, [allowedKinds, assets, kindFilter, locale, search, selectionMode, statusFilter]);

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) addFiles(event.target.files);
    event.target.value = "";
  };
  const onDragOver = (event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setDragActive(true); };
  const onDragLeave = (event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setDragActive(false); };
  const onDrop = (event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setDragActive(false); addFiles(event.dataTransfer.files); };

  const statusLabel = (status: UploadTask["status"]) => {
    if (status === "queued") return t.queued;
    if (status === "uploading") return t.uploadRunning;
    if (status === "done") return t.completed;
    if (status === "cancelled") return t.cancelled;
    return t.failed;
  };

  return (
    <section className={`media-library${selectionMode ? " media-library--picker" : ""}`} dir={isFa ? "rtl" : "ltr"}>
      {!selectionMode && <>
        <div className="media-library-heading">
          <div><small>{t.privateFirst}</small><h2>{t.library}</h2><p>{t.explanation}</p></div>
          <button type="button" className="admin-secondary media-refresh" onClick={() => void refresh()} disabled={loading}><LoaderCircle size={15} className={loading ? "media-spin" : ""} />{t.refresh}</button>
        </div>
        <div className="media-security-note"><ShieldCheck size={17} /><span>{t.securityHint}</span></div>
        <div className={`media-dropzone${dragActive ? " is-dragging" : ""}`} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop} onClick={() => fileInputRef.current?.click()} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") fileInputRef.current?.click(); }}>
          <input ref={fileInputRef} type="file" multiple hidden accept=".jpg,.jpeg,.png,.webp,.mp4,.webm,.pdf,.docx,.xlsx,.pptx,.csv,.apk,.zip" onChange={handleFiles} />
          <span className="media-drop-icon"><UploadCloud size={23} /></span>
          <strong>{t.drop}</strong>
          <small>{t.allowed}</small>
          <small>{t.maxSize} · TUS {Math.round(TUS_CHUNK_BYTES / 1024 / 1024)} MB</small>
        </div>
      </>}

      {selectionMode && <div className="media-picker-heading"><LockKeyhole size={17} /><span>{t.selectTitle}</span><p>{t.selectHint}</p><button type="button" className="icon-button" onClick={() => onSelect?.({ url: "", name: "", mimeType: "", sizeBytes: 0 })} aria-label={t.cancel}><X size={17} /></button></div>}

      {(error || notice) && <div className={error ? "media-feedback is-error" : "media-feedback"} role="status"><span>{error ? <CircleAlert size={16} /> : <Check size={16} />}</span><span>{error || notice}</span><button type="button" onClick={() => { setError(""); setNotice(""); }} aria-label={t.cancel}><X size={14} /></button></div>}

      {tasks.length > 0 && !selectionMode && <div className="media-uploads" aria-live="polite">
        <div className="media-section-title"><strong>{t.upload}</strong><small>{tasks.filter((task) => task.status === "queued" || task.status === "uploading").length} {t.uploadRunning}</small></div>
        {tasks.slice(0, 10).map((task) => <div className="media-upload-row" key={task.id}>
          <div className="media-upload-name"><span>{task.status === "uploading" ? <LoaderCircle size={16} className="media-spin" /> : task.status === "done" ? <Check size={16} /> : <FileText size={16} />}</span><div><strong>{task.file.name}</strong><small>{formatFileSize(task.file.size, locale)} · {statusLabel(task.status)}{task.error ? ` · ${task.error}` : ""}</small></div></div>
          {task.status === "uploading" || task.status === "queued" ? <div className="media-task-actions"><span>{task.status === "uploading" ? `${task.progress}%` : ""}</span><button type="button" className="media-icon-action" title={t.cancelUpload} aria-label={t.cancelUpload} onClick={() => cancelUpload(task)}><X size={15} /></button></div> : (task.status === "failed" || task.status === "cancelled") ? <button type="button" className="media-link-action" onClick={() => { cancelledIds.current.delete(task.id); queue.current.push(task); setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: "queued", progress: 0, error: undefined } : item)); void processQueue(); }}>{t.retry}</button> : null}
          {(task.status === "uploading" || task.status === "queued") && <div className="media-progress"><span style={{ width: `${task.status === "queued" ? 0 : task.progress}%` }} /></div>}
        </div>)}
      </div>}

      <div className="media-toolbar">
        <label className="media-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.search} /></label>
        {!selectionMode && <>
          <select aria-label={t.allTypes} value={kindFilter} onChange={(event) => setKindFilter(event.target.value as "all" | MediaKind)}>
            <option value="all">{t.allTypes}</option><option value="image">{t.image}</option><option value="video">{t.video}</option><option value="document">{t.document}</option><option value="archive">{t.archive}</option>
          </select>
          <select aria-label={t.allStates} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | "draft" | "published")}>
            <option value="all">{t.allStatus}</option><option value="draft">{t.draft}</option><option value="published">{t.published}</option>
          </select>
        </>}
      </div>

      {loading ? <div className="media-empty"><LoaderCircle size={18} className="media-spin" />{t.loading}</div> : visibleAssets.length === 0 ? <div className="media-empty"><FileText size={20} /><span>{assets.length ? t.noMatches : selectionMode ? t.emptySelection : t.noAssets}</span></div> : <div className="media-grid">
        {visibleAssets.map((asset) => {
          const KindIcon = iconForKind(asset.file_type);
          const url = publicUrl(asset);
          const preview = asset.status === "published" ? url : previewUrls[asset.id];
          const editing = editingId === asset.id;
          const busy = busyId === asset.id;
          return <article className="media-asset-card" key={asset.id}>
            <div className={`media-asset-preview is-${asset.file_type}`}>
              {asset.file_type === "image" && preview ? <img src={preview} alt="" loading="lazy" /> : asset.file_type === "video" && preview ? <video src={preview} muted preload="metadata" /> : <span className="media-file-icon"><KindIcon size={26} /></span>}
              <span className={`media-status-badge ${asset.status === "published" ? "is-public" : "is-private"}`}>{asset.status === "published" ? <><Check size={12} />{t.published}</> : <><LockKeyhole size={12} />{t.draft}</>}</span>
            </div>
            <div className="media-asset-body">
              {editing ? <div className="media-edit-fields">
                <label><span>{t.name}</span><input maxLength={255} value={editName} onChange={(event) => setEditName(event.target.value)} /></label>
                <label><span>{t.tags}</span><input value={editTags} onChange={(event) => setEditTags(event.target.value)} /></label>
                <div className="media-card-actions"><button type="button" className="admin-primary" disabled={busy} onClick={() => void saveMetadata(asset)}>{t.save}</button><button type="button" className="admin-secondary" onClick={() => setEditingId(null)}>{t.cancel}</button></div>
              </div> : <>
                <div className="media-asset-title-row"><div><strong title={asset.display_name}>{asset.display_name}</strong><small title={asset.original_name}>{asset.original_name}</small></div><span className="media-kind-pill">{mediaKindLabel(asset.file_type, locale)}</span></div>
                <div className="media-asset-meta"><span>{formatFileSize(asset.file_size_bytes, locale)}</span><span>{formatDate(asset.created_at, locale)}</span><span>{asset.mime_type}</span></div>
                {asset.tags.length > 0 && <div className="media-tags">{asset.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>}
                {!selectionMode && <div className="media-card-actions">
                  {asset.status === "draft" ? <button type="button" className="admin-primary" disabled={busy} onClick={() => void publishAsset(asset)}>{busy ? <LoaderCircle size={14} className="media-spin" /> : <UploadCloud size={14} />}{t.makePublic}</button> : <>
                    <button type="button" className="admin-secondary" disabled={busy} onClick={() => void copyUrl(asset)}><Copy size={14} />{t.copyUrl}</button>
                    <a className="admin-secondary media-download" href={url ?? undefined} target="_blank" rel="noreferrer" download><Download size={14} />{t.download}</a>
                    <button type="button" className="admin-secondary" disabled={busy} onClick={() => void unpublishAsset(asset)}>{t.unpublish}</button>
                  </>}
                  <button type="button" className="media-icon-action" title={t.edit} aria-label={t.edit} disabled={busy} onClick={() => { setEditingId(asset.id); setEditName(asset.display_name); setEditTags(asset.tags.join(", ")); }}><FileText size={15} /></button>
                  <button type="button" className="media-icon-action is-danger" title={t.delete} aria-label={t.delete} disabled={busy} onClick={() => void deleteAsset(asset)}>{busy ? <LoaderCircle size={15} className="media-spin" /> : <Trash2 size={15} />}</button>
                </div>}
                {selectionMode && asset.status === "published" && <button type="button" className="admin-primary media-select-button" onClick={() => selectAsset(asset)}>{t.choose}</button>}
              </>}
            </div>
          </article>;
        })}
      </div>}
      {!selectionMode && <p className="media-library-footnote"><LockKeyhole size={13} />{t.privacy}</p>}
    </section>
  );
}
