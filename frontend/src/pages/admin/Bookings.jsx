import { useEffect, useState } from 'react';
import { CalendarClock, Check, XCircle, Plus, X, Edit3, UserPlus } from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const BOOKING_TYPES = [
  { value: 'HOURLY', ar: 'بالساعة', en: 'Hourly' },
  { value: 'DAILY', ar: 'يومي', en: 'Daily' },
  { value: 'WEEKLY', ar: 'أسبوعي', en: 'Weekly' },
  { value: 'MONTHLY', ar: 'شهري', en: 'Monthly' },
];

const toDateTimeLocal = (val) => {
  if (!val) return '';
  return String(val).replace(' ', 'T').slice(0, 16);
};

const toDateOnly = (val) => {
  if (!val) return '';
  return String(val).slice(0, 10);
};

const getCustomerDisplayName = (c) =>
  c?.full_name || c?.company_name || c?.name || c?.contact_person || `#${c?.id || ''}`;

export default function Bookings() {
  const { isRTL } = useLanguage();
  const [bookings, setBookings] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState(null);
  const [form, setForm] = useState({
    customer_id: '',
    space_id: '',
    booking_type: 'HOURLY',
    start_at: '',
    end_at: '',
    start_date: '',
    units: 1,
    seats: 1,
    notes: '',
  });

  const [quickClientOpen, setQuickClientOpen] = useState(false);
  const [quickClient, setQuickClient] = useState({
    customer_type: 'INDIVIDUAL',
    full_name: '',
    company_name: '',
    contact_person: '',
    phone: '',
    email: '',
  });

  const loadAll = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [bookRes, custRes, spaceRes] = await Promise.all([
        api.get('/bookings'),
        api.get('/customers'),
        api.get('/spaces'),
      ]);
      const bList = bookRes.data?.data ?? bookRes.data ?? [];
      const cList = custRes.data?.data ?? custRes.data ?? [];
      const sList = spaceRes.data?.data ?? spaceRes.data ?? [];

      setBookings(Array.isArray(bList) ? bList : []);
      setCustomers(Array.isArray(cList) ? cList : []);
      setSpaces(Array.isArray(sList) ? sList : []);
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          (isRTL ? 'تعذر جلب بيانات الحجوزات من الخادم' : 'Failed to load bookings from server')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const calculateEstimatedCost = () => {
    const space = spaces.find((s) => String(s.id) === String(form.space_id));
    if (!space) return 0;
    const rate = Number(space.hourly_rate || space.rate_per_hour || 0);
    const units = Math.max(1, Number(form.units || 1));

    if (form.booking_type === 'HOURLY') {
      if (form.start_at && form.end_at) {
        const hours = Math.max(
          1,
          Math.ceil((new Date(form.end_at) - new Date(form.start_at)) / (1000 * 60 * 60))
        );
        return hours * rate;
      }
      return rate;
    }
    if (form.booking_type === 'DAILY') return rate * 6 * units;
    if (form.booking_type === 'WEEKLY') return rate * 30 * units;
    if (form.booking_type === 'MONTHLY') return rate * 40 * units;
    return rate * units;
  };

  const openCreateModal = () => {
    setEditingBooking(null);
    setQuickClientOpen(false);
    setForm({
      customer_id: customers[0]?.id ? String(customers[0].id) : '',
      space_id: spaces[0]?.id ? String(spaces[0].id) : '',
      booking_type: 'HOURLY',
      start_at: '',
      end_at: '',
      start_date: toDateOnly(new Date().toISOString()),
      units: 1,
      seats: 1,
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (booking) => {
    setEditingBooking(booking);
    setQuickClientOpen(false);
    const bType = String(booking.booking_type || booking.plan_type || 'HOURLY').toUpperCase();
    setForm({
      customer_id: booking.customer_id ? String(booking.customer_id) : '',
      space_id: booking.space_id ? String(booking.space_id) : '',
      booking_type: bType,
      start_at: toDateTimeLocal(booking.start_at || booking.start_time),
      end_at: toDateTimeLocal(booking.end_at || booking.end_time),
      start_date: toDateOnly(booking.start_date || booking.start_at || booking.start_time),
      units: booking.units || 1,
      seats: booking.seats || 1,
      notes: booking.notes || '',
    });
    setModalOpen(true);
  };

  const handleQuickAddCustomer = async () => {
    const isCompany = quickClient.customer_type === 'COMPANY';
    if (!quickClient.phone.trim()) {
      alert(isRTL ? 'أدخل رقم جوال العميل' : 'Enter customer phone');
      return;
    }
    if (!isCompany && !quickClient.full_name.trim()) {
      alert(isRTL ? 'أدخل اسم العميل الكامل' : 'Enter customer full name');
      return;
    }
    if (isCompany && (!quickClient.company_name.trim() || !quickClient.contact_person.trim())) {
      alert(isRTL ? 'أدخل اسم الشركة واسم جهة الاتصال' : 'Enter company name and contact person');
      return;
    }

    try {
      const payload = {
        customer_type: quickClient.customer_type,
        full_name: !isCompany ? quickClient.full_name.trim() : undefined,
        company_name: isCompany ? quickClient.company_name.trim() : undefined,
        contact_person: isCompany ? quickClient.contact_person.trim() : undefined,
        phone: quickClient.phone.trim(),
        email: quickClient.email.trim() || undefined,
      };

      const res = await api.post('/customers', payload);
      const created = res.data?.data ?? res.data;
      await loadAll();
      if (created?.id) {
        setForm((prev) => ({ ...prev, customer_id: String(created.id) }));
      }
      setQuickClient({
        customer_type: 'INDIVIDUAL',
        full_name: '',
        company_name: '',
        contact_person: '',
        phone: '',
        email: '',
      });
      setQuickClientOpen(false);
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'تعذر إضافة العميل السريع');
    }
  };

  const handleSaveBooking = async (e) => {
    e.preventDefault();
    if (!form.space_id) {
      alert(isRTL ? 'يرجى اختيار القاعة / المساحة' : 'Please select a space');
      return;
    }

    const isHourly = form.booking_type === 'HOURLY';
    if (isHourly && new Date(form.end_at) <= new Date(form.start_at)) {
      alert(isRTL ? 'يجب أن يكون وقت النهاية بعد وقت البداية' : 'End time must be after start time');
      return;
    }

    try {
      if (editingBooking) {
        const updatePayload = {
          space_id: Number(form.space_id),
          ...(isHourly
            ? { start_at: form.start_at, end_at: form.end_at }
            : { start_date: form.start_date, units: Number(form.units || 1) }),
          seats: Number(form.seats || 1),
          notes: form.notes || undefined,
        };
        await api.put(`/bookings/${editingBooking.id}`, updatePayload);
      } else {
        const createPayload = {
          space_id: Number(form.space_id),
          customer_id: form.customer_id ? Number(form.customer_id) : null,
          booking_type: form.booking_type,
          ...(isHourly
            ? { start_at: form.start_at, end_at: form.end_at }
            : { start_date: form.start_date, units: Number(form.units || 1) }),
          seats: Number(form.seats || 1),
          notes: form.notes || undefined,
        };
        await api.post('/bookings', createPayload);
      }

      await loadAll();
      setModalOpen(false);
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'تعذر حفظ الحجز');
    }
  };

  const handleConfirm = async (id) => {
    try {
      await api.post(`/bookings/${id}/confirm`);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر تأكيد الحجز');
    }
  };

  const handleCancelWithReason = async (id) => {
    const reason = window.prompt(
      isRTL ? 'يرجى كتابة سبب إلغاء الحجز (3 أحرف على الأقل):' : 'Enter cancellation reason (min 3 chars):'
    );
    if (!reason || reason.trim().length < 3) return;

    try {
      await api.post(`/bookings/${id}/cancel`, { reason: reason.trim() });
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر إلغاء الحجز');
    }
  };

  const renderBookingTypeLabel = (b) => {
    const code = String(b.booking_type || b.plan_type || 'HOURLY').toUpperCase();
    const found = BOOKING_TYPES.find((t) => t.value === code);
    return found ? (isRTL ? found.ar : found.en) : code;
  };

  const renderStatusBadge = (status) => {
    const st = String(status || '').toUpperCase();
    if (['CONFIRMED', 'ACTIVE', 'COMPLETED'].includes(st)) {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600">
          {isRTL ? 'مؤكد' : 'Confirmed'}
        </span>
      );
    }
    if (['CANCELLED', 'REJECTED', 'VOID'].includes(st)) {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/10 text-red-600">
          {isRTL ? 'ملغي' : 'Cancelled'}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600">
        {isRTL ? 'قيد الانتظار' : 'Pending'}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {isRTL ? 'إدارة الحجوزات والجدولة الذكية' : 'Smart Bookings & Scheduling'}
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL
              ? 'فحص تلقائي للتعارض الزمني وحساب التكلفة حسب نوع الحجز (ساعي / يومي / أسبوعي / شهري)'
              : 'Automatic conflict detection and dynamic rate calculation'}
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isRTL ? 'حجز جديد' : 'New Booking'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 text-xs font-bold text-zinc-500">
                <th className="py-3.5 px-5">{isRTL ? 'العميل' : 'Customer'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'القاعة / المساحة' : 'Space'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'النوع' : 'Type'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'الفترة الزمنية' : 'Time Range'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'التكلفة' : 'Cost'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'الحالة' : 'Status'}</th>
                <th className="py-3.5 px-5 text-center">{isRTL ? 'الإجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-zinc-500">
                    {isRTL ? 'جاري التحميل...' : 'Loading...'}
                  </td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-zinc-500">
                    {isRTL ? 'لا توجد حجوزات مسجلة حالياً' : 'No bookings found'}
                  </td>
                </tr>
              ) : (
                bookings.map((b) => {
                  const st = String(b.status || '').toUpperCase();
                  const startVal = b.start_at || b.start_time || b.start_date || '';
                  const endVal = b.end_at || b.end_time || '';
                  return (
                    <tr key={b.id}>
                      <td className="py-4 px-5 font-bold">
                        {b.customer_name || getCustomerDisplayName(b.customer) || '—'}
                      </td>
                      <td className="py-4 px-5">{b.space_name || b.space?.name || '—'}</td>
                      <td className="py-4 px-5 text-xs font-bold text-brand-600 dark:text-brand-400">
                        {renderBookingTypeLabel(b)}
                      </td>
                      <td className="py-4 px-5 text-xs" dir="ltr">
                        {String(startVal).replace('T', ' ')}
                        {endVal ? ` ➔ ${String(endVal).replace('T', ' ')}` : ''}
                      </td>
                      <td className="py-4 px-5 text-xs font-extrabold">
                        {Number(b.total_cost || b.total_amount || 0).toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
                      </td>
                      <td className="py-4 px-5">{renderStatusBadge(b.status)}</td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-center gap-2">
                          {!['CANCELLED', 'VOID'].includes(st) && (
                            <button
                              onClick={() => openEditModal(b)}
                              title={isRTL ? 'تعديل' : 'Edit'}
                              className="p-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-brand-600 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {st === 'PENDING' && (
                            <button
                              onClick={() => handleConfirm(b.id)}
                              title={isRTL ? 'تأكيد' : 'Confirm'}
                              className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          )}
                          {!['CANCELLED', 'VOID'].includes(st) && (
                            <button
                              onClick={() => handleCancelWithReason(b.id)}
                              title={isRTL ? 'إلغاء مع السبب' : 'Cancel'}
                              className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-brand-500" />
                <span>
                  {editingBooking
                    ? isRTL ? 'تعديل بيانات الحجز' : 'Edit Booking'
                    : isRTL ? 'إنشاء حجز جديد' : 'Create Booking'}
                </span>
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBooking} className="space-y-4">
              {!editingBooking && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold">{isRTL ? 'العميل' : 'Customer'}</label>
                    <button
                      type="button"
                      onClick={() => setQuickClientOpen(!quickClientOpen)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>
                        {quickClientOpen
                          ? isRTL ? 'إغلاق' : 'Close'
                          : isRTL ? '+ عميل جديد سريع' : '+ Quick Add'}
                      </span>
                    </button>
                  </div>

                  {quickClientOpen ? (
                    <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/30 space-y-2.5 mb-2">
                      <select
                        value={quickClient.customer_type}
                        onChange={(e) => setQuickClient({ ...quickClient, customer_type: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                      >
                        <option value="INDIVIDUAL">{isRTL ? 'فرد' : 'Individual'}</option>
                        <option value="COMPANY">{isRTL ? 'شركة / جهة' : 'Company'}</option>
                      </select>

                      {quickClient.customer_type === 'COMPANY' ? (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder={isRTL ? 'اسم الشركة *' : 'Company Name *'}
                            value={quickClient.company_name}
                            onChange={(e) => setQuickClient({ ...quickClient, company_name: e.target.value })}
                            className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                          />
                          <input
                            type="text"
                            placeholder={isRTL ? 'الشخص المسؤول *' : 'Contact Person *'}
                            value={quickClient.contact_person}
                            onChange={(e) => setQuickClient({ ...quickClient, contact_person: e.target.value })}
                            className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                          />
                        </div>
                      ) : (
                        <input
                          type="text"
                          placeholder={isRTL ? 'الاسم الكامل *' : 'Full Name *'}
                          value={quickClient.full_name}
                          onChange={(e) => setQuickClient({ ...quickClient, full_name: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                        />
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="tel"
                          placeholder={isRTL ? 'الجوال *' : 'Phone *'}
                          value={quickClient.phone}
                          onChange={(e) => setQuickClient({ ...quickClient, phone: e.target.value })}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                        />
                        <input
                          type="email"
                          placeholder={isRTL ? 'البريد (اختياري)' : 'Email (optional)'}
                          value={quickClient.email}
                          onChange={(e) => setQuickClient({ ...quickClient, email: e.target.value })}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleQuickAddCustomer}
                        className="w-full py-1.5 rounded-lg bg-brand-500 text-zinc-950 font-bold text-xs cursor-pointer"
                      >
                        {isRTL ? 'حفظ واختيار العميل' : 'Save & Select'}
                      </button>
                    </div>
                  ) : (
                    <select
                      value={form.customer_id}
                      onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                    >
                      <option value="">{isRTL ? '-- اختر العميل (اختياري) --' : '-- Select Customer --'}</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {getCustomerDisplayName(c)} {c.phone ? `(${c.phone})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'القاعة / المساحة *' : 'Space *'}</label>
                  <select
                    required
                    value={form.space_id}
                    onChange={(e) => setForm({ ...form, space_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  >
                    <option value="">{isRTL ? '-- اختر القاعة --' : '-- Select Space --'}</option>
                    {spaces.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code || s.id})
                      </option>
                    ))}
                  </select>
                </div>

                {!editingBooking && (
                  <div>
                    <label className="block text-xs font-bold mb-1">{isRTL ? 'نوع الحجز *' : 'Booking Type *'}</label>
                    <select
                      value={form.booking_type}
                      onChange={(e) => setForm({ ...form, booking_type: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                    >
                      {BOOKING_TYPES.map((bt) => (
                        <option key={bt.value} value={bt.value}>
                          {isRTL ? bt.ar : bt.en}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {form.booking_type === 'HOURLY' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">{isRTL ? 'وقت البداية *' : 'Start At *'}</label>
                    <input
                      type="datetime-local"
                      required
                      value={form.start_at}
                      onChange={(e) => setForm({ ...form, start_at: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">{isRTL ? 'وقت النهاية *' : 'End At *'}</label>
                    <input
                      type="datetime-local"
                      required
                      value={form.end_at}
                      onChange={(e) => setForm({ ...form, end_at: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">{isRTL ? 'تاريخ البداية *' : 'Start Date *'}</label>
                    <input
                      type="date"
                      required
                      value={form.start_date}
                      onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">{isRTL ? 'عدد الوحدات' : 'Units'}</label>
                    <input
                      type="number"
                      min="1"
                      value={form.units}
                      onChange={(e) => setForm({ ...form, units: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'عدد المقاعد' : 'Seats'}</label>
                  <input
                    type="number"
                    min="1"
                    value={form.seats}
                    onChange={(e) => setForm({ ...form, seats: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'ملاحظات' : 'Notes'}</label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-900 flex items-center justify-between text-xs">
                <span className="font-bold text-zinc-600 dark:text-zinc-400">
                  {isRTL ? 'التكلفة التقديرية:' : 'Estimated Cost:'}
                </span>
                <span className="text-sm font-extrabold text-brand-600 dark:text-brand-400">
                  {calculateEstimatedCost().toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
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
                  {isRTL ? 'حفظ الحجز' : 'Save Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}