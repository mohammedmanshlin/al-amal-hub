import { useEffect, useState } from 'react';
import {
  Users,
  Building2,
  CalendarCheck2,
  Receipt,
  AlertTriangle,
  TrendingUp,
  Clock,
  GraduationCap,
} from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const INITIAL_KPIS = {
  active_customers: 0,
  active_subscriptions: 0,
  occupancy_rate: 0,
  today_bookings: 0,
  monthly_revenue: 0,
  pending_invoices: 0,
  active_programs: 0,
};

export default function Dashboard() {
  const { isRTL } = useLanguage();
  const [kpis, setKpis] = useState(INITIAL_KPIS);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const [kpisRes, alertsRes] = await Promise.all([
          api.get('/dashboard/kpis'),
          api.get('/dashboard/alerts'),
        ]);
        const kpiData = kpisRes.data?.data ?? kpisRes.data;
        const alertData = alertsRes.data?.data ?? alertsRes.data;

        if (kpiData && typeof kpiData === 'object') {
          setKpis({ ...INITIAL_KPIS, ...kpiData });
        }
        if (Array.isArray(alertData)) {
          setAlerts(alertData);
        } else if (alertData && typeof alertData === 'object') {
          setAlerts(Array.isArray(alertData.alerts) ? alertData.alerts : []);
        }
      } catch (err) {
        setErrorMsg(
          err.response?.data?.message ||
            (isRTL ? 'تعذر تحميل مؤشرات لوحة التحكم' : 'Failed to load dashboard metrics')
        );
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, [isRTL]);

  const cards = [
    {
      label: isRTL ? 'العملاء النشطون' : 'Active Customers',
      value: kpis.active_customers ?? 0,
      icon: Users,
      color: 'bg-brand-500/15 text-brand-600 dark:text-brand-400',
    },
    {
      label: isRTL ? 'نسبة إشغال المساحات' : 'Space Occupancy',
      value: `${kpis.occupancy_rate ?? 0}%`,
      icon: Building2,
      color: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    },
    {
      label: isRTL ? 'حجوزات اليوم' : "Today's Bookings",
      value: kpis.today_bookings ?? 0,
      icon: CalendarCheck2,
      color: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
    },
    {
      label: isRTL ? 'البرامج التدريبية الجارية' : 'Active Programs',
      value: kpis.active_programs ?? 0,
      icon: GraduationCap,
      color: 'bg-purple-500/15 text-purple-600 dark:text-purple-400',
    },
    {
      label: isRTL ? 'إيرادات الشهر (ر.ي)' : 'Monthly Revenue',
      value: Number(kpis.monthly_revenue || 0).toLocaleString(),
      icon: TrendingUp,
      color: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    },
    {
      label: isRTL ? 'فواتير قيد التحصيل' : 'Pending Invoices',
      value: kpis.pending_invoices ?? 0,
      icon: Receipt,
      color: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          {isRTL ? 'لوحة المعلومات ومؤشرات الأداء' : 'Dashboard & KPIs'}
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          {isRTL
            ? 'نظرة شاملة وفورية على الأداء التشغيلي والمالي لحاضنة الأمل هب'
            : 'Real-time operational and financial overview of ALAMAL HUB'}
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className="bg-white dark:bg-hub-card p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {card.label}
                </p>
                <p className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100 mt-1.5">
                  {loading ? '...' : card.value}
                </p>
              </div>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${card.color}`}>
                <Icon className="w-6 h-6" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle className="w-5 h-5 text-brand-500" />
          <h2 className="text-lg font-bold">
            {isRTL ? 'التنبيهات والإشعارات الهامة' : 'Operational & Financial Alerts'}
          </h2>
        </div>

        {loading ? (
          <p className="text-sm text-zinc-500 text-center py-6">
            {isRTL ? 'جاري تحميل التنبيهات...' : 'Loading alerts...'}
          </p>
        ) : alerts.length === 0 ? (
          <p className="text-sm text-zinc-500 text-center py-6">
            {isRTL ? 'لا توجد تنبيهات نشطة حالياً.' : 'No active alerts at the moment.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {alerts.map((alert, idx) => (
              <div
                key={alert.id ?? idx}
                className="p-4 rounded-xl bg-hub-light dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 flex items-start justify-between gap-3"
              >
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    {alert.title || alert.message}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{alert.detail || alert.description || ''}</span>
                  </p>
                </div>
                {alert.count !== undefined && (
                  <span className="px-2.5 py-1 rounded-lg bg-brand-500 text-zinc-950 font-extrabold text-xs shrink-0">
                    {alert.count}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}