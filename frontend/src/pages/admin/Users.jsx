import { useEffect, useState } from 'react';
import {
  UserPlus,
  Search,
  Edit3,
  Power,
  KeyRound,
  X,
  CheckCircle2,
  XCircle,
  Shield,
  Mail,
  Phone,
  Briefcase,
  User,
  Lock,
} from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const DEFAULT_ROLES = [
  { id: 1, name: 'SYS_ADMIN' },
  { id: 2, name: 'MANAGEMENT' },
  { id: 3, name: 'OPERATIONS' },
  { id: 4, name: 'FINANCE' },
];

const ROLE_AUTO_PERMISSIONS = {
  1: ['*'],
  2: [
    'dashboard.operational',
    'dashboard.financial',
    'customers.view',
    'customers.create',
    'customers.update',
    'subscriptions.view',
    'spaces.view',
    'spaces.create',
    'bookings.view',
    'bookings.create',
    'bookings.confirm',
    'programs.view',
    'invoices.view',
    'payments.view',
    'expenses.view',
    'reports_operational.view',
    'reports_financial.view',
    'audit.view',
  ],
  3: [
    'dashboard.operational',
    'customers.view',
    'customers.create',
    'customers.update',
    'subscriptions.view',
    'spaces.view',
    'spaces.create',
    'bookings.view',
    'bookings.create',
    'bookings.confirm',
    'programs.view',
    'reports_operational.view',
  ],
  4: [
    'dashboard.financial',
    'customers.view',
    'subscriptions.view',
    'invoices.view',
    'invoices.create',
    'payments.view',
    'payments.create',
    'expenses.view',
    'expenses.create',
    'reports_financial.view',
  ],
};

const INITIAL_DEMO_USERS = [
  {
    id: 1,
    full_name: 'محمد أحمد المنشلين',
    job_title: 'مدير النظام',
    phone: '777000111',
    email: 'admin@alamalhub.local',
    username: 'محمد_أحمد_المنشلين',
    role_id: 1,
    role: { id: 1, name: 'SYS_ADMIN' },
    permissions: ['*'],
    is_active: true,
    last_login_at: null,
  },
];

const hasThreeNameParts = (name) =>
  String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length >= 3;

const buildUsernameFromFullName = (fullName) =>
  String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join('_');

export default function Users() {
  const { t, translateRole, isRTL } = useLanguage();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isOfflineDemo, setIsOfflineDemo] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    full_name: '',
    job_title: '',
    phone: '',
    email: '',
    username: '',
    password: '',
    password_confirmation: '',
    role_id: '',
    is_active: true,
  });

  const [resetModalUser, setResetModalUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const saveDemoUsers = (updatedList) => {
    setUsers(updatedList);
    localStorage.setItem('alamal_demo_users', JSON.stringify(updatedList));
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        api.get('/users'),
        api.get('/roles'),
      ]);
      const usersList = usersRes.data?.data || usersRes.data || [];
      const rolesList = rolesRes.data?.data || rolesRes.data || [];
      setUsers(Array.isArray(usersList) ? usersList : []);
      setRoles(Array.isArray(rolesList) && rolesList.length > 0 ? rolesList : DEFAULT_ROLES);
      setIsOfflineDemo(false);
    } catch {
      const saved = JSON.parse(localStorage.getItem('alamal_demo_users') || 'null');
      if (saved && Array.isArray(saved)) {
        setUsers(saved);
      } else {
        saveDemoUsers(INITIAL_DEMO_USERS);
      }
      setRoles(DEFAULT_ROLES);
      setIsOfflineDemo(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleFullNameChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      full_name: value,
      username: buildUsernameFromFullName(value),
    }));
  };

  const openCreateModal = () => {
    setEditingUser(null);
    setFormErrors({});
    setFormData({
      full_name: '',
      job_title: '',
      phone: '',
      email: '',
      username: '',
      password: '',
      password_confirmation: '',
      role_id: roles[0]?.id || 1,
      is_active: true,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setFormErrors({});
    setFormData({
      full_name: user.full_name || '',
      job_title: user.job_title || '',
      phone: user.phone || '',
      email: user.email || '',
      username: user.username || buildUsernameFromFullName(user.full_name),
      password: '',
      password_confirmation: '',
      role_id: user.role_id || user.role?.id || 1,
      is_active: Boolean(user.is_active),
    });
    setIsModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setFormErrors({});

    const cleanedFullName = formData.full_name.trim().replace(/\s+/g, ' ');
    if (!hasThreeNameParts(cleanedFullName)) {
      setFormErrors({
        full_name: [
          isRTL
            ? 'يرجى إدخال الاسم الثلاثي كاملاً (الاسم الأول، اسم الأب، واللقب/العائلة).'
            : 'Please enter the full three-part name.',
        ],
      });
      return;
    }

    const finalUsername = (formData.username || '').trim() || buildUsernameFromFullName(cleanedFullName);
    const normalizedPayload = {
      ...formData,
      full_name: cleanedFullName,
      username: finalUsername,
    };

    setSubmitting(true);

    try {
      if (isOfflineDemo) {
        const selectedRole = roles.find((r) => String(r.id) === String(normalizedPayload.role_id));
        const assignedPermissions = ROLE_AUTO_PERMISSIONS[Number(normalizedPayload.role_id)] || [];

        if (editingUser) {
          const updated = users.map((u) =>
            u.id === editingUser.id
              ? {
                  ...u,
                  ...normalizedPayload,
                  role: selectedRole || u.role,
                  permissions: assignedPermissions,
                }
              : u
          );
          saveDemoUsers(updated);
        } else {
          const newUser = {
            id: Date.now(),
            ...normalizedPayload,
            role: selectedRole || { id: normalizedPayload.role_id, name: 'OPERATIONS' },
            permissions: assignedPermissions,
            last_login_at: null,
          };
          saveDemoUsers([newUser, ...users]);
        }
        setIsModalOpen(false);
        return;
      }

      if (editingUser) {
        const payload = { ...normalizedPayload };
        delete payload.password;
        delete payload.password_confirmation;
        await api.put(`/users/${editingUser.id}`, payload);
      } else {
        const payload = {
          ...normalizedPayload,
          password_confirmation: normalizedPayload.password_confirmation || normalizedPayload.password,
        };
        await api.post('/users', payload);
      }

      await fetchData();
      setIsModalOpen(false);
    } catch (err) {
      if (err.response?.data?.errors) {
        setFormErrors(err.response.data.errors);
      } else {
        setFormErrors({ general: err.response?.data?.message || 'حدث خطأ أثناء حفظ البيانات' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (user) => {
    const action = user.is_active ? 'deactivate' : 'activate';
    try {
      if (isOfflineDemo) {
        const updated = users.map((u) =>
          u.id === user.id ? { ...u, is_active: !u.is_active } : u
        );
        saveDemoUsers(updated);
        return;
      }
      await api.post(`/users/${user.id}/${action}`);
      await fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر تغيير حالة الحساب');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetModalUser || newPassword.length < 8) return;
    setResetLoading(true);
    try {
      if (!isOfflineDemo) {
        await api.post(`/users/${resetModalUser.id}/reset-password`, {
          password: newPassword,
          password_confirmation: newPassword,
        });
      }
      setResetModalUser(null);
      setNewPassword('');
      alert(isRTL ? 'تم تحديث كلمة المرور بنجاح' : 'Password updated successfully');
    } catch (err) {
      alert(err.response?.data?.message || 'فشل إعادة تعيين كلمة المرور');
    } finally {
      setResetLoading(false);
    }
  };

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.job_title?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && user.is_active) ||
      (statusFilter === 'inactive' && !user.is_active);

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            {t.usersTitle}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            {t.usersSub}
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-lg shadow-brand-500/20 transition cursor-pointer shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>{t.addUser}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-hub-card p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className={`w-4 h-4 text-zinc-400 absolute ${isRTL ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2`} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.searchUsers}
            className={`w-full ${isRTL ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500 transition`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm font-medium focus:outline-none focus:border-brand-500 cursor-pointer"
        >
          <option value="all">{t.allStatuses} ({users.length})</option>
          <option value="active">{t.activeAccounts}</option>
          <option value="inactive">{t.inactiveAccounts}</option>
        </select>
      </div>

      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 text-xs font-bold text-zinc-500 dark:text-zinc-400">
                <th className="py-3.5 px-5">{t.colUser}</th>
                <th className="py-3.5 px-5">{t.colLoginInfo}</th>
                <th className="py-3.5 px-5">{t.colRole}</th>
                <th className="py-3.5 px-5">{t.colStatus}</th>
                <th className="py-3.5 px-5">{t.colLastLogin}</th>
                <th className="py-3.5 px-5 text-center">{t.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-10 text-center text-zinc-500">
                    {isRTL ? 'جاري التحميل...' : 'Loading...'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/40 transition">
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-brand-500/15 text-brand-700 dark:text-brand-400 font-bold flex items-center justify-center shrink-0">
                          {user.full_name?.charAt(0)}
                        </div>
                        <div>
                          <p className="font-bold text-zinc-900 dark:text-zinc-100">{user.full_name}</p>
                          <p className="text-xs text-zinc-500">{user.job_title || (isRTL ? 'موظف' : 'Staff')}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-5">
                      <p className="font-semibold text-zinc-800 dark:text-zinc-200">{user.username}</p>
                      <p className="text-xs text-zinc-500">{user.email}</p>
                    </td>

                    <td className="py-4 px-5">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                        <Shield className="w-3.5 h-3.5 text-brand-500" />
                        {translateRole(user.role?.name)}
                      </span>
                    </td>

                    <td className="py-4 px-5">
                      {user.is_active ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t.active}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/10 text-red-600 dark:text-red-400">
                          <XCircle className="w-3.5 h-3.5" />
                          {t.inactive}
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-5 text-xs text-zinc-500" dir="ltr">
                      {user.last_login_at || t.neverLoggedIn}
                    </td>

                    <td className="py-4 px-5">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => openEditModal(user)}
                          className="p-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-brand-600 transition cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setResetModalUser(user);
                            setNewPassword('');
                          }}
                          className="p-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-amber-500 transition cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(user)}
                          className={`p-2 rounded-lg transition cursor-pointer ${
                            user.is_active ? 'text-red-500 hover:bg-red-500/10' : 'text-emerald-500 hover:bg-emerald-500/10'
                          }`}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editingUser
                  ? isRTL ? 'تعديل بيانات المستخدم' : 'Edit User'
                  : isRTL ? 'إضافة مستخدم جديد' : 'Add New User'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {(formErrors.general || Object.keys(formErrors).length > 0) && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs space-y-1">
                  {formErrors.general && <p>{formErrors.general}</p>}
                  {Object.entries(formErrors)
                    .filter(([key]) => key !== 'general')
                    .map(([key, msgs]) => (
                      <p key={key}>{Array.isArray(msgs) ? msgs.join(' - ') : msgs}</p>
                    ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'الاسم الثلاثي *' : 'Full Name (3 parts) *'}
                  </label>
                  <div className="relative">
                    <User className={`w-4 h-4 text-zinc-400 absolute ${isRTL ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                    <input
                      type="text"
                      required
                      value={formData.full_name}
                      onChange={(e) => handleFullNameChange(e.target.value)}
                      placeholder={isRTL ? 'مثال: محمد أحمد علي' : 'e.g. Mohammed Ahmed Ali'}
                      className={`w-full ${isRTL ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'اسم الدخول *' : 'Login Username *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'الدور والصلاحية *' : 'Role *'}</label>
                  <select
                    required
                    value={formData.role_id}
                    onChange={(e) => setFormData({ ...formData, role_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500 cursor-pointer"
                  >
                    {roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {translateRole(role.name)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'البريد الإلكتروني *' : 'Email *'}</label>
                  <div className="relative">
                    <Mail className={`w-4 h-4 text-zinc-400 absolute ${isRTL ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className={`w-full ${isRTL ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'رقم الجوال' : 'Phone'}</label>
                  <div className="relative">
                    <Phone className={`w-4 h-4 text-zinc-400 absolute ${isRTL ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className={`w-full ${isRTL ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500`}
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'المسمى الوظيفي' : 'Job Title'}</label>
                  <div className="relative">
                    <Briefcase className={`w-4 h-4 text-zinc-400 absolute ${isRTL ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                    <input
                      type="text"
                      value={formData.job_title}
                      onChange={(e) => setFormData({ ...formData, job_title: e.target.value })}
                      className={`w-full ${isRTL ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500`}
                    />
                  </div>
                </div>

                {!editingUser && (
                  <>
                    <div>
                      <label className="block text-xs font-bold mb-1">{isRTL ? 'كلمة المرور (8 خانات فأكثر) *' : 'Password (min 8 chars) *'}</label>
                      <div className="relative">
                        <Lock className={`w-4 h-4 text-zinc-400 absolute ${isRTL ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={formData.password}
                          onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                          className={`w-full ${isRTL ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1">{isRTL ? 'تأكيد كلمة المرور *' : 'Confirm Password *'}</label>
                      <div className="relative">
                        <Lock className={`w-4 h-4 text-zinc-400 absolute ${isRTL ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={formData.password_confirmation}
                          onChange={(e) => setFormData({ ...formData, password_confirmation: e.target.value })}
                          className={`w-full ${isRTL ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500`}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer">
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" disabled={submitting} className="px-6 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md cursor-pointer">
                  {isRTL ? 'حفظ' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <h3 className="text-lg font-bold mb-1">{isRTL ? 'إعادة تعيين كلمة المرور' : 'Reset Password'}</h3>
            <form onSubmit={handleResetPassword} className="space-y-4 mt-4">
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={isRTL ? 'كلمة المرور الجديدة' : 'New password'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setResetModalUser(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer">
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" disabled={resetLoading} className="px-5 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm cursor-pointer">
                  {isRTL ? 'تحديث' : 'Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}