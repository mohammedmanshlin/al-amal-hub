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

const INITIAL_INVOICES = [
  { id: 1001, customer_name: 'شركة سمارت تك للحلول الرقمية', description: 'اشتراك مكتب خاص — ديسمبر 2026', total_amount: 120000, paid_amount: 120000, status: 'paid', due_date: '2026-12-05' },
  { id: 1002, customer_name: 'سارة علي الحميري', description: 'حجز مساحة عمل مشتركة + قاعة اجتماعات', total_amount: 76000, paid_amount: 30000, status: 'partial', due_date: '2026-12-10' },
];

const INITIAL_EXPENSES = [
  { id: 501, category: 'كهرباء وطاقة شمسية', description: 'صيانة بطاريات ومولد فرع صنعاء', amount: 45000, status: 'approved', expense_date: '2026-12-02' },
  { id: 502, category: 'ضيافة ونظافة', description: 'مستلزمات ضيافة قاعات التدريب', amount: 18000, status: 'approved', expense_date: '2026-12-04' },
];

export default function Billing() {
  const { isRTL } = useLanguage();
  const [activeTab, setActiveTab] = useState('invoices');
  const [invoices, setInvoices] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [isOffline, setIsOffline] = useState(false);

  // نافذة إصدار فاتورة
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [invForm, setInvForm] = useState({ customer_name: '', description: '', total_amount: 0, due_date: '' });

  // نافذة تسجيل دفعة مالية لفاتورة
  const [payModalInv, setPayModalInv] = useState(null);
  const [payAmount, setPayAmount] = useState(0);

  // نافذة تسجيل مصروف
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [expForm, setExpForm] = useState({ category: 'تشغيل وصيانة', description: '', amount: 0 });

  const loadFinance = async () => {
    try {
      const [invRes, expRes, custRes] = await Promise.all([
        api.get('/invoices'),
        api.get('/expenses'),
        api.get('/customers'),
      ]);
      setInvoices(invRes.data?.data || invRes.data || []);
      setExpenses(expRes.data?.data || expRes.data || []);
      setCustomers(custRes.data?.data || custRes.data || []);
      setIsOffline(false);
    } catch {
      const savedInv = JSON.parse(localStorage.getItem('alamal_demo_invoices') || 'null');
      const savedExp = JSON.parse(localStorage.getItem('alamal_demo_expenses') || 'null');
      const savedCust = JSON.parse(localStorage.getItem('alamal_demo_customers') || '[]');

      if (savedInv) setInvoices(savedInv);
      else {
        setInvoices(INITIAL_INVOICES);
        localStorage.setItem('alamal_demo_invoices', JSON.stringify(INITIAL_INVOICES));
      }

      if (savedExp) setExpenses(savedExp);
      else {
        setExpenses(INITIAL_EXPENSES);
        localStorage.setItem('alamal_demo_expenses', JSON.stringify(INITIAL_EXPENSES));
      }

      setCustomers(savedCust);
      setIsOffline(true);
    }
  };

  useEffect(() => {
    loadFinance();
  }, []);

  const saveDemoInv = (list) => {
    setInvoices(list);
    localStorage.setItem('alamal_demo_invoices', JSON.stringify(list));
  };

  const saveDemoExp = (list) => {
    setExpenses(list);
    localStorage.setItem('alamal_demo_expenses', JSON.stringify(list));
  };

  // حسابات مالية فورية (الإيرادات المحصلة، المصروفات المعتمدة، صافي الربح)
  const totalCollected = invoices
    .filter((i) => i.status !== 'void')
    .reduce((sum, i) => sum + Number(i.paid_amount || 0), 0);

  const totalExpenses = expenses
    .filter((e) => e.status !== 'void')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const netBalance = totalCollected - totalExpenses;

  // إصدار فاتورة جديدة
  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    try {
      if (isOffline) {
        const newInv = {
          id: Math.floor(1000 + Math.random() * 9000),
          ...invForm,
          total_amount: Number(invForm.total_amount),
          paid_amount: 0,
          status: 'unpaid',
        };
        saveDemoInv([newInv, ...invoices]);
        setInvModalOpen(false);
        return;
      }
      await api.post('/invoices', invForm);
      await loadFinance();
      setInvModalOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر إصدار الفاتورة');
    }
  };

  // تسجيل دفعة مالية وحساب المتبقي وتحديث حالة الفاتورة تلقائياً
  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payModalInv || Number(payAmount) <= 0) return;

    const remaining = Number(payModalInv.total_amount) - Number(payModalInv.paid_amount || 0);
    if (Number(payAmount) > remaining) {
      alert(isRTL ? `المبلغ المدخل أكبر من المتبقي (${remaining.toLocaleString()} ر.ي)` : 'Amount exceeds remaining balance');
      return;
    }

    try {
      if (isOffline) {
        const updated = invoices.map((inv) => {
          if (inv.id !== payModalInv.id) return inv;
          const newPaid = Number(inv.paid_amount || 0) + Number(payAmount);
          const newStatus = newPaid >= Number(inv.total_amount) ? 'paid' : 'partial';
          return { ...inv, paid_amount: newPaid, status: newStatus };
        });
        saveDemoInv(updated);
        setPayModalInv(null);
        return;
      }
      await api.post(`/invoices/${payModalInv.id}/payments`, { amount: Number(payAmount) });
      await loadFinance();
      setPayModalInv(null);
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر تسجيل الدفعة');
    }
  };

  // قاعدة مالية: منع الحذف النهائي واستبداله بالإبطال (Void) مع سبب إلزامي
  const handleVoidInvoice = async (inv) => {
    const reason = window.prompt(
      isRTL ? 'قواعد الرقابة المالية: لا تُحذف الفاتورة نهائياً. اكتب سبب الإبطال للأرشفة:' : 'Enter void reason (required):'
    );
    if (!reason || !reason.trim()) return;

    try {
      if (isOffline) {
        saveDemoInv(invoices.map((i) => (i.id === inv.id ? { ...i, status: 'void', void_reason: reason } : i)));
        return;
      }
      await api.post(`/invoices/${inv.id}/void`, { reason });
      await loadFinance();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر إبطال الفاتورة');
    }
  };

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    try {
      if (isOffline) {
        saveDemoExp([
          {
            id: Date.now(),
            ...expForm,
            amount: Number(expForm.amount),
            status: 'approved',
            expense_date: new Date().toISOString().slice(0, 10),
          },
          ...expenses,
        ]);
        setExpModalOpen(false);
        return;
      }
      await api.post('/expenses', expForm);
      await loadFinance();
      setExpModalOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر تسجيل المصروف');
    }
  };

  const handleVoidExpense = async (exp) => {
    const reason = window.prompt(isRTL ? 'اكتب سبب إبطال المصروف للأرشفة:' : 'Enter void reason:');
    if (!reason || !reason.trim()) return;
    try {
      if (isOffline) {
        saveDemoExp(expenses.map((x) => (x.id === exp.id ? { ...x, status: 'void', void_reason: reason } : x)));
        return;
      }
      await api.post(`/expenses/${exp.id}/void`, { reason });
      await loadFinance();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر إبطال المصروف');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{isRTL ? 'الفواتير والمدفوعات والمصروفات' : 'Invoices, Payments & Expenses'}</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL ? 'حساب الإيرادات والمصروفات وصافي الرصيد تلقائياً مع تطبيق قواعد منع الحذف المحاسبي' : 'Auto-calculated revenue, expenses, and net balance with strict void-only audit rules'}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              setExpForm({ category: 'تشغيل وصيانة', description: '', amount: 0 });
              setExpModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-brand-500 text-sm font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isRTL ? 'تسجيل مصروف' : 'Add Expense'}</span>
          </button>
          <button
            onClick={() => {
              setInvForm({ customer_name: customers[0]?.name || '', description: '', total_amount: 0, due_date: '' });
              setInvModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isRTL ? 'إصدار فاتورة' : 'New Invoice'}</span>
          </button>
        </div>
      </div>

      {/* ملخص مالي محسوب لحظياً */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-hub-card p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-zinc-500">{isRTL ? 'إجمالي الإيرادات المحصّلة' : 'Total Collected Revenue'}</p>
            <p className="text-xl font-extrabold text-emerald-600 mt-1">{totalCollected.toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}</p>
          </div>
          <TrendingUp className="w-8 h-8 text-emerald-500/40" />
        </div>

        <div className="bg-white dark:bg-hub-card p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-zinc-500">{isRTL ? 'إجمالي المصروفات المعتمدة' : 'Total Approved Expenses'}</p>
            <p className="text-xl font-extrabold text-rose-600 mt-1">{totalExpenses.toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}</p>
          </div>
          <TrendingDown className="w-8 h-8 text-rose-500/40" />
        </div>

        <div className="bg-white dark:bg-hub-card p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-zinc-500">{isRTL ? 'صافي الرصيد التشغيلي' : 'Net Operating Balance'}</p>
            <p className="text-xl font-extrabold text-brand-600 dark:text-brand-400 mt-1">{netBalance.toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}</p>
          </div>
          <Wallet className="w-8 h-8 text-brand-500/40" />
        </div>
      </div>

      {/* التبويبات */}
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
                {invoices.map((inv) => {
                  const remaining = Number(inv.total_amount) - Number(inv.paid_amount || 0);
                  return (
                    <tr key={inv.id} className={inv.status === 'void' ? 'opacity-55' : ''}>
                      <td className="py-4 px-5 font-bold">#{inv.id}</td>
                      <td className="py-4 px-5 font-bold">{inv.customer_name || inv.customer?.name}</td>
                      <td className="py-4 px-5 text-xs">{inv.description}</td>
                      <td className="py-4 px-5 font-extrabold">{Number(inv.total_amount).toLocaleString()}</td>
                      <td className="py-4 px-5 text-xs">
                        <span className="text-emerald-600 font-bold">{Number(inv.paid_amount || 0).toLocaleString()}</span>
                        {' / '}
                        <span className="text-rose-600 font-bold">{remaining.toLocaleString()}</span>
                      </td>
                      <td className="py-4 px-5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            inv.status === 'paid'
                              ? 'bg-emerald-500/10 text-emerald-600'
                              : inv.status === 'partial'
                              ? 'bg-amber-500/10 text-amber-600'
                              : inv.status === 'void'
                              ? 'bg-zinc-500/15 text-zinc-500'
                              : 'bg-rose-500/10 text-rose-600'
                          }`}
                        >
                          {inv.status === 'paid'
                            ? isRTL ? 'مدفوعة' : 'Paid'
                            : inv.status === 'partial'
                            ? isRTL ? 'مدفوعة جزئياً' : 'Partial'
                            : inv.status === 'void'
                            ? isRTL ? 'مُبطلة (مؤرشفة)' : 'Void'
                            : isRTL ? 'غير مدفوعة' : 'Unpaid'}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-center gap-2">
                          {inv.status !== 'paid' && inv.status !== 'void' && (
                            <button
                              onClick={() => {
                                setPayModalInv(inv);
                                setPayAmount(remaining);
                              }}
                              title={isRTL ? 'تسجيل دفعة مالية' : 'Record Payment'}
                              className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
                            >
                              <Banknote className="w-4 h-4" />
                            </button>
                          )}
                          {inv.status !== 'void' && (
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
                })}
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
              {expenses.map((exp) => (
                <tr key={exp.id} className={exp.status === 'void' ? 'opacity-50' : ''}>
                  <td className="py-4 px-5 font-bold">{exp.category}</td>
                  <td className="py-4 px-5 text-xs">{exp.description}</td>
                  <td className="py-4 px-5 font-extrabold text-rose-600">{Number(exp.amount).toLocaleString()}</td>
                  <td className="py-4 px-5 text-xs">{exp.expense_date}</td>
                  <td className="py-4 px-5 text-center">
                    {exp.status !== 'void' && (
                      <button onClick={() => handleVoidExpense(exp)} className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer">
                        <Ban className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* نافذة إصدار فاتورة */}
      {invModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold">{isRTL ? 'إصدار فاتورة جديدة' : 'Issue New Invoice'}</h2>
              <button onClick={() => setInvModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateInvoice} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'العميل *' : 'Customer *'}</label>
                <input type="text" required value={invForm.customer_name} onChange={(e) => setInvForm({ ...invForm, customer_name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'البيان / الخدمة *' : 'Description *'}</label>
                <input type="text" required value={invForm.description} onChange={(e) => setInvForm({ ...invForm, description: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'المبلغ الإجمالي (ر.ي) *' : 'Total Amount *'}</label>
                <input type="number" min="1" required value={invForm.total_amount} onChange={(e) => setInvForm({ ...invForm, total_amount: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setInvModalOpen(false)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer">{isRTL ? 'إلغاء' : 'Cancel'}</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer">{isRTL ? 'إصدار الفاتورة' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نافذة تسجيل دفعة */}
      {payModalInv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <h3 className="text-lg font-bold mb-1">{isRTL ? `تسجيل دفعة للفاتورة #${payModalInv.id}` : `Record Payment #${payModalInv.id}`}</h3>
            <p className="text-xs text-zinc-500 mb-4">{payModalInv.customer_name}</p>
            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'المبلغ المدفوع (ر.ي)' : 'Payment Amount'}</label>
                <input type="number" min="1" required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPayModalInv(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer">{isRTL ? 'إلغاء' : 'Cancel'}</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer">{isRTL ? 'تأكيد السداد' : 'Submit Payment'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نافذة تسجيل مصروف */}
      {expModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <h3 className="text-lg font-bold mb-4">{isRTL ? 'تسجيل مصروف تشغيلي جديد' : 'Record New Expense'}</h3>
            <form onSubmit={handleCreateExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'تصنيف المصروف' : 'Category'}</label>
                <input type="text" required value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'البيان *' : 'Description *'}</label>
                <input type="text" required value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'المبلغ (ر.ي) *' : 'Amount *'}</label>
                <input type="number" min="1" required value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setExpModalOpen(false)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer">{isRTL ? 'إلغاء' : 'Cancel'}</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer">{isRTL ? 'حفظ المصروف' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}