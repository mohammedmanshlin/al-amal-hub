import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  Briefcase,
  FileSignature,
  Building2,
  CalendarClock,
  GraduationCap,
  Receipt,
  BarChart3,
  History,
  Settings,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../api/axios';

export default function MainLayout() {
  const { isDark, toggleTheme } = useTheme();
  const { t, translateRole, isRTL } = useLanguage();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const storedUser = JSON.parse(localStorage.getItem('alamal_user') || '{}');
  const userName = storedUser?.full_name || storedUser?.name || 'مدير النظام';
  const userRole = translateRole(storedUser?.role?.name || 'Admin');

  const navItems = [
    { name: t.dashboard, path: '/admin/dashboard', icon: LayoutDashboard },
    { name: t.users, path: '/admin/users', icon: Users },
    { name: t.roles, path: '/admin/roles', icon: ShieldCheck },
    { name: t.customers, path: '/admin/customers', icon: Briefcase },
    { name: t.subscriptions, path: '/admin/subscriptions', icon: FileSignature },
    { name: t.spaces, path: '/admin/spaces', icon: Building2 },
    { name: t.bookings, path: '/admin/bookings', icon: CalendarClock },
    { name: t.programs, path: '/admin/programs', icon: GraduationCap },
    { name: t.billing, path: '/admin/billing', icon: Receipt },
    { name: t.reports, path: '/admin/reports', icon: BarChart3 },
    { name: t.auditLogs, path: '/admin/audit-logs', icon: History },
    { name: t.settings, path: '/admin/settings', icon: Settings },
  ];

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // تجاهل خطأ الشبكة
    } finally {
      localStorage.removeItem('alamal_token');
      localStorage.removeItem('alamal_user');
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen flex bg-hub-light dark:bg-hub-dark text-zinc-800 dark:text-zinc-100 transition-colors duration-300">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
        />
      )}

      {/* القائمة الجانبية تتكيف تلقائياً مع اليمين أو اليسار */}
      <aside
        className={`fixed lg:static inset-y-0 ${isRTL ? 'right-0 border-l' : 'left-0 border-r'} z-40 w-68 bg-white dark:bg-hub-card border-zinc-200 dark:border-zinc-800 flex flex-col justify-between transition-transform duration-300 ${
          sidebarOpen
            ? 'translate-x-0'
            : isRTL
            ? 'translate-x-full lg:translate-x-0'
            : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col flex-1 min-h-0">
          <div className="h-20 px-6 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 shrink-0">
            <img
              src={isDark ? '/images/logo-dark.jpeg' : '/images/logo-light.jpeg'}
              alt="ALAMAL HUB"
              className="h-12 object-contain rounded-lg"
            />
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1 overflow-y-auto flex-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      isActive
                        ? 'bg-brand-500 text-zinc-950 shadow-md shadow-brand-500/20'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 shrink-0">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.logout}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-20 bg-white dark:bg-hub-card border-b border-zinc-200 dark:border-zinc-800 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-base lg:text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {t.systemTitle}
              </h2>
              <p className="text-xs text-zinc-500 hidden sm:block">{t.systemSub}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-brand-500 transition cursor-pointer"
            >
              {isDark ? <Sun className="w-5 h-5 text-brand-500" /> : <Moon className="w-5 h-5 text-hub-gray" />}
            </button>

            <div className={`flex items-center gap-2.5 ${isRTL ? 'pr-3 border-r' : 'pl-3 border-l'} border-zinc-200 dark:border-zinc-800`}>
              <div className="w-9 h-9 rounded-full bg-brand-500 text-zinc-950 font-bold flex items-center justify-center text-sm">
                {userName.charAt(0)}
              </div>
              <div className={`hidden sm:block ${isRTL ? 'text-right' : 'text-left'}`}>
                <p className="text-sm font-bold leading-none">{userName}</p>
                <span className="text-xs text-zinc-500">{userRole}</span>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}