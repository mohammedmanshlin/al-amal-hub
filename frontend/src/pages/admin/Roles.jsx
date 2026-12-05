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
import { useLanguage } from '../../context/LanguageContext';

const MODULE_LABELS = {
  users: 'إدارة المستخدمين',
  roles: 'الأدوار والصلاحيات',
  customers: 'إدارة العملاء',
  'customer-requests': 'طلبات العملاء',
  contracts: 'العقود',
  catalog: 'الخدمات والباقات',
  subscriptions: 'الاشتراكات',
  spaces: 'المساحات والقاعات',
  bookings: 'الحجوزات والجدولة',
  programs: 'البرامج التدريبية',
  invoices: 'الفواتير',
  payments: 'المدفوعات',
  expenses: 'المصروفات',
  reports_operational: 'التقارير التشغيلية',
  reports_financial: 'التقارير المالية',
  reports: 'التقارير',
  dashboard: 'لوحة المعلومات',
  settings: 'إعدادات النظام',
  audit: 'سجل التدقيق',
};

const getRoleName = (role) => {
  if (!role) return '';
  return typeof role === 'string' ? role : role.name || '';
};

export default function Roles() {
  const { translateRole, isRTL } = useLanguage();

  const currentUser = JSON.parse(localStorage.getItem('alamal_user') || '{}');
  const currentRoleName = getRoleName(currentUser?.role || currentUser?.role_name);
  const userPerms = Array.isArray(currentUser?.permissions)
    ? currentUser.permissions.map((p) => (typeof p === 'string' ? p : p?.code || p?.name)).filter(Boolean)
    : [];

  const canManageRoles =
    ['SYS_ADMIN', 'MANAGEMENT', 'ADMIN', 'Admin'].includes(currentRoleName) ||
    userPerms.includes('*') ||
    userPerms.includes('roles.manage');

  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRole, setSelectedRole] = useState(null);
  const [selectedPermIds, setSelectedPermIds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [savingPerms, setSavingPerms] = useState(false);

  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleForm, setRoleForm] = useState({ name: '', description: '' });
  const [savingRole, setSavingRole] = useState(false);

  const selectRole = (role) => {
    setSelectedRole(role);
    const ids = (role.permissions || []).map((p) => (typeof p === 'object' ? p.id : p));
    setSelectedPermIds(ids);
  };

  const fetchRolesAndPermissions = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [rolesRes, permsRes] = await Promise.all([
        api.get('/roles'),
        api.get('/permissions'),
      ]);
      const loadedRoles = rolesRes.data?.data ?? rolesRes.data ?? [];
      const loadedPerms = permsRes.data?.data ?? permsRes.data ?? [];

      const safeRoles = Array.isArray(loadedRoles) ? loadedRoles : [];
      const safePerms = Array.isArray(loadedPerms) ? loadedPerms : [];

      setRoles(safeRoles);
      setPermissions(safePerms);

      if (safeRoles.length > 0) {
        const currentSelectedId = selectedRole?.id;
        const matched = safeRoles.find((r) => r.id === currentSelectedId) || safeRoles[0];
        selectRole(matched);
      } else {
        setSelectedRole(null);
        setSelectedPermIds([]);
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          (isRTL ? 'تعذر جلب الأدوار والصلاحيات من الخادم' : 'Failed to load roles and permissions')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRolesAndPermissions();
  }, []);

  const togglePermission = (permId) => {
    if (!canManageRoles) return;
    setSelectedPermIds((prev) =>
      prev.includes(permId) ? prev.filter((id) => id !== permId) : [...prev, permId]
    );
  };

  const groupedPermissions = permissions.reduce((acc, perm) => {
    const codeStr = perm.code || perm.name || 'general';
    const prefix = codeStr.split('.')[0] || 'general';
    if (!acc[prefix]) acc[prefix] = [];
    acc[prefix].push(perm);
    return acc;
  }, {});

  const handleSavePermissions = async () => {
    if (!selectedRole || !canManageRoles) return;
    setSavingPerms(true);
    try {
      await api.put(`/roles/${selectedRole.id}/permissions`, {
        permissions: selectedPermIds,
      });
      await fetchRolesAndPermissions();
      alert(isRTL ? 'تم حفظ صلاحيات الدور بنجاح' : 'Role permissions saved successfully');
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'حدث خطأ أثناء حفظ الصلاحيات');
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
    setRoleForm({ name: role.name || '', description: role.description || '' });
    setRoleModalOpen(true);
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    if (!canManageRoles) return;
    setSavingRole(true);
    try {
      const payload = {
        name: roleForm.name.trim(),
        description: roleForm.description.trim() || null,
      };
      if (editingRole) {
        await api.put(`/roles/${editingRole.id}`, payload);
      } else {
        await api.post('/roles', payload);
      }
      await fetchRolesAndPermissions();
      setRoleModalOpen(false);
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'تعذر حفظ بيانات الدور');
    } finally {
      setSavingRole(false);
    }
  };

  return (
    <div className="space-y-6">
      {!canManageRoles && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs sm:text-sm font-semibold">
          {isRTL
            ? `وضع العرض فقط: حسابك الحالي (${translateRole(currentRoleName) || 'مستخدم'}) لا يملك صلاحية تعديل الأدوار أو الصلاحيات.`
            : `Read-only mode: Your current role (${translateRole(currentRoleName) || 'User'}) cannot manage roles or permissions.`}
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            {isRTL ? 'الأدوار والصلاحيات' : 'Roles & Permissions'}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            {isRTL
              ? 'تحديد المسميات الرقابية وتخصيص صلاحيات الوصول لكل وحدة في النظام'
              : 'Manage system roles and assign module permissions'}
          </p>
        </div>

        {canManageRoles && (
          <button
            onClick={openCreateRole}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-lg shadow-brand-500/20 transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{isRTL ? 'إضافة دور جديد' : 'Add New Role'}</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center text-zinc-500">
          {isRTL ? 'جاري تحميل الأدوار والصلاحيات...' : 'Loading roles and permissions...'}
        </div>
      ) : roles.length === 0 ? (
        <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center text-zinc-500">
          {isRTL ? 'لا توجد أدوار مسجلة في النظام حالياً' : 'No roles found'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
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
                          {translateRole(role.name)}
                        </h3>
                        <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
                          <Users className="w-3 h-3" />
                          {role.users_count ?? 0} {isRTL ? 'مستخدمين' : 'users'}
                        </span>
                      </div>
                    </div>

                    {canManageRoles && (
                      <button
                        onClick={(e) => openEditRole(e, role)}
                        title={isRTL ? 'تعديل اسم ووصف الدور' : 'Edit Role'}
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

          <div className="lg:col-span-8 bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-sm">
            {selectedRole ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-brand-500" />
                      <h2 className="text-lg font-bold">
                        {isRTL ? 'صلاحيات دور:' : 'Permissions for:'}{' '}
                        <span className="text-brand-600 dark:text-brand-400">
                          {translateRole(selectedRole.name)}
                        </span>
                      </h2>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      {isRTL
                        ? `عدد الصلاحيات المحددة لهذا الدور: ${selectedPermIds.length}`
                        : `Selected permissions for this role: ${selectedPermIds.length}`}
                    </p>
                  </div>

                  {canManageRoles && (
                    <button
                      onClick={handleSavePermissions}
                      disabled={savingPerms}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md transition cursor-pointer disabled:opacity-60"
                    >
                      <Save className="w-4 h-4" />
                      <span>
                        {savingPerms
                          ? isRTL ? 'جاري الحفظ...' : 'Saving...'
                          : isRTL ? 'حفظ الصلاحيات' : 'Save Permissions'}
                      </span>
                    </button>
                  )}
                </div>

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
                          const labelText = perm.description || perm.name || perm.code;
                          return (
                            <label
                              key={perm.id}
                              onClick={() => togglePermission(perm.id)}
                              className={`flex items-center justify-between gap-2 group ${
                                canManageRoles ? 'cursor-pointer' : 'cursor-default opacity-80'
                              }`}
                            >
                              <span className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 group-hover:text-zinc-950 dark:group-hover:text-white transition">
                                {labelText}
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
                {isRTL
                  ? 'اختر دوراً من القائمة لعرض وتعديل صلاحياته.'
                  : 'Select a role from the list to view or update its permissions.'}
              </p>
            )}
          </div>
        </div>
      )}

      {roleModalOpen && canManageRoles && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editingRole
                  ? isRTL ? 'تعديل بيانات الدور' : 'Edit Role'
                  : isRTL ? 'إضافة دور جديد' : 'Add New Role'}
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
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'اسم الدور (الكود في النظام) *' : 'Role Name *'}
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={roleForm.name}
                  onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                  placeholder="PROGRAM_COORDINATOR"
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'وصف الدور ومهامه' : 'Description'}
                </label>
                <textarea
                  rows={3}
                  value={roleForm.description}
                  onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                  placeholder={
                    isRTL
                      ? 'وصف مختصر لمسؤوليات هذا الدور في الحاضنة...'
                      : 'Brief description of this role...'
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer"
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingRole}
                  className="px-5 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm cursor-pointer"
                >
                  {savingRole
                    ? isRTL ? 'جاري الحفظ...' : 'Saving...'
                    : isRTL ? 'حفظ الدور' : 'Save Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}