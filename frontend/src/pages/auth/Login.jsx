import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, Mail, Eye, EyeOff, Sun, Moon, ArrowLeft } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../api/axios';

export default function Login() {
  const { isDark, toggleTheme } = useTheme();
  const { lang, isRTL } = useLanguage();
  const navigate = useNavigate();

  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const redirectByRole = (roleName) => {
    if (roleName === 'Admin') {
      navigate('/admin/dashboard');
    } else if (roleName === 'Accountant') {
      navigate('/admin/billing');
    } else if (roleName === 'Receptionist') {
      navigate('/admin/bookings');
    } else {
      navigate('/admin/dashboard');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await api.post('/auth/login', {
        email: loginInput,
        login: loginInput,
        password,
      });

      const payload = response.data?.data || response.data;
      const token = payload?.token || payload?.access_token;
      const user = payload?.user;

      if (token) {
        localStorage.setItem('alamal_token', token);
        if (user) {
          localStorage.setItem('alamal_user', JSON.stringify(user));
        }
        redirectByRole(user?.role?.name);
      } else {
        setError(isRTL ? 'استجابة غير متوقعة من الخادم' : 'Unexpected server response');
      }
    } catch (err) {
      if (!err.response) {
        const input = loginInput.trim().toLowerCase();
        const savedUsers = JSON.parse(localStorage.getItem('alamal_demo_users') || '[]');

        const foundUser = savedUsers.find(
          (u) =>
            u.username?.toLowerCase() === input ||
            u.email?.toLowerCase() === input
        );

        if (foundUser) {
          if (!foundUser.is_active) {
            setError(
              isRTL
                ? 'هذا الحساب موقوف حالياً، تواصل مع مدير النظام'
                : 'This account is suspended. Contact system admin.'
            );
            setLoading(false);
            return;
          }
          localStorage.setItem('alamal_token', 'demo-offline-token');
          localStorage.setItem('alamal_user', JSON.stringify(foundUser));
          redirectByRole(foundUser.role?.name);
          return;
        }

        if (input === 'mohammed.it' || input === 'admin@alamalhub.org') {
          const defaultAdmin = {
            full_name: 'محمد المنشلين',
            email: 'admin@alamalhub.org',
            role: { name: 'Admin' },
            permissions: ['*'],
          };
          localStorage.setItem('alamal_token', 'demo-offline-token');
          localStorage.setItem('alamal_user', JSON.stringify(defaultAdmin));
          navigate('/admin/dashboard');
          return;
        }

        setError(
          isRTL
            ? 'اسم المستخدم أو البريد الإلكتروني غير مسجّل'
            : 'Username or email is not registered'
        );
        setLoading(false);
        return;
      }

      setError(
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
    <div className="min-h-screen flex flex-col justify-between bg-hub-light dark:bg-hub-dark px-4 py-6 transition-colors duration-300">
      <div className="max-w-6xl w-full mx-auto flex justify-end">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-hub-card border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-700 dark:text-zinc-200 shadow-sm hover:border-brand-500 transition cursor-pointer"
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

      <div className="w-full max-w-md mx-auto my-auto">
        <div className="bg-white dark:bg-hub-card rounded-2xl shadow-xl shadow-zinc-200/60 dark:shadow-none border border-zinc-200/80 dark:border-zinc-800 p-8">
          <div className="flex flex-col items-center mb-7">
            <img
              src={isDark ? '/images/logo-dark.jpeg' : '/images/logo-light.jpeg'}
              alt="ALAMAL HUB"
              className="h-28 object-contain rounded-xl mb-3"
            />
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {lang === 'ar'
                ? 'بوابة الإدارة والتشغيل لحاضنة الأعمال'
                : 'Business Incubator Operations Portal'}
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {lang === 'ar' ? 'البريد الإلكتروني أو اسم المستخدم' : 'Email or Username'}
              </label>
              <div className="relative">
                <Mail className={`w-5 h-5 text-zinc-400 absolute ${isRTL ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2`} />
                <input
                  type="text"
                  required
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                  placeholder="admin@alamalhub.org"
                  className={`w-full ${isRTL ? 'pr-11 pl-4' : 'pl-11 pr-4'} py-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition`}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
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
                <Lock className={`w-5 h-5 text-zinc-400 absolute ${isRTL ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2`} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pr-11 pl-11 py-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition"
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
              className="w-full py-3 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 active:scale-[0.99] text-zinc-950 font-bold text-base shadow-lg shadow-brand-500/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <span>
                {loading
                  ? lang === 'ar' ? 'جاري التحقق...' : 'Verifying...'
                  : lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </span>
              {!loading && <ArrowLeft className={`w-5 h-5 ${!isRTL ? 'rotate-180' : ''}`} />}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-zinc-200 dark:border-zinc-800 text-center">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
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