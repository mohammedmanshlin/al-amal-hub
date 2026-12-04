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

const INITIAL_SUBS = [
  {
    id: 1,
    customer_id: 1,
    customer_name: 'شركة سمارت تك للحلول الرقمية',
    package_name: 'باقة الشركات الناشئة (مكتب خاص)',
    billing_cycle: 'monthly',
    price: 120000,
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    status: 'active',
  },
  {
    id: 2,
    customer_id: 2,
    customer_name: 'سارة علي الحميري',
    package_name: 'باقة رائد الأعمال (مقعد مشترك)',
    billing_cycle: 'quarterly',
    price: 150000,
    start_date: '2026-10-01',
    end_date: '2026-12-30',
    status: 'active',
  },
];

const PACKAGES = [
  { name: 'باقة رائد الأعمال (مقعد مشترك)', cycle: 'monthly', price: 55000, days: 30 },
  { name: 'باقة الشركات الناشئة (مكتب خاص)', cycle: 'monthly', price: 120000, days: 30 },
  { name: 'باقة الاحتضان ربع السنوية', cycle: 'quarterly', price: 320000, days: 90 },
  { name: 'باقة الاحتضان السنوية المتكاملة', cycle: 'yearly', price: 1100000, days: 365 },
];

export default function Subscriptions() {
  const { isRTL } = useLanguage();
  const [subs, setSubs] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [filterStatus, setFilterStatus] = useState('all');
  const [isOffline, setIsOffline] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    customer_id: '',
    package_index: 0,
    start_date: new Date().toISOString().slice(0, 10),
  });

  const loadData = async () => {
    try {
      const [subRes, custRes] = await Promise.all([
        api.get('/subscriptions'),
        api.get('/customers'),
      ]);
      setSubs(subRes.data?.data || subRes.data || []);
      setCustomers(custRes.data?.data || custRes.data || []);
      setIsOffline(false);
    } catch {
      const savedSubs = JSON.parse(localStorage.getItem('alamal_demo_subs') || 'null');
      const savedCusts = JSON.parse(localStorage.getItem('alamal_demo_customers') || '[]');
      if (savedSubs) {
        setSubs(savedSubs);
      } else {
        setSubs(INITIAL_SUBS);
        localStorage.setItem('alamal_demo_subs', JSON.stringify(INITIAL_SUBS));
      }
      setCustomers(savedCusts);
      setIsOffline(true);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveDemo = (list) => {
    setSubs(list);
    localStorage.setItem('alamal_demo_subs', JSON.stringify(list));
  };

  // حساب تاريخ الانتهاء تلقائياً بناءً على تاريخ البداية ومدة الباقة
  const computeEndDate = (startDateStr, days) => {
    const d = new Date(startDateStr || new Date());
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  // حساب الأيام المتبقية لانتهاء العقد
  const getDaysRemaining = (endDateStr) => {
    const diff = Math.ceil((new Date(endDateStr) - new Date()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const pkg = PACKAGES[Number(form.package_index)];
    const cust = customers.find((c) => String(c.id) === String(form.customer_id));
    if (!cust) {
      alert(isRTL ? 'يرجى اختيار العميل' : 'Select a customer');
      return;
    }

    const endDate = computeEndDate(form.start_date, pkg.days);
    const payload = {
      customer_id: cust.id,
      customer_name: cust.name,
      package_name: pkg.name,
      billing_cycle: pkg.cycle,
      price: pkg.price,
      start_date: form.start_date,
      end_date: endDate,
      status: 'active',
    };

    try {
      if (isOffline) {
        saveDemo([{ id: Date.now(), ...payload }, ...subs]);
        setModalOpen(false);
        return;
      }
      await api.post('/subscriptions', payload);
      await loadData();
      setModalOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر إنشاء الاشتراك');
    }
  };

  const handleAction = async (sub, action) => {
    try {
      if (action === 'cancel') {
        const reason = window.prompt(
          isRTL ? 'أدخل سبب إلغاء العقد/الاشتراك (إلزامي للأرشفة):' : 'Enter cancellation reason:'
        );
        if (!reason || !reason.trim()) return;

        if (isOffline) {
          saveDemo(subs.map((s) => (s.id === sub.id ? { ...s, status: 'cancelled', cancel_reason: reason } : s)));
          return;
        }
        await api.post(`/subscriptions/${sub.id}/cancel`, { reason });
      } else if (action === 'renew') {
        const nextEnd = computeEndDate(sub.end_date, 30);
        if (isOffline) {
          saveDemo(subs.map((s) => (s.id === sub.id ? { ...s, status: 'active', end_date: nextEnd } : s)));
          return;
        }
        await api.post(`/subscriptions/${sub.id}/renew`);
      } else {
        const nextStatus = action === 'suspend' ? 'suspended' : 'active';
        if (isOffline) {
          saveDemo(subs.map((s) => (s.id === sub.id ? { ...s, status: nextStatus } : s)));
          return;
        }
        await api.post(`/subscriptions/${sub.id}/${action}`);
      }
      await loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر تنفيذ الإجراء');
    }
  };

  const filteredSubs = subs.filter((s) => filterStatus === 'all' || s.status === filterStatus);
  const selectedPkg = PACKAGES[Number(form.package_index)];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{isRTL ? 'العقود والاشتراكات' : 'Contracts & Subscriptions'}</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL ? 'إدارة عقود الاحتضان، حساب تواريخ الانتهاء والتجديد تلقائياً، وأرشفة العقود الملغاة' : 'Manage incubation contracts, auto-calculate expiry & renewals, and archive cancelled records'}
          </p>
        </div>

        <button
          onClick={() => {
            setForm({ customer_id: customers[0]?.id || '', package_index: 0, start_date: new Date().toISOString().slice(0, 10) });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isRTL ? 'عقد / اشتراك جديد' : 'New Subscription'}</span>
        </button>
      </div>

      {/* فلتر الحالة (بما في ذلك الأرشيف) */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: isRTL ? `الكل (${subs.length})` : `All (${subs.length})` },
          { key: 'active', label: isRTL ? 'النشطة' : 'Active' },
          { key: 'suspended', label: isRTL ? 'المعلقة مؤقتاً' : 'Suspended' },
          { key: 'cancelled', label: isRTL ? 'الأرشيف (الملغاة)' : 'Archive (Cancelled)' },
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
              {filteredSubs.map((s) => {
                const daysLeft = getDaysRemaining(s.end_date);
                return (
                  <tr key={s.id}>
                    <td className="py-4 px-5 font-bold">{s.customer_name || s.customer?.name}</td>
                    <td className="py-4 px-5 text-xs font-semibold">{s.package_name}</td>
                    <td className="py-4 px-5 font-extrabold text-brand-600 dark:text-brand-400">
                      {Number(s.price || 0).toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
                    </td>
                    <td className="py-4 px-5 text-xs">
                      <p dir="ltr" className="text-zinc-600 dark:text-zinc-300">
                        {s.start_date} ➔ {s.end_date}
                      </p>
                      {s.status === 'active' && (
                        <span className={`font-bold ${daysLeft <= 7 ? 'text-amber-500' : 'text-emerald-600'}`}>
                          {daysLeft > 0
                            ? isRTL ? `متبقي ${daysLeft} يوم` : `${daysLeft} days left`
                            : isRTL ? 'منتهي الصلاحية' : 'Expired'}
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          s.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : s.status === 'suspended'
                            ? 'bg-amber-500/10 text-amber-600'
                            : 'bg-red-500/10 text-red-600'
                        }`}
                      >
                        {s.status === 'active'
                          ? isRTL ? 'نشط' : 'Active'
                          : s.status === 'suspended'
                          ? isRTL ? 'معلّق' : 'Suspended'
                          : isRTL ? 'ملغي (مؤرشف)' : 'Cancelled'}
                      </span>
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex items-center justify-center gap-1.5">
                        {s.status !== 'cancelled' && (
                          <button
                            onClick={() => handleAction(s, 'renew')}
                            title={isRTL ? 'تجديد الاشتراك (+30 يوم)' : 'Renew'}
                            className="p-2 rounded-lg text-sky-600 hover:bg-sky-500/10 cursor-pointer"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        )}
                        {s.status === 'active' && (
                          <button
                            onClick={() => handleAction(s, 'suspend')}
                            title={isRTL ? 'تعليق مؤقت' : 'Suspend'}
                            className="p-2 rounded-lg text-amber-600 hover:bg-amber-500/10 cursor-pointer"
                          >
                            <PauseCircle className="w-4 h-4" />
                          </button>
                        )}
                        {s.status === 'suspended' && (
                          <button
                            onClick={() => handleAction(s, 'reactivate')}
                            title={isRTL ? 'استئناف الاشتراك' : 'Reactivate'}
                            className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
                          >
                            <PlayCircle className="w-4 h-4" />
                          </button>
                        )}
                        {s.status !== 'cancelled' && (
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
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* نافذة عقد/اشتراك جديد */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <FileSignature className="w-5 h-5 text-brand-500" />
                <span>{isRTL ? 'إنشاء عقد اشتراك جديد' : 'New Subscription Contract'}</span>
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'العميل *' : 'Customer *'}</label>
                <select
                  required
                  value={form.customer_id}
                  onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                >
                  <option value="">{isRTL ? '-- اختر العميل --' : '-- Select Customer --'}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'الباقة *' : 'Package *'}</label>
                <select
                  value={form.package_index}
                  onChange={(e) => setForm({ ...form, package_index: Number(e.target.value) })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                >
                  {PACKAGES.map((p, idx) => (
                    <option key={idx} value={idx}>
                      {p.name} — ({p.price.toLocaleString()} ر.ي)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'تاريخ بدء العقد *' : 'Start Date *'}</label>
                <input
                  type="date"
                  required
                  value={form.start_date}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                />
              </div>

              {/* ملخص حسابي تلقائي */}
              <div className="p-3.5 rounded-xl bg-brand-500/10 border border-brand-500/30 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {isRTL ? 'تاريخ الانتهاء المحسوب تلقائياً:' : 'Auto End Date:'}
                  </span>
                  <span className="font-bold" dir="ltr">{computeEndDate(form.start_date, selectedPkg.days)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400">{isRTL ? 'قيمة العقد:' : 'Total Price:'}</span>
                  <span className="font-extrabold text-brand-700 dark:text-brand-300">
                    {selectedPkg.price.toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer">{isRTL ? 'إلغاء' : 'Cancel'}</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer">{isRTL ? 'اعتماد العقد' : 'Create Contract'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}