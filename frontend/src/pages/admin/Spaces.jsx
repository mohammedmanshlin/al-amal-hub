import { useEffect, useState } from 'react';
import {
  Building2,
  Users,
  CheckCircle2,
  Wrench,
  Plus,
  Edit3,
  Power,
  X,
  CalendarClock,
} from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const normalizeSpaceStatus = (st) => {
  const upper = String(st || 'ACTIVE').toUpperCase();
  if (upper === 'AVAILABLE') return 'ACTIVE';
  return upper;
};

const getCustomerDisplayName = (b) =>
  b?.customer_name ||
  b?.customer?.full_name ||
  b?.customer?.company_name ||
  b?.customer?.name ||
  '—';

export default function Spaces() {
  const { isRTL } = useLanguage();
  const [spaces, setSpaces] = useState([]);
  const [spaceTypes, setSpaceTypes] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSpace, setEditingSpace] = useState(null);
  const [selectedSpaceDetails, setSelectedSpaceDetails] = useState(null);

  const [form, setForm] = useState({
    code: '',
    name: '',
    type_id: '',
    capacity: 10,
    status: 'ACTIVE',
    location: '',
    description: '',
  });

  const loadSpaces = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [spaceRes, typesRes, bookRes] = await Promise.all([
        api.get('/spaces'),
        api.get('/space-types').catch(() => ({ data: { data: [] } })),
        api.get('/bookings').catch(() => ({ data: { data: [] } })),
      ]);

      const sList = spaceRes.data?.data ?? spaceRes.data ?? [];
      const tList = typesRes.data?.data ?? typesRes.data ?? [];
      const bList = bookRes.data?.data ?? bookRes.data ?? [];

      setSpaces(Array.isArray(sList) ? sList : []);
      setSpaceTypes(Array.isArray(tList) ? tList : []);
      setBookings(Array.isArray(bList) ? bList : []);
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          (isRTL ? 'تعذر جلب بيانات المساحات من الخادم' : 'Failed to load spaces from server')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSpaces();
  }, []);

  const getSpaceTypeLabel = (space) => {
    if (space.space_type?.name) return space.space_type.name;
    if (typeof space.space_type === 'string') return space.space_type;
    if (space.type?.name) return space.type.name;
    const found = spaceTypes.find((t) => String(t.id) === String(space.type_id));
    return found?.name || (isRTL ? 'مساحة' : 'Space');
  };

  const enrichedSpaces = spaces.map((space) => {
    const activeSpaceBookings = bookings.filter(
      (b) =>
        String(b.space_id) === String(space.id) &&
        !['CANCELLED', 'REJECTED', 'VOID'].includes(String(b.status || '').toUpperCase())
    );
    const bookedCount = activeSpaceBookings.length;
    const capacity = Number(space.capacity || 1);
    const remainingSeats = Math.max(0, capacity - bookedCount);
    const baseStatus = normalizeSpaceStatus(space.status);

    let computedStatus = baseStatus;
    if (baseStatus !== 'MAINTENANCE' && baseStatus !== 'INACTIVE') {
      if (bookedCount >= capacity) {
        computedStatus = 'FULL';
      } else if (bookedCount > 0) {
        computedStatus = 'PARTIAL';
      } else {
        computedStatus = 'ACTIVE';
      }
    }

    return {
      ...space,
      typeLabel: getSpaceTypeLabel(space),
      activeBookings: activeSpaceBookings,
      bookedCount,
      remainingSeats,
      computedStatus,
    };
  });

  const filteredSpaces = enrichedSpaces.filter((s) => {
    if (typeFilter === 'all') return true;
    return String(s.type_id ?? s.space_type?.id ?? '') === String(typeFilter);
  });

  const openCreate = () => {
    setEditingSpace(null);
    setForm({
      code: '',
      name: '',
      type_id: spaceTypes[0]?.id ? String(spaceTypes[0].id) : '',
      capacity: 10,
      status: 'ACTIVE',
      location: '',
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (e, space) => {
    e.stopPropagation();
    setEditingSpace(space);
    setForm({
      code: space.code || '',
      name: space.name || '',
      type_id: space.type_id ? String(space.type_id) : spaceTypes[0]?.id ? String(spaceTypes[0].id) : '',
      capacity: Number(space.capacity || 1),
      status: normalizeSpaceStatus(space.status),
      location: space.location || '',
      description: space.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.type_id) {
      alert(isRTL ? 'يرجى اختيار نوع القاعة / المساحة' : 'Please select a space type');
      return;
    }

    try {
      if (editingSpace) {
        await api.put(`/spaces/${editingSpace.id}`, {
          name: form.name.trim(),
          type_id: Number(form.type_id),
          capacity: Math.max(1, Number(form.capacity || 1)),
          location: form.location.trim() || null,
          description: form.description.trim() || null,
        });
      } else {
        await api.post('/spaces', {
          code: form.code.trim(),
          name: form.name.trim(),
          type_id: Number(form.type_id),
          capacity: Math.max(1, Number(form.capacity || 1)),
          status: form.status,
          location: form.location.trim() || null,
          description: form.description.trim() || null,
        });
      }

      await loadSpaces();
      setModalOpen(false);
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'تعذر حفظ بيانات القاعة');
    }
  };

  const handleToggleMaintenance = async (e, space) => {
    e.stopPropagation();
    const current = normalizeSpaceStatus(space.status);
    const nextStatus = current === 'MAINTENANCE' ? 'ACTIVE' : 'MAINTENANCE';

    try {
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
          <h1 className="text-2xl font-bold">
            {isRTL ? 'المساحات والقاعات الذكية' : 'Spaces & Halls'}
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL
              ? 'تُحسب حالة الإشغال والمقاعد المتبقية تلقائياً من الحجوزات؛ اضغط على أي قاعة لرؤية تفاصيل شاغليها'
              : 'Occupancy calculated automatically; click any space to inspect bookings'}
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

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTypeFilter('all')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            typeFilter === 'all'
              ? 'bg-brand-500 text-zinc-950 shadow-sm'
              : 'bg-white dark:bg-hub-card border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
          }`}
        >
          {isRTL ? `الكل (${enrichedSpaces.length})` : `All (${enrichedSpaces.length})`}
        </button>

        {spaceTypes.map((st) => (
          <button
            key={st.id}
            onClick={() => setTypeFilter(String(st.id))}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              String(typeFilter) === String(st.id)
                ? 'bg-brand-500 text-zinc-950 shadow-sm'
                : 'bg-white dark:bg-hub-card border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
            }`}
          >
            {st.name}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white dark:bg-hub-card p-10 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500">
          {isRTL ? 'جاري التحميل...' : 'Loading...'}
        </div>
      ) : filteredSpaces.length === 0 ? (
        <div className="bg-white dark:bg-hub-card p-10 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500">
          {isRTL ? 'لا توجد قاعات أو مساحات مطابقة للفلتر الحالي' : 'No spaces found'}
        </div>
      ) : (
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
                      space.computedStatus === 'ACTIVE'
                        ? 'bg-emerald-500/10 text-emerald-600'
                        : space.computedStatus === 'PARTIAL'
                        ? 'bg-sky-500/10 text-sky-600'
                        : space.computedStatus === 'FULL'
                        ? 'bg-amber-500/10 text-amber-600'
                        : 'bg-red-500/10 text-red-600'
                    }`}
                  >
                    {space.computedStatus === 'ACTIVE' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isRTL ? 'فارغة / متاحة' : 'Available'}
                      </>
                    ) : space.computedStatus === 'PARTIAL' ? (
                      isRTL
                        ? `محجوزة جزئياً (${space.remainingSeats} متبقي)`
                        : `Partial (${space.remainingSeats} left)`
                    ) : space.computedStatus === 'FULL' ? (
                      isRTL ? 'ممتلئة / محجوزة بالكامل' : 'Full / Booked'
                    ) : (
                      <>
                        <Wrench className="w-3.5 h-3.5" />
                        {space.computedStatus === 'INACTIVE'
                          ? isRTL ? 'غير مفعلة' : 'Inactive'
                          : isRTL ? 'صيانة' : 'Maintenance'}
                      </>
                    )}
                  </span>
                </div>

                <div className="mt-3">
                  <span className="text-[11px] font-bold text-brand-600 dark:text-brand-400">
                    {space.typeLabel} {space.code ? `• ${space.code}` : ''}
                  </span>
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
                <div className="text-xs text-zinc-500 truncate max-w-[160px]">
                  {space.location || (isRTL ? 'المقر الرئيسي' : 'Main Hub')}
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
      )}

      {selectedSpaceDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h2 className="text-lg font-bold">{selectedSpaceDetails.name}</h2>
                <p className="text-xs text-zinc-500">
                  {selectedSpaceDetails.typeLabel} • {isRTL ? 'السعة:' : 'Capacity:'}{' '}
                  {selectedSpaceDetails.capacity}
                </p>
              </div>
              <button
                onClick={() => setSelectedSpaceDetails(null)}
                className="p-1.5 text-zinc-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h3 className="text-sm font-bold mb-2 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-brand-500" />
                <span>
                  {isRTL
                    ? 'العملاء والحجوزات الحالية في هذه القاعة:'
                    : 'Active Bookings in this Space:'}
                </span>
              </h3>

              {selectedSpaceDetails.activeBookings.length === 0 ? (
                <p className="text-xs text-zinc-500 p-4 rounded-xl bg-hub-light dark:bg-zinc-900 text-center">
                  {isRTL
                    ? 'القاعة فارغة ومتاحة بالكامل للحجز في جميع الأوقات.'
                    : 'Space is completely empty and available.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto">
                  {selectedSpaceDetails.activeBookings.map((b) => {
                    const startVal = b.start_at || b.start_time || b.start_date || '';
                    const endVal = b.end_at || b.end_time || '';
                    return (
                      <div
                        key={b.id}
                        className="p-3.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between"
                      >
                        <div>
                          <p className="text-sm font-bold">{getCustomerDisplayName(b)}</p>
                          <p className="text-xs text-zinc-500 mt-0.5" dir="ltr">
                            {String(startVal).replace('T', ' ')}
                            {endVal ? ` ➔ ${String(endVal).replace('T', ' ')}` : ''}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-brand-500/15 text-brand-700 dark:text-brand-300 text-xs font-bold">
                          {b.booking_type || b.plan_type || 'HOURLY'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedSpaceDetails(null)}
                className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer"
              >
                {isRTL ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold">
                {editingSpace
                  ? isRTL ? 'تعديل بيانات القاعة' : 'Edit Space'
                  : isRTL ? 'إضافة قاعة جديدة' : 'Add Space'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {!editingSpace && (
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {isRTL ? 'رمز القاعة *' : 'Code *'}
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      placeholder="HALL-01"
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                    />
                  </div>
                )}

                <div className={!editingSpace ? '' : 'sm:col-span-2'}>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'اسم القاعة / المساحة *' : 'Space Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'نوع المساحة *' : 'Space Type *'}
                  </label>
                  <select
                    required
                    value={form.type_id}
                    onChange={(e) => setForm({ ...form, type_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  >
                    <option value="">{isRTL ? '-- اختر النوع --' : '-- Select Type --'}</option>
                    {spaceTypes.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'السعة *' : 'Capacity *'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.capacity}
                    onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
              </div>

              {!editingSpace && (
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'الحالة' : 'Status'}
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  >
                    <option value="ACTIVE">{isRTL ? 'نشطة / متاحة' : 'Active'}</option>
                    <option value="MAINTENANCE">{isRTL ? 'صيانة' : 'Maintenance'}</option>
                    <option value="INACTIVE">{isRTL ? 'غير مفعلة' : 'Inactive'}</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'الموقع / الفرع' : 'Location'}
                </label>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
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
    </div>
  );
}