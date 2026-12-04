import { useEffect, useState } from 'react';
import { Building2, Users, CheckCircle2, Wrench, Plus, Edit3, Power, X, CalendarClock } from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const INITIAL_SPACES = [
  { id: 1, name: 'قاعة التدريب الرئيسية (صنعاء)', space_type: 'قاعة تدريب', capacity: 40, hourly_rate: 15000, status: 'available' },
  { id: 2, name: 'قاعة الاجتماعات التنفيذية A', space_type: 'قاعة اجتماعات', capacity: 1, hourly_rate: 8000, status: 'available' },
  { id: 3, name: 'مساحة العمل المشتركة (المفتوحة)', space_type: 'مساحة مشتركة', capacity: 30, hourly_rate: 2000, status: 'available' },
  { id: 4, name: 'مكتب خاص رقم 104', space_type: 'مكتب خاص', capacity: 1, hourly_rate: 5000, status: 'maintenance' },
];

export default function Spaces() {
  const { isRTL } = useLanguage();
  const [spaces, setSpaces] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [isOffline, setIsOffline] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSpace, setEditingSpace] = useState(null);
  const [selectedSpaceDetails, setSelectedSpaceDetails] = useState(null);

  const [form, setForm] = useState({
    name: '',
    space_type: 'قاعة اجتماعات',
    capacity: 10,
    hourly_rate: 5000,
    status: 'available',
  });

  const loadSpaces = async () => {
    try {
      const [spaceRes, bookRes] = await Promise.all([api.get('/spaces'), api.get('/bookings')]);
      setSpaces(spaceRes.data?.data || spaceRes.data || []);
      setBookings(bookRes.data?.data || bookRes.data || []);
      setIsOffline(false);
    } catch {
      const saved = JSON.parse(localStorage.getItem('alamal_demo_spaces') || 'null');
      const savedBooks = JSON.parse(localStorage.getItem('alamal_demo_bookings') || '[]');
      if (saved) {
        setSpaces(saved);
      } else {
        setSpaces(INITIAL_SPACES);
        localStorage.setItem('alamal_demo_spaces', JSON.stringify(INITIAL_SPACES));
      }
      setBookings(savedBooks);
      setIsOffline(true);
    }
  };

  useEffect(() => {
    loadSpaces();
  }, []);

  const saveDemo = (list) => {
    setSpaces(list);
    localStorage.setItem('alamal_demo_spaces', JSON.stringify(list));
  };

  // حساب الإشغال الفعلي تلقائياً لكل قاعة بناءً على الحجوزات النشطة
  const enrichedSpaces = spaces.map((space) => {
    const activeSpaceBookings = bookings.filter(
      (b) => String(b.space_id) === String(space.id) && b.status !== 'cancelled'
    );
    const bookedCount = activeSpaceBookings.length;
    const capacity = Number(space.capacity || 1);
    const remainingSeats = Math.max(0, capacity - bookedCount);

    let computedStatus = space.status;
    if (space.status !== 'maintenance') {
      if (bookedCount >= capacity) {
        computedStatus = 'full';
      } else if (bookedCount > 0) {
        computedStatus = 'partial';
      } else {
        computedStatus = 'available';
      }
    }

    return {
      ...space,
      activeBookings: activeSpaceBookings,
      bookedCount,
      remainingSeats,
      computedStatus,
    };
  });

  const filteredSpaces = enrichedSpaces.filter(
    (s) => typeFilter === 'all' || s.space_type === typeFilter
  );

  const openCreate = () => {
    setEditingSpace(null);
    setForm({ name: '', space_type: 'قاعة اجتماعات', capacity: 1, hourly_rate: 5000, status: 'available' });
    setModalOpen(true);
  };

  const openEdit = (e, space) => {
    e.stopPropagation();
    setEditingSpace(space);
    setForm({
      name: space.name || '',
      space_type: space.space_type || 'قاعة اجتماعات',
      capacity: space.capacity || 1,
      hourly_rate: space.hourly_rate || 0,
      status: space.status || 'available',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (isOffline) {
        if (editingSpace) {
          saveDemo(spaces.map((s) => (s.id === editingSpace.id ? { ...s, ...form } : s)));
        } else {
          saveDemo([{ id: Date.now(), ...form }, ...spaces]);
        }
        setModalOpen(false);
        return;
      }

      if (editingSpace) {
        await api.put(`/spaces/${editingSpace.id}`, form);
      } else {
        await api.post('/spaces', form);
      }
      await loadSpaces();
      setModalOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر حفظ بيانات القاعة');
    }
  };

  const handleToggleMaintenance = async (e, space) => {
    e.stopPropagation();
    const nextStatus = space.status === 'maintenance' ? 'available' : 'maintenance';
    try {
      if (isOffline) {
        saveDemo(spaces.map((s) => (s.id === space.id ? { ...s, status: nextStatus } : s)));
        return;
      }
      await api.put(`/spaces/${space.id}/status`, { status: nextStatus });
      await loadSpaces();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر تحديث حالة القاعة');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{isRTL ? 'المساحات والقاعات الذكية' : 'Spaces & Halls'}</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL ? 'تُحسب حالة الإشغال والمقاعد المتبقية تلقائياً من الحجوزات؛ اضغط على أي قاعة لرؤية تفاصيل شاغليها' : 'Occupancy calculated automatically; click any space to inspect bookings'}
          </p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isRTL ? 'إضافة قاعة / مساحة' : 'Add Space'}</span>
        </button>
      </div>

      {/* تقسيم القاعات تلقائياً حسب النوع */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: isRTL ? `الكل (${enrichedSpaces.length})` : 'All' },
          { key: 'قاعة اجتماعات', label: isRTL ? 'قاعات الاجتماعات' : 'Meeting Rooms' },
          { key: 'قاعة تدريب', label: isRTL ? 'قاعات التدريب' : 'Training Halls' },
          { key: 'مكتب خاص', label: isRTL ? 'المكاتب الخاصة' : 'Private Offices' },
          { key: 'مساحة مشتركة', label: isRTL ? 'المساحات المشتركة' : 'Coworking' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setTypeFilter(tab.key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              typeFilter === tab.key
                ? 'bg-brand-500 text-zinc-950 shadow-sm'
                : 'bg-white dark:bg-hub-card border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredSpaces.map((space) => (
          <div
            key={space.id}
            onClick={() => setSelectedSpaceDetails(space)}
            className="bg-white dark:bg-hub-card p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 hover:border-brand-500 shadow-sm space-y-4 flex flex-col justify-between cursor-pointer transition"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
                    space.computedStatus === 'available'
                      ? 'bg-emerald-500/10 text-emerald-600'
                      : space.computedStatus === 'partial'
                      ? 'bg-sky-500/10 text-sky-600'
                      : space.computedStatus === 'full'
                      ? 'bg-amber-500/10 text-amber-600'
                      : 'bg-red-500/10 text-red-600'
                  }`}
                >
                  {space.computedStatus === 'available' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isRTL ? 'فارغة / متاحة' : 'Available'}
                    </>
                  ) : space.computedStatus === 'partial' ? (
                    isRTL ? `محجوزة جزئياً (${space.remainingSeats} متبقي)` : `Partial (${space.remainingSeats} left)`
                  ) : space.computedStatus === 'full' ? (
                    isRTL ? 'ممتلئة / محجوزة بالكامل' : 'Full / Booked'
                  ) : (
                    <>
                      <Wrench className="w-3.5 h-3.5" />
                      {isRTL ? 'صيانة' : 'Maintenance'}
                    </>
                  )}
                </span>
              </div>

              <div className="mt-3">
                <span className="text-[11px] font-bold text-brand-600 dark:text-brand-400">{space.space_type}</span>
                <h3 className="font-bold text-base mt-0.5">{space.name}</h3>
                <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    {isRTL
                      ? `المشغول: ${space.bookedCount} من أصل ${space.capacity}`
                      : `Occupied: ${space.bookedCount} / ${space.capacity}`}
                  </span>
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div className="text-xs">
                <span className="text-zinc-500">{isRTL ? 'الساعة: ' : 'Rate: '}</span>
                <span className="font-extrabold text-brand-600 dark:text-brand-400">
                  {Number(space.hourly_rate || 0).toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={(e) => openEdit(e, space)}
                  title={isRTL ? 'تعديل القاعة' : 'Edit Space'}
                  className="p-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-brand-600 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  onClick={(e) => handleToggleMaintenance(e, space)}
                  title={isRTL ? 'تفعيل / إيقاف وضع الصيانة' : 'Toggle Maintenance'}
                  className="p-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-red-500 cursor-pointer"
                >
                  <Power className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* نافذة تفاصيل القاعة ومن يحجزها عند الضغط عليها */}
      {selectedSpaceDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h2 className="text-lg font-bold">{selectedSpaceDetails.name}</h2>
                <p className="text-xs text-zinc-500">
                  {selectedSpaceDetails.space_type} • السعة: {selectedSpaceDetails.capacity}
                </p>
              </div>
              <button onClick={() => setSelectedSpaceDetails(null)} className="p-1.5 text-zinc-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h3 className="text-sm font-bold mb-2 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-brand-500" />
                <span>{isRTL ? 'العملاء والحجوزات الحالية في هذه القاعة:' : 'Active Bookings in this Space:'}</span>
              </h3>

              {selectedSpaceDetails.activeBookings.length === 0 ? (
                <p className="text-xs text-zinc-500 p-4 rounded-xl bg-hub-light dark:bg-zinc-900 text-center">
                  {isRTL ? 'القاعة فارغة ومتاحة بالكامل للحجز في جميع الأوقات.' : 'Space is completely empty and available.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto">
                  {selectedSpaceDetails.activeBookings.map((b) => (
                    <div key={b.id} className="p-3.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold">{b.customer_name}</p>
                        <p className="text-xs text-zinc-500 mt-0.5" dir="ltr">
                          {b.start_time?.replace('T', ' ')} ➔ {b.end_time?.replace('T', ' ')}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-brand-500/15 text-brand-700 dark:text-brand-300 text-xs font-bold">
                        {b.plan_type === 'monthly' ? 'اشتراك شهري' : b.plan_type === 'daily' ? 'يومي' : 'بالساعة'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button onClick={() => setSelectedSpaceDetails(null)} className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer">
                {isRTL ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة إضافة / تعديل قاعة */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold">
                {editingSpace ? (isRTL ? 'تعديل بيانات القاعة' : 'Edit Space') : (isRTL ? 'إضافة قاعة جديدة' : 'Add Space')}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'اسم القاعة / المساحة *' : 'Space Name *'}</label>
                <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'التصنيف' : 'Category'}</label>
                  <select value={form.space_type} onChange={(e) => setForm({ ...form, space_type: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm">
                    <option value="قاعة اجتماعات">قاعة اجتماعات</option>
                    <option value="قاعة تدريب">قاعة تدريب</option>
                    <option value="مكتب خاص">مكتب خاص</option>
                    <option value="مساحة مشتركة">مساحة مشتركة</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'الحالة' : 'Status'}</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm">
                    <option value="available">{isRTL ? 'متاحة' : 'Available'}</option>
                    <option value="maintenance">{isRTL ? 'صيانة' : 'Maintenance'}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'السعة (أو 1 للقاعة الكاملة) *' : 'Capacity *'}</label>
                  <input type="number" min="1" required value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'سعر الساعة (ر.ي) *' : 'Hourly Rate *'}</label>
                  <input type="number" min="0" required value={form.hourly_rate} onChange={(e) => setForm({ ...form, hourly_rate: Number(e.target.value) })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer">{isRTL ? 'إلغاء' : 'Cancel'}</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer">{isRTL ? 'حفظ' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}