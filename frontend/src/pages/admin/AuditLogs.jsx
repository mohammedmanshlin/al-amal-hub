import { useEffect, useState } from 'react';
import { Search, User, Clock } from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const getActorName = (log, isRTL) =>
  log?.user_name ||
  log?.actor_name ||
  log?.user?.full_name ||
  log?.user?.name ||
  log?.actor?.full_name ||
  log?.actor?.name ||
  (isRTL ? 'النظام' : 'System');

const getModuleName = (log) =>
  log?.module || log?.entity_type || log?.subject_type || log?.category || '—';

const getActionText = (log) =>
  log?.action || log?.description || log?.event || log?.summary || '—';

export default function AuditLogs() {
  const { isRTL } = useLanguage();
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const fetchLogs = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await api.get('/audit-logs');
        const list = res.data?.data ?? res.data ?? [];
        setLogs(Array.isArray(list) ? list : []);
      } catch (err) {
        setErrorMsg(
          err.response?.data?.message ||
            (isRTL ? 'تعذر جلب سجل التدقيق من الخادم' : 'Failed to load audit logs')
        );
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, [isRTL]);

  const filtered = logs.filter((l) => {
    const q = search.toLowerCase();
    const actor = getActorName(l, isRTL).toLowerCase();
    const action = String(getActionText(l)).toLowerCase();
    const mod = String(getModuleName(l)).toLowerCase();
    return actor.includes(q) || action.includes(q) || mod.includes(q);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          {isRTL ? 'سجل التدقيق والرقابة' : 'System Audit Logs'}
        </h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          {isRTL
            ? 'سجل رقابي يوثق العمليات الحساسة والتغييرات في النظام'
            : 'Audit log tracking sensitive operations and changes'}
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="bg-white dark:bg-hub-card p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800">
        <div className="relative max-w-md">
          <Search
            className={`w-4 h-4 text-zinc-400 absolute ${isRTL ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2`}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isRTL
                ? 'بحث بالمستخدم، العملية، أو القسم...'
                : 'Search by user, action, or module...'
            }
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
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-zinc-500">
                    {isRTL ? 'لا توجد سجلات تدقيق مطابقة' : 'No audit logs found'}
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                    <td className="py-3.5 px-5 font-semibold">
                      <span className="inline-flex items-center gap-2">
                        <User className="w-4 h-4 text-brand-500 shrink-0" />
                        <span>{getActorName(log, isRTL)}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-bold">
                        {getModuleName(log)}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-zinc-700 dark:text-zinc-300">
                      {getActionText(log)}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-zinc-500" dir="ltr">
                      {log.ip_address || '-'}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-zinc-500" dir="ltr">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        {log.created_at || log.timestamp || '-'}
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