import { useEffect, useState } from 'react';
import {
  FileSignature,
  Plus,
  RefreshCw,
  PauseCircle,
  PlayCircle,
  XCircle,
  X,
  Calendar,
} from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const getCustomerDisplayName = (c) =>
  c?.full_name || c?.company_name || c?.name || c?.contact_person || `#${c?.id || ''}`;

const normalizeStatus = (st) => String(st || 'ACTIVE').toUpperCase();

export default function Subscriptions() {
  const { isRTL } = useLanguage();
  const [subs, setSubs] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [packages, setPackages] = useState([]);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    customer_id: '',
    package_id: '',
    seats: 1,
    start_date: new Date().toISOString().slice(0, 10),
  });

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [subRes, custRes, pkgRes] = await Promise.all([
        api.get('/subscriptions'),
        api.get('/customers'),
        api.get('/packages').catch(() => ({ data: { data: [] } })),
      ]);

      const sList = subRes.data?.data ?? subRes.data ?? [];
      const cList = custRes.data?.data ?? custRes.data ?? [];
      const pList = pkgRes.data?.data ?? pkgRes.data ?? [];

      setSubs(Array.isArray(sList) ? sList : []);
      setCustomers(Array.isArray(cList) ? cList : []);
      setPackages(Array.isArray(pList) ? pList : []);
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          (isRTL ? 'تعذر جلب العقود والاشتراكات من الخادم' : 'Failed to load subscriptions')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getPackageDurationDays = (pkg) => {
    if (!pkg) return 30;
    if (pkg.duration_days) return Number(pkg.duration_days);
    const cycle = String(pkg.billing_cycle || pkg.cycle || 'MONTHLY').toUpperCase();
    if (cycle === 'YEARLY' || cycle === 'ANNUAL') return 365;
    if (cycle === 'QUARTERLY') return 90;
    if (cycle === 'WEEKLY') return 7;
    return 30;
  };

  const getPackagePrice = (pkg) =>
    Number(pkg?.price ?? pkg?.amount ?? pkg?.rate ?? 0);

  const computeEndDate = (startDateStr, pkg) => {
    const days = getPackageDurationDays(pkg);
    const d = new Date(startDateStr || new Date());
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const getDaysRemaining = (endDateStr) => {
    if (!endDateStr) return null;
    return Math.ceil((new Date(endDateStr) - new Date()) / (1000 * 60 * 60 * 24));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.customer_id) {
      alert(isRTL ? 'يرجى اختيار العميل' : 'Select a customer');
      return;
    }
    if (!form.package_id) {
      alert(isRTL ? 'يرجى اختيار الباقة' : 'Select a package');
      return;
    }

    try {
      await api.post('/subscriptions', {
        customer_id: Number(form.customer_id),
        package_id: Number(form.package_id),
        seats: Math.max(1, Number(form.seats || 1)),
        start_date: form.start_date,
      });

      await loadData();
      setModalOpen(false);
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'تعذر إنشاء الاشتراك');
    }
  };

  const handleAction = async (sub, action) => {
    try {
      if (action === 'cancel') {
        const reason = window.prompt(
          isRTL
            ? 'أدخل سبب إلغاء العقد/الاشتراك (3 أحرف على الأقل):'
            : 'Enter cancellation reason (min 3 chars):'
        );
        if (!reason || reason.trim().length < 3) return;
        await api.post(`/subscriptions/${sub.id}/cancel`, { reason: reason.trim() });
      } else {
        await api.post(`/subscriptions/${sub.id}/${action}`);
      }
      await loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر تنفيذ الإجراء');
    }
  };

  const filteredSubs = subs.filter((s) => {
    if (filterStatus === 'ALL') return true;
    return normalizeStatus(s.status) === filterStatus;
  });

  const selectedPkg = packages.find((p) => String(p.id) === String(form.package_id)) || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {isRTL ? 'العقود والاشتراكات' : 'Contracts & Subscriptions'}
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL
              ? 'إدارة عقود الاحتضان، متابعة تواريخ الانتهاء والتجديد، وأرشفة العقود الملغاة'
              : 'Manage incubation contracts, expiry & renewals, and cancelled records'}
          </p>
        </div>

        <button
          onClick={() => {
            setForm({
              customer_id: customers[0]?.id ? String(customers[0].id) : '',
              package_id: packages[0]?.id ? String(packages[0].id) : '',
              seats: 1,
              start_date: new Date().toISOString().slice(0, 10),
            });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isRTL ? 'عقد / اشتراك جديد' : 'New Subscription'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'ALL', label: isRTL ? `الكل (${subs.length})` : `All (${subs.length})` },
          { key: 'ACTIVE', label: isRTL ? 'النشطة' : 'Active' },
          { key: 'SUSPENDED', label: isRTL ? 'المعلقة مؤقتاً' : 'Suspended' },
          { key: 'CANCELLED', label: isRTL ? 'الأرشيف (الملغاة)' : 'Cancelled' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterStatus(tab.key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              filterStatus === tab.key
                ? 'bg-brand-500 text-zinc-950'
                : 'bg-white dark:bg-hub-card border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 text-xs font-bold text-zinc-500">
                <th className="py-3.5 px-5">{isRTL ? 'العميل' : 'Customer'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'الباقة' : 'Package'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'القيمة' : 'Amount'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'الفترة والمتبقي' : 'Period & Remaining'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'الحالة' : 'Status'}</th>
                <th className="py-3.5 px-5 text-center">{isRTL ? 'الإجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-zinc-500">
                    {isRTL ? 'جاري التحميل...' : 'Loading...'}
                  </td>
                </tr>
              ) : filteredSubs.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-zinc-500">
                    {isRTL ? 'لا توجد اشتراكات مسجلة حالياً' : 'No subscriptions found'}
                  </td>
                </tr>
              ) : (
                filteredSubs.map((s) => {
                  const st = normalizeStatus(s.status);
                  const daysLeft = getDaysRemaining(s.end_date);
                  const priceVal = Number(s.price ?? s.amount ?? s.package?.price ?? 0);

                  return (
                    <tr key={s.id}>
                      <td className="py-4 px-5 font-bold">
                        {s.customer_name || getCustomerDisplayName(s.customer)}
                      </td>
                      <td className="py-4 px-5 text-xs font-semibold">
                        {s.package_name || s.package?.name || '—'}
                      </td>
                      <td className="py-4 px-5 font-extrabold text-brand-600 dark:text-brand-400">
                        {priceVal.toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
                      </td>
                      <td className="py-4 px-5 text-xs">
                        <p dir="ltr" className="text-zinc-600 dark:text-zinc-300">
                          {s.start_date} ➔ {s.end_date}
                        </p>
                        {st === 'ACTIVE' && daysLeft !== null && (
                          <span
                            className={`font-bold ${
                              daysLeft <= 7 ? 'text-amber-500' : 'text-emerald-600'
                            }`}
                          >
                            {daysLeft > 0
                              ? isRTL ? `متبقي ${daysLeft} يوم` : `${daysLeft} days left`
                              : isRTL ? 'منتهي الصلاحية' : 'Expired'}
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            st === 'ACTIVE'
                              ? 'bg-emerald-500/10 text-emerald-600'
                              : st === 'SUSPENDED'
                              ? 'bg-amber-500/10 text-amber-600'
                              : 'bg-red-500/10 text-red-600'
                          }`}
                        >
                          {st === 'ACTIVE'
                            ? isRTL ? 'نشط' : 'Active'
                            : st === 'SUSPENDED'
                            ? isRTL ? 'معلّق' : 'Suspended'
                            : isRTL ? 'ملغي' : 'Cancelled'}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-center gap-1.5">
                          {st !== 'CANCELLED' && (
                            <button
                              onClick={() => handleAction(s, 'renew')}
                              title={isRTL ? 'تجديد الاشتراك' : 'Renew'}
                              className="p-2 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                          )}
                          {st === 'ACTIVE' && (
                            <button
                              onClick={() => handleAction(s, 'suspend')}
                              title={isRTL ? 'تعليق مؤقت' : 'Suspend'}
                              className="p-2 rounded-lg text-amber-600 hover:bg-amber-500/10 cursor-pointer"
                            >
                              <PauseCircle className="w-4 h-4" />
                            </button>
                          )}
                          {st === 'SUSPENDED' && (
                            <button
                              onClick={() => handleAction(s, 'reactivate')}
                              title={isRTL ? 'استئناف الاشتراك' : 'Reactivate'}
                              className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
                            >
                              <PlayCircle className="w-4 h-4" />
                            </button>
                          )}
                          {st !== 'CANCELLED' && (
                            <button
                              onClick={() => handleAction(s, 'cancel')}
                              title={isRTL ? 'إلغاء مع السبب' : 'Cancel'}
                              className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <FileSignature className="w-5 h-5 text-brand-500" />
                <span>
                  {isRTL ? 'إنشاء عقد اشتراك جديد' : 'New Subscription Contract'}
                </span>
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'العميل *' : 'Customer *'}
                </label>
                <select
                  required
                  value={form.customer_id}
                  onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                >
                  <option value="">{isRTL ? '-- اختر العميل --' : '-- Select Customer --'}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getCustomerDisplayName(c)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'الباقة *' : 'Package *'}
                </label>
                <select
                  required
                  value={form.package_id}
                  onChange={(e) => setForm({ ...form, package_id: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                >
                  <option value="">{isRTL ? '-- اختر الباقة --' : '-- Select Package --'}</option>
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({getPackagePrice(p).toLocaleString()} {isRTL ? 'ر.ي' : 'YER'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'تاريخ بدء العقد *' : 'Start Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'عدد المقاعد' : 'Seats'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.seats}
                    onChange={(e) => setForm({ ...form, seats: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
              </div>

              {selectedPkg && (
                <div className="p-3.5 rounded-xl bg-brand-500/10 border border-brand-500/30 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-zinc-600 dark:text-zinc-400 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {isRTL ? 'تاريخ الانتهاء التقديري:' : 'Estimated End Date:'}
                    </span>
                    <span className="font-bold" dir="ltr">
                      {computeEndDate(form.start_date, selectedPkg)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-600 dark:text-zinc-400">
                      {isRTL ? 'قيمة الباقة:' : 'Package Price:'}
                    </span>
                    <span className="font-extrabold text-brand-700 dark:text-brand-300">
                      {getPackagePrice(selectedPkg).toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer"
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer"
                >
                  {isRTL ? 'اعتماد العقد' : 'Create Contract'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}