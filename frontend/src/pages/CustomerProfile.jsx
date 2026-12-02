import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Pencil,
  Archive,
  Phone,
  Mail,
  MapPin,
  Briefcase,
  CreditCard,
  Users,
  MessageSquareText,
  Layers,
  CalendarClock,
  Receipt,
  GraduationCap,
  Star,
  Plus,
  Trash2,
  Send,
} from 'lucide-react';
import {
  CUSTOMER_STATUSES,
  NOTE_TYPES,
  formatDateTime,
  getNoteTypeMeta,
  getStatusMeta,
  getTypeMeta,
} from '../constants/customerMeta';
import { customerService } from '../services/customerService';
import { extractValidationErrors } from '../services/api';
import { useToast } from '../components/ToastContainer';
import CustomerFormModal from '../components/CustomerFormModal';
import ConfirmDialog from '../components/ConfirmDialog';

const EMPTY_CONTACT_FORM = {
  contact_name: '',
  position: '',
  phone: '',
  email: '',
  is_primary: false,
};

export default function CustomerProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeTab, setActiveTab] = useState('contacts');

  // Edit customer modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  // Soft delete customer
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  // Contact form
  const [showContactForm, setShowContactForm] = useState(false);
  const [contactForm, setContactForm] = useState(EMPTY_CONTACT_FORM);
  const [contactErrors, setContactErrors] = useState({});
  const [savingContact, setSavingContact] = useState(false);
  const [deleteContactTarget, setDeleteContactTarget] = useState(null);
  const [deletingContact, setDeletingContact] = useState(false);

  // Note form
  const [noteForm, setNoteForm] = useState({ note_type: 'general', content: '' });
  const [noteErrors, setNoteErrors] = useState({});
  const [savingNote, setSavingNote] = useState(false);
  const [deleteNoteTarget, setDeleteNoteTarget] = useState(null);
  const [deletingNote, setDeletingNote] = useState(false);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await customerService.getCustomerProfile(id);
      setProfile(res.data);
    } catch (error) {
      setErrorMsg(error.friendlyMessage || 'تعذّر تحميل بيانات العميل.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleStatusChange = async (newStatus) => {
    if (!profile?.customer || profile.customer.status === newStatus) return;
    setStatusUpdating(true);
    try {
      const res = await customerService.updateCustomer(profile.customer.id, {
        status: newStatus,
      });
      showToast(res.message || 'تم تحديث حالة العميل بنجاح.', 'success');
      fetchProfile();
    } catch (error) {
      showToast(error.friendlyMessage || 'تعذّر تحديث حالة العميل.', 'error');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleArchiveCustomer = async () => {
    if (!profile?.customer) return;
    setArchiving(true);
    try {
      const res = await customerService.deleteCustomer(profile.customer.id);
      showToast(res.message || 'تم أرشفة وحذف العميل منطقيًا بنجاح.', 'success');
      navigate('/');
    } catch (error) {
      showToast(error.friendlyMessage || 'تعذّر حذف العميل.', 'error');
      setArchiving(false);
    }
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    setSavingContact(true);
    setContactErrors({});
    try {
      const res = await customerService.addContact(profile.customer.id, {
        contact_name: contactForm.contact_name.trim(),
        position: contactForm.position.trim() || null,
        phone: contactForm.phone.trim(),
        email: contactForm.email.trim() || null,
        is_primary: Boolean(contactForm.is_primary),
      });
      showToast(res.message || 'تم إضافة جهة الاتصال بنجاح.', 'success');
      setContactForm(EMPTY_CONTACT_FORM);
      setShowContactForm(false);
      fetchProfile();
    } catch (error) {
      setContactErrors(extractValidationErrors(error));
      showToast(error.friendlyMessage || 'تعذّر إضافة جهة الاتصال.', 'error');
    } finally {
      setSavingContact(false);
    }
  };

  const handleSetPrimary = async (contactId) => {
    try {
      const res = await customerService.setPrimaryContact(contactId);
      showToast(res.message || 'تم تعيين جهة الاتصال الرئيسية بنجاح.', 'success');
      fetchProfile();
    } catch (error) {
      showToast(error.friendlyMessage || 'تعذّر تعيين جهة الاتصال الرئيسية.', 'error');
    }
  };

  const handleConfirmDeleteContact = async () => {
    if (!deleteContactTarget) return;
    setDeletingContact(true);
    try {
      const res = await customerService.deleteContact(deleteContactTarget.id);
      showToast(res.message || 'تم حذف جهة الاتصال بنجاح.', 'success');
      setDeleteContactTarget(null);
      fetchProfile();
    } catch (error) {
      showToast(error.friendlyMessage || 'تعذّر حذف جهة الاتصال.', 'error');
    } finally {
      setDeletingContact(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    setSavingNote(true);
    setNoteErrors({});
    try {
      const res = await customerService.addNote(profile.customer.id, {
        note_type: noteForm.note_type,
        content: noteForm.content.trim(),
      });
      showToast(res.message || 'تم إضافة الملاحظة بنجاح.', 'success');
      setNoteForm({ note_type: 'general', content: '' });
      fetchProfile();
    } catch (error) {
      setNoteErrors(extractValidationErrors(error));
      showToast(error.friendlyMessage || 'تعذّر إضافة الملاحظة.', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleConfirmDeleteNote = async () => {
    if (!deleteNoteTarget) return;
    setDeletingNote(true);
    try {
      const res = await customerService.deleteNote(deleteNoteTarget.id);
      showToast(res.message || 'تم حذف الملاحظة بنجاح.', 'success');
      setDeleteNoteTarget(null);
      fetchProfile();
    } catch (error) {
      showToast(error.friendlyMessage || 'تعذّر حذف الملاحظة.', 'error');
    } finally {
      setDeletingNote(false);
    }
  };

  if (loading) {
    return (
      <div className="card">
        <div className="state-box">
          <div className="spinner" />
          <p className="state-title">جاري تحميل الملف الموحد للعميل...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !profile?.customer) {
    return (
      <div className="card">
        <div className="state-box">
          <p className="state-title" style={{ color: '#dc2626' }}>
            {errorMsg || 'لم يتم العثور على العميل المطلوب.'}
          </p>
          <Link to="/" className="btn btn-outline" style={{ marginTop: '1rem' }}>
            <ArrowRight size={16} />
            <span>العودة إلى سجل العملاء</span>
          </Link>
        </div>
      </div>
    );
  }

  const { customer, contacts = [], notes = [], summary = {} } = profile;
  const typeMeta = getTypeMeta(customer.type);
  const statusMeta = getStatusMeta(customer.status);
  const avatarLetter = (customer.name || 'ع').trim().charAt(0);

  const tabs = [
    { key: 'contacts', label: 'جهات الاتصال', icon: Users, count: summary.contacts_count ?? contacts.length },
    { key: 'notes', label: 'سجل الملاحظات', icon: MessageSquareText, count: summary.notes_count ?? notes.length },
    { key: 'subscriptions', label: 'الاشتراكات', icon: Layers, count: summary.subscriptions_count ?? 0 },
    { key: 'bookings', label: 'الحجوزات', icon: CalendarClock, count: summary.bookings_count ?? 0 },
    { key: 'invoices', label: 'الفواتير', icon: Receipt, count: summary.invoices_count ?? 0 },
    { key: 'training', label: 'الدورات التدريبية', icon: GraduationCap, count: summary.training_programs_count ?? 0 },
  ];

  return (
    <div>
      {/* Back Breadcrumb */}
      <div style={{ marginBottom: '1rem' }}>
        <Link to="/" className="btn btn-outline btn-sm">
          <ArrowRight size={15} />
          <span>العودة إلى سجل العملاء</span>
        </Link>
      </div>

      {/* Customer 360 Hero Card */}
      <div className="profile-hero">
        <div className="profile-hero-top">
          <div className="profile-identity">
            <div className="profile-avatar">{avatarLetter}</div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.55rem' }}>
                <h2 className="page-title" style={{ fontSize: '1.35rem' }}>
                  {customer.name}
                </h2>
                <span className="code-chip">{customer.customer_code}</span>
                <span className={`badge ${typeMeta.color}`}>{typeMeta.label}</span>
                <span className={`badge ${statusMeta.color}`}>{statusMeta.label}</span>
              </div>
              <p className="page-desc">
                ملف العميل الموحد (Customer 360°) • تاريخ التسجيل: {formatDateTime(customer.created_at)}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setEditModalOpen(true)}
            >
              <Pencil size={15} />
              <span>تعديل البيانات</span>
            </button>
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              onClick={() => setConfirmArchiveOpen(true)}
            >
              <Archive size={15} />
              <span>أرشفة وحذف منطقي</span>
            </button>
          </div>
        </div>

        {/* Basic Details Grid */}
        <div className="profile-meta-grid">
          <div>
            <div className="meta-item-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Phone size={14} /> رقم الهاتف الأساسي
            </div>
            <div className="meta-item-value" dir="ltr" style={{ textAlign: 'right' }}>
              {customer.phone}
            </div>
          </div>

          <div>
            <div className="meta-item-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Mail size={14} /> البريد الإلكتروني
            </div>
            <div className="meta-item-value" dir="ltr" style={{ textAlign: 'right' }}>
              {customer.email || '—'}
            </div>
          </div>

          <div>
            <div className="meta-item-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <CreditCard size={14} /> الهوية الوطنية / السجل التجاري
            </div>
            <div className="meta-item-value" dir="ltr" style={{ textAlign: 'right' }}>
              {customer.national_id_or_cr || '—'}
            </div>
          </div>

          <div>
            <div className="meta-item-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Briefcase size={14} /> مجال العمل / القطاع
            </div>
            <div className="meta-item-value">{customer.sector || '—'}</div>
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <div className="meta-item-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <MapPin size={14} /> العنوان الجغرافي
            </div>
            <div className="meta-item-value">{customer.address || '—'}</div>
          </div>
        </div>

        {/* Quick Status Switcher */}
        <div className="status-switcher">
          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#475569', marginLeft: '0.4rem' }}>
            تغيير الحالة السريع:
          </span>
          {CUSTOMER_STATUSES.map((s) => {
            const isCurrent = customer.status === s.value;
            return (
              <button
                key={s.value}
                type="button"
                disabled={statusUpdating || isCurrent}
                className={`btn btn-sm ${isCurrent ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => handleStatusChange(s.value)}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tabs Card */}
      <div className="card">
        <div className="tabs-bar" role="tablist">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.key)}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
                <span className="tab-count">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="tab-content">
          {/* TAB 1: Contacts */}
          {activeTab === 'contacts' && (
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  marginBottom: '1rem',
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', color: '#102442' }}>
                    جهات الاتصال التابعة للعميل
                  </h3>
                  <p className="sub-text">
                    إدارة الأشخاص المفوّضين وتحديد جهة الاتصال الرئيسية للتواصل الرسمي.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-teal btn-sm"
                  onClick={() => {
                    setShowContactForm((prev) => !prev);
                    setContactErrors({});
                  }}
                >
                  <Plus size={15} />
                  <span>{showContactForm ? 'إغلاق النموذج' : 'إضافة جهة اتصال'}</span>
                </button>
              </div>

              {showContactForm && (
                <form
                  onSubmit={handleAddContact}
                  className="contact-draft-card"
                  style={{ marginBottom: '1.25rem' }}
                >
                  <h4 style={{ margin: '0 0 0.9rem', fontSize: '0.92rem', color: '#102442' }}>
                    بيانات جهة الاتصال الجديدة
                  </h4>
                  <div className="form-grid">
                    <div className="form-field">
                      <label className="form-label">
                        الاسم الكامل <span className="req">*</span>
                      </label>
                      <input
                        type="text"
                        className={`input-control ${contactErrors.contact_name ? 'is-invalid' : ''}`}
                        value={contactForm.contact_name}
                        onChange={(e) =>
                          setContactForm((p) => ({ ...p, contact_name: e.target.value }))
                        }
                        placeholder="اسم الشخص المفوّض أو المسؤول"
                        required
                      />
                      {contactErrors.contact_name && (
                        <span className="field-error">{contactErrors.contact_name}</span>
                      )}
                    </div>

                    <div className="form-field">
                      <label className="form-label">المسمى الوظيفي / الصفة</label>
                      <input
                        type="text"
                        className="input-control"
                        value={contactForm.position}
                        onChange={(e) =>
                          setContactForm((p) => ({ ...p, position: e.target.value }))
                        }
                        placeholder="مثال: مدير العمليات"
                      />
                    </div>

                    <div className="form-field">
                      <label className="form-label">
                        رقم الهاتف المباشر <span className="req">*</span>
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        className={`input-control ${contactErrors.phone ? 'is-invalid' : ''}`}
                        value={contactForm.phone}
                        onChange={(e) => setContactForm((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="05XXXXXXXX"
                        required
                      />
                      {contactErrors.phone && (
                        <span className="field-error">{contactErrors.phone}</span>
                      )}
                    </div>

                    <div className="form-field">
                      <label className="form-label">البريد الإلكتروني</label>
                      <input
                        type="email"
                        dir="ltr"
                        className={`input-control ${contactErrors.email ? 'is-invalid' : ''}`}
                        value={contactForm.email}
                        onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                        placeholder="contact@example.com"
                      />
                      {contactErrors.email && (
                        <span className="field-error">{contactErrors.email}</span>
                      )}
                    </div>

                    <div className="form-field full">
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          color: '#0f766e',
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={contactForm.is_primary}
                          onChange={(e) =>
                            setContactForm((p) => ({ ...p, is_primary: e.target.checked }))
                          }
                        />
                        <span>تعيين كجهة الاتصال الرئيسية لهذا العميل</span>
                      </label>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setShowContactForm(false)}
                    >
                      إلغاء
                    </button>
                    <button type="submit" className="btn btn-teal btn-sm" disabled={savingContact}>
                      {savingContact ? 'جاري الحفظ...' : 'حفظ جهة الاتصال'}
                    </button>
                  </div>
                </form>
              )}

              {contacts.length === 0 ? (
                <div className="state-box" style={{ padding: '2.2rem 1rem' }}>
                  <div className="state-icon">
                    <Users size={24} />
                  </div>
                  <p className="state-title">لا توجد جهات اتصال مسجّلة</p>
                  <p className="state-desc">
                    أضف الأشخاص المفوّضين أو المسؤولين المرتبطين بهذا العميل لتسهيل المتابعة والتواصل.
                  </p>
                </div>
              ) : (
                <div className="contacts-grid">
                  {contacts.map((contact) => (
                    <div
                      key={contact.id}
                      className={`contact-card ${contact.is_primary ? 'is-primary' : ''}`}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.98rem', color: '#102442' }}>
                              {contact.contact_name}
                            </strong>
                            {contact.is_primary && (
                              <span className="badge badge-teal">
                                <Star size={12} fill="currentColor" />
                                رئيسية
                              </span>
                            )}
                          </div>
                          {contact.position && (
                            <div className="sub-text">{contact.position}</div>
                          )}
                        </div>

                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          {!contact.is_primary && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleSetPrimary(contact.id)}
                              title="تعيين كجهة اتصال رئيسية"
                            >
                              <Star size={13} />
                              <span>تعيين كرئيسية</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-icon danger"
                            onClick={() => setDeleteContactTarget(contact)}
                            title="حذف جهة الاتصال"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.86rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#334155' }}>
                          <Phone size={14} color="#64748b" />
                          <span dir="ltr">{contact.phone}</span>
                        </div>
                        {contact.email && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#334155' }}>
                            <Mail size={14} color="#64748b" />
                            <span dir="ltr">{contact.email}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Notes & Interactions */}
          {activeTab === 'notes' && (
            <div>
              <form onSubmit={handleAddNote} className="contact-draft-card" style={{ marginTop: 0, marginBottom: '1.3rem' }}>
                <h4 style={{ margin: '0 0 0.85rem', fontSize: '0.95rem', color: '#102442' }}>
                  إضافة ملاحظة أو توثيق تفاعل جديد
                </h4>
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label" htmlFor="note-type">
                      نوع التفاعل <span className="req">*</span>
                    </label>
                    <select
                      id="note-type"
                      className="select-control"
                      value={noteForm.note_type}
                      onChange={(e) => setNoteForm((p) => ({ ...p, note_type: e.target.value }))}
                    >
                      {NOTE_TYPES.map((nt) => (
                        <option key={nt.value} value={nt.value}>
                          {nt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field full">
                    <label className="form-label" htmlFor="note-content">
                      تفاصيل الملاحظة / المتابعة <span className="req">*</span>
                    </label>
                    <textarea
                      id="note-content"
                      rows={3}
                      className={`textarea-control ${noteErrors.content ? 'is-invalid' : ''}`}
                      placeholder="وثّق تفاصيل المكالمة، الزيارة، الاجتماع، أو الملاحظة التشغيلية..."
                      value={noteForm.content}
                      onChange={(e) => setNoteForm((p) => ({ ...p, content: e.target.value }))}
                      required
                    />
                    {noteErrors.content && <span className="field-error">{noteErrors.content}</span>}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.85rem' }}>
                  <button type="submit" className="btn btn-teal btn-sm" disabled={savingNote}>
                    <Send size={14} />
                    <span>{savingNote ? 'جاري الحفظ...' : 'إضافة الملاحظة'}</span>
                  </button>
                </div>
              </form>

              {notes.length === 0 ? (
                <div className="state-box" style={{ padding: '2.2rem 1rem' }}>
                  <div className="state-icon">
                    <MessageSquareText size={24} />
                  </div>
                  <p className="state-title">لا توجد ملاحظات أو تفاعلات مسجّلة بعد</p>
                  <p className="state-desc">
                    استخدم النموذج أعلاه لتوثيق المكالمات والاجتماعات والملاحظات الإدارية الخاصة بهذا العميل.
                  </p>
                </div>
              ) : (
                <div className="timeline-list">
                  {notes.map((note) => {
                    const ntMeta = getNoteTypeMeta(note.note_type);
                    return (
                      <div key={note.id} className="timeline-item">
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.5rem',
                            marginBottom: '0.55rem',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                            <span className={`badge ${ntMeta.color}`}>{ntMeta.label}</span>
                            <span className="sub-text" style={{ marginTop: 0 }}>
                              {formatDateTime(note.created_at)}
                            </span>
                            {note.user_id && (
                              <span className="sub-text" style={{ marginTop: 0 }}>
                                • الموظف #{note.user_id}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            className="btn-icon danger"
                            onClick={() => setDeleteNoteTarget(note)}
                            title="حذف الملاحظة"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        <p style={{ margin: 0, lineHeight: 1.75, color: '#1e293b', whiteSpace: 'pre-wrap' }}>
                          {note.content}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3-6: Integrated Incubator Modules (Empty states until team modules are connected) */}
          {activeTab === 'subscriptions' && (
            <ModuleEmptyState
              icon={Layers}
              title="لا توجد اشتراكات مسجّلة لهذا العميل"
              desc="ستظهر هنا الاشتراكات النشطة والسابقة تلقائيًا عند ربط وحدة الاشتراكات في نظام حاضنة الأعمال الأمل."
            />
          )}

          {activeTab === 'bookings' && (
            <ModuleEmptyState
              icon={CalendarClock}
              title="لا توجد حجوزات مسجّلة لهذا العميل"
              desc="سيظهر هنا سجل حجوزات القاعات والمكاتب تلقائيًا عند ربط وحدة الحجوزات في النظام."
            />
          )}

          {activeTab === 'invoices' && (
            <ModuleEmptyState
              icon={Receipt}
              title="لا توجد فواتير أو مدفوعات مسجّلة"
              desc="ستظهر هنا الفواتير وحالة السداد تلقائيًا عند ربط الوحدة المالية في نظام حاضنة الأعمال الأمل."
            />
          )}

          {activeTab === 'training' && (
            <ModuleEmptyState
              icon={GraduationCap}
              title="لا توجد برامج أو دورات تدريبية مسجّلة"
              desc="ستظهر هنا الدورات والبرامج التدريبية الملتحق بها العميل عند ربط وحدة التدريب في النظام."
            />
          )}
        </div>
      </div>

      {/* Edit Modal */}
      <CustomerFormModal
        open={editModalOpen}
        customer={customer}
        onClose={() => setEditModalOpen(false)}
        onSaved={fetchProfile}
      />

      {/* Confirm Archive / Soft Delete Customer */}
      <ConfirmDialog
        open={confirmArchiveOpen}
        title="تأكيد الأرشفة والحذف المنطقي"
        message={`هل أنت متأكد من أرشفة وحذف العميل «${customer.name}» (${customer.customer_code}) منطقيًا؟ ستظل سجلاته التاريخية محفوظة في قاعدة البيانات.`}
        confirmLabel="تأكيد الحذف المنطقي"
        loading={archiving}
        onConfirm={handleArchiveCustomer}
        onCancel={() => setConfirmArchiveOpen(false)}
      />

      {/* Confirm Delete Contact */}
      <ConfirmDialog
        open={Boolean(deleteContactTarget)}
        title="حذف جهة الاتصال"
        message={
          deleteContactTarget
            ? `هل أنت متأكد من إزالة جهة الاتصال «${deleteContactTarget.contact_name}» من ملف العميل؟`
            : ''
        }
        confirmLabel="حذف جهة الاتصال"
        loading={deletingContact}
        onConfirm={handleConfirmDeleteContact}
        onCancel={() => setDeleteContactTarget(null)}
      />

      {/* Confirm Delete Note */}
      <ConfirmDialog
        open={Boolean(deleteNoteTarget)}
        title="حذف الملاحظة"
        message="هل أنت متأكد من حذف هذه الملاحظة من سجل التفاعلات؟"
        confirmLabel="حذف الملاحظة"
        loading={deletingNote}
        onConfirm={handleConfirmDeleteNote}
        onCancel={() => setDeleteNoteTarget(null)}
      />
    </div>
  );
}

function ModuleEmptyState({ icon: Icon, title, desc }) {
  return (
    <div className="state-box" style={{ padding: '2.5rem 1rem' }}>
      <div className="state-icon">
        <Icon size={25} />
      </div>
      <p className="state-title">{title}</p>
      <p className="state-desc">{desc}</p>
    </div>
  );
}
