import { createContext, useContext, useState, useEffect } from 'react';

const translations = {
  ar: {
    systemTitle: 'منصة إدارة حاضنة الأعمال',
    systemSub: 'الأمل هب — لوحة التحكم والتشغيل',
    dashboard: 'لوحة المعلومات',
    users: 'المستخدمون',
    roles: 'الأدوار والصلاحيات',
    customers: 'العملاء وطلباتهم',
    subscriptions: 'العقود والاشتراكات',
    spaces: 'المساحات والقاعات',
    bookings: 'الحجوزات',
    programs: 'البرامج التدريبية',
    billing: 'الفواتير والمالية',
    reports: 'التقارير',
    auditLogs: 'سجل التدقيق',
    settings: 'إعدادات النظام',
    logout: 'تسجيل الخروج',
    usersTitle: 'إدارة المستخدمين',
    usersSub: 'إضافة موظفي الحاضنة، تحديد أدوارهم الوظيفية، والتحكم في حالة حساباتهم',
    addUser: 'إضافة مستخدم جديد',
    searchUsers: 'بحث بالاسم، اسم المستخدم، البريد، أو المسمى الوظيفي...',
    allStatuses: 'جميع الحالات',
    activeAccounts: 'الحسابات النشطة',
    inactiveAccounts: 'الحسابات الموقوفة',
    colUser: 'المستخدم',
    colLoginInfo: 'بيانات الدخول',
    colRole: 'الدور الوظيفي',
    colStatus: 'الحالة',
    colLastLogin: 'آخر تسجيل دخول',
    colActions: 'الإجراءات',
    active: 'نشط',
    inactive: 'موقوف',
    neverLoggedIn: 'لم يسجل دخولاً بعد',
    settingsTitle: 'إعدادات النظام',
    settingsSub: 'تخصيص لغة الواجهة، المظهر، والإعدادات العامة لحاضنة الأعمال',
    langSectionTitle: 'لغة النظام والاتجاه',
    langSectionDesc: 'اختر اللغة الأساسية لعرض القوائم والنماذج والتقارير في النظام بالكامل',
    arabicLabel: 'العربية (الافتراضية)',
    englishLabel: 'English (الإنجليزية بالكامل)',
    roleNames: {
      SYS_ADMIN: 'مدير النظام',
      MANAGEMENT: 'الإدارة العليا',
      OPERATIONS: 'إدارة العمليات والتشغيل',
      FINANCE: 'الإدارة المالية والمحاسبة',
      Admin: 'مدير النظام',
      'Operations Manager': 'مدير العمليات',
      Accountant: 'محاسب',
      Receptionist: 'موظف استقبال',
    },
  },
  en: {
    systemTitle: 'Business Incubator Management Platform',
    systemSub: 'ALAMAL HUB — Operations & Control Panel',
    dashboard: 'Dashboard',
    users: 'Users',
    roles: 'Roles & Permissions',
    customers: 'Customers & Requests',
    subscriptions: 'Contracts & Subscriptions',
    spaces: 'Spaces & Halls',
    bookings: 'Bookings',
    programs: 'Training Programs',
    billing: 'Invoices & Billing',
    reports: 'Reports',
    auditLogs: 'Audit Logs',
    settings: 'System Settings',
    logout: 'Logout',
    usersTitle: 'User Management',
    usersSub: 'Add incubator staff, assign roles, and manage account statuses',
    addUser: 'Add New User',
    searchUsers: 'Search by name, username, email, or job title...',
    allStatuses: 'All Statuses',
    activeAccounts: 'Active Accounts',
    inactiveAccounts: 'Suspended Accounts',
    colUser: 'User',
    colLoginInfo: 'Login Credentials',
    colRole: 'Role',
    colStatus: 'Status',
    colLastLogin: 'Last Login',
    colActions: 'Actions',
    active: 'Active',
    inactive: 'Suspended',
    neverLoggedIn: 'Never logged in',
    settingsTitle: 'System Settings',
    settingsSub: 'Customize interface language, theme, and general incubator preferences',
    langSectionTitle: 'System Language & Direction',
    langSectionDesc: 'Choose the primary language for menus, forms, and reports across the entire system',
    arabicLabel: 'العربية (Arabic)',
    englishLabel: 'English (Full English UI)',
    roleNames: {
      SYS_ADMIN: 'System Administrator',
      MANAGEMENT: 'Management',
      OPERATIONS: 'Operations',
      FINANCE: 'Finance & Accounting',
      Admin: 'System Admin',
      'Operations Manager': 'Operations Manager',
      Accountant: 'Accountant',
      Receptionist: 'Receptionist',
    },
  },
};

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('alamal_lang') || 'ar');

  useEffect(() => {
    localStorage.setItem('alamal_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const t = translations[lang] || translations.ar;

  const translateRole = (roleName) => {
    if (!roleName) return lang === 'ar' ? 'غير محدد' : 'Unassigned';
    const key = typeof roleName === 'object' ? roleName.name : roleName;
    return t.roleNames[key] || t.roleNames[String(key).toUpperCase()] || key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, translateRole, isRTL: lang === 'ar' }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => useContext(LanguageContext);