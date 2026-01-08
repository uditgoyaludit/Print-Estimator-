import axios from 'axios';

const API_URL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3000';

export const api = axios.create({
  baseURL: `${API_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface OrderIntakeRequest {
  type: 'text' | 'email' | 'pdf' | 'image';
  content?: string;
  file?: File;
}

export interface Order {
  id: string;
  status: string;
  rawInputType: string;
  rawInputText?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  extractedSpec?: any;
  pricingBreakdown?: any;
  validationResult?: any;
  workflowState?: any;
  createdAt: string;
  updatedAt: string;
}

// Order APIs
export const orderApi = {
  createOrder: async (data: FormData) => {
    const response = await api.post('/orders/intake', data, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  createEstimate: async (data: FormData) => {
    const response = await api.post('/orders/estimate', data, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  getOrder: async (orderId: string) => {
    const response = await api.get(`/orders/${orderId}`);
    return response.data;
  },

  getOrders: async (limit = 100, offset = 0) => {
    const response = await api.get(`/orders?limit=${limit}&offset=${offset}`);
    return response.data;
  },

  approveOrder: async (orderId: string, approver: string, notes?: string) => {
    const response = await api.post(`/orders/${orderId}/approve`, {
      approver,
      notes,
    });
    return response.data;
  },

  rejectOrder: async (orderId: string, reason: string, rejectedBy: string) => {
    const response = await api.post(`/orders/${orderId}/reject`, {
      reason,
      rejectedBy,
    });
    return response.data;
  },
};

