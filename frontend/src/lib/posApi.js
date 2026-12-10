const DEFAULT_API_BASE = 'http://172.30.11.127:4095/api/pos';

const rawBase = process.env.NEXT_PUBLIC_POS_API_URL;

const API_BASE =
  rawBase && rawBase.startsWith('http')
    ? rawBase
    : DEFAULT_API_BASE;

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }

  return data;
}

export const posApi = {
  getHealth: () => request('/health'),

  getProducts: () => request('/products'),

  createProduct: (payload) =>
    request('/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getReceipts: () => request('/receipts'),

  checkoutSale: (payload) =>
    request('/sales', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getReturns: () => request('/returns'),

  processReturn: (payload) =>
    request('/returns', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCashDrawer: () => request('/cash-drawer'),

  recordCashEvent: (payload) =>
    request('/cash-drawer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getDailyReport: () => request('/reports/daily'),
};
