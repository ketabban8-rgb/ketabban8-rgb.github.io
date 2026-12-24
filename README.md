# پورتفولیوی محمد مهرداد ویسی

وب‌سایت دوزبانهٔ فارسی/انگلیسی روی GitHub Pages: [https://ketabban8-rgb.github.io](https://ketabban8-rgb.github.io)

پنل جداگانهٔ مدیریت: [https://ketabban8-rgb.github.io/admin/](https://ketabban8-rgb.github.io/admin/)

رابط سایت و پنل روی GitHub Pages میزبانی می‌شود؛ Supabase برای Auth، پایگاه‌داده و (پس از راه‌اندازی) Edge Function ثبت تماس به‌کار می‌رود. هیچ رمز یا کلید `service_role` در مخزن قرار نمی‌گیرد. کلید مرورگری Supabase از نوع **publishable** است و ذاتاً عمومی است؛ مجوز تغییر محتوا را فقط RLS و نشست معتبر پایگاه‌داده تعیین می‌کنند.

## ساختار پروژه

- محتوای ایستا و نسخهٔ پشتیبان اولیه: `public/data/content.json`
- تصاویر و ویدئوها: `public/assets/`
- سورس React و TypeScript: `portfolio-source/`
- سیاست‌ها و توابع پایگاه‌داده: `supabase/migrations/`
- خروجی GitHub Pages: فایل‌های ریشه (`index.html`، `admin/`، `assets/` و `data/`) که workflow می‌سازد؛ آن‌ها را دستی ویرایش نکنید.

## راه‌اندازی یک‌بارهٔ مدیر

این مراحل را خود مدیر انجام می‌دهد؛ رمز را در گفتگو، فایل، مخزن یا متغیر عمومی وارد نکنید.

1. در داشبورد پروژهٔ Supabase با نام `veisi-portfolio-prod`، از **Authentication → URL Configuration** نشانی اصلی را `https://ketabban8-rgb.github.io` قرار دهید و این نشانی دقیق را به **Redirect URLs** اضافه کنید: `https://ketabban8-rgb.github.io/admin/`.
2. در **Authentication → Providers → Email** ورود ایمیلی را فعال و تأیید ایمیل را روشن کنید. ارسال ایمیل تأیید/بازیابی باید در تنظیمات Auth فعال باشد.
3. پس از اعمال migration و انتشار سایت، `https://ketabban8-rgb.github.io/admin/` را باز کنید و **راه‌اندازی اولیهٔ مدیر** را بزنید. نام کاربری را خودتان در فیلد خالی وارد کنید. یک رمز یکتای قوی (حداقل ۱۲ نویسه) همان‌جا خودتان بسازید و تکرار کنید؛ رمز فقط به Supabase Auth فرستاده می‌شود.
4. پیوند تأییدی را که به نشانی ایمیل ازپیش‌مجاز مدیر فرستاده می‌شود در همان مرورگر باز کنید. پس از تأیید و ورود، پایگاه‌داده به‌صورت اتمیک همان حساب را به‌عنوان مدیر یگانه ثبت می‌کند. مالکیت ایمیل با این فرایند تأیید می‌شود؛ تا آن زمان ورود یا بازیابی واقعی را نمی‌توان تأییدشده دانست.
5. پس از آن‌که ورود مدیر یک‌بار موفق شد، در تنظیمات Auth ثبت‌نام عمومی کاربران را خاموش کنید (Signups / Allow new users to sign up). ورود و بازیابی رمز مدیر باید فعال بماند. هیچ حساب دیگری نمی‌تواند جایگاه مدیر یگانه را بگیرد.

### ورود، خروج و بازیابی

- برای ورود بعدی از `/admin/` استفاده کنید؛ فیلد نام کاربری ازپیش‌پر نمی‌شود و باید خودتان آن را وارد کنید.
- گزینهٔ **فراموشی رمز عبور؟** پیوند بازیابی را به ایمیل تأییدشده می‌فرستد. پیوند را فقط در همان مرورگر باز کنید و رمز تازه را در فرم Supabase/Auth همین پنل تعیین کنید.
- نشست پنل به مرورگر جاری محدود است و انقضای مطلق چهار‌ساعته در پایگاه‌داده کنترل می‌شود. خروج، نشست‌های ثبت‌شدهٔ مدیر را در پایگاه‌داده باطل می‌کند. اگر هنگام خروج ارتباط با Supabase قطع باشد، پنل هشدار می‌دهد که ابطال سمت‌سرور تأیید نشده است؛ پس از اتصال دوباره، ورود و خروج را تکرار کنید.
- فایل HTML و کد ورود `/admin/` عمومی‌اند، اما خودشان محتوای خصوصی یا مجوز نوشتن ندارند. هر درخواست نوشتن در پایگاه‌داده با RLS بررسی می‌شود؛ پنهان‌کردن دکمه‌ها مرز امنیتی نیست.

## مدیریت محتوای سایت

پس از ورود، پنل می‌تواند پروژه‌ها را اضافه، ویرایش و حذف کند؛ اطلاعات معرفی/تماس را تغییر دهد؛ و JSON را وارد یا صادر کند. پس از اعمال `20261225030000_private_content_drafts.sql`، پیش‌نویس متنی در جدول خصوصی نگهداری می‌شود و فقط با دکمهٔ جداگانهٔ «انتشار نسخهٔ ذخیره‌شده» به محتوای عمومی می‌رود. این migration هنوز در محیط Supabase زنده تأیید یا اعمال نشده است.

`public/data/content.json` نسخهٔ fallback سایت است. اگر Supabase موقتاً در دسترس نباشد، سایت پس از مهلت محدود با این نسخه یا حالت خالی امن رندر می‌شود. پنل برای ذخیرهٔ پیش‌نویس خصوصی یا انتشار به Supabase نیاز دارد. خروجی JSON پنل فقط پشتیبان محتوای قابل‌ویرایش است و از فایل‌های رسانه یا تنظیمات Supabase نسخه نمی‌گیرد.

### فرم تماس و صندوق درخواست‌ها

سورس فرم برای ثبت درخواست از Edge Function و پنل برای خواندن/به‌روزرسانی وضعیت از جدول خصوصی `inquiries` استفاده می‌کند؛ اما migration، secretها و تابع در پروژهٔ Supabase زنده هنوز اعمال/استقرار و آزمون end-to-end نشده‌اند. تا آن زمان فرم در محیط زنده را ذخیره‌ساز فعال فرض نکنید. برای ترتیب migrationها، تنظیم origin و secret، استقرار، آزمون و محدودیت‌های ضداسپم، به [راهنمای راه‌اندازی فرم تماس](INQUIRY_SETUP_FA.md) مراجعه کنید. ثبت درخواست ایمیل اطلاع‌رسانی نمی‌فرستد؛ پیام‌ها فقط در inbox خصوصی پنل دیده می‌شوند.

## انتشار در GitHub Pages

مخزن به workflow GitHub Actions متصل است. تغییر در `portfolio-source/**`، `public/**` یا `supabase/**` شاخهٔ `main` را build می‌کند و فایل‌های نهایی را در ریشهٔ همان شاخه commit می‌کند. تنظیم فعلی Pages بررسی شد: **Deploy from a branch → `main` → `/(root)`**؛ این تنظیم را روی **GitHub Actions** تغییر ندهید، چون workflow فعلی خروجی را به شاخهٔ `main` می‌فرستد. پس از هر انتشار، وضعیت workflow با نام **Build portfolio for GitHub Pages** را در تب **Actions** بررسی کنید.

در صورت نیاز به تنظیم دوبارهٔ کلید مرورگری، مقادیر عمومی `VITE_SUPABASE_URL` و `VITE_SUPABASE_PUBLISHABLE_KEY` در `portfolio-source/.env.production` هستند. مقدار publishable را می‌توان در برنامهٔ مرورگر استفاده کرد؛ **هرگز** کلید `service_role`، رمز مدیر یا توکن دسترسی را در این فایل، سورس، HTML، مخزن یا پیام قرار ندهید.

## دسترسی داده و محدودیت‌ها

- `public.site_content` برای خواندن عمومی است؛ درج/به‌روزرسانی/حذف مستقیم با RLS به نشست مدیر فعال محدود می‌شود. migration پیش‌نویس خصوصی، مسیر معمول پنل را به RPC ذخیرهٔ خصوصی و انتشار صریح جدا می‌کند.
- جایگاه مدیر در schema خصوصی محدود به یک UID است؛ شناسهٔ حساب فقط پس از تأیید ایمیل مجاز و claim اتمیک ثبت می‌شود.
- دادهٔ داخل `content.json` و محتوای منتشرشده عمومی است؛ اطلاعات خصوصی را در آن وارد نکنید.
- Supabase سرویس جداگانهٔ Auth/DB است و برای عملکرد پنل لازم است؛ سرور اختصاصی/VPS لازم نیست. اگر سرویس DB یا Auth در دسترس نباشد، سایت عمومی از fallback ایستا استفاده می‌کند اما مدیریت/ذخیره‌سازی در دسترس نخواهد بود.
- فرم و inbox در سورس پیاده‌سازی شده‌اند، اما فعال‌شدن آن‌ها منوط به اجرای migration `20261225040000_inquiries.sql`، تنظیم secretها و استقرار `submit-inquiry` است؛ این مراحل هنوز روی پروژهٔ زنده تأیید نشده‌اند.
- درخواست‌ها شامل اطلاعات تماس و متن پیام هستند؛ با migration، خواندن/تغییر وضعیت به نشست مدیر محدود می‌شود. فقط fingerprint کلیددار IP برای سقف ۵ درخواست در ساعت استفاده می‌شود، نه IP خام؛ fingerprintهای قدیمی‌تر از ۷ روز پاک می‌شوند. درخواست‌های inbox ماندگار می‌مانند تا پاک‌سازی/سیاست نگهداری جداگانه برایشان اعمال شود.

## English quick guide

The public portfolio is hosted on GitHub Pages; Supabase provides authentication and the content database. Open `/admin/` to sign in. In Supabase Auth, allow the exact redirect URL `https://ketabban8-rgb.github.io/admin/`, enable Email auth and email confirmation, then use the one-time setup screen. The administrator username field is left blank so it is not prefilled on screen. Choose and confirm a unique password there. Verify the email, sign in once to claim the single admin slot, then disable public signups. Password recovery is available from the login page. Database RLS—not the frontend—enforces read-only access for visitors and admin-only writes.

`CONTENT_REFERENCE.md` describes the current site content and sample-project labels.
