import { useEffect, useState } from 'react';
import { Plus, Trash2, X, Star } from 'lucide-react';
import { CUSTOMER_STATUSES, CUSTOMER_TYPES } from '../constants/customerMeta';
import { customerService } from '../services/customerService';
import { extractValidationErrors } from '../services/api';
import { useToast } from './ToastContainer';

const INITIAL_FORM = {
  name: '',
  type: 'individual',
  phone: '',
  email: '',
  national_id_or_cr: '',
  sector: '',
  status: 'active',
  address: '',
};

const EMPTY_CONTACT = () => ({
  contact_name: '',
  position: '',
  phone: '',
  email: '',
  is_primary: false,
});

export default function CustomerFormModal({ open, customer = null, onClose, onSaved }) {
  const isEdit = Boolean(customer?.id);
  const { showToast } = useToast();

  const [form, setForm] = useState(INITIAL_FORM);
  const [contacts, setContacts] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;

    setErrors({});
    if (customer) {
      setForm({
        name: customer.name || '',
        type: customer.type || 'individual',
        phone: customer.phone || '',
        email: customer.email || '',
        national_id_or_cr: customer.national_id_or_cr || '',
        sector: customer.sector || '',
        status: customer.status || 'active',
        address: customer.address || '',
      });
      setContacts([]);
    } else {
      setForm(INITIAL_FORM);
      setContacts([]);
    }
  }, [open, customer]);

  if (!open) return null;

  const isOrgOrStartup = form.type === 'startup' || form.type === 'organization';

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleAddContactRow = () => {
    setContacts((prev) => [
      ...prev,
      { ...EMPTY_CONTACT(), is_primary: prev.length === 0 },
    ]);
  };

  const handleContactChange = (index, field, value) => {
    setContacts((prev) =>
      prev.map((item, idx) => {
        if (field === 'is_primary') {
          return { ...item, is_primary: idx === index };
        }
        return idx === index ? { ...item, [field]: value } : item;
      })
    );
  };

  const handleRemoveContactRow = (index) => {
    setContacts((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      if (next.length > 0 && !next.some((c) => c.is_primary)) {
        next[0] = { ...next[0], is_primary: true };
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors({});

    try {
      const payload = {
        ...form,
        email: form.email.trim() || null,
        national_id_or_cr: form.national_id_or_cr.trim() || null,
        sector: form.sector.trim() || null,
        address: form.address.trim() || null,
      };

      if (!isEdit && isOrgOrStartup && contacts.length > 0) {
        payload.contacts = contacts.map((c) => ({
          contact_name: c.contact_name.trim(),
          position: c.position.trim() || null,
          phone: c.phone.trim(),
          email: c.email.trim() || null,
          is_primary: Boolean(c.is_primary),
        }));
      }

      const res = isEdit
        ? await customerService.updateCustomer(customer.id, payload)
        : await customerService.createCustomer(payload);

      showToast(res.message || (isEdit ? 'تم تحديث بيانات العميل بنجاح.' : 'تم تسجيل العميل بنجاح.'), 'success');
      onSaved(res.data);
      onClose();
    } catch (error) {
      const fieldErrors = extractValidationErrors(error);
      setErrors(fieldErrors);
      showToast(error.friendlyMessage || 'تعذّر حفظ بيانات العميل.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-modal-title"
      >
        <div className="modal-header">
          <div>
            <h2 id="customer-modal-title" className="modal-title">
              {isEdit ? `تعديل بيانات العميل (${customer.customer_code})` : 'تسجيل عميل جديد'}
            </h2>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'contents' }}>
          <div className="modal-body">
            <div className="form-grid">
              <div className="form-field full">
                <label className="form-label" htmlFor="cust-name">
                  الاسم الكامل / اسم الشركة أو الجهة <span className="req">*</span>
                </label>
                <input
                  id="cust-name"
                  type="text"
                  className={`input-control ${errors.name ? 'is-invalid' : ''}`}
                  placeholder="مثال: شركة آفاق التقنية أو أحمد محمد العلي"
                  value={form.name}
                  onChange={(e) => handleFieldChange('name', e.target.value)}
                  required
                />
                {errors.name && <span className="field-error">{errors.name}</span>}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="cust-type">
                  تصنيف العميل <span className="req">*</span>
                </label>
                <select
                  id="cust-type"
                  className={`select-control ${errors.type ? 'is-invalid' : ''}`}
                  value={form.type}
                  onChange={(e) => handleFieldChange('type', e.target.value)}
                  required
                >
                  {CUSTOMER_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
                {errors.type && <span className="field-error">{errors.type}</span>}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="cust-status">
                  حالة العميل <span className="req">*</span>
                </label>
                <select
                  id="cust-status"
                  className={`select-control ${errors.status ? 'is-invalid' : ''}`}
                  value={form.status}
                  onChange={(e) => handleFieldChange('status', e.target.value)}
                  required
                >
                  {CUSTOMER_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                {errors.status && <span className="field-error">{errors.status}</span>}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="cust-phone">
                  رقم الهاتف الأساسي <span className="req">*</span>
                </label>
                <input
                  id="cust-phone"
                  type="text"
                  dir="ltr"
                  className={`input-control ${errors.phone ? 'is-invalid' : ''}`}
                  placeholder="05XXXXXXXX"
                  value={form.phone}
                  onChange={(e) => handleFieldChange('phone', e.target.value)}
                  required
                />
                {errors.phone && <span className="field-error">{errors.phone}</span>}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="cust-email">
                  البريد الإلكتروني (اختياري)
                </label>
                <input
                  id="cust-email"
                  type="email"
                  dir="ltr"
                  className={`input-control ${errors.email ? 'is-invalid' : ''}`}
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={(e) => handleFieldChange('email', e.target.value)}
                />
                {errors.email && <span className="field-error">{errors.email}</span>}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="cust-idcr">
                  {isOrgOrStartup ? 'رقم السجل التجاري' : 'رقم الهوية الوطنية'}
                </label>
                <input
                  id="cust-idcr"
                  type="text"
                  dir="ltr"
                  className={`input-control ${errors.national_id_or_cr ? 'is-invalid' : ''}`}
                  placeholder={isOrgOrStartup ? '1010XXXXXX' : '10XXXXXXXX'}
                  value={form.national_id_or_cr}
                  onChange={(e) => handleFieldChange('national_id_or_cr', e.target.value)}
                />
                {errors.national_id_or_cr && (
                  <span className="field-error">{errors.national_id_or_cr}</span>
                )}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="cust-sector">
                  مجال العمل / القطاع
                </label>
                <input
                  id="cust-sector"
                  type="text"
                  className={`input-control ${errors.sector ? 'is-invalid' : ''}`}
                  placeholder="مثال: التقنية المالية، التعليم، التجارة الإلكترونية"
                  value={form.sector}
                  onChange={(e) => handleFieldChange('sector', e.target.value)}
                />
                {errors.sector && <span className="field-error">{errors.sector}</span>}
              </div>

              <div className="form-field full">
                <label className="form-label" htmlFor="cust-address">
                  العنوان الجغرافي
                </label>
                <textarea
                  id="cust-address"
                  rows={2}
                  className={`textarea-control ${errors.address ? 'is-invalid' : ''}`}
                  placeholder="المدينة، الحي، الشارع..."
                  value={form.address}
                  onChange={(e) => handleFieldChange('address', e.target.value)}
                />
                {errors.address && <span className="field-error">{errors.address}</span>}
              </div>
            </div>

            {!isEdit && isOrgOrStartup && (
              <div className="contacts-builder">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                  }}
                >
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.95rem', color: '#102442' }}>
                      جهات الاتصال المفوّضة (اختياري عند التسجيل)
                    </h4>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                      يمكنك إضافة شخص مفوّض أو أكثر مباشرةً للشركة الناشئة أو المؤسسة.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={handleAddContactRow}
                  >
                    <Plus size={15} />
                    <span>إضافة جهة اتصال</span>
                  </button>
                </div>

                {contacts.map((contact, idx) => (
                  <div key={idx} className="contact-draft-card">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '0.75rem',
                      }}
                    >
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          color: contact.is_primary ? '#0f766e' : '#475569',
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="radio"
                          name="draft-primary-contact"
                          checked={contact.is_primary}
                          onChange={() => handleContactChange(idx, 'is_primary', true)}
                        />
                        <Star size={14} />
                        <span>جهة الاتصال الرئيسية</span>
                      </label>

                      <button
                        type="button"
                        className="btn-icon danger"
                        onClick={() => handleRemoveContactRow(idx)}
                        title="إزالة جهة الاتصال"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="form-grid">
                      <div className="form-field">
                        <label className="form-label">
                          الاسم <span className="req">*</span>
                        </label>
                        <input
                          type="text"
                          className="input-control"
                          value={contact.contact_name}
                          onChange={(e) =>
                            handleContactChange(idx, 'contact_name', e.target.value)
                          }
                          placeholder="اسم المسؤول"
                          required
                        />
                        {errors[`contacts.${idx}.contact_name`] && (
                          <span className="field-error">
                            {errors[`contacts.${idx}.contact_name`]}
                          </span>
                        )}
                      </div>

                      <div className="form-field">
                        <label className="form-label">المسمى الوظيفي / الصفة</label>
                        <input
                          type="text"
                          className="input-control"
                          value={contact.position}
                          onChange={(e) => handleContactChange(idx, 'position', e.target.value)}
                          placeholder="مثال: المدير التنفيذي"
                        />
                      </div>

                      <div className="form-field">
                        <label className="form-label">
                          الهاتف المباشر <span className="req">*</span>
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          className="input-control"
                          value={contact.phone}
                          onChange={(e) => handleContactChange(idx, 'phone', e.target.value)}
                          placeholder="05XXXXXXXX"
                          required
                        />
                        {errors[`contacts.${idx}.phone`] && (
                          <span className="field-error">{errors[`contacts.${idx}.phone`]}</span>
                        )}
                      </div>

                      <div className="form-field">
                        <label className="form-label">البريد الإلكتروني</label>
                        <input
                          type="email"
                          dir="ltr"
                          className="input-control"
                          value={contact.email}
                          onChange={(e) => handleContactChange(idx, 'email', e.target.value)}
                          placeholder="contact@company.com"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={submitting}>
              إلغاء
            </button>
            <button type="submit" className="btn btn-teal" disabled={submitting}>
              {submitting
                ? 'جاري الحفظ...'
                : isEdit
                ? 'حفظ التعديلات'
                : 'تسجيل العميل'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
