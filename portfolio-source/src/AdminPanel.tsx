import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CircleAlert,
  FileJson2,
  FolderKanban,
  Image as ImageIcon,
  LogOut,
  Mail,
  Paperclip,
  Plus,
  Save,
  Settings2,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { isContentData, type ContentData, type Locale, type Localized, type Project, type ProjectAttachment } from "./types";
import { MediaLibrary } from "./MediaLibrary";
import { InquiryInbox } from "./InquiryInbox";
import "./project-media.css";

const BASE = import.meta.env.BASE_URL;
type Tab = "projects" | "profile" | "data" | "media" | "inquiries";

function blankProject(categories: ContentData["categories"]): Project {
  return {
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? `project-${crypto.randomUUID()}` : `project-${Date.now()}`,
    title: { fa: "عنوان پروژه", en: "Project title" },
    summary: { fa: "خلاصهٔ کوتاه پروژه", en: "Short project summary" },
    category: categories[0]?.id ?? "web",
    tags: [],
    cover: "/assets/scene-work.webp",
    video: "",
    url: "",
    year: "",
    details: { fa: "توضیحات پروژه", en: "Project details" },
    attachments: [],
    isPlaceholder: false,
    visible: true,
  };
}

function LocalizedField({ label, value, onChange, multiline = false }: {
  label: string;
  value: Localized;
  onChange: (locale: Locale, next: string) => void;
  multiline?: boolean;
}) {
  return (
    <fieldset className="localized-field">
      <legend>{label}</legend>
      <label><span>فارسی</span>{multiline ? <textarea rows={3} value={value.fa} onChange={(event) => onChange("fa", event.target.value)} /> : <input value={value.fa} onChange={(event) => onChange("fa", event.target.value)} />}</label>
      <label><span>English</span>{multiline ? <textarea rows={3} dir="ltr" value={value.en} onChange={(event) => onChange("en", event.target.value)} /> : <input dir="ltr" value={value.en} onChange={(event) => onChange("en", event.target.value)} />}</label>
    </fieldset>
  );
}

function ProjectEditor({ project, categories, locale, onSave, onCancel }: {
  project: Project;
  categories: ContentData["categories"];
  locale: Locale;
  onSave: (project: Project) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Project>(project);
  const [pickerField, setPickerField] = useState<"cover" | "video" | "attachment" | null>(null);
  const fa = locale === "fa";
  const setLocalized = (field: "title" | "summary" | "details", language: Locale, value: string) => {
    setDraft((current) => ({ ...current, [field]: { ...current[field], [language]: value } }));
  };

  return (
    <>
    <form className="admin-form" onSubmit={(event) => {
      event.preventDefault();
      onSave({ ...draft, id: draft.id.trim() || `project-${Date.now()}`, video: draft.video?.trim() || undefined, url: draft.url?.trim() || undefined });
    }}>
      <div className="admin-form-title"><div><small>{fa ? "جزئیات پروژه" : "PROJECT DETAILS"}</small><h3>{fa ? (project.id.startsWith("project-") ? "پروژهٔ تازه" : "ویرایش پروژه") : (project.id.startsWith("project-") ? "New project" : "Edit project")}</h3></div><button className="icon-button" type="button" onClick={onCancel} aria-label={fa ? "بستن" : "Close"}><X size={18} /></button></div>
      <LocalizedField label={fa ? "عنوان" : "Title"} value={draft.title} onChange={(language, value) => setLocalized("title", language, value)} />
      <LocalizedField label={fa ? "خلاصه" : "Summary"} value={draft.summary} onChange={(language, value) => setLocalized("summary", language, value)} multiline />
      <LocalizedField label={fa ? "توضیحات کامل" : "Full details"} value={draft.details} onChange={(language, value) => setLocalized("details", language, value)} multiline />
      <div className="admin-field-grid">
        <label className="admin-field"><span>{fa ? "دسته" : "Category"}</span><select value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}>{categories.map((item) => <option value={item.id} key={item.id}>{item.label[locale] || item.label.fa}</option>)}</select></label>
        <label className="admin-field"><span>{fa ? "سال (اختیاری)" : "Year (optional)"}</span><input value={draft.year} onChange={(event) => setDraft((current) => ({ ...current, year: event.target.value }))} placeholder={fa ? "مثلاً ۱۴۰۴" : "e.g. 2026"} /></label>
      </div>
      <div className="admin-media-input"><label className="admin-field"><span>{fa ? "تصویر جلد یا نشانی عمومی" : "Cover image or public URL"}</span><input dir="ltr" value={draft.cover} onChange={(event) => setDraft((current) => ({ ...current, cover: event.target.value }))} placeholder="/assets/scene-work.webp" /></label><button className="admin-secondary" type="button" onClick={() => setPickerField("cover")}><ImageIcon size={15} />{fa ? "انتخاب از کتابخانه" : "Choose from library"}</button></div>
      <div className="admin-media-input"><label className="admin-field"><span>{fa ? "نشانی ویدئو (اختیاری)" : "Video URL (optional)"}</span><input dir="ltr" value={draft.video ?? ""} onChange={(event) => setDraft((current) => ({ ...current, video: event.target.value }))} placeholder="https://…" /><small className="admin-field-hint">{fa ? "ابتدا ویدئو را در کتابخانه بارگذاری و عمومی کنید." : "Upload and publish the video in the media library first."}</small></label><button className="admin-secondary" type="button" onClick={() => setPickerField("video")}><ImageIcon size={15} />{fa ? "انتخاب ویدئو" : "Choose video"}</button></div>
      <section className="admin-attachments"><div className="admin-attachment-heading"><strong>{fa ? "فایل‌های قابل‌دریافت" : "Downloadable files"}</strong><button className="admin-secondary" type="button" onClick={() => setPickerField("attachment")}><Paperclip size={15} />{fa ? "افزودن فایل عمومی" : "Add public file"}</button></div>{(draft.attachments ?? []).length ? <ul>{draft.attachments?.map((attachment) => <li key={attachment.id}><a href={attachment.url} target="_blank" rel="noreferrer">{attachment.name}</a><button type="button" className="media-icon-action is-danger" aria-label={fa ? "حذف پیوست از پیش‌نویس" : "Remove attachment from draft"} onClick={() => setDraft((current) => ({ ...current, attachments: (current.attachments ?? []).filter((item) => item.id !== attachment.id) }))}><X size={14} /></button></li>)}</ul> : <small>{fa ? "فایلی به این پروژه افزوده نشده است." : "No files attached to this project."}</small>}</section>
      <label className="admin-field"><span>{fa ? "پیوند عمومی پروژه (اختیاری)" : "Project URL (optional)"}</span><input type="url" dir="ltr" value={draft.url ?? ""} onChange={(event) => setDraft((current) => ({ ...current, url: event.target.value }))} placeholder="https://example.com" /></label>
      <label className="admin-field"><span>{fa ? "برچسب‌ها (با ویرگول جدا شوند)" : "Tags (comma-separated)"}</span><input dir="ltr" value={draft.tags.join(", ")} onChange={(event) => setDraft((current) => ({ ...current, tags: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean) }))} placeholder="UI / UX, Web" /></label>
      <div className="admin-checks">
        <label><input type="checkbox" checked={draft.visible} onChange={(event) => setDraft((current) => ({ ...current, visible: event.target.checked }))} />{fa ? "نمایش در سایت" : "Show on website"}</label>
        <label><input type="checkbox" checked={draft.isPlaceholder} onChange={(event) => setDraft((current) => ({ ...current, isPlaceholder: event.target.checked }))} />{fa ? "نمایش برچسب قالب نمونه" : "Mark as sample template"}</label>
      </div>
      <div className="admin-form-actions"><button className="admin-primary" type="submit"><Check size={16} />{fa ? "اعمال در پیش‌نویس" : "Apply to draft"}</button><button className="admin-secondary" type="button" onClick={onCancel}>{fa ? "انصراف" : "Cancel"}</button></div>
    </form>
    {pickerField && <div className="media-modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setPickerField(null); }}><section className="media-modal" role="dialog" aria-modal="true"><MediaLibrary locale={locale} selectionMode allowedKinds={pickerField === "cover" ? ["image"] : pickerField === "video" ? ["video"] : ["document", "archive"]} onSelect={(selection) => {
      if (!selection.url) { setPickerField(null); return; }
      if (pickerField === "cover") setDraft((current) => ({ ...current, cover: selection.url }));
      else if (pickerField === "video") setDraft((current) => ({ ...current, video: selection.url }));
      else {
        const attachment: ProjectAttachment = { id: crypto.randomUUID(), name: selection.name, url: selection.url, mimeType: selection.mimeType, sizeBytes: selection.sizeBytes };
        setDraft((current) => ({ ...current, attachments: [...(current.attachments ?? []), attachment] }));
      }
      setPickerField(null);
    }} /></section></div>}
    </>
  );
}

export function AdminPanel({ content, onSaveDraft, onPublish, onSignOut, onToggleLocale, locale, saveBusy, expiresAt }: {
  content: ContentData;
  onSaveDraft: (next: ContentData) => Promise<void>;
  onPublish: (next: ContentData) => Promise<void>;
  onSignOut: () => Promise<void>;
  onToggleLocale: () => void;
  locale: Locale;
  saveBusy: boolean;
  expiresAt: string | null;
}) {
  const [draft, setDraft] = useState<ContentData>(content);
  const [tab, setTab] = useState<Tab>("projects");
  const [editing, setEditing] = useState<Project | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const fa = locale === "fa";
  const dir = fa ? "rtl" : "ltr";
  const dirty = JSON.stringify(draft) !== JSON.stringify(content);

  useEffect(() => setDraft(content), [content]);

  const updateProject = (next: Project) => {
    const exists = draft.projects.some((item) => item.id === next.id);
    const projects = exists ? draft.projects.map((item) => item.id === next.id ? next : item) : [next, ...draft.projects];
    setDraft((current) => ({ ...current, projects }));
    setEditing(null);
    setNotice(fa ? "تغییر در پیش‌نویس اعمال شد؛ پس از ذخیرهٔ خصوصی، آن را جداگانه منتشر کنید." : "Draft updated. Save it privately first, then publish it separately.");
    setError("");
  };

  const removeProject = (id: string) => {
    if (!window.confirm(fa ? "این پروژه از محتوای آمادهٔ ذخیره حذف شود؟" : "Remove this project from the pending changes?")) return;
    setDraft((current) => ({ ...current, projects: current.projects.filter((item) => item.id !== id) }));
    setNotice(fa ? "پروژه از پیش‌نویس حذف شد؛ حذف نهایی پس از ذخیره انجام می‌شود." : "Project removed from draft. It is deleted after saving.");
    setError("");
  };

  const patchSiteText = (field: "name" | "role" | "about", language: Locale, value: string) => {
    setDraft((current) => ({ ...current, site: { ...current.site, [field]: { ...current.site[field], [language]: value } } }));
  };

  const saveDraft = async () => {
    setNotice("");
    setError("");
    try {
      await onSaveDraft(draft);
      setNotice(fa ? "پیش‌نویس خصوصی ذخیره شد؛ هنوز برای بازدیدکنندگان منتشر نشده است." : "Private draft saved. It is not public yet.");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : (fa ? "ذخیرهٔ پیش‌نویس انجام نشد." : "Draft save failed."));
    }
  };

  const publish = async () => {
    if (dirty) {
      setError(fa ? "ابتدا پیش‌نویس را ذخیره کنید؛ سپس نسخهٔ ذخیره‌شده را منتشر کنید." : "Save the draft first, then publish the saved version.");
      return;
    }
    if (!window.confirm(fa ? "نسخهٔ ذخیره‌شده اکنون برای همهٔ بازدیدکنندگان عمومی می‌شود. ادامه می‌دهید؟" : "The saved version will become public to all visitors. Continue?")) return;
    setNotice("");
    setError("");
    try {
      await onPublish(content);
      setNotice(fa ? "نسخهٔ ذخیره‌شده برای بازدیدکنندگان منتشر شد." : "The saved version is now published to visitors.");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : (fa ? "انتشار انجام نشد." : "Publishing failed."));
    }
  };

  const exportJson = () => {
    const blob = new Blob([`${JSON.stringify(draft, null, 2)}\n`], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "content.json";
    link.click();
    URL.revokeObjectURL(url);
    setNotice(fa ? "فایل JSON محتوای پیش‌نویس آمادهٔ بارگیری شد." : "Draft JSON is ready to download.");
    setError("");
  };

  const importJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!isContentData(parsed)) throw new Error(fa ? "ساختار فایل با قالب content.json سازگار نیست." : "The file does not match the site's content schema.");
      setDraft(parsed);
      setNotice(fa ? "فایل به پیش‌نویس وارد شد؛ برای انتشار آن را ذخیره کنید." : "Imported into draft. Save it to publish.");
      setError("");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : (fa ? "فایل JSON خوانده نشد." : "Could not read JSON file."));
    } finally {
      event.target.value = "";
    }
  };

  const discardChanges = () => {
    if (!dirty || window.confirm(fa ? "همهٔ تغییرات ذخیره‌نشده کنار گذاشته شوند؟" : "Discard all unsaved changes?")) {
      setDraft(content);
      setEditing(null);
      setNotice(fa ? "پیش‌نویس دوباره با نسخهٔ فعلی پایگاه‌داده هماهنگ شد." : "Draft restored from the current database version.");
      setError("");
    }
  };

  const tabs: { id: Tab; label: string; icon: typeof FolderKanban }[] = [
    { id: "projects", label: fa ? "پروژه‌ها" : "Projects", icon: FolderKanban },
    { id: "media", label: fa ? "کتابخانهٔ رسانه" : "Media library", icon: ImageIcon },
    { id: "inquiries", label: fa ? "درخواست‌ها" : "Inquiries", icon: Mail },
    { id: "profile", label: fa ? "معرفی و تماس" : "Profile & contact", icon: Settings2 },
    { id: "data", label: fa ? "ورود و خروج JSON" : "JSON import / export", icon: FileJson2 },
  ];
  const expiryLabel = expiresAt ? new Date(expiresAt).toLocaleTimeString(fa ? "fa-IR" : "en-US", { hour: "2-digit", minute: "2-digit" }) : "—";

  return (
    <main className="admin-shell" dir={dir}>
      <header className="admin-header">
        <a className="admin-brand" href={BASE}><span className="mark-box">MV</span><span><small>ADMIN PANEL</small><strong>{fa ? "پنل مدیریت" : "Admin Panel"}</strong></span></a>
        <div className="admin-header-actions">
          <a href={BASE} className="admin-preview-link">{fa ? "بازگشت به سایت" : "Back to site"}<ArrowUpRight size={15} /></a>
          <button className="admin-locale" type="button" onClick={onToggleLocale}>{fa ? "EN" : "فا"}</button>
          <button className="admin-signout" type="button" onClick={() => void onSignOut()} disabled={saveBusy}><LogOut size={15} />{fa ? "خروج" : "Sign out"}</button>
        </div>
      </header>

      <div className="admin-secure-note"><ShieldCheck size={17} /><span>{fa ? "ویرایش‌ها در Supabase ذخیره می‌شوند؛ مجوز نوشتن با RLS و نشست چهار‌ساعته در پایگاه‌داده کنترل می‌شود." : "Edits are saved to Supabase. Database RLS and a four-hour server-side session authorize writes."}</span><span className="admin-expiry">{fa ? "انقضا" : "Expires"}: {expiryLabel}</span></div>

      <div className="admin-layout">
        <aside className="admin-sidebar"><small className="admin-side-label">{fa ? "ابزارها" : "TOOLS"}</small>{tabs.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? "admin-tab is-active" : "admin-tab"} onClick={() => { setTab(id); setEditing(null); }} type="button"><Icon size={17} strokeWidth={1.7} />{label}</button>)}<div className="admin-sidebar-foot"><span className="save-indicator"><span />{dirty ? (fa ? "تغییر ذخیره‌نشده" : "Unsaved changes") : (fa ? "پیش‌نویس خصوصی ذخیره‌شده" : "Private draft saved")}</span><small>{fa ? "انتشار برای عموم اقدام جداگانه‌ای است." : "Publishing is a separate action."}</small></div></aside>
        <section className="admin-main">
          <div className="admin-title-row"><div><p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />{tab === "media" ? (fa ? "مدیریت فایل‌ها" : "FILE MANAGEMENT") : tab === "inquiries" ? (fa ? "پیام‌های خصوصی" : "PRIVATE INQUIRIES") : (fa ? "محتوای عمومی" : "PUBLIC CONTENT")}</p><h1>{tab === "projects" ? (fa ? "مدیریت پروژه‌ها" : "Manage projects") : tab === "profile" ? (fa ? "معرفی و تماس" : "Profile & contact") : tab === "media" ? (fa ? "کتابخانهٔ رسانه" : "Media library") : tab === "inquiries" ? (fa ? "درخواست‌های پروژه" : "Project inquiries") : (fa ? "انتقال محتوا" : "Content transfer")}</h1><p className="admin-intro">{tab === "projects" ? (fa ? "عنوان، توضیح، دسته و رسانهٔ کارت‌ها را در دو زبان ویرایش کنید." : "Edit project titles, descriptions, categories, and media in both languages.") : tab === "profile" ? (fa ? "نام، معرفی، راه‌های تماس و متن بخش درباره را تغییر دهید." : "Edit the name, introduction, contact details, and about section.") : tab === "media" ? (fa ? "فایل‌ها را خصوصی بارگذاری کنید و فقط پس از بازبینی منتشر کنید." : "Upload files privately and publish only after review.") : tab === "inquiries" ? (fa ? "درخواست‌های ثبت‌شده را بخوانید و وضعیت پیگیری آن‌ها را به‌روز کنید." : "Review submitted inquiries and update their follow-up status.") : (fa ? "فایل JSON را وارد/صادر کنید؛ ذخیرهٔ نهایی فقط پس از تأیید شماست." : "Import or export JSON. Final changes are saved only after your confirmation.")}</p></div>
            <div className="admin-save-actions"><a href={`${BASE}#work`} className="admin-back-link"><ArrowLeft size={16} />{fa ? "پیش‌نمایش سایت" : "Preview site"}</a><button type="button" className="admin-secondary" onClick={() => void publish()} disabled={dirty || saveBusy}><Check size={15} />{fa ? "انتشار نسخهٔ ذخیره‌شده" : "Publish saved version"}</button><button type="button" className="admin-primary" onClick={() => void saveDraft()} disabled={!dirty || saveBusy}><Save size={15} />{saveBusy ? (fa ? "در حال ذخیره…" : "Saving…") : (fa ? "ذخیرهٔ پیش‌نویس خصوصی" : "Save private draft")}</button></div>
          </div>
          {(notice || error) && <div className={error ? "admin-feedback is-error" : "admin-feedback"} role="status">{error ? <CircleAlert size={16} /> : <Check size={16} />}{error || notice}<button type="button" onClick={() => { setNotice(""); setError(""); }} aria-label={fa ? "بستن" : "Close"}><X size={14} /></button></div>}

          {tab === "projects" && (editing ? (
            <ProjectEditor key={editing.id} project={editing} categories={draft.categories} locale={locale} onSave={updateProject} onCancel={() => setEditing(null)} />
          ) : (
            <div className="admin-projects-card"><div className="admin-card-heading"><div><small>{draft.projects.length} {fa ? "مورد" : "items"}</small><h2>{fa ? "فهرست پروژه‌ها" : "Project list"}</h2></div><button type="button" className="admin-primary" onClick={() => setEditing(blankProject(draft.categories))}><Plus size={17} />{fa ? "پروژهٔ جدید" : "New project"}</button></div>
              <div className="admin-project-list">{draft.projects.length ? draft.projects.map((project, index) => <div className="admin-project-row" key={project.id}><span className="admin-project-number">{String(index + 1).padStart(2, "0")}</span><img src={project.cover.startsWith("http") ? project.cover : `${BASE}${project.cover.replace(/^\/+/, "")}`} alt="" /><div className="admin-project-title"><strong>{project.title[locale] || project.title.fa || project.title.en}</strong><small>{draft.categories.find((item) => item.id === project.category)?.label[locale] ?? project.category}{project.isPlaceholder ? (fa ? " · قالب نمونه" : " · sample") : ""}{!project.visible ? (fa ? " · پنهان" : " · hidden") : ""}</small></div><button type="button" className="admin-secondary admin-edit-button" onClick={() => setEditing(project)}>{fa ? "ویرایش" : "Edit"}</button><button type="button" className="admin-delete-button" onClick={() => removeProject(project.id)} aria-label={fa ? "حذف پروژه" : "Delete project"}><Trash2 size={16} /></button></div>) : <div className="empty-state"><p>{fa ? "هنوز پروژه‌ای ثبت نشده است." : "No projects have been added yet."}</p></div>}</div>
              <p className="admin-note">{fa ? "ویرایش و حذف ابتدا در پیش‌نویس خصوصی ذخیره می‌شود؛ فقط پس از انتشار نسخهٔ ذخیره‌شده برای بازدیدکنندگان قابل مشاهده است." : "Edits and deletions are saved to a private draft first; visitors see them only after you publish the saved version."}</p>
            </div>
          ))}

          {tab === "profile" && <div className="admin-profile-card"><LocalizedField label={fa ? "نام نمایشی" : "Display name"} value={draft.site.name} onChange={(language, value) => patchSiteText("name", language, value)} /><LocalizedField label={fa ? "زیرعنوان صفحهٔ اصلی" : "Homepage subtitle"} value={draft.site.role} onChange={(language, value) => patchSiteText("role", language, value)} multiline /><LocalizedField label={fa ? "معرفی کوتاه" : "Introduction"} value={draft.site.about} onChange={(language, value) => patchSiteText("about", language, value)} multiline /><label className="admin-field"><span>{fa ? "شمارهٔ تماس عمومی" : "Public phone"}</span><input type="tel" dir="ltr" value={draft.site.phone ?? ""} onChange={(event) => setDraft((current) => ({ ...current, site: { ...current.site, phone: event.target.value } }))} placeholder="09905232745" /></label><label className="admin-field"><span>{fa ? "آیدی تلگرام" : "Telegram handle"}</span><input dir="ltr" value={draft.site.telegram ?? ""} onChange={(event) => setDraft((current) => ({ ...current, site: { ...current.site, telegram: event.target.value } }))} placeholder="@username" /></label><label className="admin-field"><span>Instagram</span><input dir="ltr" value={draft.site.instagram ?? ""} onChange={(event) => setDraft((current) => ({ ...current, site: { ...current.site, instagram: event.target.value } }))} placeholder="@username" /></label><label className="admin-field"><span>{fa ? "ایمیل عمومی (اختیاری)" : "Public email (optional)"}</span><input type="email" dir="ltr" value={draft.site.email} onChange={(event) => setDraft((current) => ({ ...current, site: { ...current.site, email: event.target.value } }))} placeholder="name@example.com" /></label><p className="admin-note">{fa ? "اطلاعات تماس واردشده عمومی می‌شود. پیام‌های فرم تماس پس از راه‌اندازی migration و تابع ثبت، در بخش درخواست‌ها قابل مشاهده خواهد بود." : "Contact details entered here become public. Contact form messages will appear in Inquiries after its database migration and submission function are deployed."}</p></div>}

          {tab === "media" && <MediaLibrary locale={locale} />}

          {tab === "inquiries" && <InquiryInbox locale={locale} />}

          {tab === "data" && <>
            <div className="admin-data-grid"><article className="admin-data-card"><span className="data-card-icon"><ArrowDownToLine size={19} /></span><small>EXPORT</small><h2>{fa ? "پشتیبان JSON" : "JSON backup"}</h2><p>{fa ? "نسخهٔ پیش‌نویس فعلی را برای پشتیبان‌گیری یا ویرایش آفلاین دریافت کنید." : "Download the current draft for backup or offline editing."}</p><button type="button" className="admin-primary" onClick={exportJson}><ArrowDownToLine size={16} />{fa ? "دانلود content.json" : "Download content.json"}</button></article><article className="admin-data-card"><span className="data-card-icon"><Upload size={19} /></span><small>IMPORT</small><h2>{fa ? "ورود نسخهٔ JSON" : "Import JSON"}</h2><p>{fa ? "فایل معتبر را به پیش‌نویس وارد کنید و پس از بازبینی ذخیره کنید." : "Import a valid file into the draft, review it, and then save."}</p><input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importJson} /><button type="button" className="admin-secondary" onClick={() => fileInput.current?.click()}><Upload size={16} />{fa ? "انتخاب فایل" : "Choose file"}</button></article><article className="admin-data-card admin-data-card--wide"><span className="data-card-icon"><X size={19} /></span><small>DISCARD</small><h2>{fa ? "کنارگذاشتن تغییرات" : "Discard changes"}</h2><p>{fa ? "تمام پیش‌نویس‌های ذخیره‌نشده کنار گذاشته و نسخهٔ فعلی پایگاه‌داده دوباره بارگذاری می‌شود." : "Discard all unsaved edits and restore the current database version."}</p><button type="button" className="admin-secondary" onClick={discardChanges}><X size={16} />{fa ? "بازگردانی پیش‌نویس" : "Restore draft"}</button></article></div>
            <div className="admin-publish-guide"><p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />{fa ? "رسانه و امنیت" : "MEDIA & SECURITY"}</p><h2>{fa ? "ثبت تغییرات و فایل‌ها" : "Saving content and media"}</h2><ol><li>{fa ? "ابتدا پیش‌نویس خصوصی را ذخیره کنید. سپس فقط با انتخاب «انتشار نسخهٔ ذخیره‌شده» برای عموم قابل‌خواندن می‌شود." : "Save a private draft first. It becomes publicly readable only after you select Publish saved version."}</li><li>{fa ? "فایل‌ها ابتدا در کتابخانه خصوصی هستند؛ برای استفاده در پروژه، آن‌ها را عمداً عمومی و از کتابخانه انتخاب کنید." : "Files start in the private media library. Publish a file intentionally before linking it to a public project."}</li><li>{fa ? "کنترل دسترسی واقعی در RLS پایگاه‌داده است؛ مخفی‌کردن دکمه در رابط کاربری به‌تنهایی مجوز ایجاد نمی‌کند." : "Database RLS is the enforcement boundary; hiding a button alone does not grant or deny write access."}</li></ol></div>
          </>}
        </section>
      </div>
      <footer className="admin-footer"><span>Supabase Auth · RLS</span><span>{fa ? "خروج دسترسی را در پایگاه‌داده باطل می‌کند" : "Sign out revokes server-side access"}</span></footer>
    </main>
  );
}
