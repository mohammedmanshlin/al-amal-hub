import { useEffect, useState } from 'react';
import { History, Search, User, Clock } from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const MOCK_LOGS = [
  { id: 101, user_name: 'محمد المنشلين', action: 'تعديل صلاحيات دور Operations Manager', module: 'Roles', ip_address: '192.168.1.30', created_at: '2026-12-05 00:10:12' },
  { id: 102, user_name: 'عبدالإله كميت', action: 'تأكيد حجز قاعة الاجتماعات الكبرى #BK-204', module: 'Bookings', ip_address: '192.168.1.35', created_at: '2026-12-04 21:45:00' },
  { id: 103, user_name: 'أفنان', action: 'إضافة عميل جديد: شركة تقنية المستقبل', module: 'Customers', ip_address: '192.168.1.41', created_at: '2026-12-04 18:20:33' },
  { id: 104, user_name: 'محمد المنشلين', action: 'تسجيل دخول ناجح إلى النظام', module: 'Auth', ip_address: '192.168.1.30', created_at: '2026-12-04 17:00:05' },
];

export default function AuditLogs() {
  const { isRTL } = useLanguage();
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await api.get('/audit-logs');
        setLogs(res.data?.data || res.data || []);
      } catch {
        setLogs(MOCK_LOGS);
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, []);

  const filtered = logs.filter(
    (l) =>
      (l.user_name || l.user?.full_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (l.action || '').toLowerCase().includes(search.toLowerCase()) ||
      (l.module || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          {isRTL ? 'سجل التدقيق والرقابة' : 'System Audit Logs'}
        </h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          {isRTL
            ? 'سجل غير قابل للتعديل يوثق جميع العمليات الحساسة والتغييرات في النظام'
            : 'Immutable log tracking all sensitive operations and changes'}
        </p>
      </div>

      <div className="bg-white dark:bg-hub-card p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800">
        <div className="relative max-w-md">
          <Search className={`w-4 h-4 text-zinc-400 absolute ${isRTL ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isRTL ? 'بحث بالمستخدم، العملية، أو القسم...' : 'Search by user, action, or module...'}
            className={`w-full ${isRTL ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500`}
          />
        </div>
      </div>

      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 text-xs font-bold text-zinc-500">
                <th className="py-3.5 px-5">{isRTL ? 'الموظف' : 'User'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'القسم' : 'Module'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'العملية المنفذة' : 'Action'}</th>
                <th className="py-3.5 px-5">IP</th>
                <th className="py-3.5 px-5">{isRTL ? 'التوقيت' : 'Timestamp'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-zinc-500">
                    {isRTL ? 'جاري تحميل السجل...' : 'Loading logs...'}
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                    <td className="py-3.5 px-5 font-semibold flex items-center gap-2">
                      <User className="w-4 h-4 text-brand-500" />
                      <span>{log.user_name || log.user?.full_name || 'System'}</span>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-bold">
                        {log.module}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-zinc-700 dark:text-zinc-300">{log.action}</td>
                    <td className="py-3.5 px-5 text-xs text-zinc-500" dir="ltr">{log.ip_address || '-'}</td>
                    <td className="py-3.5 px-5 text-xs text-zinc-500" dir="ltr">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {log.created_at}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}