import { useEffect, useState } from 'react';
import { GraduationCap, Plus, Users, UserPlus, ArrowUpCircle, X } from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const PROGRAM_TYPES = [
  { value: 'COURSE', ar: 'دورة تدريبية', en: 'Course' },
  { value: 'WORKSHOP', ar: 'ورشة عمل', en: 'Workshop' },
  { value: 'PROGRAM', ar: 'برنامج احتضان / مسرّعة', en: 'Program' },
  { value: 'EVENT', ar: 'فعالية', en: 'Event' },
];

const getCustomerDisplayName = (c) =>
  c?.full_name || c?.company_name || c?.name || c?.contact_person || `#${c?.id || ''}`;

const normalizeStatus = (st) => String(st || '').toUpperCase();

export default function Programs() {
  const { isRTL } = useLanguage();
  const [programs, setPrograms] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [progModalOpen, setProgModalOpen] = useState(false);
  const [progForm, setProgForm] = useState({
    title: '',
    program_type: 'COURSE',
    instructor_name: '',
    capacity: 20,
    fee: 0,
    start_date: '',
    end_date: '',
    status: 'OPEN',
    description: '',
  });

  const [regModalProgram, setRegModalProgram] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [regLoading, setRegLoading] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');

  const loadPrograms = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [progRes, custRes] = await Promise.all([
        api.get('/programs'),
        api.get('/customers').catch(() => ({ data: { data: [] } })),
      ]);

      const pList = progRes.data?.data ?? progRes.data ?? [];
      const cList = custRes.data?.data ?? custRes.data ?? [];

      setPrograms(Array.isArray(pList) ? pList : []);
      setCustomers(Array.isArray(cList) ? cList : []);
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          (isRTL ? 'تعذر جلب البرامج التدريبية من الخادم' : 'Failed to load programs')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPrograms();
  }, []);

  const openParticipantsModal = async (prog) => {
    setRegModalProgram(prog);
    setSelectedCustomerId(customers[0]?.id ? String(customers[0].id) : '');
    setRegLoading(true);
    try {
      const res = await api.get(`/programs/${prog.id}/registrations`);
      const list = res.data?.data ?? res.data ?? [];
      setRegistrations(Array.isArray(list) ? list : prog.registrations || []);
    } catch {
      setRegistrations(prog.registrations || []);
    } finally {
      setRegLoading(false);
    }
  };

  const handleCreateProgram = async (e) => {
    e.preventDefault();
    if (new Date(progForm.end_date) < new Date(progForm.start_date)) {
      alert(
        isRTL
          ? 'يجب أن يكون تاريخ الانتهاء مساوياً أو بعد تاريخ البدء'
          : 'End date must be on or after start date'
      );
      return;
    }

    try {
      await api.post('/programs', {
        title: progForm.title.trim(),
        program_type: progForm.program_type,
        instructor_name: progForm.instructor_name.trim() || null,
        capacity: progForm.capacity ? Number(progForm.capacity) : null,
        fee: Number(progForm.fee || 0),
        start_date: progForm.start_date,
        end_date: progForm.end_date,
        status: progForm.status,
        description: progForm.description.trim() || null,
      });

      await loadPrograms();
      setProgModalOpen(false);
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'تعذر إضافة البرنامج');
    }
  };

  const handleRegisterParticipant = async (e) => {
    e.preventDefault();
    if (!regModalProgram || !selectedCustomerId) {
      alert(isRTL ? 'يرجى اختيار العميل / المشارك' : 'Please select a customer');
      return;
    }

    try {
      await api.post(`/programs/${regModalProgram.id}/registrations`, {
        customer_id: Number(selectedCustomerId),
      });

      await openParticipantsModal(regModalProgram);
      await loadPrograms();
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'تعذر تسجيل المشارك');
    }
  };

  const handlePromote = async (regId) => {
    try {
      await api.post(`/program-registrations/${regId}/promote`);
      if (regModalProgram) {
        await openParticipantsModal(regModalProgram);
      }
      await loadPrograms();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذرت الترقية');
    }
  };

  const getProgramTypeLabel = (typeCode) => {
    const found = PROGRAM_TYPES.find((t) => t.value === String(typeCode || '').toUpperCase());
    return found ? (isRTL ? found.ar : found.en) : typeCode;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {isRTL ? 'البرامج التدريبية وورش العمل' : 'Training Programs & Workshops'}
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL
              ? 'إدارة الدورات، حساب المقاعد المتبقية تلقائياً، وإدارة قوائم الانتظار والترقية'
              : 'Manage cohorts, auto-calculate seats, and handle waitlists'}
          </p>
        </div>

        <button
          onClick={() => {
            const today = new Date().toISOString().slice(0, 10);
            setProgForm({
              title: '',
              program_type: 'COURSE',
              instructor_name: '',
              capacity: 20,
              fee: 0,
              start_date: today,
              end_date: today,
              status: 'OPEN',
              description: '',
            });
            setProgModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isRTL ? 'برنامج تدريبي جديد' : 'New Program'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="bg-white dark:bg-hub-card p-10 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500">
          {isRTL ? 'جاري التحميل...' : 'Loading...'}
        </div>
      ) : programs.length === 0 ? (
        <div className="bg-white dark:bg-hub-card p-10 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500">
          {isRTL ? 'لا توجد برامج تدريبية مسجلة حالياً' : 'No programs found'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {programs.map((prog) => {
            const regs = prog.registrations || [];
            const confirmed =
              prog.confirmed_count ??
              regs.filter((r) => normalizeStatus(r.status) === 'CONFIRMED').length;
            const waitlist =
              prog.waitlist_count ??
              regs.filter((r) => ['WAITLIST', 'WAITLISTED'].includes(normalizeStatus(r.status))).length;
            const capacity = Number(prog.capacity || 0);
            const isFull = capacity > 0 && confirmed >= capacity;

            return (
              <div
                key={prog.id}
                className="bg-white dark:bg-hub-card p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        isFull ? 'bg-amber-500/10 text-amber-600' : 'bg-emerald-500/10 text-emerald-600'
                      }`}
                    >
                      {capacity <= 0
                        ? getProgramTypeLabel(prog.program_type)
                        : isFull
                        ? isRTL ? 'مكتمل (قائمة انتظار نشطة)' : 'Full (Waitlist Active)'
                        : isRTL ? `متاح ${capacity - confirmed} مقعد` : `${capacity - confirmed} seats left`}
                    </span>
                  </div>

                  <div className="mt-3">
                    <span className="text-[11px] font-bold text-brand-600 dark:text-brand-400">
                      {getProgramTypeLabel(prog.program_type)}
                    </span>
                    <h3 className="text-base font-bold mt-0.5">{prog.title}</h3>
                  </div>

                  <p className="text-xs text-zinc-500 mt-1">
                    {isRTL
                      ? `المدرب: ${prog.instructor_name || prog.trainer || 'غير محدد'} • ${prog.start_date} ➔ ${prog.end_date || ''}`
                      : `Instructor: ${prog.instructor_name || prog.trainer || 'N/A'} • ${prog.start_date} ➔ ${prog.end_date || ''}`}
                  </p>

                  {capacity > 0 && (
                    <div className="mt-4 space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-brand-500" />
                          {isRTL
                            ? `المسجلون: ${confirmed} / ${capacity}`
                            : `Enrolled: ${confirmed} / ${capacity}`}
                        </span>
                        {waitlist > 0 && (
                          <span className="text-amber-600">
                            {isRTL ? `قائمة الانتظار: ${waitlist}` : `Waitlist: ${waitlist}`}
                          </span>
                        )}
                      </div>
                      <div className="w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full bg-brand-500 transition-all"
                          style={{ width: `${Math.min(100, (confirmed / capacity) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-500">
                    {Number(prog.fee || 0) > 0
                      ? `${Number(prog.fee).toLocaleString()} ${isRTL ? 'ر.ي' : 'YER'}`
                      : isRTL ? 'مجاني' : 'Free'}
                  </span>

                  <button
                    onClick={() => openParticipantsModal(prog)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 hover:border-brand-500 border border-zinc-200 dark:border-zinc-700 text-xs font-bold cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 text-brand-500" />
                    <span>{isRTL ? 'إدارة المسجلين والانتظار' : 'Manage Participants'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {progModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold">
                {isRTL ? 'إضافة برنامج تدريبي' : 'New Training Program'}
              </h2>
              <button onClick={() => setProgModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateProgram} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'عنوان البرنامج *' : 'Program Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={progForm.title}
                  onChange={(e) => setProgForm({ ...progForm, title: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'نوع البرنامج *' : 'Program Type *'}
                  </label>
                  <select
                    value={progForm.program_type}
                    onChange={(e) => setProgForm({ ...progForm, program_type: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  >
                    {PROGRAM_TYPES.map((pt) => (
                      <option key={pt.value} value={pt.value}>
                        {isRTL ? pt.ar : pt.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'اسم المدرب' : 'Instructor Name'}
                  </label>
                  <input
                    type="text"
                    value={progForm.instructor_name}
                    onChange={(e) => setProgForm({ ...progForm, instructor_name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'عدد المقاعد' : 'Capacity'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={progForm.capacity}
                    onChange={(e) => setProgForm({ ...progForm, capacity: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'الرسوم (ر.ي)' : 'Fee'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={progForm.fee}
                    onChange={(e) => setProgForm({ ...progForm, fee: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'تاريخ البدء *' : 'Start Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={progForm.start_date}
                    onChange={(e) => setProgForm({ ...progForm, start_date: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'تاريخ الانتهاء *' : 'End Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={progForm.end_date}
                    onChange={(e) => setProgForm({ ...progForm, end_date: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProgModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer"
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer"
                >
                  {isRTL ? 'حفظ' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {regModalProgram && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-bold">{regModalProgram.title}</h2>
                <p className="text-xs text-zinc-500">
                  {isRTL
                    ? `السعة القصوى: ${regModalProgram.capacity || 'غير محددة'}`
                    : `Max Capacity: ${regModalProgram.capacity || 'Unlimited'}`}
                </p>
              </div>
              <button
                onClick={() => setRegModalProgram(null)}
                className="p-1 text-zinc-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRegisterParticipant} className="flex gap-2">
              <select
                required
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
              >
                <option value="">
                  {isRTL ? '-- اختر العميل / المشارك --' : '-- Select Participant --'}
                </option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getCustomerDisplayName(c)} {c.phone ? `(${c.phone})` : ''}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-xs cursor-pointer shrink-0"
              >
                {isRTL ? '+ تسجيل' : '+ Register'}
              </button>
            </form>

            {regLoading ? (
              <p className="text-xs text-zinc-500 text-center py-6">
                {isRTL ? 'جاري تحميل المسجلين...' : 'Loading registrations...'}
              </p>
            ) : registrations.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-6">
                {isRTL ? 'لا يوجد مسجلون في هذا البرنامج بعد' : 'No participants registered yet'}
              </p>
            ) : (
              <div className="max-h-60 overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800">
                {registrations.map((r) => {
                  const st = normalizeStatus(r.status);
                  const isWaitlist = ['WAITLIST', 'WAITLISTED'].includes(st);
                  return (
                    <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold">
                          {r.participant_name || getCustomerDisplayName(r.customer)}
                        </p>
                        <p className="text-zinc-500">{r.phone || r.customer?.phone || ''}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-full font-bold ${
                            st === 'CONFIRMED'
                              ? 'bg-emerald-500/10 text-emerald-600'
                              : isWaitlist
                              ? 'bg-amber-500/10 text-amber-600'
                              : 'bg-zinc-500/10 text-zinc-500'
                          }`}
                        >
                          {st === 'CONFIRMED'
                            ? isRTL ? 'مؤكد' : 'Confirmed'
                            : isWaitlist
                            ? isRTL ? 'قائمة انتظار' : 'Waitlist'
                            : st}
                        </span>
                        {isWaitlist && (
                          <button
                            onClick={() => handlePromote(r.id)}
                            title={isRTL ? 'ترقية لمقعد مؤكد' : 'Promote'}
                            className="p-1.5 rounded-lg text-brand-600 hover:bg-brand-500/15 cursor-pointer"
                          >
                            <ArrowUpCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}