import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Plus,
  Edit3,
  Check,
  Save,
  X,
  Users,
  Lock,
} from 'lucide-react';
import api from '../../api/axios';

// بيانات افتراضية مطابقة لصلاحيات routes/api.php للعرض عند توقف السيرفر
const MOCK_PERMISSIONS = [
  { id: 1, name: 'users.view', description: 'عرض المستخدمين' },
  { id: 2, name: 'users.create', description: 'إضافة مستخدمين' },
  { id: 3, name: 'users.update', description: 'تعديل المستخدمين' },
  { id: 4, name: 'users.deactivate', description: 'تفعيل/تعطيل الحسابات' },
  { id: 5, name: 'roles.manage', description: 'إدارة الأدوار والصلاحيات' },
  { id: 6, name: 'customers.view', description: 'عرض العملاء' },
  { id: 7, name: 'customers.create', description: 'إضافة عملاء جدد' },
  { id: 8, name: 'customers.update', description: 'تعديل بيانات العملاء' },
  { id: 9, name: 'spaces.view', description: 'عرض المساحات والقاعات' },
  { id: 10, name: 'spaces.create', description: 'إضافة مساحات جديدة' },
  { id: 11, name: 'bookings.view', description: 'عرض الحجوزات' },
  { id: 12, name: 'bookings.create', description: 'إنشاء حجز' },
  { id: 13, name: 'bookings.confirm', description: 'تأكيد أو رفض الحجوزات' },
  { id: 14, name: 'invoices.view', description: 'عرض الفواتير' },
  { id: 15, name: 'invoices.create', description: 'إصدار الفواتير' },
  { id: 16, name: 'payments.create', description: 'تسجيل المدفوعات' },
  { id: 17, name: 'reports_operational.view', description: 'التقارير التشغيلية' },
  { id: 18, name: 'reports_financial.view', description: 'التقارير المالية' },
];

const MOCK_ROLES = [
  {
    id: 1,
    name: 'Admin',
    description: 'مدير النظام الكامل — يمتلك كافة الصلاحيات الإدارية والمالية',
    users_count: 1,
    permissions: MOCK_PERMISSIONS.map((p) => p.id),
  },
  {
    id: 2,
    name: 'Operations Manager',
    description: 'مدير التشغيل — يدير المساحات والحجوزات والبرامج التدريبية',
    users_count: 2,
    permissions: [6, 7, 8, 9, 10, 11, 12, 13, 17],
  },
  {
    id: 3,
    name: 'Accountant',
    description: 'المحاسب — يدير الفواتير والمدفوعات والمصروفات والتقارير المالية',
    users_count: 1,
    permissions: [6, 14, 15, 16, 18],
  },
];

// ترجمة أسماء الوحدات للعرض العربي الواضح
const MODULE_LABELS = {
  users: 'إدارة المستخدمين',
  roles: 'الأدوار والصلاحيات',
  customers: 'إدارة العملاء',
  catalog: 'الخدمات والباقات',
  subscriptions: 'العقود والاشتراكات',
  spaces: 'المساحات والقاعات',
  bookings: 'الحجوزات والجدولة',
  programs: 'البرامج التدريبية',
  invoices: 'الفواتير',
  payments: 'المدفوعات',
  expenses: 'المصروفات',
  reports_operational: 'التقارير التشغيلية',
  reports_financial: 'التقارير المالية',
  dashboard: 'لوحة المعلومات',
  settings: 'إعدادات النظام',
  audit: 'سجل التدقيق',
};

export default function Roles() {
  // التحقق من صلاحية المستخدم الحالي داخل المكون
  const currentUser = JSON.parse(localStorage.getItem('alamal_user') || '{}');
  const canManageRoles =
    currentUser?.role?.name === 'Admin' ||
    (currentUser?.permissions || []).includes('roles.manage');

  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRole, setSelectedRole] = useState(null);
  const [selectedPermIds, setSelectedPermIds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [savingPerms, setSavingPerms] = useState(false);
  const [isOfflineDemo, setIsOfflineDemo] = useState(false);

  // نافذة إضافة / تعديل دور
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleForm, setRoleForm] = useState({ name: '', description: '' });
  const [savingRole, setSavingRole] = useState(false);

  // جلب الأدوار والصلاحيات
  const fetchRolesAndPermissions = async () => {
    setLoading(true);
    try {
      const [rolesRes, permsRes] = await Promise.all([
        api.get('/roles'),
        api.get('/permissions'),
      ]);
      const loadedRoles = rolesRes.data.data || rolesRes.data;
      const loadedPerms = permsRes.data.data || permsRes.data;

      setRoles(loadedRoles);
      setPermissions(loadedPerms);
      setIsOfflineDemo(false);

      if (loadedRoles.length > 0) {
        selectRole(loadedRoles[0]);
      }
    } catch {
      setRoles(MOCK_ROLES);
      setPermissions(MOCK_PERMISSIONS);
      setIsOfflineDemo(true);
      selectRole(MOCK_ROLES[0]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRolesAndPermissions();
  }, []);

  // تحديد دور لعرض صلاحياته
  const selectRole = (role) => {
    setSelectedRole(role);
    const ids = (role.permissions || []).map((p) => (typeof p === 'object' ? p.id : p));
    setSelectedPermIds(ids);
  };

  // تبديل صلاحية واحدة (مسموح فقط لمن يملك الصلاحية)
  const togglePermission = (permId) => {
    if (!canManageRoles) return;
    setSelectedPermIds((prev) =>
      prev.includes(permId) ? prev.filter((id) => id !== permId) : [...prev, permId]
    );
  };

  // تجميع الصلاحيات حسب اسم الوحدة
  const groupedPermissions = permissions.reduce((acc, perm) => {
    const prefix = perm.name.split('.')[0];
    if (!acc[prefix]) acc[prefix] = [];
    acc[prefix].push(perm);
    return acc;
  }, {});

  // حفظ تعديلات الصلاحيات للدور المحدد
  const handleSavePermissions = async () => {
    if (!selectedRole || !canManageRoles) return;
    setSavingPerms(true);
    try {
      if (isOfflineDemo) {
        setRoles((prev) =>
          prev.map((r) =>
            r.id === selectedRole.id ? { ...r, permissions: selectedPermIds } : r
          )
        );
        alert('تم تحديث صلاحيات الدور بنجاح (وضع المعاينة)');
        return;
      }

      await api.put(`/roles/${selectedRole.id}/permissions`, {
        permissions: selectedPermIds,
      });
      await fetchRolesAndPermissions();
      alert('تم حفظ صلاحيات الدور بنجاح');
    } catch (err) {
      alert(err.response?.data?.message || 'حدث خطأ أثناء حفظ الصلاحيات');
    } finally {
      setSavingPerms(false);
    }
  };

  const openCreateRole = () => {
    if (!canManageRoles) return;
    setEditingRole(null);
    setRoleForm({ name: '', description: '' });
    setRoleModalOpen(true);
  };

  const openEditRole = (e, role) => {
    e.stopPropagation();
    if (!canManageRoles) return;
    setEditingRole(role);
    setRoleForm({ name: role.name, description: role.description || '' });
    setRoleModalOpen(true);
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    if (!canManageRoles) return;
    setSavingRole(true);
    try {
      if (isOfflineDemo) {
        if (editingRole) {
          setRoles((prev) =>
            prev.map((r) => (r.id === editingRole.id ? { ...r, ...roleForm } : r))
          );
        } else {
          const newRole = {
            id: Date.now(),
            ...roleForm,
            users_count: 0,
            permissions: [],
          };
          setRoles((prev) => [...prev, newRole]);
          selectRole(newRole);
        }
        setRoleModalOpen(false);
        return;
      }

      if (editingRole) {
        await api.put(`/roles/${editingRole.id}`, roleForm);
      } else {
        await api.post('/roles', roleForm);
      }
      await fetchRolesAndPermissions();
      setRoleModalOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر حفظ بيانات الدور');
    } finally {
      setSavingRole(false);
    }
  };

  return (
    <div className="space-y-6">
      {isOfflineDemo && (
        <div className="p-3.5 rounded-xl bg-brand-500/15 border border-brand-500/40 text-brand-900 dark:text-brand-200 text-xs sm:text-sm">
          وضع المعاينة التفاعلية: سيرفر Laravel غير مشغّل حالياً، يتم عرض الأدوار والصلاحيات الافتراضية المطابقة لـ API النظام.
        </div>
      )}

      {!canManageRoles && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs sm:text-sm font-semibold">
          وضع العرض فقط: حسابك الحالي ({currentUser?.role?.name || 'مستخدم'}) لا يملك صلاحية تعديل الأدوار أو الصلاحيات.
        </div>
      )}

      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            الأدوار والصلاحيات
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            تحديد المسميات الرقابية وتخصيص صلاحيات الوصول لكل وحدة في النظام
          </p>
        </div>

        {canManageRoles && (
          <button
            onClick={openCreateRole}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-lg shadow-brand-500/20 transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة دور جديد</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center text-zinc-500">
          جاري تحميل الأدوار والصلاحيات...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* العمود الأيمن: قائمة الأدوار */}
          <div className="lg:col-span-4 space-y-3">
            {roles.map((role) => {
              const isSelected = selectedRole?.id === role.id;
              return (
                <div
                  key={role.id}
                  onClick={() => selectRole(role)}
                  className={`p-4 rounded-2xl border transition cursor-pointer ${
                    isSelected
                      ? 'bg-white dark:bg-hub-card border-brand-500 ring-2 ring-brand-500/20 shadow-md'
                      : 'bg-white dark:bg-hub-card border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                          isSelected
                            ? 'bg-brand-500 text-zinc-950'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                        }`}
                      >
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-zinc-900 dark:text-zinc-100">
                          {role.name}
                        </h3>
                        <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
                          <Users className="w-3 h-3" />
                          {role.users_count ?? 0} مستخدمين
                        </span>
                      </div>
                    </div>

                    {canManageRoles && (
                      <button
                        onClick={(e) => openEditRole(e, role)}
                        title="تعديل اسم ووصف الدور"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-brand-600 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {role.description && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-3 leading-relaxed">
                      {role.description}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* العمود الأيسر: مصفوفة الصلاحيات للدور المحدد */}
          <div className="lg:col-span-8 bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-sm">
            {selectedRole ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-brand-500" />
                      <h2 className="text-lg font-bold">
                        صلاحيات دور: <span className="text-brand-600 dark:text-brand-400">{selectedRole.name}</span>
                      </h2>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      {canManageRoles
                        ? `حدّد العمليات المسموح بها لهذا الدور (${selectedPermIds.length} صلاحية مفعّلة)`
                        : `عرض العمليات المسموح بها لهذا الدور (${selectedPermIds.length} صلاحية مفعّلة)`}
                    </p>
                  </div>

                  {canManageRoles && (
                    <button
                      onClick={handleSavePermissions}
                      disabled={savingPerms}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md transition cursor-pointer disabled:opacity-60"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingPerms ? 'جاري الحفظ...' : 'حفظ الصلاحيات'}</span>
                    </button>
                  )}
                </div>

                {/* عرض الصلاحيات مجمعة حسب الوحدات */}
                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.entries(groupedPermissions).map(([moduleKey, modulePerms]) => (
                    <div
                      key={moduleKey}
                      className="p-4 rounded-xl bg-hub-light/60 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800"
                    >
                      <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-3 pb-2 border-b border-zinc-200 dark:border-zinc-800">
                        {MODULE_LABELS[moduleKey] || moduleKey}
                      </h4>

                      <div className="space-y-2.5">
                        {modulePerms.map((perm) => {
                          const checked = selectedPermIds.includes(perm.id);
                          return (
                            <label
                              key={perm.id}
                              onClick={() => togglePermission(perm.id)}
                              className={`flex items-center justify-between gap-2 group ${
                                canManageRoles ? 'cursor-pointer' : 'cursor-default opacity-80'
                              }`}
                            >
                              <span className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 group-hover:text-zinc-950 dark:group-hover:text-white transition">
                                {perm.description || perm.name}
                              </span>

                              <span
                                className={`w-5 h-5 rounded-md flex items-center justify-center border transition shrink-0 ${
                                  checked
                                    ? 'bg-brand-500 border-brand-500 text-zinc-950'
                                    : 'border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900'
                                }`}
                              >
                                {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-center text-zinc-500 py-10">
                اختر دوراً من القائمة لعرض وتعديل صلاحياته.
              </p>
            )}
          </div>
        </div>
      )}

      {/* نافذة إضافة / تعديل دور */}
      {roleModalOpen && canManageRoles && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editingRole ? 'تعديل بيانات الدور' : 'إضافة دور جديد'}
              </h2>
              <button
                onClick={() => setRoleModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">اسم الدور *</label>
                <input
                  type="text"
                  required
                  value={roleForm.name}
                  onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                  placeholder="مثال: Program Coordinator"
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">وصف الدور ومهامه</label>
                <textarea
                  rows={3}
                  value={roleForm.description}
                  onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                  placeholder="وصف مختصر لمسؤوليات هذا الدور في الحاضنة..."
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingRole}
                  className="px-5 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm cursor-pointer"
                >
                  {savingRole ? 'جاري الحفظ...' : 'حفظ الدور'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}