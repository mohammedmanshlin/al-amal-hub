import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, User, Eye, EyeOff, Sun, Moon, ArrowLeft } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { ROUTE_KEYS } from '../../config/routesMap';
import api from '../../api/axios';

const extractRoleCode = (user) => {
  const raw =
    user?.role?.name ||
    user?.role?.code ||
    (typeof user?.role === 'string' ? user.role : '') ||
    user?.role_name ||
    '';
  return String(raw).toUpperCase().trim();
};

export default function Login() {
  const { isDark, toggleTheme } = useTheme();
  const { lang, isRTL } = useLanguage();
  const navigate = useNavigate();

  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const redirectByRole = (user) => {
    const roleCode = extractRoleCode(user);
    if (roleCode.includes('FINANCE') || roleCode.includes('ACCOUNT')) {
      navigate(ROUTE_KEYS.BILLING, { replace: true });
    } else if (roleCode.includes('OPERAT') || roleCode.includes('RECEPT')) {
      navigate(ROUTE_KEYS.BOOKINGS, { replace: true });
    } else {
      navigate(ROUTE_KEYS.DASHBOARD, { replace: true });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const trimmed = loginInput.trim();
      const payloadData = {
        username: trimmed,
        ...(trimmed.includes('@') ? { email: trimmed } : {}),
        password,
      };

      const response = await api.post('/auth/login', payloadData);
      const payload = response.data?.data ?? response.data ?? {};
      const token = payload?.token || payload?.access_token;
      const user = payload?.user || payload?.data?.user || null;

      if (!token) {
        setError(
          isRTL
            ? 'لم يتم استلام رمز الدخول من الخادم'
            : 'Authentication token was not returned by the server'
        );
        return;
      }

      localStorage.setItem('alamal_token', token);
      if (user) {
        localStorage.setItem('alamal_user', JSON.stringify(user));
      } else {
        localStorage.removeItem('alamal_user');
      }

      redirectByRole(user);
    } catch (err) {
      if (!err.response) {
        setError(
          isRTL
            ? 'تعذر الاتصال بالخادم، تأكد من تشغيل سيرفر Laravel'
            : 'Unable to reach Laravel server'
        );
        return;
      }

      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      setError(
        details ||
          err.response?.data?.message ||
          (isRTL
            ? 'بيانات الدخول غير صحيحة، يرجى المحاولة مرة أخرى'
            : 'Invalid credentials, please try again')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-hub-light dark:bg-hub-dark px-3 sm:px-6 py-4 sm:py-6 transition-colors duration-300">
      <div className="max-w-6xl w-full mx-auto flex justify-end">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-hub-card border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-200 shadow-sm hover:border-brand-500 transition cursor-pointer"
        >
          {isDark ? (
            <>
              <Sun className="w-4 h-4 text-brand-500" />
              <span>{lang === 'ar' ? 'الوضع النهاري' : 'Light Mode'}</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-hub-gray" />
              <span>{lang === 'ar' ? 'الوضع الليلي' : 'Dark Mode'}</span>
            </>
          )}
        </button>
      </div>

      <div className="w-full max-w-md mx-auto my-auto py-4">
        <div className="bg-white dark:bg-hub-card rounded-2xl shadow-xl shadow-zinc-200/60 dark:shadow-none border border-zinc-200/80 dark:border-zinc-800 p-5 sm:p-8">
          <div className="flex flex-col items-center mb-6">
            <img
              src={isDark ? '/images/logo-dark.jpeg' : '/images/logo-light.jpeg'}
              alt="ALAMAL HUB"
              className="h-20 sm:h-28 object-contain rounded-xl mb-3"
            />
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 text-center">
              {lang === 'ar'
                ? 'بوابة الإدارة والتشغيل لمركز الأعمال والريادة'
                : 'Business & Venture Operations Portal'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs sm:text-sm text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {lang === 'ar' ? 'اسم المستخدم أو البريد الإلكتروني' : 'Username or Email'}
              </label>
              <div className="relative">
                <User
                  className={`w-5 h-5 text-zinc-400 absolute ${isRTL ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2`}
                />
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  required
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                  className={`w-full ${isRTL ? 'pr-11 pl-4' : 'pl-11 pr-4'} py-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition`}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                  {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline"
                >
                  {lang === 'ar' ? 'نسيت كلمة السر؟' : 'Forgot password?'}
                </Link>
              </div>
              <div className="relative">
                <Lock
                  className={`w-5 h-5 text-zinc-400 absolute ${isRTL ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2`}
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pr-11 pl-11 py-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute ${isRTL ? 'left-3.5' : 'right-3.5'} top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer`}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 active:scale-[0.99] text-zinc-950 font-bold text-sm sm:text-base shadow-lg shadow-brand-500/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <span>
                {loading
                  ? lang === 'ar'
                    ? 'جاري التحقق...'
                    : 'Verifying...'
                  : lang === 'ar'
                  ? 'تسجيل الدخول'
                  : 'Sign In'}
              </span>
              {!loading && (
                <ArrowLeft className={`w-5 h-5 ${!isRTL ? 'rotate-180' : ''}`} />
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-zinc-200 dark:border-zinc-800 text-center">
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
              {lang === 'ar' ? 'ليس لديك حساب بعد؟ ' : "Don't have an account? "}
              <Link
                to="/register"
                className="font-bold text-brand-700 dark:text-brand-400 hover:underline"
              >
                {lang === 'ar' ? 'إنشاء حساب جديد' : 'Create Account'}
              </Link>
            </p>
          </div>
        </div>
      </div>

      <footer className="text-center text-xs text-zinc-500">
        © {new Date().getFullYear()} ALAMAL HUB — Powered by ريادة
      </footer>
    </div>
  );
}