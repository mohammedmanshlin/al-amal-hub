import { useEffect, useState } from 'react';
import { Printer, Building2, Wallet, AlertCircle } from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const INITIAL_SUMMARY = {
  totalInvoiced: 0,
  totalPaid: 0,
  totalReceivables: 0,
  totalExpenses: 0,
  activeBookings: 0,
  totalSpaces: 0,
  occupancyRate: 0,
};

const extractNumber = (obj, keys, fallback = 0) => {
  if (!obj || typeof obj !== 'object') return fallback;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && !Number.isNaN(Number(obj[k]))) {
      return Number(obj[k]);
    }
  }
  return fallback;
};

export default function Reports() {
  const { isRTL } = useLanguage();
  const [summary, setSummary] = useState(INITIAL_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const computeReports = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const [revRes, recRes, expRes, occRes, bookRes] = await Promise.allSettled([
          api.get('/reports/revenue'),
          api.get('/reports/receivables'),
          api.get('/reports/expenses'),
          api.get('/reports/occupancy'),
          api.get('/reports/bookings'),
        ]);

        const revData =
          revRes.status === 'fulfilled' ? revRes.value.data?.data ?? revRes.value.data : {};
        const recData =
          recRes.status === 'fulfilled' ? recRes.value.data?.data ?? recRes.value.data : {};
        const expData =
          expRes.status === 'fulfilled' ? expRes.value.data?.data ?? expRes.value.data : {};
        const occData =
          occRes.status === 'fulfilled' ? occRes.value.data?.data ?? occRes.value.data : {};
        const bookData =
          bookRes.status === 'fulfilled' ? bookRes.value.data?.data ?? bookRes.value.data : {};

        const allFailed = [revRes, recRes, expRes, occRes, bookRes].every(
          (r) => r.status === 'rejected'
        );

        if (allFailed) {
          setErrorMsg(
            isRTL
              ? 'تعذر جلب بيانات التقارير من الخادم حالياً'
              : 'Failed to load reports from server'
          );
          return;
        }

        const totalPaid = extractNumber(
          revData,
          ['total_paid', 'total_revenue', 'collected_amount', 'revenue', 'paid'],
          0
        );
        const totalInvoiced = extractNumber(
          revData,
          ['total_invoiced', 'invoiced_amount', 'total_amount'],
          totalPaid
        );
        const totalReceivables = extractNumber(
          recData,
          ['total_receivables', 'receivables', 'total_due', 'remaining_amount', 'balance'],
          Math.max(0, totalInvoiced - totalPaid)
        );
        const totalExpenses = extractNumber(
          expData,
          ['total_expenses', 'expenses_amount', 'total_amount', 'amount'],
          0
        );
        const activeBookings = extractNumber(
          bookData,
          ['active_bookings', 'total_bookings', 'confirmed_bookings', 'count'],
          extractNumber(occData, ['active_bookings', 'booked_count'], 0)
        );
        const totalSpaces = extractNumber(
          occData,
          ['total_spaces', 'spaces_count', 'total'],
          0
        );
        const occupancyRate = extractNumber(
          occData,
          ['occupancy_rate', 'rate', 'percentage'],
          0
        );

        setSummary({
          totalInvoiced,
          totalPaid,
          totalReceivables,
          totalExpenses,
          activeBookings,
          totalSpaces,
          occupancyRate,
        });
      } catch (err) {
        setErrorMsg(
          err.response?.data?.message ||
            (isRTL ? 'حدث خطأ أثناء تحميل التقارير' : 'Error loading reports')
        );
      } finally {
        setLoading(false);
      }
    };

    computeReports();
  }, [isRTL]);

  const netProfit = summary.totalPaid - summary.totalExpenses;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {isRTL ? 'التقارير المالية والتشغيلية' : 'Financial & Operational Reports'}
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL
              ? 'تقارير مجمعة فورية للإيرادات، الذمم المدينة، المصروفات، ونسب الإشغال'
              : 'Real-time aggregated reports for revenue, receivables, expenses, and occupancy'}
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

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white dark:bg-hub-card p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400 font-bold">
            <Wallet className="w-5 h-5" />
            <h2>{isRTL ? 'ملخص الإيرادات والمصروفات' : 'Revenue & Expense Summary'}</h2>
          </div>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-500">
                {isRTL ? 'إجمالي الفواتير المصدرة:' : 'Total Invoiced:'}
              </span>
              <span className="font-bold">
                {loading ? '...' : `${summary.totalInvoiced.toLocaleString()} ${isRTL ? 'ر.ي' : 'YER'}`}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">
                {isRTL ? 'المحصّل الفعلي:' : 'Collected:'}
              </span>
              <span className="font-bold text-emerald-600">
                {loading ? '...' : `${summary.totalPaid.toLocaleString()} ${isRTL ? 'ر.ي' : 'YER'}`}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">
                {isRTL ? 'المصروفات المعتمدة:' : 'Expenses:'}
              </span>
              <span className="font-bold text-rose-600">
                {loading ? '...' : `${summary.totalExpenses.toLocaleString()} ${isRTL ? 'ر.ي' : 'YER'}`}
              </span>
            </div>
            <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex justify-between font-extrabold">
              <span>{isRTL ? 'صافي الربح:' : 'Net Profit:'}</span>
              <span className="text-brand-600 dark:text-brand-400">
                {loading ? '...' : `${netProfit.toLocaleString()} ${isRTL ? 'ر.ي' : 'YER'}`}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-hub-card p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex items-center gap-2 text-amber-600 font-bold">
            <AlertCircle className="w-5 h-5" />
            <h2>{isRTL ? 'تقرير الذمم المدينة (المتأخرات)' : 'Receivables Report'}</h2>
          </div>
          <p className="text-xs text-zinc-500">
            {isRTL
              ? 'إجمالي المبالغ المستحقة على العملاء من الفواتير غير المسددة بالكامل:'
              : 'Total uncollected balance across open invoices:'}
          </p>
          <p className="text-2xl font-extrabold text-amber-600">
            {loading
              ? '...'
              : `${summary.totalReceivables.toLocaleString()} ${isRTL ? 'ر.ي' : 'YER'}`}
          </p>
        </div>

        <div className="bg-white dark:bg-hub-card p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex items-center gap-2 text-sky-600 font-bold">
            <Building2 className="w-5 h-5" />
            <h2>{isRTL ? 'تقرير الحجوزات والإشغال' : 'Occupancy & Bookings Report'}</h2>
          </div>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-500">
                {isRTL ? 'إجمالي القاعات والمساحات:' : 'Total Spaces:'}
              </span>
              <span className="font-bold">{loading ? '...' : summary.totalSpaces}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">
                {isRTL ? 'الحجوزات النشطة:' : 'Active Bookings:'}
              </span>
              <span className="font-bold text-sky-600">
                {loading ? '...' : summary.activeBookings}
              </span>
            </div>
            {summary.occupancyRate > 0 && (
              <div className="flex justify-between">
                <span className="text-zinc-500">
                  {isRTL ? 'نسبة الإشغال:' : 'Occupancy Rate:'}
                </span>
                <span className="font-bold text-emerald-600">{summary.occupancyRate}%</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}