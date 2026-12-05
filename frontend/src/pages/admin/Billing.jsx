import { useEffect, useState } from 'react';
import {
  Receipt,
  Plus,
  Banknote,
  Ban,
  TrendingUp,
  TrendingDown,
  Wallet,
  X,
} from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const getCustomerDisplayName = (c) =>
  c?.full_name || c?.company_name || c?.name || c?.contact_person || `#${c?.id || ''}`;

const normalizeStatus = (st) => String(st || '').toUpperCase();

export default function Billing() {
  const { isRTL } = useLanguage();
  const [activeTab, setActiveTab] = useState('invoices');
  const [invoices, setInvoices] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // نافذة إصدار فاتورة
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [invForm, setInvForm] = useState({
    customer_id: '',
    description: '',
    quantity: 1,
    unit_price: '',
    due_date: '',
    notes: '',
  });

  // نافذة تسجيل دفعة مالية لفاتورة
  const [payModalInv, setPayModalInv] = useState(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    payment_method: 'CASH',
    payment_type: 'PAYMENT',
    reference_no: '',
    notes: '',
  });

  // نافذة تسجيل مصروف
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    category_id: '',
    expense_date: new Date().toISOString().slice(0, 10),
    description: '',
    amount: '',
    payment_method: 'CASH',
    reference_no: '',
  });

  const loadFinance = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [invRes, expRes, custRes, catRes] = await Promise.all([
        api.get('/invoices'),
        api.get('/expenses'),
        api.get('/customers'),
        api.get('/expense-categories').catch(() => ({ data: { data: [] } })),
      ]);

      const invList = invRes.data?.data ?? invRes.data ?? [];
      const expList = expRes.data?.data ?? expRes.data ?? [];
      const custList = custRes.data?.data ?? custRes.data ?? [];
      const catList = catRes.data?.data ?? catRes.data ?? [];

      setInvoices(Array.isArray(invList) ? invList : []);
      setExpenses(Array.isArray(expList) ? expList : []);
      setCustomers(Array.isArray(custList) ? custList : []);
      setCategories(Array.isArray(catList) ? catList : []);
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          (isRTL ? 'تعذر جلب البيانات المالية من الخادم' : 'Failed to load financial data')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFinance();
  }, []);

  const getInvoiceTotal = (inv) =>
    Number(inv.total_amount ?? inv.total ?? inv.grand_total ?? 0);

  const getInvoicePaid = (inv) =>
    Number(inv.paid_amount ?? inv.amount_paid ?? 0);

  const totalCollected = invoices
    .filter((i) => normalizeStatus(i.status) !== 'VOID')
    .reduce((sum, i) => sum + getInvoicePaid(i), 0);

  const totalExpenses = expenses
    .filter((e) => normalizeStatus(e.status) !== 'VOID')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const netBalance = totalCollected - totalExpenses;

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    if (!invForm.customer_id) {
      alert(isRTL ? 'يرجى اختيار العميل' : 'Please select a customer');
      return;
    }

    try {
      const qty = Math.max(0.01, Number(invForm.quantity || 1));
      const unitPrice = Math.max(0, Number(invForm.unit_price || 0));

      await api.post('/invoices', {
        customer_id: Number(invForm.customer_id),
        due_date: invForm.due_date || undefined,
        notes: invForm.notes || undefined,
        items: [
          {
            description: invForm.description.trim(),
            quantity: qty,
            unit_price: unitPrice,
          },
        ],
      });

      await loadFinance();
      setInvModalOpen(false);
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'تعذر إصدار الفاتورة');
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payModalInv || Number(payForm.amount) <= 0) return;

    const total = getInvoiceTotal(payModalInv);
    const paid = getInvoicePaid(payModalInv);
    const remaining = Math.max(0, total - paid);

    if (payForm.payment_type === 'PAYMENT' && Number(payForm.amount) > remaining) {
      alert(
        isRTL
          ? `المبلغ المدخل أكبر من المتبقي (${remaining.toLocaleString()} ر.ي)`
          : 'Amount exceeds remaining balance'
      );
      return;
    }

    try {
      await api.post(`/invoices/${payModalInv.id}/payments`, {
        invoice_id: Number(payModalInv.id),
        payment_type: payForm.payment_type,
        amount: Number(payForm.amount),
        payment_method: payForm.payment_method,
        reference_no: payForm.reference_no.trim() || undefined,
        notes: payForm.notes.trim() || undefined,
      });

      await loadFinance();
      setPayModalInv(null);
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'تعذر تسجيل الدفعة');
    }
  };

  const handleVoidInvoice = async (inv) => {
    const reason = window.prompt(
      isRTL
        ? 'قواعد الرقابة المالية: لا تُحذف الفاتورة نهائياً. اكتب سبب الإبطال (3 أحرف على الأقل):'
        : 'Enter void reason (min 3 chars):'
    );
    if (!reason || reason.trim().length < 3) return;

    try {
      await api.post(`/invoices/${inv.id}/void`, { reason: reason.trim() });
      await loadFinance();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر إبطال الفاتورة');
    }
  };

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    if (!expForm.category_id) {
      alert(isRTL ? 'يرجى اختيار تصنيف المصروف' : 'Please select an expense category');
      return;
    }

    try {
      await api.post('/expenses', {
        category_id: Number(expForm.category_id),
        expense_date: expForm.expense_date,
        amount: Number(expForm.amount),
        description: expForm.description.trim(),
        payment_method: expForm.payment_method,
        reference_no: expForm.reference_no.trim() || undefined,
      });

      await loadFinance();
      setExpModalOpen(false);
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'تعذر تسجيل المصروف');
    }
  };

  const handleVoidExpense = async (exp) => {
    const reason = window.prompt(
      isRTL
        ? 'اكتب سبب إبطال المصروف للأرشفة (3 أحرف على الأقل):'
        : 'Enter void reason (min 3 chars):'
    );
    if (!reason || reason.trim().length < 3) return;

    try {
      await api.post(`/expenses/${exp.id}/void`, { reason: reason.trim() });
      await loadFinance();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر إبطال المصروف');
    }
  };

  const renderInvoiceStatus = (status) => {
    const st = normalizeStatus(status);
    if (st === 'PAID') {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600">
          {isRTL ? 'مدفوعة' : 'Paid'}
        </span>
      );
    }
    if (st === 'PARTIAL' || st === 'PARTIALLY_PAID') {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600">
          {isRTL ? 'مدفوعة جزئياً' : 'Partial'}
        </span>
      );
    }
    if (st === 'VOID') {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-zinc-500/15 text-zinc-500">
          {isRTL ? 'مُبطلة (مؤرشفة)' : 'Void'}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600">
        {isRTL ? 'غير مدفوعة' : 'Unpaid'}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {isRTL ? 'الفواتير والمدفوعات والمصروفات' : 'Invoices, Payments & Expenses'}
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL
              ? 'حساب الإيرادات والمصروفات وصافي الرصيد تلقائياً مع تطبيق قواعد منع الحذف المحاسبي'
              : 'Auto-calculated revenue, expenses, and net balance with strict void-only audit rules'}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              setExpForm({
                category_id: categories[0]?.id ? String(categories[0].id) : '',
                expense_date: new Date().toISOString().slice(0, 10),
                description: '',
                amount: '',
                payment_method: 'CASH',
                reference_no: '',
              });
              setExpModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-brand-500 text-sm font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isRTL ? 'تسجيل مصروف' : 'Add Expense'}</span>
          </button>

          <button
            onClick={() => {
              setInvForm({
                customer_id: customers[0]?.id ? String(customers[0].id) : '',
                description: '',
                quantity: 1,
                unit_price: '',
                due_date: '',
                notes: '',
              });
              setInvModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isRTL ? 'إصدار فاتورة' : 'New Invoice'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-hub-card p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-zinc-500">
              {isRTL ? 'إجمالي الإيرادات المحصّلة' : 'Total Collected Revenue'}
            </p>
            <p className="text-xl font-extrabold text-emerald-600 mt-1">
              {totalCollected.toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
            </p>
          </div>
          <TrendingUp className="w-8 h-8 text-emerald-500/40" />
        </div>

        <div className="bg-white dark:bg-hub-card p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-zinc-500">
              {isRTL ? 'إجمالي المصروفات المعتمدة' : 'Total Approved Expenses'}
            </p>
            <p className="text-xl font-extrabold text-rose-600 mt-1">
              {totalExpenses.toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
            </p>
          </div>
          <TrendingDown className="w-8 h-8 text-rose-500/40" />
        </div>

        <div className="bg-white dark:bg-hub-card p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-zinc-500">
              {isRTL ? 'صافي الرصيد التشغيلي' : 'Net Operating Balance'}
            </p>
            <p className="text-xl font-extrabold text-brand-600 dark:text-brand-400 mt-1">
              {netBalance.toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
            </p>
          </div>
          <Wallet className="w-8 h-8 text-brand-500/40" />
        </div>
      </div>

      <div className="flex gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2">
        <button
          onClick={() => setActiveTab('invoices')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer ${
            activeTab === 'invoices' ? 'bg-brand-500 text-zinc-950' : 'text-zinc-500'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>{isRTL ? `الفواتير والتحصيل (${invoices.length})` : `Invoices (${invoices.length})`}</span>
        </button>

        <button
          onClick={() => setActiveTab('expenses')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer ${
            activeTab === 'expenses' ? 'bg-brand-500 text-zinc-950' : 'text-zinc-500'
          }`}
        >
          <Banknote className="w-4 h-4" />
          <span>{isRTL ? `المصروفات التشغيلية (${expenses.length})` : `Expenses (${expenses.length})`}</span>
        </button>
      </div>

      {activeTab === 'invoices' ? (
        <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 text-xs font-bold text-zinc-500">
                  <th className="py-3.5 px-5">#</th>
                  <th className="py-3.5 px-5">{isRTL ? 'العميل' : 'Customer'}</th>
                  <th className="py-3.5 px-5">{isRTL ? 'البيان' : 'Description'}</th>
                  <th className="py-3.5 px-5">{isRTL ? 'الإجمالي' : 'Total'}</th>
                  <th className="py-3.5 px-5">{isRTL ? 'المدفوع / المتبقي' : 'Paid / Remaining'}</th>
                  <th className="py-3.5 px-5">{isRTL ? 'الحالة' : 'Status'}</th>
                  <th className="py-3.5 px-5 text-center">{isRTL ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-zinc-500">
                      {isRTL ? 'جاري التحميل...' : 'Loading...'}
                    </td>
                  </tr>
                ) : invoices.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-zinc-500">
                      {isRTL ? 'لا توجد فواتير مسجلة حالياً' : 'No invoices found'}
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => {
                    const total = getInvoiceTotal(inv);
                    const paid = getInvoicePaid(inv);
                    const remaining = Math.max(0, total - paid);
                    const st = normalizeStatus(inv.status);
                    const firstItemDesc = Array.isArray(inv.items) && inv.items[0]?.description;

                    return (
                      <tr key={inv.id} className={st === 'VOID' ? 'opacity-55' : ''}>
                        <td className="py-4 px-5 font-bold">#{inv.invoice_number || inv.id}</td>
                        <td className="py-4 px-5 font-bold">
                          {inv.customer_name || getCustomerDisplayName(inv.customer)}
                        </td>
                        <td className="py-4 px-5 text-xs">
                          {inv.description || firstItemDesc || inv.notes || '—'}
                        </td>
                        <td className="py-4 px-5 font-extrabold">{total.toLocaleString()}</td>
                        <td className="py-4 px-5 text-xs">
                          <span className="text-emerald-600 font-bold">{paid.toLocaleString()}</span>
                          {' / '}
                          <span className="text-rose-600 font-bold">{remaining.toLocaleString()}</span>
                        </td>
                        <td className="py-4 px-5">{renderInvoiceStatus(inv.status)}</td>
                        <td className="py-4 px-5">
                          <div className="flex items-center justify-center gap-2">
                            {st !== 'PAID' && st !== 'VOID' && (
                              <button
                                onClick={() => {
                                  setPayModalInv(inv);
                                  setPayForm({
                                    amount: remaining > 0 ? String(remaining) : '',
                                    payment_method: 'CASH',
                                    payment_type: 'PAYMENT',
                                    reference_no: '',
                                    notes: '',
                                  });
                                }}
                                title={isRTL ? 'تسجيل دفعة مالية' : 'Record Payment'}
                                className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
                              >
                                <Banknote className="w-4 h-4" />
                              </button>
                            )}
                            {st !== 'VOID' && (
                              <button
                                onClick={() => handleVoidInvoice(inv)}
                                title={isRTL ? 'إبطال الفاتورة مع ذكر السبب' : 'Void Invoice'}
                                className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                              >
                                <Ban className="w-4 h-4" />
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
      ) : (
        <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
          <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 text-xs font-bold text-zinc-500">
                <th className="py-3.5 px-5">{isRTL ? 'البند' : 'Category'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'التفاصيل' : 'Description'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'المبلغ' : 'Amount'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'التاريخ' : 'Date'}</th>
                <th className="py-3.5 px-5 text-center">{isRTL ? 'إبطال' : 'Void'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
              {expenses.map((exp) => {
                const st = normalizeStatus(exp.status);
                return (
                  <tr key={exp.id} className={st === 'VOID' ? 'opacity-50' : ''}>
                    <td className="py-4 px-5 font-bold">
                      {exp.category?.name || exp.category_name || exp.category || '—'}
                    </td>
                    <td className="py-4 px-5 text-xs">{exp.description}</td>
                    <td className="py-4 px-5 font-extrabold text-rose-600">
                      {Number(exp.amount || 0).toLocaleString()}
                    </td>
                    <td className="py-4 px-5 text-xs">{exp.expense_date}</td>
                    <td className="py-4 px-5 text-center">
                      {st !== 'VOID' && (
                        <button
                          onClick={() => handleVoidExpense(exp)}
                          className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Ban className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {invModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold">
                {isRTL ? 'إصدار فاتورة جديدة' : 'Issue New Invoice'}
              </h2>
              <button onClick={() => setInvModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateInvoice} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'العميل *' : 'Customer *'}
                </label>
                <select
                  required
                  value={invForm.customer_id}
                  onChange={(e) => setInvForm({ ...invForm, customer_id: e.target.value })}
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
                  {isRTL ? 'البيان / الخدمة *' : 'Item Description *'}
                </label>
                <input
                  type="text"
                  required
                  value={invForm.description}
                  onChange={(e) => setInvForm({ ...invForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'الكمية' : 'Quantity'}
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    value={invForm.quantity}
                    onChange={(e) => setInvForm({ ...invForm, quantity: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'سعر الوحدة (ر.ي) *' : 'Unit Price *'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={invForm.unit_price}
                    onChange={(e) => setInvForm({ ...invForm, unit_price: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'تاريخ الاستحقاق' : 'Due Date'}
                </label>
                <input
                  type="date"
                  value={invForm.due_date}
                  onChange={(e) => setInvForm({ ...invForm, due_date: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInvModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer"
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer"
                >
                  {isRTL ? 'إصدار الفاتورة' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payModalInv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <h3 className="text-lg font-bold mb-1">
              {isRTL
                ? `تسجيل دفعة للفاتورة #${payModalInv.invoice_number || payModalInv.id}`
                : `Record Payment #${payModalInv.invoice_number || payModalInv.id}`}
            </h3>
            <p className="text-xs text-zinc-500 mb-4">
              {payModalInv.customer_name || getCustomerDisplayName(payModalInv.customer)}
            </p>
            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'طريقة الدفع *' : 'Payment Method *'}
                </label>
                <select
                  value={payForm.payment_method}
                  onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                >
                  <option value="CASH">{isRTL ? 'نقداً' : 'Cash'}</option>
                  <option value="BANK_TRANSFER">{isRTL ? 'تحويل بنكي' : 'Bank Transfer'}</option>
                  <option value="OTHER">{isRTL ? 'أخرى' : 'Other'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'المبلغ المدفوع (ر.ي) *' : 'Payment Amount *'}
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPayModalInv(null)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer"
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer"
                >
                  {isRTL ? 'تأكيد السداد' : 'Submit Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {expModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <h3 className="text-lg font-bold mb-4">
              {isRTL ? 'تسجيل مصروف تشغيلي جديد' : 'Record New Expense'}
            </h3>
            <form onSubmit={handleCreateExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'تصنيف المصروف *' : 'Expense Category *'}
                </label>
                <select
                  required
                  value={expForm.category_id}
                  onChange={(e) => setExpForm({ ...expForm, category_id: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                >
                  <option value="">{isRTL ? '-- اختر التصنيف --' : '-- Select Category --'}</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'تاريخ المصروف *' : 'Expense Date *'}
                </label>
                <input
                  type="date"
                  required
                  value={expForm.expense_date}
                  onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'البيان *' : 'Description *'}
                </label>
                <input
                  type="text"
                  required
                  value={expForm.description}
                  onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'المبلغ (ر.ي) *' : 'Amount *'}
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={expForm.amount}
                  onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setExpModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer"
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer"
                >
                  {isRTL ? 'حفظ المصروف' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}