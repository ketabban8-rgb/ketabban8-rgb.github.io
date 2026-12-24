import { useRef, useState, type ChangeEvent } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CircleAlert,
  FileJson2,
  FolderKanban,
  Plus,
  RotateCcw,
  Save,
  Settings2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { isContentData, type ContentData, type Locale, type Localized, type Project } from "./types";

const DRAFT_KEY = "veisi-static-portfolio-draft-v1";
type Tab = "projects" | "profile" | "data";

function blankProject(categories: ContentData["categories"]): Project {
  return {
      id: `project-${Date.now()}`,
      title: { fa: "عنوان پروژه", en: "Project title" },
      summary: { fa: "خلاصهٔ کوتاه پروژه", en: "Short project summary" },
      category: categories[0]?.id ?? "web",
      tags: [],
      cover: "/assets/scene-work.webp",
      video: "",
      url: "",
      year: "",
      details: { fa: "توضیحات پروژه", en: "Project details" },
      isPlaceholder: false,
    visible: true,
  };
}

function LocalizedField({ label, value, onChange, multiline = false }: { label: string; value: Localized; onChange: (locale: Locale, next: string) => void; multiline?: boolean }) {
  return (
    <fieldset className="localized-field">
      <legend>{label}</legend>
      <label><span>فارسی</span>{multiline ? <textarea rows={3} value={value.fa} onChange={(event) => onChange("fa", event.target.value)} /> : <input value={value.fa} onChange={(event) => onChange("fa", event.target.value)} />}</label>
      <label><span>English</span>{multiline ? <textarea rows={3} dir="ltr" value={value.en} onChange={(event) => onChange("en", event.target.value)} /> : <input dir="ltr" value={value.en} onChange={(event) => onChange("en", event.target.value)} />}</label>
    </fieldset>
  );
}

function ProjectEditor({ project, categories, onSave, onCancel }: { project: Project; categories: ContentData["categories"]; onSave: (project: Project) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState<Project>(project);
  const setLocalized = (field: "title" | "summary" | "details", locale: Locale, value: string) => {
    setDraft((current) => ({ ...current, [field]: { ...current[field], [locale]: value } }));
  };
  const fa = true;
  return (
    <form className="admin-form" onSubmit={(event) => { event.preventDefault(); onSave({ ...draft, id: draft.id.trim() || `project-${Date.now()}`, video: draft.video?.trim() || undefined, url: draft.url?.trim() || undefined }); }}>
      <div className="admin-form-title"><div><small>{fa ? "جزئیات پروژه" : "PROJECT DETAILS"}</small><h3>{project.id.startsWith("project-") ? "پروژهٔ تازه" : "ویرایش پروژه"}</h3></div><button className="icon-button" type="button" onClick={onCancel} aria-label="بستن"><X size={18} /></button></div>
      <LocalizedField label="عنوان" value={draft.title} onChange={(locale, value) => setLocalized("title", locale, value)} />
      <LocalizedField label="خلاصه" value={draft.summary} onChange={(locale, value) => setLocalized("summary", locale, value)} multiline />
      <LocalizedField label="توضیحات کامل" value={draft.details} onChange={(locale, value) => setLocalized("details", locale, value)} multiline />
      <div className="admin-field-grid">
        <label className="admin-field"><span>دسته</span><select value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}>{categories.map((item) => <option value={item.id} key={item.id}>{item.label.fa}</option>)}</select></label>
        <label className="admin-field"><span>سال (اختیاری)</span><input value={draft.year} onChange={(event) => setDraft((current) => ({ ...current, year: event.target.value }))} placeholder="مثلاً ۱۴۰۴" /></label>
      </div>
      <label className="admin-field"><span>مسیر تصویر یا نشانی عمومی</span><input dir="ltr" value={draft.cover} onChange={(event) => setDraft((current) => ({ ...current, cover: event.target.value }))} placeholder="/assets/scene-work.webp" /></label>
      <label className="admin-field"><span>مسیر ویدئو (اختیاری)</span><input dir="ltr" value={draft.video ?? ""} onChange={(event) => setDraft((current) => ({ ...current, video: event.target.value }))} placeholder="/assets/sample.mp4" /><small className="admin-field-hint">ابتدا فایل را در مخزن GitHub در `public/assets/` بارگذاری کنید؛ این پنل فایل رسانه را آپلود نمی‌کند.</small></label>
      <label className="admin-field"><span>پیوند عمومی پروژه (اختیاری)</span><input type="url" dir="ltr" value={draft.url ?? ""} onChange={(event) => setDraft((current) => ({ ...current, url: event.target.value }))} placeholder="https://t.me/username" /></label>
      <label className="admin-field"><span>برچسب‌ها (با ویرگول جدا شوند)</span><input dir="ltr" value={draft.tags.join(", ")} onChange={(event) => setDraft((current) => ({ ...current, tags: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean) }))} placeholder="UI / UX, Web" /></label>
      <div className="admin-checks">
        <label><input type="checkbox" checked={draft.visible} onChange={(event) => setDraft((current) => ({ ...current, visible: event.target.checked }))} /> نمایش در سایت</label>
        <label><input type="checkbox" checked={draft.isPlaceholder} onChange={(event) => setDraft((current) => ({ ...current, isPlaceholder: event.target.checked }))} /> نمایش برچسب «قالب نمونه»</label>
      </div>
      <div className="admin-form-actions"><button className="admin-primary" type="submit"><Save size={16} />ذخیره در پیش‌نویس</button><button className="admin-secondary" type="button" onClick={onCancel}>انصراف</button></div>
    </form>
  );
}

export function AdminPanel({ content, onChange, onToggleLocale, locale }: { content: ContentData; onChange: (next: ContentData) => void; onToggleLocale: () => void; locale: Locale }) {
  const [tab, setTab] = useState<Tab>("projects");
  const [editing, setEditing] = useState<Project | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const dir = locale === "fa" ? "rtl" : "ltr";

  const updateProject = (next: Project) => {
    const exists = content.projects.some((item) => item.id === next.id);
    const projects = exists ? content.projects.map((item) => item.id === next.id ? next : item) : [next, ...content.projects];
    onChange({ ...content, projects });
    setEditing(null);
    setNotice("پیش‌نویس همین مرورگر به‌روز شد.");
  };
  const removeProject = (id: string) => {
    if (!window.confirm("این کارت از پیش‌نویس همین مرورگر حذف شود؟")) return;
    onChange({ ...content, projects: content.projects.filter((item) => item.id !== id) });
    setNotice("کارت از پیش‌نویس حذف شد.");
  };
  const patchSiteText = (field: "name" | "role" | "about", language: Locale, value: string) => {
    onChange({ ...content, site: { ...content.site, [field]: { ...content.site[field], [language]: value } } });
  };
  const exportJson = () => {
    const blob = new Blob([`${JSON.stringify(content, null, 2)}\n`], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "content.json";
    link.click();
    URL.revokeObjectURL(url);
    setNotice("فایل content.json آمادهٔ بارگیری شد.");
    setError("");
  };
  const importJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!isContentData(parsed)) throw new Error("ساختار فایل با قالب content.json این سایت سازگار نیست.");
      onChange(parsed);
      setNotice("محتوای فایل وارد پیش‌نویس همین مرورگر شد.");
      setError("");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "فایل JSON خوانده نشد.");
    } finally {
      event.target.value = "";
    }
  };
  const resetDraft = () => {
    if (!window.confirm("پیش‌نویس این مرورگر پاک و محتوای منتشرشده دوباره بارگذاری شود؟")) return;
    window.localStorage.removeItem(DRAFT_KEY);
    window.location.reload();
  };

  const tabs: { id: Tab; label: string; icon: typeof FolderKanban }[] = [
    { id: "projects", label: "پروژه‌ها", icon: FolderKanban },
    { id: "profile", label: "معرفی و تماس", icon: Settings2 },
    { id: "data", label: "ورود و خروج JSON", icon: FileJson2 },
  ];

  return (
    <main className="admin-shell" dir={dir}>
      <header className="admin-header">
        <a className="admin-brand" href="#home"><span className="mark-box">MV</span><span><small>ADMIN PANEL</small><strong>{locale === "fa" ? "پنل مدیریت" : "Admin Panel"}</strong></span></a>
        <div className="admin-header-actions"><a href="#home" className="admin-preview-link">{locale === "fa" ? "بازگشت به سایت" : "Back to site"}<ArrowUpRight size={15} /></a><button className="admin-locale" type="button" onClick={onToggleLocale}>{locale === "fa" ? "EN" : "فا"}</button></div>
      </header>
      <div className="admin-security-note"><CircleAlert size={18} /><div><strong>این پنل ورود امن ندارد.</strong><span>هر بازدیدکننده می‌تواند این صفحه را باز کند، اما پیش‌نویس فقط در همان مرورگر ذخیره می‌شود و سایت عمومی را تغییر نمی‌دهد. انتشار واقعی فقط با حساب GitHub دارای دسترسی به مخزن انجام می‌شود؛ رمز یا توکن را در این سایت وارد نکنید.</span></div></div>
      <div className="admin-layout">
        <aside className="admin-sidebar"><small className="admin-side-label">ابزارها</small>{tabs.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? "admin-tab is-active" : "admin-tab"} onClick={() => { setTab(id); setEditing(null); }} type="button"><Icon size={17} strokeWidth={1.7} />{label}</button>)}<div className="admin-sidebar-foot"><span className="save-indicator"><span />ذخیرهٔ محلی فعال</span><small>ذخیره‌سازی خودکار در مرورگر فعلی</small></div></aside>
        <section className="admin-main">
          <div className="admin-title-row"><div><p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />محتوای عمومی</p><h1>{tab === "projects" ? "مدیریت پروژه‌ها" : tab === "profile" ? "معرفی و تماس" : "انتقال محتوا"}</h1><p className="admin-intro">{tab === "projects" ? "عنوان، توضیح، دسته و تصویر کارت‌ها را در دو زبان ویرایش کنید." : tab === "profile" ? "نام، معرفی کوتاه و متن بخش درباره را به فارسی و انگلیسی تغییر دهید." : "پیش‌نویس را به JSON تبدیل کنید یا فایل منتشرشده را در مرورگر بارگذاری کنید."}</p></div><a href="#home" className="admin-back-link"><ArrowLeft size={16} />پیش‌نمایش سایت</a></div>
          {(notice || error) && <div className={error ? "admin-feedback is-error" : "admin-feedback"} role="status">{error ? <CircleAlert size={16} /> : <Check size={16} />}{error || notice}<button type="button" onClick={() => { setNotice(""); setError(""); }} aria-label="بستن"><X size={14} /></button></div>}

          {tab === "projects" && (editing ? (
            <ProjectEditor key={editing.id} project={editing} categories={content.categories} onSave={updateProject} onCancel={() => setEditing(null)} />
          ) : (
            <div className="admin-projects-card"><div className="admin-card-heading"><div><small>{content.projects.length} مورد</small><h2>فهرست پروژه‌ها</h2></div><button type="button" className="admin-primary" onClick={() => setEditing(blankProject(content.categories))}><Plus size={17} />پروژهٔ جدید</button></div>
              <div className="admin-project-list">{content.projects.length ? content.projects.map((project, index) => <div className="admin-project-row" key={project.id}><span className="admin-project-number">{String(index + 1).padStart(2, "0")}</span><img src={project.cover.startsWith("http") ? project.cover : `${import.meta.env.BASE_URL}${project.cover.replace(/^\/+/, "")}`} alt="" /><div className="admin-project-title"><strong>{project.title.fa || project.title.en}</strong><small>{content.categories.find((item) => item.id === project.category)?.label.fa ?? project.category}{project.isPlaceholder ? " · قالب نمونه" : ""}{!project.visible ? " · پنهان" : ""}</small></div><button type="button" className="admin-secondary admin-edit-button" onClick={() => setEditing(project)}>ویرایش</button><button type="button" className="admin-delete-button" onClick={() => removeProject(project.id)} aria-label="حذف پروژه"><Trash2 size={16} /></button></div>) : <div className="empty-state"><p>هنوز پروژه‌ای ثبت نشده است.</p></div>}</div>
              <p className="admin-note">کارت‌های نمایشی برچسب «قالب نمونه» دارند؛ قبل از انتشار، آن‌ها را با اطلاعات واقعی جایگزین یا حذف کنید.</p>
            </div>
          ))}

          {tab === "profile" && <div className="admin-profile-card"><LocalizedField label="نام نمایشی" value={content.site.name} onChange={(language, value) => patchSiteText("name", language, value)} /><LocalizedField label="زیرعنوان صفحهٔ اصلی" value={content.site.role} onChange={(language, value) => patchSiteText("role", language, value)} multiline /><LocalizedField label="معرفی کوتاه" value={content.site.about} onChange={(language, value) => patchSiteText("about", language, value)} multiline /><label className="admin-field"><span>شمارهٔ تماس عمومی</span><input type="tel" dir="ltr" value={content.site.phone ?? ""} onChange={(event) => onChange({ ...content, site: { ...content.site, phone: event.target.value } })} placeholder="09905232745" /></label><label className="admin-field"><span>آیدی تلگرام</span><input dir="ltr" value={content.site.telegram ?? ""} onChange={(event) => onChange({ ...content, site: { ...content.site, telegram: event.target.value } })} placeholder="@username" /></label><label className="admin-field"><span>آیدی یا پیوند Instagram (اختیاری)</span><input dir="ltr" value={content.site.instagram ?? ""} onChange={(event) => onChange({ ...content, site: { ...content.site, instagram: event.target.value } })} placeholder="@username" /></label><label className="admin-field"><span>آدرس ایمیل عمومی (اختیاری)</span><input type="email" dir="ltr" value={content.site.email} onChange={(event) => onChange({ ...content, site: { ...content.site, email: event.target.value } })} placeholder="name@example.com" /></label><p className="admin-note">شماره و راه‌های تماسِ ثبت‌شده عمومی می‌شوند. فرم ایستا پیام را ذخیره نمی‌کند؛ برای انتشار، JSON را از بخش داده‌ها دریافت و در مخزن GitHub جایگزین کنید.</p></div>}

          {tab === "data" && <div className="admin-data-grid"><article className="admin-data-card"><span className="data-card-icon"><ArrowDownToLine size={19} /></span><small>EXPORT</small><h2>خروجی برای GitHub</h2><p>فایل `content.json` حاوی متن‌ها، پروژه‌ها و تنظیمات عمومی فعلی را دانلود کنید.</p><button type="button" className="admin-primary" onClick={exportJson}><ArrowDownToLine size={16} />دانلود content.json</button></article><article className="admin-data-card"><span className="data-card-icon"><Upload size={19} /></span><small>IMPORT</small><h2>ورود فایل JSON</h2><p>فایل معتبر `content.json` را انتخاب کنید تا پیش‌نویس همین مرورگر با آن جایگزین شود.</p><input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importJson} /><button type="button" className="admin-secondary" onClick={() => fileInput.current?.click()}><Upload size={16} />انتخاب فایل</button></article><article className="admin-data-card admin-data-card--wide"><span className="data-card-icon"><RotateCcw size={19} /></span><small>RESET</small><h2>بازگشت به نسخهٔ مخزن</h2><p>پیش‌نویس ذخیره‌شده در همین مرورگر پاک می‌شود و محتوای فعلی `public/data/content.json` دوباره بارگذاری خواهد شد. فایل مخزن تغییر نمی‌کند.</p><button type="button" className="admin-secondary" onClick={resetDraft}><RotateCcw size={16} />پاک‌کردن پیش‌نویس این مرورگر</button></article></div>}
          {tab === "data" && (
            <div className="admin-publish-guide">
              <p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />انتشار بدون برنامه‌نویسی</p>
              <h2>چطور خودم نمونه‌کار را منتشر کنم؟</h2>
              <ol>
                <li>تصویر یا ویدئو را در مخزن GitHub، پوشهٔ public/assets/، با گزینهٔ Add file → Upload files بارگذاری و Commit کنید.</li>
                <li>مشخصات پروژه را از تب «پروژه‌ها» ثبت کنید و مسیر فایل مانند /assets/sample.mp4 را در فرم بگذارید.</li>
                <li>از همین صفحه content.json را دانلود کنید و محتوای public/data/content.json را در GitHub با آن جایگزین و Commit کنید.</li>
                <li>در GitHub → Actions صبر کنید اجرای Build سبز شود؛ سپس سایت خودکار به‌روز است.</li>
              </ol>
              <p className="admin-note">ذخیره در این پنل فقط پیش‌نویس مرورگر شماست. مخزن و فایل‌های رسانه فقط از حساب GitHub دارای دسترسی تغییر می‌کنند.</p>
            </div>
          )}
        </section>
      </div>
      <footer className="admin-footer"><span>Static / GitHub Pages</span><span>بدون رمز عبور · بدون بک‌اند · پیش‌نویس محلی</span></footer>
    </main>
  );
}
