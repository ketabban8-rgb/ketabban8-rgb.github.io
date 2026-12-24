import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, CircleAlert, Globe2, ShieldCheck } from "lucide-react";
import { AdminPanel } from "./AdminPanel";
import { adminSupabase } from "./adminSupabase";
import { blankContent, isContentData, type ContentData, type Locale } from "./types";
import { getAdminRedirectUrl, hasSupabaseConfig } from "./lib/supabaseConfig";

const ADMIN_USERNAME = "mehrdad.veysi";
const ADMIN_EMAIL = "ketabban8@gmail.com";
const BASE = import.meta.env.BASE_URL;

type View = "loading" | "login" | "setup" | "forgot" | "reset" | "dashboard" | "config-error";
type SessionStatus = { active: boolean; expires_at: string | null };

function recoveryLinkIsOpen(): boolean {
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const searchParams = new URLSearchParams(window.location.search);
  return hashParams.get("type") === "recovery" || searchParams.get("type") === "recovery";
}

async function loadStaticContent(): Promise<ContentData> {
  try {
    const response = await fetch(`${BASE}data/content.json`, { cache: "no-cache" });
    if (response.ok) {
      const data: unknown = await response.json();
      if (isContentData(data)) return data;
    }
  } catch {
    // A safe blank document keeps the panel usable if the DB has not yet been seeded.
  }
  return blankContent;
}

function getSessionStatus(value: unknown): SessionStatus | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || typeof candidate !== "object") return null;
  const result = candidate as Partial<SessionStatus>;
  return typeof result.active === "boolean"
    ? { active: result.active, expires_at: typeof result.expires_at === "string" ? result.expires_at : null }
    : null;
}

export default function AdminApp() {
  const [mode, setMode] = useState<View>("loading");
  const [locale, setLocale] = useState<Locale>("fa");
  const [setupAvailable, setSetupAvailable] = useState(false);
  const [content, setContent] = useState<ContentData | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "fa" ? "rtl" : "ltr";
  }, [locale]);

  async function signOutLocal(): Promise<void> {
    const client = adminSupabase;
    try {
      if (client) await client.auth.signOut({ scope: "local" });
    } catch {
      // Best-effort local cleanup; database authorization still expires independently.
    } finally {
      try {
        window.sessionStorage.removeItem("veisi-admin-auth-v1");
      } catch {
        // Storage may be unavailable in restricted browser contexts.
      }
      setContent(null);
      setExpiresAt(null);
    }
  }

  async function openDashboard(): Promise<void> {
    const client = adminSupabase;
    if (!client) {
      setMode("config-error");
      return;
    }

    setMode("loading");
    setNotice("");
    const claim = await client.rpc("claim_initial_admin");
    if (claim.error || claim.data !== true) {
      await signOutLocal();
      setSetupAvailable(false);
      setNotice("این حساب مدیر مجاز نیست یا ایمیل آن هنوز تأیید نشده است.");
      setMode("login");
      return;
    }

    const registered = await client.rpc("register_admin_session");
    const registeredExpiry = typeof registered.data === "string" ? registered.data : null;
    if (registered.error || !registeredExpiry) {
      await signOutLocal();
      setNotice("نشست قبلی منقضی یا باطل شده است. دوباره وارد شوید تا نشست تازه‌ای ساخته شود.");
      setMode("login");
      return;
    }

    const statusResponse = await client.rpc("get_admin_session_status");
    const status = getSessionStatus(statusResponse.data);
    if (statusResponse.error || !status?.active) {
      await signOutLocal();
      setNotice("اعتبار نشست تأیید نشد؛ دوباره وارد شوید.");
      setMode("login");
      return;
    }

    const result = await client
      .from("site_content")
      .select("content")
      .eq("id", 1)
      .limit(1)
      .maybeSingle();

    if (result.error) {
      await signOutLocal();
      setNotice("محتوای سایت بارگیری نشد. اتصال پایگاه‌داده را بررسی کنید.");
      setMode("login");
      return;
    }

    const publishedContent = isContentData(result.data?.content)
      ? result.data.content
      : await loadStaticContent();
    const draftResult = await client.rpc("get_admin_content_draft");
    const loadedContent = !draftResult.error && isContentData(draftResult.data)
      ? draftResult.data
      : publishedContent;

    setContent(loadedContent);
    if (draftResult.error) {
      setNotice("ذخیرهٔ پیش‌نویس خصوصی هنوز پیکربندی نشده است؛ migration محتوای خصوصی را اعمال کنید.");
    }
    setExpiresAt(status.expires_at ?? registeredExpiry);
    setSetupAvailable(false);
    setMode("dashboard");
  }

  useEffect(() => {
    const client = adminSupabase;
    if (!hasSupabaseConfig || !client) {
      setMode("config-error");
      return;
    }

    let alive = true;
    const { data: listener } = client.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("reset");
      if (event === "SIGNED_OUT") {
        setContent(null);
        setExpiresAt(null);
        setMode("login");
      }
    });

    const initialize = async () => {
      const sessionResult = await client.auth.getSession();
      if (!alive) return;
      if (sessionResult.error) {
        setNotice("نشست ذخیره‌شده قابل بررسی نیست؛ از فرم ورود استفاده کنید.");
      }

      if (recoveryLinkIsOpen()) {
        if (sessionResult.data.session) setMode("reset");
        else {
          setNotice("پیوند بازیابی معتبر یا کامل نیست. دوباره درخواست بازیابی رمز بدهید.");
          setMode("login");
        }
        return;
      }

      if (sessionResult.data.session) {
        await openDashboard();
        return;
      }

      const setup = await client.rpc("get_admin_setup_status");
      if (!alive) return;
      if (setup.error) {
        setNotice("اتصال پایگاه‌داده برقرار نشد. چند لحظهٔ دیگر دوباره تلاش کنید.");
        setMode("login");
        return;
      }
      setSetupAvailable(setup.data === true);
      setMode("login");
    };

    void initialize();
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (mode !== "dashboard" || !expiresAt) return;
    const delay = Date.parse(expiresAt) - Date.now();
    const expire = async () => {
      await signOutLocal();
      setNotice("نشست چهار‌ساعته به پایان رسید؛ برای ادامه دوباره وارد شوید.");
      setMode("login");
    };
    if (delay <= 0) {
      void expire();
      return;
    }
    const timer = window.setTimeout(() => void expire(), delay);
    return () => window.clearTimeout(timer);
  }, [mode, expiresAt]);

  async function handleLogin(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!adminSupabase) return;
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    setIsBusy(true);
    setNotice("");
    try {
      if (username !== ADMIN_USERNAME) {
        setNotice("نام کاربری یا رمز عبور نادرست است.");
        return;
      }

      const { error } = await adminSupabase.auth.signInWithPassword({ email: ADMIN_EMAIL, password });
      if (error) {
        setNotice("نام کاربری یا رمز عبور نادرست است.");
        return;
      }

      await openDashboard();
    } catch {
      setNotice("ورود انجام نشد؛ اتصال را بررسی کنید و دوباره تلاش کنید.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSetup(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!adminSupabase) return;
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    setIsBusy(true);
    setNotice("");
    try {
      if (username !== ADMIN_USERNAME) {
        setNotice("نام کاربری مدیر مجاز نیست.");
        return;
      }
      if (password.length < 12) {
        setNotice("برای امنیت بیشتر، رمز تازه باید دست‌کم ۱۲ نویسه داشته باشد.");
        return;
      }
      if (password !== confirm) {
        setNotice("تکرار رمز با رمز واردشده مطابقت ندارد.");
        return;
      }

      const { data, error } = await adminSupabase.auth.signUp({
        email: ADMIN_EMAIL,
        password,
        options: { emailRedirectTo: getAdminRedirectUrl() },
      });

      if (error) {
        setNotice("راه‌اندازی حساب کامل نشد. تنظیم Email signups و URLهای مجاز Supabase را بررسی کنید؛ اگر حساب از قبل ساخته شده، وارد شوید.");
        return;
      }

      if (data.session) {
        await openDashboard();
        return;
      }

      setNotice(`پیوند تأیید به ${ADMIN_EMAIL} ارسال شد. ایمیل را باز کنید و پیوند را در همین مرورگر ادامه دهید؛ رمز فقط در Supabase Auth ذخیره می‌شود.`);
    } catch {
      setNotice("راه‌اندازی حساب انجام نشد؛ اتصال و تنظیمات ایمیل Supabase را بررسی کنید.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handlePasswordResetRequest(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!adminSupabase) return;
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username") ?? "").trim().toLowerCase();
    setIsBusy(true);
    setNotice("");
    try {
      if (username !== ADMIN_USERNAME) {
        setNotice("اگر حساب مدیر و ایمیل تأییدشده باشند، پیوند بازیابی ارسال می‌شود.");
        return;
      }

      const { error } = await adminSupabase.auth.resetPasswordForEmail(ADMIN_EMAIL, {
        redirectTo: getAdminRedirectUrl(),
      });
      setNotice(error
        ? "درخواست بازیابی ثبت نشد؛ URL بازگشت را در تنظیمات Supabase مجاز کنید و دوباره تلاش کنید."
        : "اگر حساب مدیر و ایمیل تأییدشده باشند، پیوند بازیابی ارسال می‌شود.");
    } catch {
      setNotice("درخواست بازیابی ارسال نشد؛ اتصال و تنظیمات ایمیل Supabase را بررسی کنید.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSetNewPassword(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!adminSupabase) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    setIsBusy(true);
    setNotice("");
    try {
      if (password.length < 12 || password !== confirm) {
        setNotice(password.length < 12 ? "رمز تازه باید دست‌کم ۱۲ نویسه داشته باشد." : "تکرار رمز مطابقت ندارد.");
        return;
      }

      const { error } = await adminSupabase.auth.updateUser({ password });
      if (error) {
        setNotice("رمز به‌روزرسانی نشد. پیوند بازیابی ممکن است منقضی شده باشد؛ دوباره درخواست بدهید.");
        return;
      }

      await adminSupabase.auth.signOut({ scope: "local" });
      setNotice("رمز تازه ثبت شد؛ اکنون با نام کاربری و رمز جدید وارد شوید.");
      setMode("login");
    } catch {
      setNotice("رمز به‌روزرسانی نشد؛ پیوند بازیابی یا اتصال را بررسی کنید.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSignOut(): Promise<void> {
    const client = adminSupabase;
    setIsBusy(true);
    let revokeFailed = false;
    try {
      if (client) {
        try {
          const { error } = await client.rpc("revoke_my_admin_sessions");
          revokeFailed = Boolean(error);
        } catch {
          revokeFailed = true;
        }
        try {
          const { error } = await client.auth.signOut({ scope: "global" });
          if (error) await signOutLocal();
        } catch {
          await signOutLocal();
        }
      }
    } finally {
      setContent(null);
      setExpiresAt(null);
      setNotice(revokeFailed
        ? "از این مرورگر خارج شدید، اما ابطال نشست در پایگاه‌داده تأیید نشد؛ نشست قبلی حداکثر تا انقضای چهار‌ساعتهٔ آن معتبر می‌ماند. برای ابطال فوری، پس از اتصال دوباره وارد شوید و خارج شوید."
        : "از پنل خارج شدید؛ نشست‌های ثبت‌شدهٔ مدیر باطل شدند.");
      setMode("login");
      setIsBusy(false);
    }
  }

  async function handleSaveDraft(next: ContentData): Promise<void> {
    const client = adminSupabase;
    if (!client || !isContentData(next)) throw new Error("ساختار محتوا معتبر نیست.");
    setIsBusy(true);
    try {
      const statusResponse = await client.rpc("get_admin_session_status");
      const status = getSessionStatus(statusResponse.data);
      if (statusResponse.error || !status?.active) {
        await signOutLocal();
        setMode("login");
        throw new Error("نشست مدیر منقضی یا باطل شده است؛ دوباره وارد شوید.");
      }

      const { data, error } = await client.rpc("save_admin_content_draft", { p_content: next });
      if (error || data !== true) throw new Error("ذخیرهٔ خصوصی انجام نشد. migration پیش‌نویس‌ها، نشست و اتصال را بررسی کنید.");
      setContent(next);
    } finally {
      setIsBusy(false);
    }
  }

  async function handlePublish(next: ContentData): Promise<void> {
    const client = adminSupabase;
    if (!client || !isContentData(next)) throw new Error("ساختار محتوا معتبر نیست.");
    setIsBusy(true);
    try {
      const statusResponse = await client.rpc("get_admin_session_status");
      const status = getSessionStatus(statusResponse.data);
      if (statusResponse.error || !status?.active) {
        await signOutLocal();
        setMode("login");
        throw new Error("نشست مدیر منقضی یا باطل شده است؛ دوباره وارد شوید.");
      }
      const { data, error } = await client.rpc("publish_admin_content_draft", { p_content: next });
      if (error || data !== true) throw new Error("انتشار انجام نشد. migration پیش‌نویس‌ها، نشست و اتصال را بررسی کنید.");
      setContent(next);
    } finally {
      setIsBusy(false);
    }
  }

  const toggleLocale = () => setLocale((current) => current === "fa" ? "en" : "fa");
  const fa = locale === "fa";
  const dir = fa ? "rtl" : "ltr";

  if (mode === "dashboard" && content) {
    return <AdminPanel content={content} onSaveDraft={handleSaveDraft} onPublish={handlePublish} onSignOut={handleSignOut} onToggleLocale={toggleLocale} locale={locale} saveBusy={isBusy} expiresAt={expiresAt} />;
  }

  const publicUrl = BASE;
  return (
    <main className="admin-shell admin-auth-shell" dir={dir}>
      <header className="admin-header admin-auth-header">
        <a className="admin-brand" href={publicUrl}>
          <span className="mark-box">MV</span>
          <span><small>ADMIN PANEL</small><strong>{fa ? "ورود مدیر" : "Administrator access"}</strong></span>
        </a>
        <div className="admin-header-actions">
          <a className="admin-preview-link" href={publicUrl}>{fa ? "سایت عمومی" : "Public site"}<ArrowUpRight size={15} /></a>
          <button className="admin-locale" type="button" onClick={toggleLocale} aria-label={fa ? "Switch to English" : "تغییر به فارسی"}><Globe2 size={14} />{fa ? "EN" : "فا"}</button>
        </div>
      </header>

      <section className="admin-auth-content">
        <div className="admin-auth-card">
          <div className="admin-auth-mark"><ShieldCheck size={20} /><span>{fa ? "دسترسی محدود به مدیر" : "Administrator only"}</span></div>
          {mode === "loading" ? (
            <div className="admin-auth-loading"><span className="boot-mark">MV</span><p>{fa ? "در حال بررسی نشست امن…" : "Checking secure session…"}</p></div>
          ) : mode === "config-error" ? (
            <div className="admin-auth-message is-error"><CircleAlert size={18} /><span>{fa ? "پیکربندی اتصال در دسترس نیست. صفحهٔ مدیریت داده‌ای را بارگیری نکرد." : "Supabase configuration is unavailable. No dashboard data was loaded."}</span></div>
          ) : mode === "forgot" ? (
            <>
              <p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />{fa ? "بازیابی حساب" : "ACCOUNT RECOVERY"}</p>
              <h1>{fa ? "بازیابی رمز عبور" : "Reset your password"}</h1>
              <p className="admin-auth-intro">{fa ? "نام کاربری مدیر را وارد کنید تا در صورت معتبر بودن حساب، پیوند بازیابی به ایمیل تأییدشده ارسال شود." : "Enter the administrator username. If the account is eligible, a recovery link will be sent to its verified email."}</p>
              <form className="admin-auth-form" onSubmit={handlePasswordResetRequest}>
                <label>{fa ? "نام کاربری" : "Username"}<input name="username" autoComplete="off" required /></label>
                <button className="admin-primary admin-auth-submit" type="submit" disabled={isBusy}>{isBusy ? (fa ? "در حال ارسال…" : "Sending…") : (fa ? "ارسال پیوند بازیابی" : "Send recovery link")}</button>
                <button className="admin-link-button" type="button" onClick={() => { setMode("login"); setNotice(""); }}>{fa ? "بازگشت به ورود" : "Back to sign in"}</button>
              </form>
            </>
          ) : mode === "reset" ? (
            <>
              <p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />{fa ? "بازیابی حساب" : "ACCOUNT RECOVERY"}</p>
              <h1>{fa ? "رمز تازه" : "Choose a new password"}</h1>
              <p className="admin-auth-intro">{fa ? "رمز فقط به Supabase Auth فرستاده می‌شود؛ آن را با هیچ‌کس به اشتراک نگذارید." : "Your password is sent only to Supabase Auth. Never share it."}</p>
              <form className="admin-auth-form" onSubmit={handleSetNewPassword}>
                <label>{fa ? "رمز تازه (حداقل ۱۲ نویسه)" : "New password (12+ characters)"}<input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
                <label>{fa ? "تکرار رمز تازه" : "Confirm new password"}<input name="confirm" type="password" autoComplete="new-password" minLength={12} required /></label>
                <button className="admin-primary admin-auth-submit" type="submit" disabled={isBusy}>{isBusy ? (fa ? "در حال ثبت…" : "Saving…") : (fa ? "ثبت رمز تازه" : "Save new password")}</button>
                <button className="admin-link-button" type="button" onClick={() => { setMode("login"); setNotice(""); }}>{fa ? "بازگشت به ورود" : "Back to sign in"}</button>
              </form>
            </>
          ) : mode === "setup" && setupAvailable ? (
            <>
              <p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />{fa ? "راه‌اندازی یک‌باره" : "ONE-TIME SETUP"}</p>
              <h1>{fa ? "ساخت حساب مدیر" : "Create the administrator account"}</h1>
              <p className="admin-auth-intro">{fa ? "فقط ایمیل تأییدشدهٔ ازپیش‌مجاز می‌تواند جایگاه مدیر یگانه را بگیرد. رمز را خودتان انتخاب کنید." : "Only the pre-approved, verified email can claim the single administrator slot. You choose the password."}</p>
              <form className="admin-auth-form" onSubmit={handleSetup}>
                <label>{fa ? "نام کاربری" : "Username"}<input name="username" autoComplete="off" required /></label>
                <label>{fa ? "رمز عبور (حداقل ۱۲ نویسه)" : "Password (12+ characters)"}<input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
                <label>{fa ? "تکرار رمز عبور" : "Confirm password"}<input name="confirm" type="password" autoComplete="new-password" minLength={12} required /></label>
                <button className="admin-primary admin-auth-submit" type="submit" disabled={isBusy}>{isBusy ? (fa ? "در حال راه‌اندازی…" : "Setting up…") : (fa ? "ساخت حساب امن" : "Create secure account")}</button>
                <button className="admin-link-button" type="button" onClick={() => { setMode("login"); setNotice(""); }}>{fa ? "از قبل حساب دارید؟ ورود" : "Already created an account? Sign in"}</button>
              </form>
            </>
          ) : (
            <>
              <p className="eyebrow eyebrow--ink"><span className="eyebrow-line" />{fa ? "احراز هویت Supabase" : "SUPABASE AUTHENTICATION"}</p>
              <h1>{fa ? "ورود به پنل مدیریت" : "Sign in to Admin Panel"}</h1>
              <p className="admin-auth-intro">{fa ? "ورود با نام کاربری مدیر و رمزی که خودتان در Supabase ساخته‌اید." : "Use the administrator username and the password you set through Supabase."}</p>
              <form className="admin-auth-form" onSubmit={handleLogin}>
                <label>{fa ? "نام کاربری" : "Username"}<input name="username" autoComplete="off" required /></label>
                <label>{fa ? "رمز عبور" : "Password"}<input name="password" type="password" autoComplete="current-password" required /></label>
                <button className="admin-primary admin-auth-submit" type="submit" disabled={isBusy}>{isBusy ? (fa ? "در حال ورود…" : "Signing in…") : (fa ? "ورود امن" : "Secure sign in")}</button>
                <button className="admin-link-button" type="button" onClick={() => { setMode("forgot"); setNotice(""); }}>{fa ? "فراموشی رمز عبور؟" : "Forgot password?"}</button>
                {setupAvailable && <button className="admin-link-button" type="button" onClick={() => { setMode("setup"); setNotice(""); }}>{fa ? "راه‌اندازی اولیهٔ مدیر" : "Set up the first administrator"}</button>}
              </form>
            </>
          )}

          {notice && <div className="admin-auth-message" role="status"><CircleAlert size={17} /><span>{notice}</span></div>}
          <p className="admin-auth-footnote">{fa ? "ورود و ویرایش با Supabase Auth و RLS محافظت می‌شود؛ بازدیدکنندگان فقط محتوای عمومی را می‌خوانند." : "Supabase Auth and RLS protect sign-in and editing. Visitors can read public content only."}</p>
        </div>
      </section>
      <footer className="admin-footer"><span>GitHub Pages · Supabase</span><span>{fa ? "نشست مدیر با انقضای سمت‌سرور" : "Server-enforced administrator session expiry"}</span></footer>
    </main>
  );
}
