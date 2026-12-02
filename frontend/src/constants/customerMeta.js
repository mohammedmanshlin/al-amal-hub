export const CUSTOMER_TYPES = [
  { value: 'individual', label: 'فرد', color: 'badge-indigo' },
  { value: 'startup', label: 'شركة ناشئة', color: 'badge-teal' },
  { value: 'organization', label: 'جهة / مؤسسة', color: 'badge-navy' },
  { value: 'trainee', label: 'متدرب', color: 'badge-purple' },
];

export const CUSTOMER_STATUSES = [
  { value: 'active', label: 'نشط', color: 'status-active' },
  { value: 'lead', label: 'محتمل', color: 'status-lead' },
  { value: 'suspended', label: 'معلّق', color: 'status-suspended' },
  { value: 'archived', label: 'مؤرشف', color: 'status-archived' },
];

export const NOTE_TYPES = [
  { value: 'call', label: 'اتصال هاتفي', color: 'note-call' },
  { value: 'meeting', label: 'اجتماع / زيارة', color: 'note-meeting' },
  { value: 'general', label: 'ملاحظة عامة', color: 'note-general' },
];

export function getTypeMeta(type) {
  return (
    CUSTOMER_TYPES.find((t) => t.value === type) || {
      value: type,
      label: type || '—',
      color: 'badge-gray',
    }
  );
}

export function getStatusMeta(status) {
  return (
    CUSTOMER_STATUSES.find((s) => s.value === status) || {
      value: status,
      label: status || '—',
      color: 'status-archived',
    }
  );
}

export function getNoteTypeMeta(noteType) {
  return (
    NOTE_TYPES.find((n) => n.value === noteType) || {
      value: noteType,
      label: noteType || 'ملاحظة',
      color: 'note-general',
    }
  );
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return isoString;
  }
}

export function formatDate(isoString) {
  if (!isoString) return '—';
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return isoString;
  }
}
