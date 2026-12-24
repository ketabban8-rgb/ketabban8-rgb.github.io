import { type FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpLeft,
  ArrowUpRight,
  ChevronDown,
  Globe2,
  Menu,
  Search,
  X,
} from "lucide-react";
import { blankContent, isContentData, type ContentData, type Locale, type Project } from "./types";
import "./project-media.css";
import { loadPublicContent } from "./lib/contentRepository";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./lib/supabaseConfig";

const LANGUAGE_KEY = "veisi-static-portfolio-language";
const BASE = import.meta.env.BASE_URL;

type Route = { page: "home" } | { page: "project"; id: string } | { page: "not-found" };

function resolveRoute(): Route {
  const hash = window.location.hash;
  if (hash.startsWith("#/project/")) return { page: "project", id: decodeURIComponent(hash.slice("#/project/".length)) };
  if (hash.startsWith("#/")) return { page: "not-found" };
  return { page: "home" };
}

function assetUrl(path: string): string {
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return `${BASE}${path.replace(/^\/+/, "")}`;
}

function phoneHref(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("0") ? `tel:+98${digits.slice(1)}` : `tel:+${digits}`;
}

function socialHref(platform: "telegram" | "instagram", value: string): string {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const handle = trimmed.replace(/^@/, "");
  if (!handle) return "";
  return platform === "telegram"
    ? `https://t.me/${encodeURIComponent(handle)}`
    : `https://www.instagram.com/${encodeURIComponent(handle)}/`;
}

function safeExternalUrl(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (!/^https?:\/\//i.test(trimmed)) return "";
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function text(locale: Locale, value: { fa: string; en: string } | undefined): string {
  if (!value) return "";
  return value[locale] || value[locale === "fa" ? "en" : "fa"] || "";
}

function useParallax() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const screenshotMode = new URLSearchParams(window.location.search).has("screenshot");
    if (reduced || coarse || screenshotMode) return;

    let raf = 0;
    const update = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        document.querySelectorAll<HTMLElement>("[data-depth]").forEach((layer) => {
          const rect = layer.getBoundingClientRect();
          const depth = Number(layer.dataset.depth || 0.2);
          const relative = (window.innerHeight / 2 - (rect.top + rect.height / 2)) / Math.max(window.innerHeight, 1);
          const y = Math.max(-38, Math.min(38, relative * depth * 56));
          const z = (depth - 0.35) * 115;
          const scale = 1.035 + Math.min(0.055, Math.abs(relative) * 0.025 * depth);
          layer.style.transform = `translate3d(0, ${y}px, ${z}px) scale(${scale})`;
        });
        raf = 0;
      });
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);
}

function SceneLayers({
  image,
  midImage,
  className = "",
  priority = false,
  tone = "dark",
}: {
  image: string;
  midImage?: string;
  className?: string;
  priority?: boolean;
  tone?: "dark" | "light";
}) {
  return (
    <div className={`scene-layers scene-layers--${tone} ${className}`} aria-hidden="true">
      <img
        className="scene-plane scene-plane--far"
        data-depth="0.12"
        src={assetUrl(image)}
        alt=""
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
      />
      <div className="scene-haze" />
      {midImage && (
        <img
          className="scene-plane scene-plane--mid"
          data-depth="0.62"
          src={assetUrl(midImage)}
          alt=""
          loading={priority ? "eager" : "lazy"}
          onError={(event) => { event.currentTarget.style.display = "none"; }}
        />
      )}
      <div className="scene-plane scene-plane--near" data-depth="0.94">
        <span className="near-rib near-rib--one" />
        <span className="near-rib near-rib--two" />
      </div>
      <div className="scene-shade" />
    </div>
  );
}

function Header({ locale, onToggle }: { locale: Locale; onToggle: () => void }) {
  const [visible, setVisible] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const fa = locale === "fa";
  const navItems = [
    ["#work", fa ? "نمونه‌کارها" : "Work"],
    ["#expertise", fa ? "حوزه‌ها" : "Expertise"],
    ["#about", fa ? "درباره" : "About"],
    ["#journal", fa ? "نوشته‌ها" : "Journal"],
    ["#contact", fa ? "تماس" : "Contact"],
  ];

  useEffect(() => {
    const update = () => setVisible(window.scrollY > 54);
    window.addEventListener("scroll", update, { passive: true });
    update();
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className={`site-header ${visible ? "is-visible" : ""} ${menuOpen ? "menu-is-open" : ""}`}>
      <a className="header-mark" href="#home" aria-label={fa ? "بازگشت به خانه" : "Back to home"}>
        <span className="mark-box">MV</span>
        <span className="mark-name">{fa ? "محمد مهرداد ویسی" : "M. Mehrdad Veisi"}</span>
      </a>
      <nav className="desktop-nav" aria-label={fa ? "ناوبری اصلی" : "Main navigation"}>
        {navItems.map(([href, label]) => <a href={href} key={href}>{label}</a>)}
      </nav>
      <div className="header-actions">
        <button className="language-switch" type="button" onClick={onToggle} aria-label={fa ? "Switch to English" : "تغییر به فارسی"}>
          <Globe2 size={15} strokeWidth={1.7} /> <span>{fa ? "EN" : "فا"}</span>
        </button>
        <a className="header-contact" href="#contact">{fa ? "گفت‌وگو" : "Let’s talk"}<ArrowUpLeft size={14} /></a>
        <button className="menu-toggle" type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-controls="site-menu" aria-label={menuOpen ? (fa ? "بستن منو" : "Close menu") : (fa ? "باز کردن منو" : "Open menu")}>
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>
      {menuOpen && (
        <nav className="mobile-nav" id="site-menu" aria-label={fa ? "منوی اصلی" : "Main menu"}>
          {navItems.map(([href, label]) => <a href={href} key={href} onClick={() => setMenuOpen(false)}>{label}</a>)}
          <a className="mobile-nav-admin" href={`${BASE}admin/`} onClick={() => setMenuOpen(false)}>{fa ? "پنل مدیریت / Admin Panel" : "Admin Panel"}</a>
        </nav>
      )}
    </header>
  );
}

function Hero({ content, locale }: { content: ContentData; locale: Locale }) {
  const fa = locale === "fa";
  return (
    <section id="home" className="hero-section scene-section">
      <SceneLayers image="/assets/scene-cover.webp" midImage="/assets/hero-mid.webp" className="scene-layers--cover" priority />
      <div className="hero-vignette" />
      <div className="hero-meta hero-meta--top">
        <span>{fa ? "پورتفولیوی شخصی" : "PERSONAL PORTFOLIO"}</span>
        <span>01 <i /> 05</span>
      </div>
      <div className="hero-content">
        <p className="eyebrow"><span className="eyebrow-line" />{fa ? "ایده، تصویر، فناوری" : "IDEA · IMAGE · TECHNOLOGY"}</p>
        <h1>{text(locale, content.site.name)}</h1>
        <p className="hero-lead">{text(locale, content.site.role)}</p>
        <div className="hero-actions">
          <a className="button button--light" href="#work">{fa ? "دیدن نمونه‌کارها" : "Explore selected work"}<ArrowDown size={15} /></a>
          <span className="hero-caption">{fa ? "طراحی و ساخت تجربه‌های سنجیده" : "Considered digital and visual work"}</span>
        </div>
      </div>
      <div className="hero-bottom-line">
        <span className="hero-scroll"><span className="scroll-dot" />{fa ? "برای ادامه اسکرول کنید" : "Scroll to explore"}</span>
        <span className="hero-index">01 / 05</span>
      </div>
    </section>
  );
}

function WorkSection({ content, locale }: { content: ContentData; locale: Locale }) {
  const fa = locale === "fa";
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const projects = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase(locale === "fa" ? "fa-IR" : "en-US");
    return content.projects.filter((project) => {
      if (!project.visible || (category !== "all" && project.category !== category)) return false;
      if (!needle) return true;
      return `${text(locale, project.title)} ${text(locale, project.summary)} ${project.tags.join(" ")}`
        .toLocaleLowerCase(locale === "fa" ? "fa-IR" : "en-US").includes(needle);
    });
  }, [content.projects, category, query, locale]);

  return (
    <section id="work" className="work-section page-section">
      <div className="section-topline"><span>02 — {fa ? "نمونه‌کارها" : "SELECTED WORK"}</span><span>{fa ? "قالب‌های قابل‌جایگزینی مشخص شده‌اند" : "Editable templates are clearly marked"}</span></div>
      <div className="work-intro">
        <div>
          <p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />{fa ? "انتخاب‌شده‌ها" : "A SELECTED INDEX"}</p>
          <h2>{fa ? <>کارها،<br /><em>در یک نگاه.</em></> : <>Work,<br /><em>at a glance.</em></>}</h2>
        </div>
        <p className="section-description">{fa ? "دو نمونهٔ ویدئویی در فهرست آمده‌اند؛ کارت‌هایی که برچسب «قالب نمونه» دارند فقط قالب‌های قابل‌جایگزینی هستند." : "Two video samples are included. Cards marked “Sample template” are editable placeholders only."}</p>
      </div>
      <div className="work-controls">
        <div className="filter-list" role="group" aria-label={fa ? "فیلتر دسته‌ها" : "Filter by category"}>
          <button className={category === "all" ? "filter-chip is-active" : "filter-chip"} onClick={() => setCategory("all")} type="button">{fa ? "همه" : "All"}</button>
          {content.categories.map((item) => (
            <button className={category === item.id ? "filter-chip is-active" : "filter-chip"} onClick={() => setCategory(item.id)} type="button" key={item.id}>{text(locale, item.label)}</button>
          ))}
        </div>
        <label className="project-search">
          <Search size={16} strokeWidth={1.6} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={fa ? "جست‌وجو در پروژه‌ها" : "Search projects"} aria-label={fa ? "جست‌وجوی پروژه‌ها" : "Search projects"} />
        </label>
      </div>
      <div className="project-grid">
        {projects.map((project, index) => (
          <ProjectCard key={project.id} project={project} locale={locale} index={index} categoryLabel={text(locale, content.categories.find((item) => item.id === project.category)?.label)} />
        ))}
      </div>
      {projects.length === 0 && <div className="empty-state"><span>—</span><p>{fa ? "موردی با این فیلتر پیدا نشد." : "No projects match this filter."}</p></div>}
    </section>
  );
}

function ProjectCard({ project, locale, index, categoryLabel }: { project: Project; locale: Locale; index: number; categoryLabel: string }) {
  const fa = locale === "fa";
  return (
    <a className={`project-card project-card--${index % 3}`} href={`#/project/${encodeURIComponent(project.id)}`}>
      <div className="project-image">
        <img src={assetUrl(project.cover)} alt="" loading="lazy" onError={(event) => { event.currentTarget.src = assetUrl("/assets/scene-work.webp"); }} />
        <span className="project-counter">{String(index + 1).padStart(2, "0")}</span>
        {project.isPlaceholder && <span className="template-badge">{fa ? "قالب نمونه" : "SAMPLE TEMPLATE"}</span>}
        <span className="project-open"><ArrowUpRight size={18} /></span>
      </div>
      <div className="project-info">
        <div className="project-meta"><span>{categoryLabel}</span>{project.year && <span>{project.year}</span>}</div>
        <h3>{text(locale, project.title)}</h3>
        <p>{text(locale, project.summary)}</p>
        <div className="tag-list">{project.tags.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}</div>
      </div>
    </a>
  );
}

function ExpertiseSection({ content, locale }: { content: ContentData; locale: Locale }) {
  const fa = locale === "fa";
  return (
    <section id="expertise" className="expertise-section scene-section">
      <SceneLayers image="/assets/scene-expertise.webp" midImage="/assets/expertise-mid.webp" className="scene-layers--expertise" tone="dark" />
      <div className="expertise-shade" />
      <div className="expertise-inner page-section">
        <div className="section-topline section-topline--light"><span>03 — {fa ? "حوزه‌های کاری" : "AREAS OF WORK"}</span><span>{fa ? "ترکیب مهارت‌ها برای پروژه‌های متنوع" : "A multidisciplinary practice"}</span></div>
        <div className="expertise-heading">
          <p className="eyebrow"><span className="eyebrow-line" />{fa ? "از ایده تا اجرا" : "FROM IDEA TO FORM"}</p>
          <h2>{fa ? <>چند مسیر؛<br /><em>یک نگاه منسجم.</em></> : <>Many disciplines.<br /><em>One considered view.</em></>}</h2>
        </div>
        <div className="service-list">
          {content.services.map((service, index) => (
            <div className="service-row" key={service.id}>
              <span className="service-number">0{index + 1}</span>
              <div className="service-copy">
                <h3>{text(locale, service.title)}</h3>
                <p>{text(locale, service.summary)}</p>
                {!!service.items?.[locale]?.length && <ul className="service-items">{service.items[locale].map((item, itemIndex) => <li key={`${service.id}-${itemIndex}`}>{item}</li>)}</ul>}
              </div>
              <ArrowUpLeft className="service-arrow" size={18} strokeWidth={1.4} />
            </div>
          ))}
        </div>
      </div>
      <span className="scene-folio">03 / 05</span>
    </section>
  );
}

function AboutSection({ content, locale }: { content: ContentData; locale: Locale }) {
  const fa = locale === "fa";
  return (
    <section id="about" className="about-section page-section">
      <div className="section-topline"><span>04 — {fa ? "درباره" : "ABOUT & APPROACH"}</span><span>{fa ? "یک معرفی کوتاه" : "A short introduction"}</span></div>
      <div className="about-layout">
        <div className="about-copy">
          <p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />{fa ? "رویکرد" : "APPROACH"}</p>
          <h2>{fa ? <>سادگی،<br /><em>با دلیل.</em></> : <>Clarity,<br /><em>with intent.</em></>}</h2>
          <p className="about-text">{text(locale, content.site.about)}</p>
          <a className="text-link" href="#contact">{fa ? "شروع یک گفت‌وگو" : "Start a conversation"}{fa ? <ArrowLeft size={17} /> : <ArrowRight size={17} />}</a>
        </div>
        <figure className="about-visual scene-section">
          <div className="about-image-plane" data-depth="0.18">
            <img src={assetUrl("/assets/scene-about.webp")} alt="" loading="lazy" />
          </div>
          <div className="about-glass-plane" data-depth="0.58" />
          <div className="about-frame-plane" data-depth="0.92"><span /></div>
          <figcaption><span>04</span><span>{fa ? "یادداشت تصویری" : "VISUAL NOTE"}</span></figcaption>
        </figure>
      </div>
    </section>
  );
}

function JournalSection({ content, locale }: { content: ContentData; locale: Locale }) {
  const fa = locale === "fa";
  return (
    <section id="journal" className="journal-section page-section">
      <div className="section-topline"><span>05 — {fa ? "یادداشت‌ها" : "JOURNAL"}</span><span>{fa ? "مقاله و پژوهش" : "Articles & research"}</span></div>
      <div className="journal-row">
        <div><p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />{fa ? "نوشته‌ها" : "WRITING"}</p><h2>{fa ? "فکرها، روی کاغذ." : "Ideas, in writing."}</h2></div>
        {content.articles.length > 0 ? (
          <div className="article-list">
            {content.articles.map((article) => <a className="article-item" key={article.id} href={article.url} target="_blank" rel="noreferrer"><span>{text(locale, article.title)}</span><small>{text(locale, article.summary)}</small><ArrowUpRight size={17} /></a>)}
          </div>
        ) : (
          <div className="journal-empty"><span className="journal-empty-mark">—</span><p>{fa ? "هنوز نوشته‌ای برای نمایش افزوده نشده است." : "No writing has been added yet."}</p><small>{fa ? "پس از آماده‌شدن محتوا، این بخش به‌روزرسانی می‌شود." : "This section will be updated when content is ready."}</small></div>
        )}
      </div>
    </section>
  );
}

function ContactSection({ content, locale }: { content: ContentData; locale: Locale }) {
  const fa = locale === "fa";
  const phone = content.site.phone?.trim() ?? "";
  const telegram = content.site.telegram?.trim() ?? "";
  const instagram = content.site.instagram?.trim() ?? "";
  const email = content.site.email.trim();
  const [name, setName] = useState("");
  const [emailAddress, setEmailAddress] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [category, setCategory] = useState("");
  const [budget, setBudget] = useState("");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setNotice("");
    try {
      if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) throw new Error("NOT_CONFIGURED");
      const honeypot = String(new FormData(event.currentTarget).get("website") ?? "");
      const response = await fetch(`${SUPABASE_URL}/functions/v1/submit-inquiry`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, email: emailAddress, phone: phoneNumber, category, budget, message, website: honeypot }),
      });
      if (response.status === 429) throw new Error("RATE_LIMITED");
      if (!response.ok) throw new Error("SUBMISSION_FAILED");
      setNotice(fa ? "درخواست شما با موفقیت ثبت شد. از پیام شما سپاسگزارم." : "Your inquiry was submitted. Thank you for reaching out.");
      setName("");
      setEmailAddress("");
      setPhoneNumber("");
      setCategory("");
      setBudget("");
      setMessage("");
    } catch (error) {
      setNotice(error instanceof Error && error.message === "RATE_LIMITED"
        ? (fa ? "سقف موقت ثبت درخواست رسیده است؛ لطفاً یک ساعت دیگر دوباره تلاش کنید یا از راه ارتباطی بالا پیام بدهید." : "The temporary submission limit has been reached. Please try again in an hour or use one of the contact links above.")
        : (fa ? "ثبت درخواست در حال حاضر در دسترس نیست. از راه ارتباطی بالا پیام بدهید." : "Inquiry submission is unavailable right now. Please use one of the contact links above."));
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <section id="contact" className="contact-section scene-section">
      <SceneLayers image="/assets/scene-contact.webp" className="scene-layers--contact" tone="light" />
      <div className="contact-overlay" />
      <div className="contact-inner page-section">
        <div className="section-topline"><span>06 — {fa ? "تماس" : "CONTACT"}</span><span>{fa ? "یک گفت‌وگوی تازه" : "A new conversation"}</span></div>
        <div className="contact-layout">
          <div className="contact-copy">
            <p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />{fa ? "برای شروع" : "GET IN TOUCH"}</p>
            <h2>{fa ? <>ایده‌ای در<br /><em>ذهن دارید؟</em></> : <>Have an idea<br /><em>in mind?</em></>}</h2>
            <p>{fa ? "چند خط دربارهٔ چیزی که در ذهن دارید بنویسید." : "Share a few lines about what you have in mind."}</p>
            <div className="contact-channels">
              {phone && <a className="contact-channel" href={phoneHref(phone)}><span>{fa ? "تلفن" : "Phone"}</span><strong dir="ltr">{phone}</strong><ArrowUpRight size={14} /></a>}
              {telegram && <a className="contact-channel" href={socialHref("telegram", telegram)} target="_blank" rel="noreferrer"><span>{fa ? "تلگرام" : "Telegram"}</span><strong dir="ltr">{telegram.startsWith("@") ? telegram : `@${telegram}`}</strong><ArrowUpRight size={14} /></a>}
              {instagram && <a className="contact-channel" href={socialHref("instagram", instagram)} target="_blank" rel="noreferrer"><span>Instagram</span><strong dir="ltr">{instagram}</strong><ArrowUpRight size={14} /></a>}
              {email && <a className="contact-channel" href={`mailto:${email}`}><span>Email</span><strong dir="ltr">{email}</strong><ArrowUpRight size={14} /></a>}
            </div>
          </div>
          <form className="contact-form" onSubmit={submit}>
            <label>{fa ? "نام" : "Name"}<input required maxLength={120} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder={fa ? "نام شما" : "Your name"} /></label>
            <label>{fa ? "ایمیل" : "Email"}<input required type="email" maxLength={254} autoComplete="email" dir="ltr" value={emailAddress} onChange={(event) => setEmailAddress(event.target.value)} placeholder="name@example.com" /></label>
            <label>{fa ? "تلفن (اختیاری)" : "Phone (optional)"}<input type="tel" maxLength={40} autoComplete="tel" dir="ltr" value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} /></label>
            <label>{fa ? "حوزهٔ پروژه (اختیاری)" : "Project category (optional)"}<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">{fa ? "انتخاب کنید" : "Select a category"}</option>{content.categories.map((item) => <option key={item.id} value={item.id}>{text(locale, item.label)}</option>)}</select></label>
            <label>{fa ? "بودجهٔ تقریبی (اختیاری)" : "Approximate budget (optional)"}<input maxLength={80} value={budget} onChange={(event) => setBudget(event.target.value)} /></label>
            <label>{fa ? "شرح پروژه" : "Project description"}<textarea required minLength={10} maxLength={5000} rows={4} value={message} onChange={(event) => setMessage(event.target.value)} placeholder={fa ? "چه چیزی را می‌خواهید بسازیم؟" : "What would you like to make?"} /></label>
            <div className="contact-honeypot" aria-hidden="true"><label>Leave this field empty<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label></div>
            <button className="button button--dark" type="submit" disabled={isSubmitting}>{isSubmitting ? (fa ? "در حال ثبت…" : "Submitting…") : (fa ? "ثبت درخواست" : "Submit inquiry")}<ArrowUpLeft size={15} /></button>
            {notice && <p className="contact-notice" role="status">{notice}</p>}
            <small className="contact-hint">{fa ? "اطلاعات برای پیگیری درخواست شما ذخیره می‌شود و فقط در پنل مدیریت قابل مشاهده است." : "Your inquiry is stored for follow-up and is visible only in the administrator dashboard."}</small>
          </form>
        </div>
      </div>
      <span className="scene-folio scene-folio--ink">05 / 05</span>
    </section>
  );
}

function Footer({ content, locale }: { content: ContentData; locale: Locale }) {
  const fa = locale === "fa";
  return (
    <footer className="site-footer">
      <a className="footer-brand" href="#home"><span className="mark-box">MV</span><span>{text(locale, content.site.name)}</span></a>
      <p>{fa ? "طراحی و ساخت تجربه‌های دیجیتال و تصویری." : "Digital and visual experiences, thoughtfully made."}</p>
      <div className="footer-links"><a href="#work">{fa ? "نمونه‌کارها" : "Work"}</a><a href="#contact">{fa ? "تماس" : "Contact"}<ArrowUpRight size={14} /></a><a href={`${BASE}admin/`}>{fa ? "پنل مدیریت / Admin Panel" : "Admin Panel"}</a></div>
      <small>© {new Date().getFullYear()} · {text(locale, content.site.name)}</small>
    </footer>
  );
}

function ProjectDetail({ project, content, locale }: { project: Project; content: ContentData; locale: Locale }) {
  const fa = locale === "fa";
  const category = text(locale, content.categories.find((item) => item.id === project.category)?.label);
  const projectUrl = safeExternalUrl(project.url);
  return (
    <main className="detail-page">
      <div className="detail-nav"><a className="header-mark" href="#work"><span className="mark-box">MV</span><span>{fa ? "بازگشت به نمونه‌کارها" : "Back to work"}</span></a><a className="language-switch" href="#home">{fa ? "خانه" : "Home"}<ArrowUpRight size={14} /></a></div>
      <div className="detail-hero">
        <img src={assetUrl(project.cover)} alt="" />
        <div className="detail-hero-shade" />
        <div className="detail-title"><p className="eyebrow"><span className="eyebrow-line" />{category}</p><h1>{text(locale, project.title)}</h1>{project.isPlaceholder && <span className="template-badge">{fa ? "قالب نمونه و قابل‌ویرایش" : "EDITABLE SAMPLE TEMPLATE"}</span>}</div>
      </div>
      {project.video && (
        <section className="detail-media page-section">
          <div>
            <p className="detail-media-label">{fa ? "پخش نمونه‌کار" : "PLAY THE PROJECT"}</p>
            <video key={project.video} controls playsInline preload="metadata" poster={assetUrl(project.cover)} aria-label={text(locale, project.title)}>
              <source src={assetUrl(project.video)} type={/\.webm(?:$|[?#])/i.test(project.video) ? "video/webm" : "video/mp4"} />
              {fa ? "مرورگر شما از پخش ویدئو پشتیبانی نمی‌کند." : "Your browser does not support video playback."}
            </video>
          </div>
        </section>
      )}
      <article className="detail-copy page-section">
        <div><small>{fa ? "خلاصه" : "OVERVIEW"}</small><p>{text(locale, project.summary)}</p></div>
        <div><small>{fa ? "دربارهٔ این کارت" : "ABOUT THIS ITEM"}</small><p>{text(locale, project.details)}</p></div>
        {project.tags.length > 0 && <div className="tag-list">{project.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>}
        {(project.attachments ?? []).length > 0 && <div className="project-downloads"><small>{fa ? "فایل‌های پیوست" : "PROJECT FILES"}</small>{project.attachments?.map((attachment) => <a key={attachment.id} href={safeExternalUrl(attachment.url) ?? undefined} target="_blank" rel="noreferrer" download>{attachment.name}<ArrowUpRight size={14} /></a>)}</div>}
        {projectUrl && <a className="text-link" href={projectUrl} target="_blank" rel="noreferrer">{fa ? "بازکردن پیوند پروژه" : "Open project link"}<ArrowUpRight size={17} /></a>}
        <a className="text-link" href="#work">{fa ? "بازگشت به فهرست" : "Back to the index"}{fa ? <ArrowLeft size={17} /> : <ArrowRight size={17} />}</a>
      </article>
      <Footer content={content} locale={locale} />
    </main>
  );
}

function NotFound({ locale }: { locale: Locale }) {
  const fa = locale === "fa";
  return <main className="not-found"><span>404 / 00</span><h1>{fa ? "این مسیر پیدا نشد." : "This path was not found."}</h1><a className="button button--light" href="#home">{fa ? "بازگشت به خانه" : "Return home"}<ArrowUpRight size={15} /></a></main>;
}

export default function App() {
  const [content, setContent] = useState<ContentData>(blankContent);
  const [loaded, setLoaded] = useState(false);
  const [locale, setLocale] = useState<Locale>(() => window.localStorage.getItem(LANGUAGE_KEY) === "en" ? "en" : "fa");
  const [route, setRoute] = useState<Route>(resolveRoute);
  useParallax();

  useEffect(() => {
    let alive = true;
    const load = async () => {
      let published = blankContent;
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 3000);
      try {
        const response = await fetch(`${BASE}data/content.json`, { cache: "no-cache", signal: controller.signal });
        if (response.ok) {
          const data: unknown = await response.json();
          if (isContentData(data)) published = data;
        }
      } catch { /* A local draft or blank-safe content remains available offline. */ }
      finally { window.clearTimeout(timeout); }
      const effective = await loadPublicContent(published);
      if (alive) {
        setContent(effective);
        setLoaded(true);
      }
    };
    void load();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const updateRoute = () => setRoute(resolveRoute());
    window.addEventListener("hashchange", updateRoute);
    updateRoute();
    return () => window.removeEventListener("hashchange", updateRoute);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "fa" ? "rtl" : "ltr";
    try { window.localStorage.setItem(LANGUAGE_KEY, locale); } catch { /* Language still works for this session. */ }
  }, [locale]);

  const toggleLocale = () => setLocale((current) => current === "fa" ? "en" : "fa");
  if (!loaded) return <div className="boot-screen"><span className="boot-mark">MV</span><span>Loading / بارگذاری</span></div>;
  if (route.page === "project") {
    const project = content.projects.find((item) => item.id === route.id);
    if (!project) return <NotFound locale={locale} />;
    return <ProjectDetail project={project} content={content} locale={locale} />;
  }
  if (route.page === "not-found") return <NotFound locale={locale} />;

  return (
    <div className="site-shell">
      <Header locale={locale} onToggle={toggleLocale} />
      <main>
        <Hero content={content} locale={locale} />
        <WorkSection content={content} locale={locale} />
        <ExpertiseSection content={content} locale={locale} />
        <AboutSection content={content} locale={locale} />
        <JournalSection content={content} locale={locale} />
        <ContactSection content={content} locale={locale} />
      </main>
      <Footer content={content} locale={locale} />
      <a className="floating-index" href="#work" aria-label={locale === "fa" ? "رفتن به نمونه‌کارها" : "Go to selected work"}><span>02</span><ChevronDown size={14} /></a>
      <span className="scroll-progress" aria-hidden="true" />
    </div>
  );
}
