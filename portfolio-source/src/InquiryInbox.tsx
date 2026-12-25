import { useCallback, useEffect, useState } from "react";
import { CircleAlert, LoaderCircle, Mail, RefreshCw } from "lucide-react";
import type { Locale } from "./types";
import { adminSupabase } from "./adminSupabase";

type InquiryStatus = "new" | "reviewing" | "responded" | "in_progress" | "completed" | "archived";
interface Inquiry {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  category: string | null;
  budget: string | null;
  message: string;
  status: InquiryStatus;
  created_at: string;
}
const statuses: InquiryStatus[] = ["new", "reviewing", "responded", "in_progress", "completed", "archived"];
const statusText: Record<InquiryStatus, Record<Locale, string>> = {
  new: { fa: "تازه", en: "New" },
  reviewing: { fa: "در حال بررسی", en: "Reviewing" },
  responded: { fa: "پاسخ‌داده‌شده", en: "Responded" },
  in_progress: { fa: "در حال انجام", en: "In progress" },
  completed: { fa: "تکمیل‌شده", en: "Completed" },
  archived: { fa: "بایگانی‌شده", en: "Archived" },
};

function dateLabel(value: string, locale: Locale): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function InquiryInbox({ locale }: { locale: Locale }) {
  const fa = locale === "fa";
  const [items, setItems] = useState<Inquiry[]>([]);
  const [filter, setFilter] = useState<InquiryStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    if (!adminSupabase) {
      setError(fa ? "اتصال پایگاه‌داده پیکربندی نشده است." : "Database connection is not configured.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      let query = adminSupabase.from("inquiries").select("id,name,email,phone,category,budget,message,status,created_at").order("created_at", { ascending: false }).limit(100);
      if (filter !== "all") query = query.eq("status", filter);
      const { data, error: queryError } = await query;
      if (queryError) throw queryError;
      setItems((data ?? []) as Inquiry[]);
    } catch {
      setError(fa ? "پیام‌ها بارگیری نشدند؛ migration و نشست مدیر را بررسی کنید." : "Could not load inquiries. Check the migration and administrator session.");
    } finally {
      setLoading(false);
    }
  }, [fa, filter]);

  useEffect(() => { void refresh(); }, [refresh]);

  const updateStatus = async (item: Inquiry, status: InquiryStatus) => {
    if (!adminSupabase || status === item.status) return;
    setBusyId(item.id);
    setError("");
    setNotice("");
    const { error: updateError } = await adminSupabase.from("inquiries").update({ status, updated_at: new Date().toISOString() }).eq("id", item.id);
    if (updateError) {
      setError(fa ? "وضعیت درخواست ذخیره نشد." : "Could not update the inquiry status.");
    } else {
      setItems((current) => current.map((row) => row.id === item.id ? { ...row, status } : row));
      setNotice(fa ? "وضعیت درخواست به‌روز شد." : "Inquiry status updated.");
    }
    setBusyId(null);
  };

  return <section className="inquiry-inbox" dir={fa ? "rtl" : "ltr"}>
    <div className="admin-card-heading">
      <div><small>{fa ? "صندوق پیام‌های خصوصی" : "PRIVATE INQUIRY INBOX"}</small><h2>{fa ? "درخواست‌های پروژه" : "Project inquiries"}</h2></div>
      <button type="button" className="admin-secondary" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15} className={loading ? "media-spin" : ""} />{fa ? "بارگیری دوباره" : "Refresh"}</button>
    </div>
    <label className="inquiry-filter"><span>{fa ? "وضعیت" : "Status"}</span><select value={filter} onChange={(event) => setFilter(event.target.value as InquiryStatus | "all")}><option value="all">{fa ? "همه" : "All"}</option>{statuses.map((status) => <option key={status} value={status}>{statusText[status][locale]}</option>)}</select></label>
    {(error || notice) && <div className={error ? "admin-feedback is-error" : "admin-feedback"} role="status">{error ? <CircleAlert size={16} /> : <Mail size={16} />}{error || notice}</div>}
    {loading ? <div className="media-empty"><LoaderCircle size={18} className="media-spin" />{fa ? "در حال بارگیری…" : "Loading…"}</div> : items.length === 0 ? <div className="empty-state"><p>{fa ? "درخواستی برای این فیلتر ثبت نشده است." : "No inquiries match this filter."}</p></div> : <div className="inquiry-list">
      {items.map((item) => <article className="inquiry-card" key={item.id}>
        <div className="inquiry-card-top"><div><h3>{item.name}</h3><time dateTime={item.created_at}>{dateLabel(item.created_at, locale)}</time></div><label><span>{fa ? "تغییر وضعیت" : "Update status"}</span><select value={item.status} disabled={busyId === item.id} onChange={(event) => void updateStatus(item, event.target.value as InquiryStatus)}>{statuses.map((status) => <option key={status} value={status}>{statusText[status][locale]}</option>)}</select></label></div>
        <div className="inquiry-meta"><a href={`mailto:${encodeURIComponent(item.email)}`}>{item.email}</a>{item.phone && <a href={`tel:${encodeURIComponent(item.phone)}`}>{item.phone}</a>}{item.category && <span>{item.category}</span>}{item.budget && <span>{fa ? "بودجه:" : "Budget:"} {item.budget}</span>}</div>
        <p className="inquiry-message">{item.message}</p>
      </article>)}
    </div>}
    <p className="admin-note">{fa ? "متن پیام‌ها خصوصی است و فقط مدیرِ دارای نشست معتبر می‌تواند آن‌ها را بخواند یا وضعیت‌شان را تغییر دهد." : "Inquiry contents are private. Only an administrator with a valid session can read them or change their status."}</p>
  </section>;
}
