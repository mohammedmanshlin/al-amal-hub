import { useEffect, useState } from 'react';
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
import { ROUTE_KEYS } from '../config/routesMap';
import api from '../api/axios';

const DEFAULT_ROLE_PERMISSIONS = {
  SYS_ADMIN: ['*'],
  Admin: ['*'],
  MANAGEMENT: [
    'dashboard.operational',
    'dashboard.financial',
    'customers.view',
    'subscriptions.view',
    'spaces.view',
    'bookings.view',
    'programs.view',
    'invoices.view',
    'payments.view',
    'expenses.view',
    'reports_operational.view',
    'reports_financial.view',
    'audit.view',
  ],
  OPERATIONS: [
    'dashboard.operational',
    'customers.view',
    'subscriptions.view',
    'spaces.view',
    'bookings.view',
    'programs.view',
    'reports_operational.view',
  ],
  FINANCE: [
    'dashboard.financial',
    'customers.view',
    'subscriptions.view',
    'invoices.view',
    'payments.view',
    'expenses.view',
    'reports_financial.view',
  ],
};

const PERMISSION_ALIASES = {
  'dashboard.operational': ['dashboard.operational', 'dashboard.financial', 'dashboard.view'],
  'reports_operational.view': ['reports_operational.view', 'reports_financial.view'],
  'invoices.view': ['invoices.view', 'payments.view', 'expenses.view'],
};

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('alamal_user') || '{}');
  } catch {
    return {};
  }
};

export default function MainLayout() {
  const { isDark, toggleTheme } = useTheme();
  const { t, translateRole, isRTL } = useLanguage();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [storedUser, setStoredUser] = useState(readStoredUser);

  useEffect(() => {
    const syncUser = () => setStoredUser(readStoredUser());
    window.addEventListener('storage', syncUser);
    return () => window.removeEventListener('storage', syncUser);
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  const userName = storedUser?.full_name || storedUser?.name || 'مدير النظام';
  const roleName =
    typeof storedUser?.role === 'string'
      ? storedUser.role
      : storedUser?.role?.name || storedUser?.role_name || 'SYS_ADMIN';
  const userRoleLabel = translateRole(roleName);

  const rawPermissions = Array.isArray(storedUser?.permissions)
    ? storedUser.permissions
        .map((p) => (typeof p === 'string' ? p : p?.code || p?.name))
        .filter(Boolean)
    : [];

  const userPermissions =
    rawPermissions.length > 0
      ? rawPermissions
      : DEFAULT_ROLE_PERMISSIONS[roleName] || [];

  const isAdmin =
    ['SYS_ADMIN', 'ADMIN', 'Admin'].includes(roleName) ||
    userPermissions.includes('*');

  const hasAccess = (requiredPerm) => {
    if (!requiredPerm || isAdmin) return true;
    const candidates = PERMISSION_ALIASES[requiredPerm] || [requiredPerm];
    return candidates.some((code) => userPermissions.includes(code));
  };

  const allNavItems = [
    { name: t.dashboard, path: ROUTE_KEYS.DASHBOARD, icon: LayoutDashboard, perm: 'dashboard.operational' },
    { name: t.users, path: ROUTE_KEYS.USERS, icon: Users, perm: 'users.view' },
    { name: t.roles, path: ROUTE_KEYS.ROLES, icon: ShieldCheck, perm: 'roles.manage' },
    { name: t.customers, path: ROUTE_KEYS.CUSTOMERS, icon: Briefcase, perm: 'customers.view' },
    { name: t.subscriptions, path: ROUTE_KEYS.SUBSCRIPTIONS, icon: FileSignature, perm: 'subscriptions.view' },
    { name: t.spaces, path: ROUTE_KEYS.SPACES, icon: Building2, perm: 'spaces.view' },
    { name: t.bookings, path: ROUTE_KEYS.BOOKINGS, icon: CalendarClock, perm: 'bookings.view' },
    { name: t.programs, path: ROUTE_KEYS.PROGRAMS, icon: GraduationCap, perm: 'programs.view' },
    { name: t.billing, path: ROUTE_KEYS.BILLING, icon: Receipt, perm: 'invoices.view' },
    { name: t.reports, path: ROUTE_KEYS.REPORTS, icon: BarChart3, perm: 'reports_operational.view' },
    { name: t.auditLogs, path: ROUTE_KEYS.AUDIT_LOGS, icon: History, perm: 'audit.view' },
    { name: t.settings, path: ROUTE_KEYS.SETTINGS, icon: Settings, perm: null },
  ];

  const visibleNavItems = allNavItems.filter((item) => hasAccess(item.perm));

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // تجاهل خطأ الشبكة
    } finally {
      localStorage.removeItem('alamal_token');
      localStorage.removeItem('alamal_user');
      setStoredUser({});
      navigate('/login', { replace: true });
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex bg-hub-light dark:bg-hub-dark text-zinc-800 dark:text-zinc-100 transition-colors duration-300">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/50 z-30 lg:hidden backdrop-blur-xs"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 ${isRTL ? 'right-0 border-l' : 'left-0 border-r'} z-40 w-64 sm:w-72 bg-white dark:bg-hub-card border-zinc-200 dark:border-zinc-800 flex flex-col justify-between transition-transform duration-300 shrink-0 ${
          sidebarOpen
            ? 'translate-x-0'
            : isRTL
            ? 'translate-x-full lg:translate-x-0'
            : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col flex-1 min-h-0">
          <div className="h-16 sm:h-20 px-5 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 shrink-0">
            <img
              src={isDark ? '/images/logo-dark.jpeg' : '/images/logo-light.jpeg'}
              alt="ALAMAL HUB"
              className="h-10 sm:h-12 object-contain rounded-lg"
            />
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1 overflow-y-auto flex-1">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      isActive
                        ? 'bg-brand-500 text-zinc-950 shadow-md shadow-brand-500/20'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 shrink-0">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{t.logout}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 w-full">
        <header className="h-16 sm:h-20 bg-white dark:bg-hub-card border-b border-zinc-200 dark:border-zinc-800 px-3 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-20 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base lg:text-lg font-bold text-zinc-900 dark:text-zinc-100 truncate">
                {t.systemTitle}
              </h2>
              <p className="text-xs text-zinc-500 hidden md:block truncate">{t.systemSub}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 sm:p-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-brand-500 transition cursor-pointer"
            >
              {isDark ? (
                <Sun className="w-4 h-4 sm:w-5 sm:h-5 text-brand-500" />
              ) : (
                <Moon className="w-4 h-4 sm:w-5 sm:h-5 text-hub-gray" />
              )}
            </button>

            <div
              className={`flex items-center gap-2 ${
                isRTL ? 'pr-2 sm:pr-3 border-r' : 'pl-2 sm:pl-3 border-l'
              } border-zinc-200 dark:border-zinc-800`}
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-brand-500 text-zinc-950 font-bold flex items-center justify-center text-xs sm:text-sm shrink-0">
                {userName.charAt(0)}
              </div>
              <div className={`hidden sm:block ${isRTL ? 'text-right' : 'text-left'}`}>
                <p className="text-xs sm:text-sm font-bold leading-none">{userName}</p>
                <span className="text-[11px] text-zinc-500">{userRoleLabel}</span>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-5 lg:p-8 max-w-full overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}