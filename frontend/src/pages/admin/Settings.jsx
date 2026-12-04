import { Globe, Sun, Moon, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';

export default function Settings() {
  const { lang, setLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const isAR = lang === 'ar';

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          {t.settingsTitle}
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          {t.settingsSub}
        </p>
      </div>

      {/* 1. بطاقة تبديل اللغة بالكامل */}
      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              {t.langSectionTitle}
            </h2>
            <p className="text-xs text-zinc-500">{t.langSectionDesc}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pt-2">
          <button
            type="button"
            onClick={() => setLang('ar')}
            className={`p-4 rounded-xl border text-right flex items-center justify-between transition cursor-pointer ${
              lang === 'ar'
                ? 'border-brand-500 bg-brand-500/10 ring-2 ring-brand-500/20'
                : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300'
            }`}
          >
            <div>
              <p className="font-bold text-sm">{t.arabicLabel}</p>
              <span className="text-xs text-zinc-500">اتجاه من اليمين لليسار (RTL)</span>
            </div>
            {lang === 'ar' && <CheckCircle2 className="w-5 h-5 text-brand-500 shrink-0" />}
          </button>

          <button
            type="button"
            onClick={() => setLang('en')}
            className={`p-4 rounded-xl border text-left flex items-center justify-between transition cursor-pointer ${
              lang === 'en'
                ? 'border-brand-500 bg-brand-500/10 ring-2 ring-brand-500/20'
                : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300'
            }`}
          >
            <div>
              <p className="font-bold text-sm">{t.englishLabel}</p>
              <span className="text-xs text-zinc-500">Left-to-Right Layout (LTR)</span>
            </div>
            {lang === 'en' && <CheckCircle2 className="w-5 h-5 text-brand-500 shrink-0" />}
          </button>
        </div>
      </div>

      {/* 2. بطاقة تبديل المظهر */}
      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
            {isDark ? <Sun className="w-5 h-5 text-brand-500" /> : <Moon className="w-5 h-5 text-hub-gray" />}
          </div>
          <div>
            <h3 className="text-base font-bold">
              {isAR ? 'مظهر الواجهة' : 'Interface Theme'}
            </h3>
            <p className="text-xs text-zinc-500">
              {isDark
                ? isAR ? 'الوضع الليلي مفعّل حالياً' : 'Dark mode is currently active'
                : isAR ? 'الوضع النهاري مفعّل حالياً' : 'Light mode is currently active'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="px-4 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm transition cursor-pointer shrink-0"
        >
          {isDark
            ? isAR ? 'تفعيل الوضع النهاري' : 'Switch to Light'
            : isAR ? 'تفعيل الوضع الليلي' : 'Switch to Dark'}
        </button>
      </div>

      {/* 3. بطاقة حول النظام (About) */}
      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Info className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold">
              {isAR ? 'حول المنصة (ALAMAL HUB)' : 'About the Platform (ALAMAL HUB)'}
            </h3>
            <p className="text-xs text-zinc-500">
              {isAR ? 'الإصدار 1.0.0 — نظام إدارة حاضنات الأعمال ومساحات العمل المشتركة' : 'Version 1.0.0 — Business Incubator & Coworking Management System'}
            </p>
          </div>
        </div>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          {isAR
            ? 'منصة متكاملة صُممت خصيصاً لإدارة عمليات حاضنة الأمل هب (فروع صنعاء وعدن)، وتشمل إدارة العملاء وطلبات الاحتضان، الجدولة الذكية للقاعات ومنع التعارض، العقود والاشتراكات، البرامج التدريبية، الفوترة والمدفوعات، وسجل التدقيق الرقابي.'
            : 'An integrated platform tailored for ALAMAL HUB operations (Sana’a & Aden branches), covering CRM & startup applications, conflict-free space scheduling, subscriptions, training cohorts, financial billing, and immutable audit logs.'}
        </p>
      </div>

      {/* 4. بطاقة الخصوصية وأمن البيانات (Privacy & Security) */}
      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold">
              {isAR ? 'الخصوصية وحوكمة البيانات' : 'Privacy & Data Governance'}
            </h3>
            <p className="text-xs text-zinc-500">
              {isAR ? 'سياسة حماية بيانات العملاء والسجلات المالية' : 'Customer data protection & financial audit policy'}
            </p>
          </div>
        </div>
        <ul className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 space-y-1.5 list-disc list-inside leading-relaxed">
          <li>
            {isAR
              ? 'الوصول إلى البيانات مقيد بنظام الصلاحيات الدقيقة (RBAC)؛ يرى كل موظف القوائم والعمليات المصرح له بها فقط.'
              : 'Access is strictly governed by Role-Based Access Control (RBAC); staff only view authorized menus and actions.'}
          </li>
          <li>
            {isAR
              ? 'تخضع كافة العمليات المالية والتشغيلية للتدقيق المستمر مع منع الحذف النهائي للسجلات والاكتفاء بالإبطال المسبب.'
              : 'All financial and operational records enforce strict non-deletion rules with mandatory void/cancel reasons.'}
          </li>
          <li>
            {isAR
              ? 'تُحفظ بيانات رواد الأعمال والشركات بسرية تامة ولا تُشارك مع أي أطراف خارجية.'
              : 'Entrepreneur and startup data is kept strictly confidential and is never shared with third parties.'}
          </li>
        </ul>
      </div>
    </div>
  );
}