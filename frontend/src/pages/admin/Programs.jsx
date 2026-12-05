import { useEffect, useState } from 'react';
import { GraduationCap, Plus, Users, UserPlus, ArrowUpCircle, X } from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const INITIAL_PROGRAMS = [
  {
    id: 1,
    title: 'مسرّعة أعمال الشركات الناشئة — الدفعة الرابعة',
    trainer: 'م. طارق السقاف',
    capacity: 20,
    start_date: '2026-12-10',
    registrations: [
      { id: 101, participant_name: 'أحمد صالح', phone: '777554433', status: 'confirmed' },
      { id: 102, participant_name: 'ندى عبدالله', phone: '771998822', status: 'confirmed' },
    ],
  },
  {
    id: 2,
    title: 'ورشة بناء نماذج الأعمال (BMC) والتمويل',
    trainer: 'د. هدى العولقي',
    capacity: 2,
    start_date: '2026-12-15',
    registrations: [
      { id: 201, participant_name: 'خالد المنصور', phone: '773112244', status: 'confirmed' },
      { id: 202, participant_name: 'ريم باوزير', phone: '770887766', status: 'confirmed' },
      { id: 203, participant_name: 'سامي القباطي', phone: '774332211', status: 'waitlist' },
    ],
  },
];

export default function Programs() {
  const { isRTL } = useLanguage();
  const [programs, setPrograms] = useState([]);
  const [isOffline, setIsOffline] = useState(false);

  const [progModalOpen, setProgModalOpen] = useState(false);
  const [progForm, setProgForm] = useState({ title: '', trainer: '', capacity: 20, start_date: '' });

  const [regModalProgram, setRegModalProgram] = useState(null);
  const [regForm, setRegForm] = useState({ participant_name: '', phone: '' });

  const loadPrograms = async () => {
    try {
      const res = await api.get('/programs');
      setPrograms(res.data?.data || res.data || []);
      setIsOffline(false);
    } catch {
      const saved = JSON.parse(localStorage.getItem('alamal_demo_programs') || 'null');
      if (saved) {
        setPrograms(saved);
      } else {
        setPrograms(INITIAL_PROGRAMS);
        localStorage.setItem('alamal_demo_programs', JSON.stringify(INITIAL_PROGRAMS));
      }
      setIsOffline(true);
    }
  };

  useEffect(() => {
    loadPrograms();
  }, []);

  const saveDemo = (list) => {
    setPrograms(list);
    localStorage.setItem('alamal_demo_programs', JSON.stringify(list));
  };

  const handleCreateProgram = async (e) => {
    e.preventDefault();
    try {
      if (isOffline) {
        saveDemo([{ id: Date.now(), ...progForm, registrations: [] }, ...programs]);
        setProgModalOpen(false);
        return;
      }
      await api.post('/programs', progForm);
      await loadPrograms();
      setProgModalOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر إضافة البرنامج');
    }
  };

  // تسجيل متدرب مع التحويل التلقائي لقائمة الانتظار إذا امتلأت المقاعد
  const handleRegisterParticipant = async (e) => {
    e.preventDefault();
    if (!regModalProgram) return;

    const confirmedCount = (regModalProgram.registrations || []).filter(
      (r) => r.status === 'confirmed'
    ).length;
    const autoStatus = confirmedCount >= Number(regModalProgram.capacity) ? 'waitlist' : 'confirmed';

    try {
      if (isOffline) {
        const newReg = { id: Date.now(), ...regForm, status: autoStatus };
        const updated = programs.map((p) =>
          p.id === regModalProgram.id
            ? { ...p, registrations: [...(p.registrations || []), newReg] }
            : p
        );
        saveDemo(updated);
        setRegModalProgram(updated.find((p) => p.id === regModalProgram.id));
        setRegForm({ participant_name: '', phone: '' });
        return;
      }

      await api.post(`/programs/${regModalProgram.id}/registrations`, regForm);
      await loadPrograms();
      setRegModalProgram(null);
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر تسجيل المتدرب');
    }
  };

  // ترقية متدرب من قائمة الانتظار إلى مقعد مؤكد
  const handlePromote = async (programId, regId) => {
    try {
      if (isOffline) {
        const updated = programs.map((p) =>
          p.id === programId
            ? {
                ...p,
                registrations: p.registrations.map((r) =>
                  r.id === regId ? { ...r, status: 'confirmed' } : r
                ),
              }
            : p
        );
        saveDemo(updated);
        setRegModalProgram(updated.find((p) => p.id === programId));
        return;
      }
      await api.post(`/program-registrations/${regId}/promote`);
      await loadPrograms();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذرت الترقية');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{isRTL ? 'البرامج التدريبية وورش العمل' : 'Training Programs & Workshops'}</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL ? 'إدارة الدورات، حساب المقاعد المتبقية تلقائياً، وإدارة قوائم الانتظار والترقية' : 'Manage cohorts, auto-calculate seats, and handle waitlists'}
          </p>
        </div>

        <button
          onClick={() => {
            setProgForm({ title: '', trainer: '', capacity: 20, start_date: '' });
            setProgModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isRTL ? 'برنامج تدريبي جديد' : 'New Program'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {programs.map((prog) => {
          const regs = prog.registrations || [];
          const confirmed = regs.filter((r) => r.status === 'confirmed').length;
          const waitlist = regs.filter((r) => r.status === 'waitlist').length;
          const isFull = confirmed >= Number(prog.capacity || 1);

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
                    {isFull
                      ? isRTL ? 'مكتمل (قائمة انتظار نشطة)' : 'Full (Waitlist Active)'
                      : isRTL ? `متاح ${prog.capacity - confirmed} مقعد` : `${prog.capacity - confirmed} seats left`}
                  </span>
                </div>

                <h3 className="text-base font-bold mt-3">{prog.title}</h3>
                <p className="text-xs text-zinc-500 mt-1">
                  {isRTL ? `المدرب: ${prog.trainer} • تاريخ البدء: ${prog.start_date}` : `Trainer: ${prog.trainer} • Starts: ${prog.start_date}`}
                </p>

                {/* شريط تقدم الإشغال */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-brand-500" />
                      {isRTL ? `المسجلون: ${confirmed} / ${prog.capacity}` : `Enrolled: ${confirmed} / ${prog.capacity}`}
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
                      style={{ width: `${Math.min(100, (confirmed / (prog.capacity || 1)) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-end">
                <button
                  onClick={() => setRegModalProgram(prog)}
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

      {/* نافذة إضافة برنامج */}
      {progModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold">{isRTL ? 'إضافة برنامج تدريبي' : 'New Training Program'}</h2>
              <button onClick={() => setProgModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateProgram} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'عنوان البرنامج *' : 'Program Title *'}</label>
                <input type="text" required value={progForm.title} onChange={(e) => setProgForm({ ...progForm, title: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'اسم المدرب *' : 'Trainer *'}</label>
                <input type="text" required value={progForm.trainer} onChange={(e) => setProgForm({ ...progForm, trainer: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'عدد المقاعد *' : 'Capacity *'}</label>
                  <input type="number" min="1" required value={progForm.capacity} onChange={(e) => setProgForm({ ...progForm, capacity: Number(e.target.value) })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'تاريخ البدء *' : 'Start Date *'}</label>
                  <input type="date" required value={progForm.start_date} onChange={(e) => setProgForm({ ...progForm, start_date: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setProgModalOpen(false)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer">{isRTL ? 'إلغاء' : 'Cancel'}</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer">{isRTL ? 'حفظ' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نافذة إدارة المتدربين وقائمة الانتظار */}
      {regModalProgram && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-bold">{regModalProgram.title}</h2>
                <p className="text-xs text-zinc-500">
                  {isRTL ? `السعة القصوى: ${regModalProgram.capacity} مقعد` : `Max Capacity: ${regModalProgram.capacity}`}
                </p>
              </div>
              <button onClick={() => setRegModalProgram(null)} className="p-1 text-zinc-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            {/* تسجيل متدرب جديد */}
            <form onSubmit={handleRegisterParticipant} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                placeholder={isRTL ? 'اسم المتدرب' : 'Participant Name'}
                value={regForm.participant_name}
                onChange={(e) => setRegForm({ ...regForm, participant_name: e.target.value })}
                className="px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
              />
              <input
                type="tel"
                required
                placeholder={isRTL ? 'رقم الجوال' : 'Phone'}
                value={regForm.phone}
                onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                className="px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-xs cursor-pointer">
                {isRTL ? '+ تسجيل' : '+ Register'}
              </button>
            </form>

            {/* قائمة المسجلين والانتظار */}
            <div className="max-h-60 overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800">
              {(regModalProgram.registrations || []).map((r) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold">{r.participant_name}</p>
                    <p className="text-zinc-500">{r.phone}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold ${
                        r.status === 'confirmed'
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : 'bg-amber-500/10 text-amber-600'
                      }`}
                    >
                      {r.status === 'confirmed' ? (isRTL ? 'مؤكد' : 'Confirmed') : (isRTL ? 'قائمة انتظار' : 'Waitlist')}
                    </span>
                    {r.status === 'waitlist' && (
                      <button
                        onClick={() => handlePromote(regModalProgram.id, r.id)}
                        title={isRTL ? 'ترقية لمقعد مؤكد' : 'Promote'}
                        className="p-1.5 rounded-lg text-brand-600 hover:bg-brand-500/15 cursor-pointer"
                      >
                        <ArrowUpCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}