import { useEffect, useState } from 'react';
import { BarChart3, Printer, Building2, Wallet, AlertCircle } from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

export default function Reports() {
  const { isRTL } = useLanguage();
  const [summary, setSummary] = useState({
    totalInvoiced: 0,
    totalPaid: 0,
    totalReceivables: 0,
    totalExpenses: 0,
    activeBookings: 0,
    totalSpaces: 0,
  });

  useEffect(() => {
    const computeReports = async () => {
      try {
        const [revRes, occRes] = await Promise.all([
          api.get('/reports/revenue'),
          api.get('/reports/occupancy'),
        ]);
        if (revRes.data?.data) {
          setSummary((prev) => ({ ...prev, ...revRes.data.data, ...occRes.data?.data }));
          return;
        }
      } catch {
        // احتساب التقارير مباشرة من البيانات المحلية المخزنة
        const invoices = JSON.parse(localStorage.getItem('alamal_demo_invoices') || '[]').filter((i) => i.status !== 'void');
        const expenses = JSON.parse(localStorage.getItem('alamal_demo_expenses') || '[]').filter((e) => e.status !== 'void');
        const bookings = JSON.parse(localStorage.getItem('alamal_demo_bookings') || '[]').filter((b) => b.status !== 'cancelled');
        const spaces = JSON.parse(localStorage.getItem('alamal_demo_spaces') || '[]');

        const totalInvoiced = invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0);
        const totalPaid = invoices.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
        const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);

        setSummary({
          totalInvoiced,
          totalPaid,
          totalReceivables: Math.max(0, totalInvoiced - totalPaid),
          totalExpenses,
          activeBookings: bookings.length,
          totalSpaces: spaces.length,
        });
      }
    };
    computeReports();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{isRTL ? 'التقارير المالية والتشغيلية' : 'Financial & Operational Reports'}</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL ? 'تقارير مجمعة فورية للإيرادات، الذمم المدينة، المصروفات، ونسب الإشغال' : 'Real-time aggregated reports for revenue, receivables, expenses, and occupancy'}
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>{isRTL ? 'طباعة / تصدير PDF' : 'Print / Export PDF'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* التقرير المالي */}
        <div className="bg-white dark:bg-hub-card p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400 font-bold">
            <Wallet className="w-5 h-5" />
            <h2>{isRTL ? 'ملخص الإيرادات والمصروفات' : 'Revenue & Expense Summary'}</h2>
          </div>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-500">{isRTL ? 'إجمالي الفواتير المصدرة:' : 'Total Invoiced:'}</span>
              <span className="font-bold">{summary.totalInvoiced.toLocaleString()} ر.ي</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">{isRTL ? 'المحصّل الفعلي:' : 'Collected:'}</span>
              <span className="font-bold text-emerald-600">{summary.totalPaid.toLocaleString()} ر.ي</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">{isRTL ? 'المصروفات المعتمدة:' : 'Expenses:'}</span>
              <span className="font-bold text-rose-600">{summary.totalExpenses.toLocaleString()} ر.ي</span>
            </div>
            <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex justify-between font-extrabold">
              <span>{isRTL ? 'صافي الربح:' : 'Net Profit:'}</span>
              <span className="text-brand-600 dark:text-brand-400">
                {(summary.totalPaid - summary.totalExpenses).toLocaleString()} ر.ي
              </span>
            </div>
          </div>
        </div>

        {/* تقرير الذمم المدينة */}
        <div className="bg-white dark:bg-hub-card p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex items-center gap-2 text-amber-600 font-bold">
            <AlertCircle className="w-5 h-5" />
            <h2>{isRTL ? 'تقرير الذمم المدينة (المتأخرات)' : 'Receivables Report'}</h2>
          </div>
          <p className="text-xs text-zinc-500">
            {isRTL ? 'إجمالي المبالغ المستحقة على العملاء من الفواتير غير المسددة بالكامل:' : 'Total uncollected balance across open invoices:'}
          </p>
          <p className="text-2xl font-extrabold text-amber-600">
            {summary.totalReceivables.toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
          </p>
        </div>

        {/* تقرير الإشغال */}
        <div className="bg-white dark:bg-hub-card p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex items-center gap-2 text-sky-600 font-bold">
            <Building2 className="w-5 h-5" />
            <h2>{isRTL ? 'تقرير الحجوزات والإشغال' : 'Occupancy & Bookings Report'}</h2>
          </div>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-500">{isRTL ? 'إجمالي القاعات والمساحات:' : 'Total Spaces:'}</span>
              <span className="font-bold">{summary.totalSpaces}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">{isRTL ? 'الحجوزات النشطة:' : 'Active Bookings:'}</span>
              <span className="font-bold text-sky-600">{summary.activeBookings}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}