import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Archive,
  Users,
  CheckCircle2,
  Sparkles,
  PauseCircle,
  FolderArchive,
  RotateCcw,
} from 'lucide-react';
import {
  CUSTOMER_STATUSES,
  CUSTOMER_TYPES,
  formatDate,
  getStatusMeta,
  getTypeMeta,
} from '../constants/customerMeta';
import { customerService } from '../services/customerService';
import { useToast } from '../components/ToastContainer';
import CustomerFormModal from '../components/CustomerFormModal';
import ConfirmDialog from '../components/ConfirmDialog';

export default function CustomersList() {
  const { showToast } = useToast();

  const [customers, setCustomers] = useState([]);
  const [meta, setMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: 0,
    to: 0,
    stats: { total: 0, active: 0, lead: 0, suspended: 0, archived: 0 },
  });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Instant search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await customerService.getCustomers({
        search: debouncedSearch,
        type: typeFilter,
        status: statusFilter,
        page,
        per_page: 10,
      });
      setCustomers(res.data || []);
      if (res.meta) {
        setMeta(res.meta);
      }
    } catch (error) {
      setErrorMsg(error.friendlyMessage || 'تعذّر تحميل قائمة العملاء.');
      showToast(error.friendlyMessage || 'تعذّر تحميل قائمة العملاء.', 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, typeFilter, statusFilter, page, showToast]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleOpenCreate = () => {
    setEditingCustomer(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (customer) => {
    setEditingCustomer(customer);
    setModalOpen(true);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setTypeFilter('');
    setStatusFilter('');
    setPage(1);
  };

  const handleConfirmSoftDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await customerService.deleteCustomer(deleteTarget.id);
      showToast(res.message || 'تم أرشفة وحذف العميل منطقيًا بنجاح.', 'success');
      setDeleteTarget(null);
      fetchCustomers();
    } catch (error) {
      showToast(error.friendlyMessage || 'تعذّر حذف العميل.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters = Boolean(searchInput.trim() || typeFilter || statusFilter);
  const stats = meta.stats || { total: 0, active: 0, lead: 0, suspended: 0, archived: 0 };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">سجل العملاء والمستفيدين</h2>
          <p className="page-desc">
            إدارة ملفات الأفراد والشركات الناشئة والجهات والمتدربين في حاضنة الأعمال الأمل.
          </p>
        </div>

        <button type="button" className="btn btn-teal" onClick={handleOpenCreate}>
          <Plus size={18} />
          <span>إضافة عميل جديد</span>
        </button>
      </div>

      {/* Live Stats Summary */}
      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">إجمالي العملاء</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <div className="stat-icon" style={{ background: '#eff6ff', color: '#1b365d' }}>
            <Users size={20} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">عملاء نشطون</div>
            <div className="stat-value">{stats.active}</div>
          </div>
          <div className="stat-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
            <CheckCircle2 size={20} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">عملاء محتملون</div>
            <div className="stat-value">{stats.lead}</div>
          </div>
          <div className="stat-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
            <Sparkles size={20} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">معلّقون</div>
            <div className="stat-value">{stats.suspended}</div>
          </div>
          <div className="stat-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
            <PauseCircle size={20} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">مؤرشفون</div>
            <div className="stat-value">{stats.archived}</div>
          </div>
          <div className="stat-icon" style={{ background: '#f1f5f9', color: '#475569' }}>
            <FolderArchive size={20} />
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={17} />
            <input
              type="text"
              placeholder="بحث فوري بالاسم، رقم الهاتف، البريد الإلكتروني، أو الرمز (CUST-XXXX)..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="البحث عن العملاء"
            />
          </div>

          <select
            className="select-control"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            aria-label="تصفية حسب التصنيف"
          >
            <option value="">كل التصنيفات</option>
            {CUSTOMER_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            className="select-control"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="تصفية حسب الحالة"
          >
            <option value="">كل الحالات</option>
            {CUSTOMER_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button type="button" className="btn btn-outline btn-sm" onClick={handleResetFilters}>
              <RotateCcw size={14} />
              <span>مسح الفلاتر</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="state-box">
            <div className="spinner" />
            <p className="state-title">جاري تحميل بيانات العملاء...</p>
          </div>
        ) : errorMsg ? (
          <div className="state-box">
            <p className="state-title" style={{ color: '#dc2626' }}>
              {errorMsg}
            </p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ marginTop: '0.9rem' }}
              onClick={fetchCustomers}
            >
              إعادة المحاولة
            </button>
          </div>
        ) : customers.length === 0 ? (
          <div className="state-box">
            <div className="state-icon">
              <Users size={26} />
            </div>
            <p className="state-title">
              {hasActiveFilters ? 'لا توجد نتائج مطابقة للبحث أو الفلاتر' : 'لا يوجد عملاء مسجّلون بعد'}
            </p>
            <p className="state-desc">
              {hasActiveFilters
                ? 'جرّب تعديل كلمات البحث أو مسح الفلاتر لعرض جميع العملاء.'
                : 'ابدأ بتسجيل أول عميل في حاضنة الأعمال الأمل لتوليد رمزه التعريفي وإدارة ملفه الموحد.'}
            </p>
            {!hasActiveFilters && (
              <button
                type="button"
                className="btn btn-teal"
                style={{ marginTop: '1rem' }}
                onClick={handleOpenCreate}
              >
                <Plus size={16} />
                <span>إضافة عميل جديد</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>الرمز التعريفي</th>
                    <th>العميل</th>
                    <th>التصنيف</th>
                    <th>التواصل</th>
                    <th>القطاع</th>
                    <th>الحالة</th>
                    <th>تاريخ التسجيل</th>
                    <th>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => {
                    const typeMeta = getTypeMeta(customer.type);
                    const statusMeta = getStatusMeta(customer.status);

                    return (
                      <tr key={customer.id}>
                        <td>
                          <span className="code-chip">{customer.customer_code}</span>
                        </td>
                        <td>
                          <Link
                            to={`/customers/${customer.id}`}
                            className="customer-name-link"
                          >
                            {customer.name}
                          </Link>
                          <div className="sub-text">
                            {customer.contacts_count > 0
                              ? `${customer.contacts_count} جهة اتصال`
                              : 'بدون جهات اتصال إضافية'}
                            {customer.notes_count > 0 ? ` • ${customer.notes_count} ملاحظة` : ''}
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${typeMeta.color}`}>{typeMeta.label}</span>
                        </td>
                        <td>
                          <div dir="ltr" style={{ textAlign: 'right', fontWeight: 600 }}>
                            {customer.phone}
                          </div>
                          {customer.email && (
                            <div
                              className="sub-text"
                              dir="ltr"
                              style={{ textAlign: 'right' }}
                            >
                              {customer.email}
                            </div>
                          )}
                        </td>
                        <td>{customer.sector || '—'}</td>
                        <td>
                          <span className={`badge ${statusMeta.color}`}>
                            {statusMeta.label}
                          </span>
                        </td>
                        <td style={{ whiteSpace: 'nowrap', color: '#64748b', fontSize: '0.84rem' }}>
                          {formatDate(customer.created_at)}
                        </td>
                        <td>
                          <div className="actions-cell">
                            <Link
                              to={`/customers/${customer.id}`}
                              className="btn-icon"
                              title="عرض الملف الموحد 360°"
                            >
                              <Eye size={15} />
                            </Link>
                            <button
                              type="button"
                              className="btn-icon"
                              title="تعديل بيانات العميل"
                              onClick={() => handleOpenEdit(customer)}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-icon danger"
                              title="أرشفة وحذف منطقي (Soft Delete)"
                              onClick={() => setDeleteTarget(customer)}
                            >
                              <Archive size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="pagination-bar">
              <div>
                عرض <strong>{meta.from || 0}</strong> إلى <strong>{meta.to || 0}</strong> من أصل{' '}
                <strong>{meta.total}</strong> عميل
              </div>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="page-btn"
                  disabled={meta.current_page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  السابق
                </button>
                {Array.from({ length: meta.last_page }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    className={`page-btn ${pageNum === meta.current_page ? 'active' : ''}`}
                    onClick={() => setPage(pageNum)}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  className="page-btn"
                  disabled={meta.current_page >= meta.last_page}
                  onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                >
                  التالي
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Customer Modal */}
      <CustomerFormModal
        open={modalOpen}
        customer={editingCustomer}
        onClose={() => setModalOpen(false)}
        onSaved={fetchCustomers}
      />

      {/* Soft Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="تأكيد الأرشفة والحذف المنطقي"
        message={
          deleteTarget
            ? `هل أنت متأكد من أرشفة وحذف العميل «${deleteTarget.name}» (${deleteTarget.customer_code}) منطقيًا؟ سيتم إخفاؤه من القائمة النشطة مع الاحتفاظ بجميع سجلاته التاريخية في قاعدة البيانات.`
            : ''
        }
        confirmLabel="تأكيد الحذف المنطقي"
        danger
        loading={deleting}
        onConfirm={handleConfirmSoftDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
