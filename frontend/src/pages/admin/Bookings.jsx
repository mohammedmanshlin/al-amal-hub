import { useEffect, useState } from 'react';
import { CalendarClock, Check, XCircle, Plus, X, Edit3, UserPlus } from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const INITIAL_BOOKINGS = [
  { id: 1, customer_id: 1, customer_name: 'شركة سمارت تك للحلول الرقمية', space_id: 2, space_name: 'قاعة الاجتماعات التنفيذية A', plan_type: 'hourly', start_time: '2026-12-05T10:00', end_time: '2026-12-05T12:00', total_cost: 16000, status: 'pending' },
  { id: 2, customer_id: 2, customer_name: 'سارة علي الحميري', space_id: 3, space_name: 'مساحة العمل المشتركة (المفتوحة)', plan_type: 'monthly', start_time: '2026-12-05T08:00', end_time: '2027-01-05T18:00', total_cost: 60000, status: 'confirmed' },
];

export default function Bookings() {
  const { isRTL } = useLanguage();
  const [bookings, setBookings] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [isOffline, setIsOffline] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState(null);
  const [form, setForm] = useState({
    customer_id: '',
    space_id: '',
    plan_type: 'hourly',
    start_time: '',
    end_time: '',
  });

  const [quickClientOpen, setQuickClientOpen] = useState(false);
  const [quickClient, setQuickClient] = useState({ name: '', phone: '', customer_type: 'individual' });

  const loadAll = async () => {
    try {
      const [bookRes, custRes, spaceRes] = await Promise.all([
        api.get('/bookings'),
        api.get('/customers'),
        api.get('/spaces'),
      ]);
      setBookings(bookRes.data?.data || bookRes.data || []);
      setCustomers(custRes.data?.data || custRes.data || []);
      setSpaces(spaceRes.data?.data || spaceRes.data || []);
      setIsOffline(false);
    } catch {
      const savedBooks = JSON.parse(localStorage.getItem('alamal_demo_bookings') || 'null');
      const savedCusts = JSON.parse(localStorage.getItem('alamal_demo_customers') || '[]');
      const savedSpaces = JSON.parse(localStorage.getItem('alamal_demo_spaces') || '[]');

      setBookings(savedBooks || INITIAL_BOOKINGS);
      setCustomers(savedCusts);
      setSpaces(savedSpaces);
      setIsOffline(true);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const saveDemoBookings = (list) => {
    setBookings(list);
    localStorage.setItem('alamal_demo_bookings', JSON.stringify(list));
  };

  // حساب السعر التقديري تلقائياً بناءً على القاعة والمدة ونوع الاشتراك
  const calculateEstimatedCost = () => {
    const space = spaces.find((s) => String(s.id) === String(form.space_id));
    if (!space) return 0;
    const rate = Number(space.hourly_rate || 0);
    if (form.plan_type === 'monthly') return rate * 40; // باقة شهرية مخفضة
    if (form.plan_type === 'daily') return rate * 6; // باقة يومية (6 ساعات)

    if (form.start_time && form.end_time) {
      const hours = Math.max(
        1,
        Math.ceil((new Date(form.end_time) - new Date(form.start_time)) / (1000 * 60 * 60))
      );
      return hours * rate;
    }
    return rate;
  };

  const openCreateModal = () => {
    setEditingBooking(null);
    setQuickClientOpen(false);
    setForm({
      customer_id: customers[0]?.id || '',
      space_id: spaces[0]?.id || '',
      plan_type: 'hourly',
      start_time: '',
      end_time: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (booking) => {
    setEditingBooking(booking);
    setQuickClientOpen(false);
    setForm({
      customer_id: booking.customer_id || '',
      space_id: booking.space_id || '',
      plan_type: booking.plan_type || 'hourly',
      start_time: booking.start_time || '',
      end_time: booking.end_time || '',
    });
    setModalOpen(true);
  };

  const handleQuickAddCustomer = async () => {
    if (!quickClient.name.trim() || !quickClient.phone.trim()) {
      alert(isRTL ? 'أدخل اسم العميل ورقم جواله' : 'Enter customer name and phone');
      return;
    }

    try {
      if (isOffline) {
        const newCust = { id: Date.now(), ...quickClient, email: '', is_active: true };
        const updatedCusts = [newCust, ...customers];
        setCustomers(updatedCusts);
        localStorage.setItem('alamal_demo_customers', JSON.stringify(updatedCusts));
        setForm({ ...form, customer_id: newCust.id });
        setQuickClient({ name: '', phone: '', customer_type: 'individual' });
        setQuickClientOpen(false);
        return;
      }

      const res = await api.post('/customers', quickClient);
      const created = res.data?.data || res.data;
      await loadAll();
      if (created?.id) setForm({ ...form, customer_id: created.id });
      setQuickClientOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر إضافة العميل السريع');
    }
  };

  const handleSaveBooking = async (e) => {
    e.preventDefault();
    const chosenCustomer = customers.find((c) => String(c.id) === String(form.customer_id));
    const chosenSpace = spaces.find((s) => String(s.id) === String(form.space_id));

    if (!chosenCustomer || !chosenSpace) {
      alert(isRTL ? 'يرجى اختيار العميل والقاعة أولاً' : 'Please select customer and space');
      return;
    }

    if (new Date(form.end_time) <= new Date(form.start_time)) {
      alert(isRTL ? 'يجب أن يكون وقت النهاية بعد وقت البداية!' : 'End time must be after start time');
      return;
    }

    // فحص التعارض الزمني والسعة تلقائياً في الواجهة
    const overlappingBookings = bookings.filter((b) => {
      if (editingBooking && b.id === editingBooking.id) return false;
      if (b.status === 'cancelled') return false;
      if (String(b.space_id) !== String(chosenSpace.id)) return false;
      return new Date(form.start_time) < new Date(b.end_time) && new Date(form.end_time) > new Date(b.start_time);
    });

    if (overlappingBookings.length >= Number(chosenSpace.capacity || 1)) {
      alert(
        isRTL
          ? `عذراً! "${chosenSpace.name}" ممتلئة أو محجوزة في هذا التوقيت. اختر قاعة أخرى متاحة أو وقتاً مختلفاً.`
          : 'This space is already full/booked during the selected time slot.'
      );
      return;
    }

    try {
      if (isOffline) {
        const bookingRecord = {
          customer_id: chosenCustomer.id,
          customer_name: chosenCustomer.name,
          space_id: chosenSpace.id,
          space_name: chosenSpace.name,
          plan_type: form.plan_type,
          start_time: form.start_time,
          end_time: form.end_time,
          total_cost: calculateEstimatedCost(),
        };

        if (editingBooking) {
          saveDemoBookings(
            bookings.map((b) => (b.id === editingBooking.id ? { ...b, ...bookingRecord } : b))
          );
        } else {
          saveDemoBookings([{ id: Date.now(), ...bookingRecord, status: 'pending' }, ...bookings]);
        }
        setModalOpen(false);
        return;
      }

      if (editingBooking) {
        await api.put(`/bookings/${editingBooking.id}`, form);
      } else {
        await api.post('/bookings', form);
      }
      await loadAll();
      setModalOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'تعارض في وقت الحجز أو خطأ في البيانات');
    }
  };

  const handleConfirm = async (id) => {
    try {
      if (isOffline) {
        saveDemoBookings(bookings.map((b) => (b.id === id ? { ...b, status: 'confirmed' } : b)));
        return;
      }
      await api.post(`/bookings/${id}/confirm`);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر تأكيد الحجز');
    }
  };

  const handleCancelWithReason = async (id) => {
    const reason = window.prompt(
      isRTL ? 'يرجى كتابة سبب إلغاء الحجز (إلزامي):' : 'Please enter cancellation reason (required):'
    );
    if (!reason || !reason.trim()) return;

    try {
      if (isOffline) {
        saveDemoBookings(
          bookings.map((b) => (b.id === id ? { ...b, status: 'cancelled', cancel_reason: reason } : b))
        );
        return;
      }
      await api.post(`/bookings/${id}/cancel`, { reason });
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر إلغاء الحجز');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{isRTL ? 'إدارة الحجوزات والجدولة الذكية' : 'Smart Bookings & Scheduling'}</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL ? 'فحص تلقائي للتعارض الزمني وحساب التكلفة حسب نوع الحجز (ساعي / يومي / شهري)' : 'Automatic conflict detection and dynamic rate calculation'}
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

      <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 text-xs font-bold text-zinc-500">
                <th className="py-3.5 px-5">{isRTL ? 'العميل' : 'Customer'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'القاعة / المساحة' : 'Space'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'النوع' : 'Plan'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'الفترة الزمنية' : 'Time Range'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'التكلفة' : 'Cost'}</th>
                <th className="py-3.5 px-5">{isRTL ? 'الحالة' : 'Status'}</th>
                <th className="py-3.5 px-5 text-center">{isRTL ? 'الإجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td className="py-4 px-5 font-bold">{b.customer_name || b.customer?.name}</td>
                  <td className="py-4 px-5">{b.space_name || b.space?.name}</td>
                  <td className="py-4 px-5 text-xs font-bold text-brand-600 dark:text-brand-400">
                    {b.plan_type === 'monthly' ? 'شهري' : b.plan_type === 'daily' ? 'يومي' : 'بالساعة'}
                  </td>
                  <td className="py-4 px-5 text-xs" dir="ltr">
                    {b.start_time?.replace('T', ' ')} ➔ {b.end_time?.replace('T', ' ')}
                  </td>
                  <td className="py-4 px-5 text-xs font-extrabold">
                    {Number(b.total_cost || 0).toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
                  </td>
                  <td className="py-4 px-5">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        b.status === 'confirmed'
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : b.status === 'cancelled'
                          ? 'bg-red-500/10 text-red-600'
                          : 'bg-amber-500/10 text-amber-600'
                      }`}
                    >
                      {b.status === 'confirmed' ? (isRTL ? 'مؤكد' : 'Confirmed') : b.status === 'cancelled' ? (isRTL ? 'ملغي' : 'Cancelled') : (isRTL ? 'قيد الانتظار' : 'Pending')}
                    </span>
                  </td>
                  <td className="py-4 px-5">
                    <div className="flex items-center justify-center gap-2">
                      {b.status !== 'cancelled' && (
                        <button onClick={() => openEditModal(b)} title={isRTL ? 'تعديل' : 'Edit'} className="p-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-brand-600 cursor-pointer">
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      {b.status === 'pending' && (
                        <button onClick={() => handleConfirm(b.id)} title={isRTL ? 'تأكيد' : 'Confirm'} className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-500/10 cursor-pointer">
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      {b.status !== 'cancelled' && (
                        <button onClick={() => handleCancelWithReason(b.id)} title={isRTL ? 'إلغاء مع السبب' : 'Cancel'} className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer">
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-brand-500" />
                <span>{editingBooking ? (isRTL ? 'تعديل بيانات الحجز' : 'Edit Booking') : (isRTL ? 'إنشاء حجز جديد' : 'Create Booking')}</span>
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSaveBooking} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold">{isRTL ? 'العميل *' : 'Customer *'}</label>
                  <button type="button" onClick={() => setQuickClientOpen(!quickClientOpen)} className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer">
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{quickClientOpen ? (isRTL ? 'إغلاق' : 'Close') : (isRTL ? '+ عميل جديد سريع' : '+ Quick Add')}</span>
                  </button>
                </div>

                {quickClientOpen ? (
                  <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/30 space-y-2.5 mb-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input type="text" placeholder={isRTL ? 'اسم العميل' : 'Name'} value={quickClient.name} onChange={(e) => setQuickClient({ ...quickClient, name: e.target.value })} className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs" />
                      <input type="tel" placeholder={isRTL ? 'الجوال' : 'Phone'} value={quickClient.phone} onChange={(e) => setQuickClient({ ...quickClient, phone: e.target.value })} className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs" />
                    </div>
                    <button type="button" onClick={handleQuickAddCustomer} className="w-full py-1.5 rounded-lg bg-brand-500 text-zinc-950 font-bold text-xs cursor-pointer">
                      {isRTL ? 'حفظ واختيار العميل' : 'Save & Select'}
                    </button>
                  </div>
                ) : (
                  <select required value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm">
                    <option value="">{isRTL ? '-- اختر العميل --' : '-- Select Customer --'}</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'القاعة / المساحة *' : 'Space *'}</label>
                  <select required value={form.space_id} onChange={(e) => setForm({ ...form, space_id: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm">
                    <option value="">{isRTL ? '-- اختر القاعة --' : '-- Select Space --'}</option>
                    {spaces.map((s) => {
                      const activeCount = bookings.filter((b) => String(b.space_id) === String(s.id) && b.status !== 'cancelled').length;
                      const isFull = s.status === 'maintenance' || activeCount >= Number(s.capacity || 1);
                      return (
                        <option key={s.id} value={s.id}>
                          {s.name} — {isFull ? (isRTL ? '[ممتلئة/صيانة]' : '[Full]') : (isRTL ? `[متاح ${s.capacity - activeCount}]` : `[Available]`)}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'نوع الحجز / الاشتراك' : 'Booking Plan'}</label>
                  <select value={form.plan_type} onChange={(e) => setForm({ ...form, plan_type: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm">
                    <option value="hourly">{isRTL ? 'بالساعة' : 'Hourly'}</option>
                    <option value="daily">{isRTL ? 'يومي' : 'Daily'}</option>
                    <option value="monthly">{isRTL ? 'شهري' : 'Monthly'}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'وقت البداية *' : 'Start Time *'}</label>
                  <input type="datetime-local" required value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'وقت النهاية *' : 'End Time *'}</label>
                  <input type="datetime-local" required value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs" />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-900 flex items-center justify-between text-xs">
                <span className="font-bold text-zinc-600 dark:text-zinc-400">{isRTL ? 'التكلفة المحسوبة تلقائياً:' : 'Estimated Cost:'}</span>
                <span className="text-sm font-extrabold text-brand-600 dark:text-brand-400">
                  {calculateEstimatedCost().toLocaleString()} {isRTL ? 'ر.ي' : 'YER'}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer">{isRTL ? 'إلغاء' : 'Cancel'}</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer">{isRTL ? 'حفظ الحجز' : 'Save Booking'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}