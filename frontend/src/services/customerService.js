import api from './api';

export const customerService = {
  async getCustomers(params = {}) {
    const cleanParams = {};
    if (params.search && params.search.trim()) cleanParams.search = params.search.trim();
    if (params.type) cleanParams.type = params.type;
    if (params.status) cleanParams.status = params.status;
    if (params.page) cleanParams.page = params.page;
    if (params.per_page) cleanParams.per_page = params.per_page;

    const { data } = await api.get('/customers', { params: cleanParams });
    return data;
  },

  async getCustomerProfile(id) {
    const { data } = await api.get(`/customers/${id}`);
    return data;
  },

  async createCustomer(payload) {
    const { data } = await api.post('/customers', payload);
    return data;
  },

  async updateCustomer(id, payload) {
    const { data } = await api.put(`/customers/${id}`, payload);
    return data;
  },

  async deleteCustomer(id) {
    const { data } = await api.delete(`/customers/${id}`);
    return data;
  },

  async addContact(customerId, payload) {
    const { data } = await api.post(`/customers/${customerId}/contacts`, payload);
    return data;
  },

  async updateContact(contactId, payload) {
    const { data } = await api.put(`/customer-contacts/${contactId}`, payload);
    return data;
  },

  async setPrimaryContact(contactId) {
    const { data } = await api.patch(`/customer-contacts/${contactId}/primary`);
    return data;
  },

  async deleteContact(contactId) {
    const { data } = await api.delete(`/customer-contacts/${contactId}`);
    return data;
  },

  async addNote(customerId, payload) {
    const { data } = await api.post(`/customers/${customerId}/notes`, payload);
    return data;
  },

  async deleteNote(noteId) {
    const { data } = await api.delete(`/customer-notes/${noteId}`);
    return data;
  },
};
