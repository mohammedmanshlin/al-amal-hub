import { Globe, Sun, Moon, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';

export default function Settings() {
  const { lang, setLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          {t.settingsTitle}
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          {t.settingsSub}
        </p>
      </div>

      {/* بطاقة تبديل اللغة بالكامل */}
      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              {t.langSectionTitle}
            </h2>
            <p className="text-xs text-zinc-500">{t.langSectionDesc}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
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
            {lang === 'ar' && <CheckCircle2 className="w-5 h-5 text-brand-500" />}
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
            {lang === 'en' && <CheckCircle2 className="w-5 h-5 text-brand-500" />}
          </button>
        </div>
      </div>

      {/* بطاقة تبديل المظهر */}
      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
            {isDark ? <Sun className="w-5 h-5 text-brand-500" /> : <Moon className="w-5 h-5 text-hub-gray" />}
          </div>
          <div>
            <h3 className="text-base font-bold">
              {lang === 'ar' ? 'مظهر الواجهة' : 'Interface Theme'}
            </h3>
            <p className="text-xs text-zinc-500">
              {isDark
                ? lang === 'ar' ? 'الوضع الليلي مفعّل حالياً' : 'Dark mode is currently active'
                : lang === 'ar' ? 'الوضع النهاري مفعّل حالياً' : 'Light mode is currently active'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm transition cursor-pointer"
        >
          {isDark
            ? lang === 'ar' ? 'تفعيل الوضع النهاري' : 'Switch to Light'
            : lang === 'ar' ? 'تفعيل الوضع الليلي' : 'Switch to Dark'}
        </button>
      </div>
    </div>
  );
}
