import { Link } from 'react-router-dom';
import { KeyRound, ArrowRight, Sun, Moon, ShieldCheck } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function ForgotPassword() {
  const { isDark, toggleTheme } = useTheme();
  const hasSession = Boolean(localStorage.getItem('alamal_token'));

  return (
    <div className="min-h-screen flex flex-col justify-between bg-hub-light dark:bg-hub-dark px-4 py-6 transition-colors duration-300">
      <div className="max-w-6xl w-full mx-auto flex justify-end">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-hub-card border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-700 dark:text-zinc-200 shadow-sm hover:border-brand-500 transition cursor-pointer"
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-brand-500" />
          ) : (
            <Moon className="w-4 h-4 text-hub-gray" />
          )}
          <span>{isDark ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
        </button>
      </div>

      <div className="w-full max-w-md mx-auto my-auto">
        <div className="bg-white dark:bg-hub-card rounded-2xl shadow-xl shadow-zinc-200/60 dark:shadow-none border border-zinc-200/80 dark:border-zinc-800 p-8 text-center space-y-5">
          <div className="flex flex-col items-center">
            <img
              src={isDark ? '/images/logo-dark.jpeg' : '/images/logo-light.jpeg'}
              alt="ALAMAL HUB"
              className="h-24 object-contain rounded-xl mb-3"
            />
            <div className="w-12 h-12 rounded-2xl bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-2">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
              استعادة وإدارة كلمة المرور
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
              لا يدعم النظام إرسال روابط الاستعادة التلقائية عبر البريد. لإعادة تعيين كلمة المرور، تواصل مع مسؤول النظام أو غيّرها مباشرة بعد تسجيل الدخول.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-hub-light dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-300 flex items-start gap-2.5 text-right">
            <ShieldCheck className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" />
            <span>
              في حال امتلاكك صلاحية إدارة المستخدمين، يمكنك إعادة تعيين كلمة المرور لأي حساب من شاشة المستخدمين داخل لوحة الإدارة.
            </span>
          </div>

          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-col gap-2.5">
            {hasSession && (
              <Link
                to="/admin/dashboard"
                className="w-full py-2.5 px-4 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-brand-500 text-zinc-800 dark:text-zinc-200 font-bold text-sm transition"
              >
                الانتقال إلى لوحة التحكم
              </Link>
            )}
            <Link
              to="/login"
              className="w-full py-3 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة إلى تسجيل الدخول</span>
            </Link>
          </div>
        </div>
      </div>

      <footer className="text-center text-xs text-zinc-500">
        © {new Date().getFullYear()} ALAMAL HUB — Powered by ريادة
      </footer>
    </div>
  );
}