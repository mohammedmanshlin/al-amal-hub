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

const getCustomerDisplayName = (c) =>
  c?.full_name || c?.company_name || c?.name || c?.contact_person || `#${c?.id || ''}`;

const normalizeCustomerType = (val) => {
  const upper = String(val || 'INDIVIDUAL').toUpperCase();
  return upper === 'COMPANY' ? 'COMPANY' : 'INDIVIDUAL';
};

const REQUEST_TYPES = [
  { value: 'SUBSCRIPTION', ar: 'اشتراك / باقة', en: 'Subscription' },
  { value: 'BOOKING', ar: 'حجز مساحة / قاعة', en: 'Space Booking' },
  { value: 'INCUBATION', ar: 'طلب دعم ورعاية مشاريع', en: 'Venture Support' },
  { value: 'SERVICE', ar: 'طلب خدمة', en: 'Service' },
];

export default function Customers() {
  const { isRTL } = useLanguage();
  const [activeTab, setActiveTab] = useState('customers');
  const [customers, setCustomers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState({
    customer_type: 'INDIVIDUAL',
    full_name: '',
    company_name: '',
    contact_person: '',
    phone: '',
    email: '',
    address: '',
    notes: '',
    assign_space_id: '',
    booking_type: 'MONTHLY',
    start_at: '',
    end_at: '',
    start_date: '',
  });

  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [reqForm, setReqForm] = useState({
    customer_id: '',
    applicant_name: '',
    request_type: 'SUBSCRIPTION',
    phone: '',
    email: '',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [custRes, reqRes, bookRes, spaceRes] = await Promise.all([
        api.get('/customers'),
        api.get('/customer-requests'),
        api.get('/bookings'),
        api.get('/spaces'),
      ]);
      const cList = custRes.data?.data ?? custRes.data ?? [];
      const rList = reqRes.data?.data ?? reqRes.data ?? [];
      const bList = bookRes.data?.data ?? bookRes.data ?? [];
      const sList = spaceRes.data?.data ?? spaceRes.data ?? [];

      setCustomers(Array.isArray(cList) ? cList : []);
      setRequests(Array.isArray(rList) ? rList : []);
      setBookings(Array.isArray(bList) ? bList : []);
      setSpaces(Array.isArray(sList) ? sList : []);
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          (isRTL ? 'تعذر جلب بيانات العملاء من الخادم' : 'Failed to load customers from server')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingCustomer(null);
    const today = new Date().toISOString().slice(0, 10);
    setForm({
      customer_type: 'INDIVIDUAL',
      full_name: '',
      company_name: '',
      contact_person: '',
      phone: '',
      email: '',
      address: '',
      notes: '',
      assign_space_id: '',
      booking_type: 'MONTHLY',
      start_at: '',
      end_at: '',
      start_date: today,
    });
    setModalOpen(true);
  };

  const openEditModal = (e, customer) => {
    e.stopPropagation();
    setEditingCustomer(customer);
    const cType = normalizeCustomerType(customer.customer_type);
    setForm({
      customer_type: cType,
      full_name: customer.full_name || (cType === 'INDIVIDUAL' ? customer.name || '' : ''),
      company_name: customer.company_name || (cType === 'COMPANY' ? customer.name || '' : ''),
      contact_person: customer.contact_person || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
      notes: customer.notes || '',
      assign_space_id: '',
      booking_type: 'MONTHLY',
      start_at: '',
      end_at: '',
      start_date: new Date().toISOString().slice(0, 10),
    });
    setModalOpen(true);
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    const isCompany = form.customer_type === 'COMPANY';

    if (!form.phone.trim()) {
      alert(isRTL ? 'رقم الجوال مطلوب' : 'Phone is required');
      return;
    }
    if (!isCompany && !form.full_name.trim()) {
      alert(isRTL ? 'الاسم الكامل مطلوب للعميل الفرد' : 'Full name is required for individual');
      return;
    }
    if (isCompany && (!form.company_name.trim() || !form.contact_person.trim())) {
      alert(isRTL ? 'اسم الشركة واسم جهة الاتصال مطلوبان' : 'Company name and contact person are required');
      return;
    }

    try {
      if (editingCustomer) {
        const updatePayload = {
          full_name: !isCompany ? form.full_name.trim() : null,
          company_name: isCompany ? form.company_name.trim() : null,
          contact_person: isCompany ? form.contact_person.trim() : null,
          phone: form.phone.trim(),
          email: form.email.trim() || null,
          address: form.address.trim() || null,
          notes: form.notes.trim() || null,
        };
        await api.put(`/customers/${editingCustomer.id}`, updatePayload);
      } else {
        const createPayload = {
          customer_type: form.customer_type,
          full_name: !isCompany ? form.full_name.trim() : null,
          company_name: isCompany ? form.company_name.trim() : null,
          contact_person: isCompany ? form.contact_person.trim() : null,
          phone: form.phone.trim(),
          email: form.email.trim() || null,
          address: form.address.trim() || null,
          notes: form.notes.trim() || null,
          is_active: true,
        };

        const res = await api.post('/customers', createPayload);
        const created = res.data?.data ?? res.data;
        const createdId = created?.id;

        if (createdId && form.assign_space_id) {
          const isHourly = form.booking_type === 'HOURLY';
          await api.post('/bookings', {
            customer_id: Number(createdId),
            space_id: Number(form.assign_space_id),
            booking_type: form.booking_type,
            ...(isHourly
              ? { start_at: form.start_at, end_at: form.end_at }
              : { start_date: form.start_date, units: 1 }),
          });
        }
      }

      await loadData();
      setModalOpen(false);
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'حدث خطأ أثناء حفظ العميل');
    }
  };

  const toggleCustomerStatus = async (e, cust) => {
    e.stopPropagation();
    const isActive = cust.is_active !== false && String(cust.status || '').toUpperCase() !== 'INACTIVE';
    const action = isActive ? 'deactivate' : 'activate';
    try {
      await api.post(`/customers/${cust.id}/${action}`);
      await loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر تغيير حالة العميل');
    }
  };

  const handleCustomerSelectInRequest = (custId) => {
    const found = customers.find((c) => String(c.id) === String(custId));
    setReqForm((prev) => ({
      ...prev,
      customer_id: custId,
      applicant_name: found ? getCustomerDisplayName(found) : prev.applicant_name,
      phone: found?.phone || prev.phone,
      email: found?.email || prev.email,
    }));
  };

  const handleAddRequest = async (e) => {
    e.preventDefault();
    if (!reqForm.customer_id) {
      alert(isRTL ? 'يرجى اختيار العميل' : 'Please select a customer');
      return;
    }

    try {
      await api.post('/customer-requests', {
        customer_id: Number(reqForm.customer_id),
        applicant_name: reqForm.applicant_name.trim() || undefined,
        request_type: reqForm.request_type,
        phone: reqForm.phone.trim(),
        email: reqForm.email.trim() || undefined,
        notes: reqForm.notes.trim() || undefined,
      });
      await loadData();
      setReqModalOpen(false);
    } catch (err) {
      const errs = err.response?.data?.errors;
      const details = errs ? Object.values(errs).flat().join(' - ') : '';
      alert(details || err.response?.data?.message || 'تعذر إضافة الطلب');
    }
  };

  const handleApproveRequest = async (reqItem) => {
    try {
      await api.post(`/customer-requests/${reqItem.id}/status`, { status: 'APPROVED' });
      await loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'تعذر اعتماد الطلب');
    }
  };

  const pendingRequests = requests.filter((r) => {
    const st = String(r.status || '').toUpperCase();
    return !['APPROVED', 'REJECTED', 'CANCELLED'].includes(st);
  });

  const filteredCustomers = customers.filter((c) => {
    const displayName = getCustomerDisplayName(c).toLowerCase();
    const q = search.toLowerCase();
    return (
      displayName.includes(q) ||
      String(c.phone || '').includes(search) ||
      String(c.email || '').toLowerCase().includes(q)
    );
  });

  const customerBookings = selectedCustomer
    ? bookings.filter((b) => String(b.customer_id) === String(selectedCustomer.id))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {isRTL ? 'العملاء وطلبات الانضمام' : 'Customers & Requests'}
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {isRTL
              ? 'اضغط على أي عميل لعرض قاعاته المحجوزة وحجوزاته، أو اعتمد الطلبات المعلقة'
              : 'Click any customer to view linked spaces & bookings'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const firstCust = customers[0];
              setReqForm({
                customer_id: firstCust?.id ? String(firstCust.id) : '',
                applicant_name: firstCust ? getCustomerDisplayName(firstCust) : '',
                request_type: 'SUBSCRIPTION',
                phone: firstCust?.phone || '',
                email: firstCust?.email || '',
                notes: '',
              });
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

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="flex gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2">
        <button
          onClick={() => setActiveTab('customers')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer ${
            activeTab === 'customers'
              ? 'bg-brand-500 text-zinc-950'
              : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>{isRTL ? `العملاء المسجلون (${customers.length})` : `Customers (${customers.length})`}</span>
        </button>

        <button
          onClick={() => setActiveTab('requests')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer ${
            activeTab === 'requests'
              ? 'bg-brand-500 text-zinc-950'
              : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          <FileQuestion className="w-4 h-4" />
          <span>
            {isRTL
              ? `طلبات بانتظار الاعتماد (${pendingRequests.length})`
              : `Pending Requests (${pendingRequests.length})`}
          </span>
        </button>
      </div>

      {activeTab === 'customers' ? (
        <>
          <div className="bg-white dark:bg-hub-card p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800">
            <div className="relative max-w-md">
              <Search
                className={`w-4 h-4 text-zinc-400 absolute ${isRTL ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2`}
              />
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
                  {loading ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-zinc-500">
                        {isRTL ? 'جاري التحميل...' : 'Loading...'}
                      </td>
                    </tr>
                  ) : filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-zinc-500">
                        {isRTL ? 'لا يوجد عملاء مسجلون حالياً' : 'No customers found'}
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map((c) => {
                      const activeLinks = bookings.filter(
                        (b) =>
                          String(b.customer_id) === String(c.id) &&
                          !['CANCELLED', 'VOID'].includes(String(b.status || '').toUpperCase())
                      );
                      const isCompany = normalizeCustomerType(c.customer_type) === 'COMPANY';
                      const isActive =
                        c.is_active !== false && String(c.status || '').toUpperCase() !== 'INACTIVE';

                      return (
                        <tr
                          key={c.id}
                          onClick={() => setSelectedCustomer(c)}
                          className="hover:bg-brand-500/5 dark:hover:bg-zinc-900/60 cursor-pointer transition"
                        >
                          <td className="py-4 px-5">
                            <p className="font-bold text-zinc-900 dark:text-zinc-100">
                              {getCustomerDisplayName(c)}
                            </p>
                            <span className="text-xs text-zinc-500">
                              {isCompany
                                ? isRTL ? 'شركة / مؤسسة' : 'Company'
                                : isRTL ? 'فرد / رائد أعمال' : 'Individual'}
                            </span>
                          </td>
                          <td className="py-4 px-5">
                            {activeLinks.length > 0 ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-brand-500/15 text-brand-700 dark:text-brand-300">
                                <Building2 className="w-3.5 h-3.5" />
                                {activeLinks[0].space_name || activeLinks[0].space?.name || '—'}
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
                            {isActive ? (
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
                                title={
                                  isActive
                                    ? isRTL ? 'تعطيل الحساب' : 'Deactivate'
                                    : isRTL ? 'تفعيل الحساب' : 'Activate'
                                }
                                className={`p-2 rounded-lg cursor-pointer ${
                                  isActive
                                    ? 'text-red-500 hover:bg-red-500/10'
                                    : 'text-emerald-500 hover:bg-emerald-500/10'
                                }`}
                              >
                                <Power className="w-4 h-4" />
                              </button>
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
        </>
      ) : (
        <div className="bg-white dark:bg-hub-card rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
          {pendingRequests.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-500">
              {isRTL
                ? 'لا توجد طلبات معلقة في قائمة الانتظار حالياً.'
                : 'No pending requests in queue.'}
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
                    <td className="py-4 px-5 font-bold">
                      {r.applicant_name || getCustomerDisplayName(r.customer)}
                    </td>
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
                        title={isRTL ? 'اعتماد الطلب' : 'Approve Request'}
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

      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h2 className="text-lg font-bold">{getCustomerDisplayName(selectedCustomer)}</h2>
                <p className="text-xs text-zinc-500">
                  {selectedCustomer.phone} • {selectedCustomer.email || (isRTL ? 'بدون بريد' : 'No email')}
                </p>
              </div>
              <button
                onClick={() => setSelectedCustomer(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h3 className="text-sm font-bold mb-2 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-brand-500" />
                <span>
                  {isRTL ? 'القاعات والحجوزات المرتبطة:' : 'Linked Spaces & Bookings:'}
                </span>
              </h3>

              {customerBookings.length === 0 ? (
                <p className="text-xs text-zinc-500 p-4 rounded-xl bg-hub-light dark:bg-zinc-900 text-center">
                  {isRTL
                    ? 'لا توجد حجوزات أو قاعات مرتبطة بهذا العميل حالياً.'
                    : 'No spaces booked for this customer.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto">
                  {customerBookings.map((b) => {
                    const startVal = b.start_at || b.start_time || b.start_date || '';
                    const endVal = b.end_at || b.end_time || '';
                    const st = String(b.status || '').toUpperCase();
                    return (
                      <div
                        key={b.id}
                        className="p-3.5 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between"
                      >
                        <div>
                          <p className="text-sm font-bold">{b.space_name || b.space?.name || '—'}</p>
                          <p className="text-xs text-zinc-500 mt-0.5" dir="ltr">
                            {String(startVal).replace('T', ' ')}
                            {endVal ? ` ➔ ${String(endVal).replace('T', ' ')}` : ''}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            ['CONFIRMED', 'ACTIVE', 'COMPLETED'].includes(st)
                              ? 'bg-emerald-500/10 text-emerald-600'
                              : ['CANCELLED', 'VOID'].includes(st)
                              ? 'bg-red-500/10 text-red-600'
                              : 'bg-amber-500/10 text-amber-600'
                          }`}
                        >
                          {['CONFIRMED', 'ACTIVE', 'COMPLETED'].includes(st)
                            ? isRTL ? 'مؤكد' : 'Confirmed'
                            : ['CANCELLED', 'VOID'].includes(st)
                            ? isRTL ? 'ملغي' : 'Cancelled'
                            : isRTL ? 'معلق' : 'Pending'}
                        </span>
                      </div>
                    );
                  })}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold">
                {editingCustomer
                  ? isRTL ? 'تعديل بيانات العميل' : 'Edit Customer'
                  : isRTL ? 'إضافة عميل جديد وربطه بقاعة' : 'Add Customer & Assign Space'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {!editingCustomer && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1">
                      {isRTL ? 'نوع العميل *' : 'Customer Type *'}
                    </label>
                    <select
                      value={form.customer_type}
                      onChange={(e) => setForm({ ...form, customer_type: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                    >
                      <option value="INDIVIDUAL">
                        {isRTL ? 'فرد / رائد أعمال' : 'Individual'}
                      </option>
                      <option value="COMPANY">
                        {isRTL ? 'شركة / مؤسسة' : 'Company'}
                      </option>
                    </select>
                  </div>
                )}

                {form.customer_type === 'COMPANY' ? (
                  <>
                    <div>
                      <label className="block text-xs font-bold mb-1">
                        {isRTL ? 'اسم الشركة / المؤسسة *' : 'Company Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={form.company_name}
                        onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">
                        {isRTL ? 'اسم الشخص المسؤول *' : 'Contact Person *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={form.contact_person}
                        onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                      />
                    </div>
                  </>
                ) : (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1">
                      {isRTL ? 'الاسم الكامل *' : 'Full Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'رقم الجوال *' : 'Phone *'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isRTL ? 'البريد الإلكتروني' : 'Email'}
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                  />
                </div>
              </div>

              {!editingCustomer && (
                <div className="p-3.5 rounded-xl bg-brand-500/10 border border-brand-500/30 space-y-3">
                  <p className="text-xs font-bold text-brand-800 dark:text-brand-200">
                    {isRTL
                      ? 'ربط مباشر بقاعة / مساحة (اختياري):'
                      : 'Direct Space Booking (Optional):'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {isRTL ? 'اختر القاعة' : 'Space'}
                      </label>
                      <select
                        value={form.assign_space_id}
                        onChange={(e) => setForm({ ...form, assign_space_id: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                      >
                        <option value="">{isRTL ? '-- بدون حجز حالياً --' : '-- None --'}</option>
                        {spaces.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold mb-1">
                        {isRTL ? 'نوع الحجز' : 'Booking Type'}
                      </label>
                      <select
                        value={form.booking_type}
                        onChange={(e) => setForm({ ...form, booking_type: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                      >
                        <option value="MONTHLY">{isRTL ? 'شهري' : 'Monthly'}</option>
                        <option value="WEEKLY">{isRTL ? 'أسبوعي' : 'Weekly'}</option>
                        <option value="DAILY">{isRTL ? 'يومي' : 'Daily'}</option>
                        <option value="HOURLY">{isRTL ? 'بالساعة' : 'Hourly'}</option>
                      </select>
                    </div>
                  </div>

                  {form.assign_space_id && (
                    form.booking_type === 'HOURLY' ? (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="datetime-local"
                          required
                          value={form.start_at}
                          onChange={(e) => setForm({ ...form, start_at: e.target.value })}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                        />
                        <input
                          type="datetime-local"
                          required
                          value={form.end_at}
                          onChange={(e) => setForm({ ...form, end_at: e.target.value })}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-[11px] font-bold mb-1">
                          {isRTL ? 'تاريخ البداية *' : 'Start Date *'}
                        </label>
                        <input
                          type="date"
                          required
                          value={form.start_date}
                          onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs"
                        />
                      </div>
                    )
                  )}
                </div>
              )}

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
                  {isRTL ? 'حفظ العميل' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reqModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-hub-card w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-4">
              <h2 className="text-lg font-bold">
                {isRTL ? 'تسجيل طلب عميل جديد' : 'New Customer Request'}
              </h2>
              <button onClick={() => setReqModalOpen(false)} className="p-1 text-zinc-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddRequest} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'العميل *' : 'Customer *'}
                </label>
                <select
                  required
                  value={reqForm.customer_id}
                  onChange={(e) => handleCustomerSelectInRequest(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                >
                  <option value="">{isRTL ? '-- اختر العميل --' : '-- Select Customer --'}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getCustomerDisplayName(c)} {c.phone ? `(${c.phone})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'اسم مقدم الطلب *' : 'Applicant Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={reqForm.applicant_name}
                  onChange={(e) => setReqForm({ ...reqForm, applicant_name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'نوع الطلب / الاشتراك *' : 'Requested Type *'}
                </label>
                <select
                  value={reqForm.request_type}
                  onChange={(e) => setReqForm({ ...reqForm, request_type: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                >
                  {REQUEST_TYPES.map((rt) => (
                    <option key={rt.value} value={rt.value}>
                      {isRTL ? rt.ar : rt.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isRTL ? 'رقم الجوال *' : 'Phone *'}
                </label>
                <input
                  type="tel"
                  required
                  value={reqForm.phone}
                  onChange={(e) => setReqForm({ ...reqForm, phone: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hub-light dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setReqModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold cursor-pointer"
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-500 text-zinc-950 font-bold text-sm cursor-pointer"
                >
                  {isRTL ? 'حفظ الطلب' : 'Save Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}