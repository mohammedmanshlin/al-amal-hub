import { useEffect, useState } from 'react';
import {
  Briefcase,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Power,
  Edit3,
  X,
  FileQuestion,
  Check,
  Eye,
  Building2,
  CalendarClock,
} from 'lucide-react';
import api from '../../api/axios';
import { useLanguage } from '../../context/LanguageContext';

const INITIAL_CUSTOMERS = [
  { id: 1, name: 'شركة سمارت تك للحلول الرقمية', customer_type: 'company', phone: '777112233', email: 'info@smarttech.ye', is_active: true },
  { id: 2, name: 'سارة علي الحميري', customer_type: 'individual', phone: '771445566', email: 'sara@startup.ye', is_active: true },
];

const INITIAL_REQUESTS = [
  { id: 1, applicant_name: 'مؤسسة بريق للتجارة', request_type: 'مكتب خاص (4 مقاعد)', phone: '773998877', status: 'pending', created_at: '2026-12-04' },
];

export default function Customers() {
  const { isRTL } = useLanguage();
  const [activeTab, setActiveTab] = useState('customers');
  const [customers, setCustomers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [search, setSearch] = useState('');
  const [isOffline, setIsOffline] = useState(false);

  // نافذة إضافة / تعديل عميل مع إمكانية ربط قاعة واشتراك مباشرة
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState({
    name: '',
    customer_type: 'company',
    phone: '',
    email: '',
    assign_space_id: '',
    plan_type: 'monthly',
    start_time: '',
    end_time: '',
  });

  // نافذة تفاصيل العميل عند الضغط عليه
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  // نافذة إضافة طلب عميل
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [reqForm, setReqForm] = useState({ applicant_name: '', request_type: 'شهري', phone: '' });

  const loadData = async () => {
    try {
      const [custRes, reqRes, bookRes, spaceRes] = await Promise.all([
        api.get('/customers'),
        api.get('/customer-requests'),
        api.get('/bookings'),
        api.get('/spaces'),
      ]);
      setCustomers(custRes.data?.data || custRes.data || []);
      setRequests(reqRes.data?.data || reqRes.data || []);
      setBookings(bookRes.data?.data || bookRes.data || []);
      setSpaces(spaceRes.data?.data || spaceRes.data || []);
      setIsOffline(false);
    } catch {
      const savedCust = JSON.parse(localStorage.getItem('alamal_demo_customers') || 'null');
      const savedReqs = JSON.parse(localStorage.getItem('alamal_demo_requests') || 'null');
      const savedBooks = JSON.parse(localStorage.getItem('alamal_demo_bookings') || '[]');
      const savedSpaces = JSON.parse(localStorage.getItem('alamal_demo_spaces') || '[]');

      if (savedCust) {
        setCustomers(savedCust);
      } else {
        setCustomers(INITIAL_CUSTOMERS);
        localStorage.setItem('alamal_demo_customers', JSON.stringify(INITIAL_CUSTOMERS));
      }
      setRequests(savedReqs || INITIAL_REQUESTS);
      setBookings(savedBooks);
      setSpaces(savedSpaces);
      setIsOffline(true);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveDemoCustomers = (list) => {
    setCustomers(list);
    localStorage.setItem('alamal_demo_customers', JSON.stringify(list));
  };

  const openCreateModal = () => {
    setEditingCustomer(null);
    setForm({
      name: '',
      customer_type: 'company',
      phone: '',
      email: '',
      assign_space_id: '',
      plan_type: 'monthly',
      start_time: new Date().toISOString().slice(0, 16),
      end_time: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (e, customer) => {
    e.stopPropagation();
    setEditingCustomer(customer);
    setForm({
      name: customer.name || '',
      customer_type: customer.customer_type || 'company',
      phone: customer.phone || '',
      email: customer.email || '',
      assign_space_id: '',
      plan_type: 'monthly',
      start_time: '',
      end_time: '',
    });
    setModalOpen(true);
  };

  // حساب القاعات المتاحة حالياً للربط المباشر عند إضافة عميل
  const availableSpaces = spaces.filter((s) => {
    if (s.status === 'maintenance') return false;
    const activeCount = bookings.filter(
      (b) => String(b.space_id) === String(s.id) && b.status !== 'cancelled'
    ).length;
    return activeCount < (s.capacity || 1);
  });

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    try {
      if (isOffline) {
        if (editingCustomer) {
          saveDemoCustomers(
            customers.map((c) => (c.id === editingCustomer.id ? { ...c, ...form } : c))
          );
        } else {
          const newCustId = Date.now();
          const newCustomer = {
            id: newCustId,
            name: form.name,
            customer_type: form.customer_type,
            phone: form.phone,
            email: form.email,
            is_active: true,
          };
          saveDemoCustomers([newCustomer, ...customers]);

          // إذا اختار الموظف قاعة للعميل مباشرة، ننشئ له الحجز/الاشتراك تلقائياً
          if (form.assign_space_id) {
            const chosenSpace = spaces.find((s) => String(s.id) === String(form.assign_space_id));
            if (chosenSpace) {
              const newBooking = {
                id: newCustId + 1,
                customer_id: newCustId,
                customer_name: newCustomer.name,
                space_id: chosenSpace.id,
                space_name: chosenSpace.name,
                plan_type: form.plan_type,
                start_time: form.start_time || new Date().toISOString().slice(0, 16),
                end_time: form.end_time || '2027-01-05T18:00',
                status: 'confirmed',
              };
              const updatedBooks = [newBooking, ...bookings];
              setBookings(updatedBooks);
              localStorage.setItem('alamal_demo_bookings', JSON.stringify(updatedBooks));
            }
          }
        }
        setModalOpen(false);
        return;
      }

      if (editingCustomer) {
        await api.put(`/customers/${editingCustomer.id}`, form);
      } else {
        const res = await api.post('/customers', form);
        const createdId = res.data?.data?.id || res.data?.id;
        if (createdId && form.assign_space_id) {
          await api.post('/bookings', {
            customer_id: createdId,
            space_id: form.assign_space_id,
            plan_type: form.plan_type,
            start_time: form.start_time,
            end_time: form.end_time,
          });
        }
      }
      await loadData();
      setModalOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'حدث خطأ أثناء حفظ العميل');
    }
  };

  const toggleCustomerStatus = async (e, cust) => {
    e.stopPropagation();
    const action = cust.is_active ? 'deactivate' : 'activate';
    try {
      if (isOffline) {
        saveDemoCustomers(
          customers.map((c) => (c.id === cust.id ? { ...c, is_active: !c.is_active } : c))
        );
        return;
      }
      await api.post(`/customers/${cust.id}/${action}`);
      await loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر تغيير حالة العميل');
    }
  };

  const handleAddRequest = async (e) => {
    e.preventDefault();
    try {
      if (isOffline) {
        const updated = [
          { id: Date.now(), ...reqForm, status: 'pending', created_at: new Date().toISOString().slice(0, 10) },
          ...requests,
        ];
        setRequests(updated);
        localStorage.setItem('alamal_demo_requests', JSON.stringify(updated));
        setReqModalOpen(false);
        return;
      }
      await api.post('/customer-requests', reqForm);
      await loadData();
      setReqModalOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر إضافة الطلب');
    }
  };

  // اعتماد الطلب: ينقله إلى قائمة العملاء ويخفيه من شاشة الانتظار فوراً
  const handleApproveRequest = async (reqItem) => {
    try {
      if (isOffline) {
        const newCust = {
          id: Date.now(),
          name: reqItem.applicant_name,
          customer_type: 'company',
          phone: reqItem.phone,
          email: '',
          is_active: true,
        };
        saveDemoCustomers([newCust, ...customers]);

        const updatedReqs = requests.map((r) =>
          r.id === reqItem.id ? { ...r, status: 'approved' } : r
        );
        setRequests(updatedReqs);
        localStorage.setItem('alamal_demo_requests', JSON.stringify(updatedReqs));
        return;
      }
      await api.post(`/customer-requests/${reqItem.id}/status`, { status: 'approved' });
      await loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر اعتماد الطلب');
    }
  };

  // الطلبات المعلقة فقط هي التي تظهر في شاشة الانتظار
  const pendingRequests = requests.filter((r) => r.status !== 'approved' && r.status !== 'rejected');

  const filteredCustomers = customers.filter(
    (c) =>
      c.name?.toLowerCase().includes(search.toLowerCase()) ||
      c.phone?.includes(search) ||
      c.email?.toLowerCase().includes(search.toLowerCase())
  );

  // جلب حجوزات واشتراكات العميل المحدد عند الضغط عليه
  const customerBookings = selectedCustomer
    ? bookings.filter((b) => String(b.customer_id) === String(selectedCustomer.id))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{isRTL ? 'العملاء وطلبات الانضمام' : 'Customers & Requests'}</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL ? 'اضغط على أي عميل لعرض قاعاته المحجوزة وتفاصيل اشتراكه، أو اعتمد الطلبات المعلقة' : 'Click any customer to view linked spaces & subscriptions'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setReqForm({ applicant_name: '', request_type: 'شهري', phone: '' });
              setReqModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-brand-500 text-sm font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isRTL ? 'تسجيل طلب جديد' : 'New Request'}</span>
          </button>

          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-zinc-950 font-bold text-sm shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isRTL ? 'إضافة عميل جديد' : 'New Customer'}</span>
          </button>
        </div>
      </div>

      {/* تبويبات: العملاء / طلبات الانتظار */}
      <div className="flex gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2">
        <button
          onClick={() => setActiveTab('customers')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer ${
            activeTab === 'customers' ? 'bg-brand-500 text-zinc-950' : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>{isRTL ? `العملاء المسجلون (${customers.length})` : `Customers (${customers.length})`}</span>
        </button>

        <button
          onClick={() => setActiveTab('requests')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer ${
            activeTab === 'requests' ? 'bg-brand-500 text-zinc-950' : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          <FileQuestion className="w-4 h-4" />
          <span>{isRTL ? `طلبات بانتظار الاعتماد (${pendingRequests.length})` : `Pending Requests (${pendingRequests.length})`}</span>
        </button>
      </div>

      {activeTab === 'customers' ? (
        <>
          <div className="bg-white dark:bg-hub-card p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800">
            <div className="relative max-w-md">
              <Search className={`w-4 h-4 text-zinc-400 absolute ${isRTL ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2`} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isRTL ? 'بحث باسم العميل أو الهاتف أو البريد...' : 'Search customers...'}
                className={`w-full ${isRTL ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm focus:outline-none focus:border-brand-500`}
              />
            </div>
          </div>

          <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 text-xs font-bold text-zinc-500">
                    <th className="py-3.5 px-5">{isRTL ? 'الاسم / الجهة' : 'Name'}</th>
                    <th className="py-3.5 px-5">{isRTL ? 'القاعات / الحجوزات المرتبطة' : 'Linked Spaces'}</th>
                    <th className="py-3.5 px-5">{isRTL ? 'التواصل' : 'Contact'}</th>
                    <th className="py-3.5 px-5">{isRTL ? 'الحالة' : 'Status'}</th>
                    <th className="py-3.5 px-5 text-center">{isRTL ? 'الإجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
                  {filteredCustomers.map((c) => {
                    const activeLinks = bookings.filter(
                      (b) => String(b.customer_id) === String(c.id) && b.status !== 'cancelled'
                    );
                    return (
                      <tr
                        key={c.id}
                        onClick={() => setSelectedCustomer(c)}
                        className="hover:bg-brand-500/5 dark:hover:bg-zinc-900/60 cursor-pointer transition"
                      >
                        <td className="py-4 px-5">
                          <p className="font-bold text-zinc-900 dark:text-zinc-100">{c.name}</p>
                          <span className="text-xs text-zinc-500">
                            {c.customer_type === 'company'
                              ? isRTL ? 'شركة / مؤسسة' : 'Company'
                              : isRTL ? 'رائد أعمال (فرد)' : 'Individual'}
                          </span>
                        </td>
                        <td className="py-4 px-5">
                          {activeLinks.length > 0 ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-brand-500/15 text-brand-700 dark:text-brand-300">
                              <Building2 className="w-3.5 h-3.5" />
                              {activeLinks[0].space_name}
                              {activeLinks.length > 1 ? ` (+${activeLinks.length - 1})` : ''}
                            </span>
                          ) : (
                            <span className="text-xs text-zinc-400">
                              {isRTL ? 'لا يوجد حجز نشط' : 'No active space'}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-5">
                          <p className="text-xs font-semibold">{c.phone}</p>
                          <p className="text-xs text-zinc-500">{c.email}</p>
                        </td>
                        <td className="py-4 px-5">
                          {c.is_active ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isRTL ? 'نشط' : 'Active'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/10 text-red-600">
                              <XCircle className="w-3.5 h-3.5" />
                              {isRTL ? 'موقوف' : 'Inactive'}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-5">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCustomer(c);
                              }}
                              title={isRTL ? 'عرض التفاصيل والارتباطات' : 'View Details'}
                              className="p-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-brand-600 cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => openEditModal(e, c)}
                              title={isRTL ? 'تعديل بيانات العميل' : 'Edit Customer'}
                              className="p-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-brand-600 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => toggleCustomerStatus(e, c)}
                              title={c.is_active ? (isRTL ? 'تعطيل الحساب' : 'Deactivate') : (isRTL ? 'تفعيل الحساب' : 'Activate')}
                              className={`p-2 rounded-lg cursor-pointer ${
                                c.is_active ? 'text-red-500 hover:bg-red-500/10' : 'text-emerald-500 hover:bg-emerald-500/10'
                              }`}
                            >
                              <Power className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
          {pendingRequests.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-500">
              {isRTL ? 'لا توجد طلبات معلقة في قائمة الانتظار حالياً.' : 'No pending requests in queue.'}
            </div>
          ) : (
            <table className={`w-full ${isRTL ? 'text-right' : 'text-left'} border-collapse`}>
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 text-xs font-bold text-zinc-500">
                  <th className="py-3.5 px-5">{isRTL ? 'مقدم الطلب' : 'Applicant'}</th>
                  <th className="py-3.5 px-5">{isRTL ? 'نوع الطلب' : 'Request Type'}</th>
                  <th className="py-3.5 px-5">{isRTL ? 'الهاتف' : 'Phone'}</th>
                  <th className="py-3.5 px-5">{isRTL ? 'الحالة' : 'Status'}</th>
                  <th className="py-3.5 px-5 text-center">{isRTL ? 'اعتماد ونقل للعملاء' : 'Approve'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
                {pendingRequests.map((r) => (
                  <tr key={r.id}>
                    <td className="py-4 px-5 font-bold">{r.applicant_name}</td>
                    <td className="py-4 px-5">{r.request_type}</td>
                    <td className="py-4 px-5">{r.phone}</td>
                    <td className="py-4 px-5">
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600">
                        {isRTL ? 'بانتظار الاعتماد' : 'Pending'}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-center">
                      <button
                        onClick={() => handleApproveRequest(r)}
                        title={isRTL ? 'اعتماد وتحويله إلى عميل نشط' : 'Approve & Convert'}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500 hover:text-white text-xs font-bold transition cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>{isRTL ? 'اعتماد' : 'Approve'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* نافذة تفاصيل العميل عند الضغط عليه */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h2 className="text-lg font-bold">{selectedCustomer.name}</h2>
                <p className="text-xs text-zinc-500">{selectedCustomer.phone} • {selectedCustomer.email || 'بدون بريد'}</p>
              </div>
              <button onClick={() => setSelectedCustomer(null)} className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h3 className="text-sm font-bold mb-2 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-brand-500" />
                <span>{isRTL ? 'القاعات والحجوزات والاشتراكات المرتبطة:' : 'Linked Spaces & Bookings:'}</span>
              </h3>

              {customerBookings.length === 0 ? (
                <p className="text-xs text-zinc-500 p-4 rounded-xl bg-hub-light dark:bg-zinc-900 text-center">
                  {isRTL ? 'لا توجد حجوزات أو قاعات مرتبطة بهذا العميل حالياً.' : 'No spaces booked for this customer.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto">
                  {customerBookings.map((b) => (
                    <div key={b.id} className="p-3.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold">{b.space_name}</p>
                        <p className="text-xs text-zinc-500 mt-0.5" dir="ltr">
                          {b.start_time?.replace('T', ' ')} ➔ {b.end_time?.replace('T', ' ')}
                        </p>
                        {b.plan_type && (
                          <span className="inline-block mt-1 text-[11px] font-bold text-brand-600 dark:text-brand-400">
                            {b.plan_type === 'monthly' ? 'اشتراك شهري' : b.plan_type === 'daily' ? 'حجز يومي' : 'حجز بالساعة'}
                          </span>
                        )}
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        b.status === 'confirmed' ? 'bg-emerald-500/10 text-emerald-600' : b.status === 'cancelled' ? 'bg-red-500/10 text-red-600' : 'bg-amber-500/10 text-amber-600'
                      }`}>
                        {b.status === 'confirmed' ? 'مؤكد' : b.status === 'cancelled' ? 'ملغي' : 'معلق'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-end">
              <button
                onClick={() => setSelectedCustomer(null)}
                className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer"
              >
                {isRTL ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة إضافة / تعديل عميل + الربط الفوري بقاعة متاحة */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold">
                {editingCustomer
                  ? isRTL ? 'تعديل بيانات العميل' : 'Edit Customer'
                  : isRTL ? 'إضافة عميل جديد وربطه بقاعة' : 'Add Customer & Assign Space'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'اسم العميل أو الشركة *' : 'Customer Name *'}</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'نوع العميل' : 'Type'}</label>
                  <select
                    value={form.customer_type}
                    onChange={(e) => setForm({ ...form, customer_type: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  >
                    <option value="company">{isRTL ? 'شركة / فريق عمل' : 'Company'}</option>
                    <option value="individual">{isRTL ? 'فرد / رائد أعمال' : 'Individual'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{isRTL ? 'رقم الجوال *' : 'Phone *'}</label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
              </div>

              {/* ربط فوري بقاعة متاحة عند إنشاء العميل */}
              {!editingCustomer && (
                <div className="p-3.5 rounded-xl bg-brand-500/10 border border-brand-500/30 space-y-3">
                  <p className="text-xs font-bold text-brand-800 dark:text-brand-200">
                    {isRTL ? 'ربط مباشر بقاعة متاحة (اختياري):' : 'Direct Space Assignment (Optional):'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">{isRTL ? 'اختر القاعة المتوفرة' : 'Available Space'}</label>
                      <select
                        value={form.assign_space_id}
                        onChange={(e) => setForm({ ...form, assign_space_id: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                      >
                        <option value="">{isRTL ? '-- بدون حجز حالياً --' : '-- None --'}</option>
                        {availableSpaces.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.space_type})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold mb-1">{isRTL ? 'نوع الاشتراك / الحجز' : 'Plan Type'}</label>
                      <select
                        value={form.plan_type}
                        onChange={(e) => setForm({ ...form, plan_type: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                      >
                        <option value="monthly">{isRTL ? 'اشتراك شهري' : 'Monthly'}</option>
                        <option value="daily">{isRTL ? 'حجز يومي' : 'Daily'}</option>
                        <option value="hourly">{isRTL ? 'حجز بالساعة' : 'Hourly'}</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer">
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer">
                  {isRTL ? 'حفظ العميل' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نافذة تسجيل طلب عميل */}
      {reqModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold">{isRTL ? 'تسجيل طلب عميل جديد' : 'New Customer Request'}</h2>
              <button onClick={() => setReqModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAddRequest} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'اسم مقدم الطلب *' : 'Applicant Name *'}</label>
                <input type="text" required value={reqForm.applicant_name} onChange={(e) => setReqForm({ ...reqForm, applicant_name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'نوع الطلب / الاشتراك *' : 'Requested Type *'}</label>
                <select value={reqForm.request_type} onChange={(e) => setReqForm({ ...reqForm, request_type: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm">
                  <option value="شهري">اشتراك شهري</option>
                  <option value="يومي">حجز يومي</option>
                  <option value="مكتب خاص (4 مقاعد)">مكتب خاص (4 مقاعد)</option>
                  <option value="قاعة اجتماعات">قاعة اجتماعات</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{isRTL ? 'رقم الجوال *' : 'Phone *'}</label>
                <input type="tel" required value={reqForm.phone} onChange={(e) => setReqForm({ ...reqForm, phone: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setReqModalOpen(false)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer">{isRTL ? 'إلغاء' : 'Cancel'}</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer">{isRTL ? 'حفظ الطلب' : 'Save Request'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}