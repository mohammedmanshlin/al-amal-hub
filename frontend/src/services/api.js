import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!error.response) {
      error.friendlyMessage =
        'تعذّر الاتصال بالخادم. تأكد من تشغيل خادم Laravel على المنفذ 8000.';
    } else if (error.response.data?.message) {
      error.friendlyMessage = error.response.data.message;
    } else {
      error.friendlyMessage = 'حدث خطأ غير متوقع أثناء معالجة الطلب.';
    }
    return Promise.reject(error);
  }
);

export function extractValidationErrors(error) {
  const rawErrors = error?.response?.data?.errors;
  if (!rawErrors || typeof rawErrors !== 'object') return {};
  const mapped = {};
  for (const [key, messages] of Object.entries(rawErrors)) {
    mapped[key] = Array.isArray(messages) ? messages[0] : String(messages);
  }
  return mapped;
}

export default api;
