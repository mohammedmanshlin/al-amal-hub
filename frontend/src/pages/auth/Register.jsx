import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Phone, Lock, Eye, EyeOff, Sun, Moon, UserPlus } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function Register() {
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    password_confirmation: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.password_confirmation) {
      setError('كلمتا المرور غير متطابقتين');
      return;
    }

    setLoading(true);
    // محاكاة إنشاء الحساب مؤقتاً لحين الربط مع API لارافل (/api/register)
    setTimeout(() => {
      setLoading(false);
      navigate('/login');
    }, 700);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-hub-light dark:bg-hub-dark px-4 py-6 transition-colors duration-300">
      <div className="max-w-6xl w-full mx-auto flex justify-end">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-hub-card border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-700 dark:text-zinc-200 shadow-sm hover:border-brand-500 transition cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4 text-brand-500" /> : <Moon className="w-4 h-4 text-hub-gray" />}
          <span>{isDark ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
        </button>
      </div>

      <div className="w-full max-w-md mx-auto my-auto">
        <div className="bg-white dark:bg-hub-card rounded-2xl shadow-xl shadow-zinc-200/60 dark:shadow-none border border-zinc-200/80 dark:border-zinc-800 p-8">
          <div className="flex flex-col items-center mb-6">
            <img
              src={isDark ? '/images/logo-dark.jpeg' : '/images/logo-light.jpeg'}
              alt="ALAMAL HUB"
              className="h-24 object-contain rounded-xl mb-3"
            />
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
              إنشاء حساب جديد
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              انضم إلى مجتمع رواد الأعمال في الأمل هب
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* الاسم الكامل */}
            <div>
              <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                الاسم الكامل
              </label>
              <div className="relative">
                <User className="w-5 h-5 text-zinc-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="محمد أحمد"
                  className="w-full pr-11 pl-4 py-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-brand-500 transition"
                />
              </div>
            </div>

            {/* البريد الإلكتروني */}
            <div>
              <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                البريد الإلكتروني
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 text-zinc-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="name@example.com"
                  className="w-full pr-11 pl-4 py-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-brand-500 transition"
                />
              </div>
            </div>

            {/* رقم الجوال */}
            <div>
              <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                رقم الجوال
              </label>
              <div className="relative">
                <Phone className="w-5 h-5 text-zinc-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  name="phone"
                  required
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="77XXXXXXX"
                  className="w-full pr-11 pl-4 py-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-brand-500 transition"
                />
              </div>
            </div>

            {/* كلمة المرور */}
            <div>
              <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                كلمة المرور
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-zinc-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  required
                  minLength={6}
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full pr-11 pl-11 py-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-brand-500 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* تأكيد كلمة المرور */}
            <div>
              <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                تأكيد كلمة المرور
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-zinc-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password_confirmation"
                  required
                  minLength={6}
                  value={formData.password_confirmation}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full pr-11 pl-4 py-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-brand-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-base shadow-lg shadow-brand-500/20 flex items-center justify-center gap-2 transition cursor-pointer mt-2"
            >
              <UserPlus className="w-5 h-5" />
              <span>{loading ? 'جاري التسجيل...' : 'إنشاء الحساب'}</span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-zinc-200 dark:border-zinc-800 text-center">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              لديك حساب بالفعل؟{' '}
              <Link
                to="/login"
                className="font-bold text-brand-700 dark:text-brand-400 hover:underline"
              >
                تسجيل الدخول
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
